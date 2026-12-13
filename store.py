"""
Where job applications and resumes are stored.

MongoDB (e.g. the free MongoDB Atlas M0 cluster) is used when a connection string is
set in the MONGODB_URI environment variable or saved in data/mongodb_uri.txt.
Applications go in the `applications` collection and resume files in GridFS
(bucket `resumes`), both in the `zenithal` database.

Without a connection string, the local SQLite database and data/resumes/ are used.
"""
import os
import sqlite3

APP_FIELDS = ["ref", "created_at", "name", "email", "phone", "city", "college", "degree", "branch",
              "grad_year", "score", "role_id", "role_title", "duration", "start_date", "mode", "linkedin",
              "portfolio", "skills", "why", "source", "resume_original", "status", "notes"]


def mongo_uri(data_dir):
    uri = os.environ.get("MONGODB_URI", "").strip()
    path = os.path.join(data_dir, "mongodb_uri.txt")
    if not uri and os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            uri = f.read().strip()
    return uri


class MongoApplications:
    kind = "MongoDB"

    def __init__(self, uri):
        from bson import ObjectId
        from gridfs import GridFSBucket
        from pymongo import DESCENDING, MongoClient
        self._oid, self._desc = ObjectId, DESCENDING
        self.client = MongoClient(uri, serverSelectionTimeoutMS=8000, appname="zenithal-site")
        self.client.admin.command("ping")  # fail fast on a bad connection string
        db = self.client.get_default_database(default="zenithal")
        self.col = db["applications"]
        self.files = GridFSBucket(db, bucket_name="resumes")
        self.col.create_index("ref", unique=True)
        self.col.create_index([("email", 1)])
        self.col.create_index("invite_token", sparse=True)

    def _out(self, doc):
        d = {k: doc.get(k, "") for k in APP_FIELDS}
        d["id"] = str(doc["_id"])
        return d

    def _id(self, app_id):
        try:
            return self._oid(str(app_id))
        except Exception:
            return None

    def count(self):
        return self.col.estimated_document_count()

    def add(self, fields, resume_bytes, resume_name, content_type=""):
        file_id = self.files.upload_from_stream(resume_name, resume_bytes,
                                                metadata={"ref": fields["ref"], "contentType": content_type})
        doc = {k: fields.get(k, "") for k in APP_FIELDS}
        doc.update(status=fields.get("status") or "New", notes=fields.get("notes", ""), resume_file_id=file_id,
                   invite_token=fields.get("invite_token") or None)
        self.col.insert_one(doc)

    def all(self):
        return [self._out(d) for d in self.col.find({}, {"resume_file_id": 0, "invite_token": 0}).sort("_id", self._desc)]

    def find_by_token(self, token):
        doc = self.col.find_one({"invite_token": token}) if token else None
        return self._out(doc) if doc else None

    def find_by_ref_email(self, ref, email):
        import re
        doc = self.col.find_one({"ref": ref.upper(), "email": {"$regex": f"^{re.escape(email)}$", "$options": "i"}})
        return self._out(doc) if doc else None

    def update(self, app_id, fields):
        oid = self._id(app_id)
        return bool(oid) and self.col.update_one({"_id": oid}, {"$set": fields}).matched_count > 0

    def advance_status(self, app_id, new, only_from):
        oid = self._id(app_id)
        if oid:
            self.col.update_one({"_id": oid, "status": {"$in": list(only_from)}}, {"$set": {"status": new}})

    def delete(self, app_id):
        oid = self._id(app_id)
        doc = self.col.find_one({"_id": oid}) if oid else None
        if not doc:
            return False
        if doc.get("resume_file_id"):
            try:
                self.files.delete(doc["resume_file_id"])
            except Exception:
                pass
        self.col.delete_one({"_id": oid})
        return True

    def resume(self, app_id):
        """(bytes, original file name) or None."""
        oid = self._id(app_id)
        doc = self.col.find_one({"_id": oid}) if oid else None
        if not doc or not doc.get("resume_file_id"):
            return None
        return self.files.open_download_stream(doc["resume_file_id"]).read(), doc.get("resume_original") or "resume"

    def import_from(self, local):
        """Copy applications (and resumes) from the local SQLite store, skipping refs already here."""
        copied = 0
        for a in local.all():
            if self.col.find_one({"ref": a["ref"]}, {"_id": 1}):
                continue
            res = local.resume(a["id"])
            fields = {k: a.get(k) or "" for k in APP_FIELDS}
            self.add(fields, res[0] if res else b"", a.get("resume_original") or "resume")
            copied += 1
        return copied


class SqliteApplications:
    kind = "SQLite (local)"

    def __init__(self, db_path, resumes_dir):
        self.db_path, self.resumes = db_path, resumes_dir
        with self._conn() as c:
            cols = [r[1] for r in c.execute("PRAGMA table_info(applications)")]
            if "invite_token" not in cols:
                c.execute("ALTER TABLE applications ADD COLUMN invite_token TEXT")

    def _conn(self):
        c = sqlite3.connect(self.db_path)
        c.row_factory = sqlite3.Row
        return c

    def _out(self, row):
        d = {k: (row[k] if k in row.keys() else "") or "" for k in APP_FIELDS}
        d["id"] = str(row["id"])
        return d

    def count(self):
        with self._conn() as c:
            return c.execute("SELECT COUNT(*) FROM applications").fetchone()[0]

    def add(self, fields, resume_bytes, resume_name, content_type=""):
        import uuid
        ext = os.path.splitext(resume_name)[1].lower()
        stored = f"{uuid.uuid4().hex}{ext}"
        with open(os.path.join(self.resumes, stored), "wb") as f:
            f.write(resume_bytes)
        cols = [k for k in APP_FIELDS if k not in ("status", "notes")] + ["invite_token", "resume_file"]
        vals = [fields.get(k, "") for k in cols[:-1]] + [stored]
        with self._conn() as c:
            c.execute(f"INSERT INTO applications ({', '.join(cols)}) VALUES ({', '.join('?' * len(cols))})", vals)

    def all(self):
        with self._conn() as c:
            return [self._out(r) for r in c.execute("SELECT * FROM applications ORDER BY id DESC")]

    def find_by_token(self, token):
        if not token:
            return None
        with self._conn() as c:
            r = c.execute("SELECT * FROM applications WHERE invite_token=?", (token,)).fetchone()
        return self._out(r) if r else None

    def find_by_ref_email(self, ref, email):
        with self._conn() as c:
            r = c.execute("SELECT * FROM applications WHERE upper(ref)=? AND lower(email)=?",
                          (ref.upper(), email.lower())).fetchone()
        return self._out(r) if r else None

    def update(self, app_id, fields):
        if not fields:
            return False
        with self._conn() as c:
            cur = c.execute(f"UPDATE applications SET {', '.join(k + '=?' for k in fields)} WHERE id=?",
                            [*fields.values(), app_id])
            return cur.rowcount > 0

    def advance_status(self, app_id, new, only_from):
        with self._conn() as c:
            c.execute(f"UPDATE applications SET status=? WHERE id=? AND status IN ({','.join('?' * len(only_from))})",
                      (new, app_id, *only_from))

    def _file(self, app_id):
        with self._conn() as c:
            return c.execute("SELECT resume_file, resume_original FROM applications WHERE id=?", (app_id,)).fetchone()

    def delete(self, app_id):
        row = self._file(app_id)
        if not row:
            return False
        with self._conn() as c:
            c.execute("DELETE FROM applications WHERE id=?", (app_id,))
        path = os.path.join(self.resumes, row["resume_file"] or "")
        if row["resume_file"] and os.path.isfile(path):
            os.remove(path)
        return True

    def resume(self, app_id):
        row = self._file(app_id)
        if not row or not row["resume_file"]:
            return None
        path = os.path.join(self.resumes, row["resume_file"])
        if not os.path.isfile(path):
            return None
        with open(path, "rb") as f:
            return f.read(), row["resume_original"] or row["resume_file"]
