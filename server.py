"""
Zenithal Labs website server + admin panel.

Run:   python server.py
Site:  http://localhost:5000
Admin: http://localhost:5000/admin   (password is printed in the console / stored in data/admin_password.txt)

Stores data in data/zenithal.db (SQLite) and resumes in data/resumes/.
"""
import csv
import hmac
import io
import os
import re
import secrets
import sqlite3
import uuid
from datetime import datetime
from functools import wraps

from flask import (Flask, Response, abort, g, jsonify, request, send_file,
                   send_from_directory, session)

BASE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(BASE, "data")
RESUMES = os.path.join(DATA, "resumes")
DB_PATH = os.path.join(DATA, "zenithal.db")
os.makedirs(RESUMES, exist_ok=True)


def _read_or_create(path, factory):
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            value = f.read().strip()
            if value:
                return value
    value = factory()
    with open(path, "w", encoding="utf-8") as f:
        f.write(value)
    return value


# Admin password: env var ADMIN_PASSWORD, else a random one saved in data/admin_password.txt
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD") or _read_or_create(
    os.path.join(DATA, "admin_password.txt"), lambda: secrets.token_urlsafe(9))
SECRET_KEY = _read_or_create(os.path.join(DATA, "secret_key.txt"), lambda: secrets.token_hex(32))

app = Flask(__name__, static_folder=None)
app.config.update(
    SECRET_KEY=SECRET_KEY,
    MAX_CONTENT_LENGTH=6 * 1024 * 1024,  # 5 MB resume + form fields
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
)

ALLOWED_RESUME = {".pdf", ".doc", ".docx"}
STATUSES = ["New", "Reviewed", "Shortlisted", "Interview", "Selected", "Rejected"]
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

# ---------------------------------------------------------------- database
SCHEMA = """
CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL,
  name TEXT, email TEXT, phone TEXT, city TEXT,
  college TEXT, degree TEXT, branch TEXT, grad_year TEXT, score TEXT,
  role_id TEXT, role_title TEXT, duration TEXT, start_date TEXT, mode TEXT,
  linkedin TEXT, portfolio TEXT, skills TEXT, why TEXT, source TEXT,
  resume_file TEXT, resume_original TEXT,
  status TEXT NOT NULL DEFAULT 'New',
  notes TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS contacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL,
  name TEXT, company TEXT, email TEXT, phone TEXT, service TEXT, message TEXT,
  status TEXT NOT NULL DEFAULT 'New'
);
"""


def db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close_db(_exc):
    conn = g.pop("db", None)
    if conn is not None:
        conn.close()


with sqlite3.connect(DB_PATH) as _c:
    _c.executescript(SCHEMA)


def now():
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def clean(value, limit=300):
    return (value or "").strip()[:limit]


# ---------------------------------------------------------------- public API
APPLY_REQUIRED = ["name", "email", "phone", "city", "college", "degree", "branch",
                  "gradYear", "role", "duration", "startDate", "mode", "skills", "why"]


@app.post("/api/apply")
def api_apply():
    f = request.form
    missing = [k for k in APPLY_REQUIRED if not clean(f.get(k))]
    if missing:
        return jsonify(ok=False, error="Please fill in all required fields.", fields=missing), 400
    if not EMAIL_RE.match(clean(f.get("email"))):
        return jsonify(ok=False, error="Please enter a valid email address."), 400

    file = request.files.get("resume")
    if not file or not file.filename:
        return jsonify(ok=False, error="Please upload your resume."), 400
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ALLOWED_RESUME:
        return jsonify(ok=False, error="Resume must be a PDF, DOC or DOCX file."), 400

    stored = f"{uuid.uuid4().hex}{ext}"
    file.save(os.path.join(RESUMES, stored))
    ref = "ZL-" + secrets.token_hex(3).upper()

    db().execute(
        """INSERT INTO applications (ref, created_at, name, email, phone, city, college, degree,
           branch, grad_year, score, role_id, role_title, duration, start_date, mode, linkedin,
           portfolio, skills, why, source, resume_file, resume_original)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (ref, now(), clean(f.get("name"), 120), clean(f.get("email"), 160), clean(f.get("phone"), 30),
         clean(f.get("city"), 80), clean(f.get("college"), 200), clean(f.get("degree"), 60),
         clean(f.get("branch"), 120), clean(f.get("gradYear"), 30), clean(f.get("score"), 30),
         clean(f.get("role"), 40), clean(f.get("roleTitle"), 160), clean(f.get("duration"), 30),
         clean(f.get("startDate"), 20), clean(f.get("mode"), 20), clean(f.get("linkedin"), 300),
         clean(f.get("portfolio"), 300), clean(f.get("skills"), 500), clean(f.get("why"), 4000),
         clean(f.get("source"), 60), stored, clean(file.filename, 200)),
    )
    db().commit()
    return jsonify(ok=True, ref=ref)


@app.post("/api/contact")
def api_contact():
    data = request.get_json(silent=True) or request.form
    name, email, service, message = (clean(data.get(k)) for k in ("name", "email", "service", "message"))
    if not (name and email and service and message):
        return jsonify(ok=False, error="Please fill in all required fields."), 400
    if not EMAIL_RE.match(email):
        return jsonify(ok=False, error="Please enter a valid email address."), 400
    db().execute(
        "INSERT INTO contacts (created_at, name, company, email, phone, service, message) VALUES (?,?,?,?,?,?,?)",
        (now(), name[:120], clean(data.get("company"), 160), email[:160], clean(data.get("phone"), 30),
         service[:80], clean(data.get("message"), 4000)),
    )
    db().commit()
    return jsonify(ok=True)


@app.errorhandler(413)
def too_large(_e):
    return jsonify(ok=False, error="File is too large. Maximum resume size is 5 MB."), 413


# ---------------------------------------------------------------- admin auth
def admin_required(fn):
    @wraps(fn)
    def wrapper(*a, **kw):
        if not session.get("admin"):
            return jsonify(ok=False, error="Not logged in"), 401
        return fn(*a, **kw)
    return wrapper


@app.post("/admin/api/login")
def admin_login():
    pw = (request.get_json(silent=True) or {}).get("password", "")
    if hmac.compare_digest(pw.encode(), ADMIN_PASSWORD.encode()):
        session.clear()
        session["admin"] = True
        return jsonify(ok=True)
    return jsonify(ok=False, error="Wrong password"), 401


@app.post("/admin/api/logout")
def admin_logout():
    session.clear()
    return jsonify(ok=True)


@app.get("/admin/api/me")
def admin_me():
    return jsonify(ok=bool(session.get("admin")))


# ---------------------------------------------------------------- admin data
@app.get("/admin/api/applications")
@admin_required
def admin_applications():
    rows = db().execute("SELECT * FROM applications ORDER BY id DESC").fetchall()
    return jsonify(ok=True, statuses=STATUSES, items=[dict(r) for r in rows])


@app.patch("/admin/api/applications/<int:app_id>")
@admin_required
def admin_update_application(app_id):
    data = request.get_json(silent=True) or {}
    fields, values = [], []
    if "status" in data:
        if data["status"] not in STATUSES:
            return jsonify(ok=False, error="Invalid status"), 400
        fields.append("status=?"); values.append(data["status"])
    if "notes" in data:
        fields.append("notes=?"); values.append(clean(data["notes"], 4000))
    if not fields:
        return jsonify(ok=False, error="Nothing to update"), 400
    values.append(app_id)
    cur = db().execute(f"UPDATE applications SET {', '.join(fields)} WHERE id=?", values)
    db().commit()
    if cur.rowcount == 0:
        abort(404)
    return jsonify(ok=True)


@app.delete("/admin/api/applications/<int:app_id>")
@admin_required
def admin_delete_application(app_id):
    row = db().execute("SELECT resume_file FROM applications WHERE id=?", (app_id,)).fetchone()
    if not row:
        abort(404)
    db().execute("DELETE FROM applications WHERE id=?", (app_id,))
    db().commit()
    path = os.path.join(RESUMES, row["resume_file"] or "")
    if row["resume_file"] and os.path.isfile(path):
        os.remove(path)
    return jsonify(ok=True)


@app.get("/admin/resume/<int:app_id>")
def admin_resume(app_id):
    if not session.get("admin"):
        abort(401)
    row = db().execute("SELECT resume_file, resume_original FROM applications WHERE id=?", (app_id,)).fetchone()
    if not row or not row["resume_file"]:
        abort(404)
    path = os.path.join(RESUMES, row["resume_file"])
    if not os.path.isfile(path):
        abort(404)
    inline = request.args.get("view") == "1" and path.lower().endswith(".pdf")
    return send_file(path, as_attachment=not inline, download_name=row["resume_original"] or row["resume_file"])


@app.get("/admin/api/contacts")
@admin_required
def admin_contacts():
    rows = db().execute("SELECT * FROM contacts ORDER BY id DESC").fetchall()
    return jsonify(ok=True, items=[dict(r) for r in rows])


@app.patch("/admin/api/contacts/<int:cid>")
@admin_required
def admin_update_contact(cid):
    status = (request.get_json(silent=True) or {}).get("status")
    if status not in ("New", "Replied", "Closed"):
        return jsonify(ok=False, error="Invalid status"), 400
    db().execute("UPDATE contacts SET status=? WHERE id=?", (status, cid))
    db().commit()
    return jsonify(ok=True)


@app.get("/admin/export/applications.csv")
def admin_export():
    if not session.get("admin"):
        abort(401)
    rows = db().execute("SELECT * FROM applications ORDER BY id DESC").fetchall()
    buf = io.StringIO()
    w = csv.writer(buf)
    cols = [c for c in rows[0].keys() if c != "resume_file"] if rows else ["ref"]
    w.writerow(cols)
    for r in rows:
        w.writerow([r[c] for c in cols])
    return Response("﻿" + buf.getvalue(), mimetype="text/csv",
                    headers={"Content-Disposition": "attachment; filename=applications.csv"})


# ---------------------------------------------------------------- static site
PUBLIC_EXT = {".html", ".css", ".js", ".png", ".jpg", ".jpeg", ".svg", ".ico", ".webp"}


@app.get("/")
def home():
    return send_from_directory(BASE, "index.html")


@app.get("/admin")
@app.get("/admin/")
def admin_page():
    return send_from_directory(BASE, "admin.html")


@app.get("/<path:name>")
def static_files(name):
    # Only serve site assets from the project root; never data/, .py or text files.
    if "/" in name or "\\" in name or os.path.splitext(name)[1].lower() not in PUBLIC_EXT:
        abort(404)
    return send_from_directory(BASE, name)


if __name__ == "__main__":
    print("\n  Website : http://localhost:5000")
    print("  Admin   : http://localhost:5000/admin")
    print(f"  Password: {ADMIN_PASSWORD}   (saved in data/admin_password.txt)\n")
    app.run(host="127.0.0.1", port=5000, debug=False)
