"""
Zenithal Labs website server + admin panel.

Run:   python server.py
Site:  http://localhost:5000
Admin: http://localhost:5000/admin   (password is printed in the console / stored in data/admin_password.txt)

Job applications and resumes are stored in MongoDB when MONGODB_URI is set (or saved in
data/mongodb_uri.txt), otherwise in data/zenithal.db and data/resumes/. Contact messages,
interviews and interview camera snapshots stay in data/ (see store.py).

The online interview (interview.html) uses Google Gemini (free): put a key in data/gemini_key.txt.
"""
import base64
import csv
import hmac
import io
import json
import os
import re
import secrets
import sqlite3
from datetime import datetime
from functools import wraps

from flask import (Flask, Response, abort, g, jsonify, request, send_file,
                   send_from_directory, session)

import interviewer
import mailer
import voice
import store

BASE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(BASE, "data")
RESUMES = os.path.join(DATA, "resumes")
SNAPS = os.path.join(DATA, "interviews")
DB_PATH = os.path.join(DATA, "zenithal.db")
os.makedirs(RESUMES, exist_ok=True)
os.makedirs(SNAPS, exist_ok=True)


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
CREATE TABLE IF NOT EXISTS interviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token TEXT NOT NULL,
  app_id INTEGER, ref TEXT, name TEXT, email TEXT, role_title TEXT, role_json TEXT,
  started_at TEXT, ended_at TEXT,
  status TEXT NOT NULL DEFAULT 'In progress',
  end_reason TEXT DEFAULT '',
  transcript TEXT NOT NULL DEFAULT '[]',
  pending_question TEXT, pending_stage TEXT,
  flags TEXT NOT NULL DEFAULT '[]',
  warnings INTEGER NOT NULL DEFAULT 0,
  snaps INTEGER NOT NULL DEFAULT 0,
  evaluation TEXT, score INTEGER, recommendation TEXT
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


_uri = store.mongo_uri(DATA)
_local_apps = store.SqliteApplications(DB_PATH, RESUMES)
if _uri:
    APPS = store.MongoApplications(_uri)
    if _local_apps.count():
        _n = APPS.import_from(_local_apps)
        if _n:
            print(f"  Copied {_n} existing application(s) from the local database to MongoDB.")
else:
    APPS = _local_apps
MAIL = mailer.load_settings(DATA)


def now():
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def clean(value, limit=300):
    return (value or "").strip()[:limit]


# ---------------------------------------------------------------- public API
APPLY_REQUIRED = ["name", "email", "phone", "city", "college", "degree", "branch",
                  "gradYear", "role", "startDate", "mode", "why"]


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

    ref = "ZL-" + secrets.token_hex(3).upper()   # internal id, never shown
    invite = secrets.token_urlsafe(24)           # secret part of the candidate's interview link
    APPS.add({
        "ref": ref, "invite_token": invite, "created_at": now(), "name": clean(f.get("name"), 120), "email": clean(f.get("email"), 160),
        "phone": clean(f.get("phone"), 30), "city": clean(f.get("city"), 80), "college": clean(f.get("college"), 200),
        "degree": clean(f.get("degree"), 60), "branch": clean(f.get("branch"), 120),
        "grad_year": clean(f.get("gradYear"), 30), "score": clean(f.get("score"), 30),
        "role_id": clean(f.get("role"), 40), "role_title": clean(f.get("roleTitle"), 160),
        "duration": clean(f.get("duration"), 30), "start_date": clean(f.get("startDate"), 20),
        "mode": clean(f.get("mode"), 20), "linkedin": clean(f.get("linkedin"), 300),
        "portfolio": clean(f.get("portfolio"), 300), "skills": clean(f.get("skills"), 500),
        "why": clean(f.get("why"), 4000), "source": clean(f.get("source"), 60),
        "resume_original": clean(file.filename, 200),
    }, file.read(), clean(file.filename, 200), file.mimetype or "")
    interview_path = f"/interview.html?t={invite}"
    mailer.send_application_email(MAIL, clean(f.get("email"), 160), clean(f.get("name"), 120),
                                  clean(f.get("roleTitle"), 160) or "General application", interview_path)
    return jsonify(ok=True, interviewUrl=interview_path)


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


# ---------------------------------------------------------------- online interview
MAX_WARNINGS = 3          # shown to candidates as "x / 3"
WARNINGS_SHOWN = 2        # at most this many warnings are ever issued; nobody is removed from an interview
MAX_SNAPS = 60
SERIOUS_FLAGS = {"tab_hidden", "window_blur", "fullscreen_exit", "camera_off", "camera_blocked",
                 "no_face", "multiple_faces", "mic_off", "multi_screen", "paste", "devtools"}


INVITE_HOURS = 24


def _iv_application(token):
    """(application, error message) for an interview link."""
    app_row = APPS.find_by_token(clean(token, 100))
    if not app_row:
        return None, "This interview link is not valid. Please use the link from your confirmation email."
    try:
        age = datetime.now() - datetime.strptime(app_row["created_at"], "%Y-%m-%d %H:%M:%S")
    except ValueError:
        age = None
    if age is not None and age.total_seconds() > INVITE_HOURS * 3600:
        return None, f"This interview link has expired. Interviews must be taken within {INVITE_HOURS} hours of applying."
    return app_row, ""


def _iv_load(data):
    """The candidate's live interview, checked against its secret token."""
    row = db().execute("SELECT * FROM interviews WHERE id=?", (data.get("id"),)).fetchone()
    if not row or not hmac.compare_digest(row["token"], str(data.get("token", ""))):
        abort(403)
    return row


def _iv_finish(row, status, reason=""):
    """Close the interview and store the AI evaluation (if any answers were given)."""
    transcript = json.loads(row["transcript"])
    flags = json.loads(row["flags"])
    evaluation, error = None, ""
    if transcript:
        try:
            evaluation = interviewer.evaluate(row["name"], json.loads(row["role_json"]), transcript,
                                              flags, ended_early=status != "Completed")
        except interviewer.InterviewerError as e:
            error = str(e)
    db().execute(
        """UPDATE interviews SET status=?, end_reason=?, ended_at=?, pending_question=NULL,
           evaluation=?, score=?, recommendation=? WHERE id=?""",
        (status, reason or error, now(), json.dumps(evaluation) if evaluation else None,
         evaluation.get("overall") if evaluation else None,
         evaluation.get("recommendation") if evaluation else None, row["id"]))
    db().commit()
    if row["app_id"]:
        APPS.advance_status(row["app_id"], "Interview", ("New", "Reviewed", "Shortlisted"))


@app.post("/api/interview/verify")
def iv_verify():
    data = request.get_json(silent=True) or {}
    app_row, err = _iv_application(data.get("invite"))
    if not app_row:
        return jsonify(ok=False, error=err), 404
    done = db().execute("SELECT status FROM interviews WHERE app_id=? ORDER BY id DESC LIMIT 1",
                        (app_row["id"],)).fetchone()
    if done and done["status"] != "In progress":
        return jsonify(ok=False, error="An interview has already been taken for this application."), 409
    return jsonify(ok=True, name=app_row["name"], roleId=app_row["role_id"], roleTitle=app_row["role_title"],
                   total=interviewer.TOTAL, maxWarnings=MAX_WARNINGS)


@app.post("/api/interview/start")
def iv_start():
    data = request.get_json(silent=True) or {}
    app_row, err = _iv_application(data.get("invite"))
    if not app_row:
        return jsonify(ok=False, error=err), 404
    prev = db().execute("SELECT * FROM interviews WHERE app_id=? ORDER BY id DESC LIMIT 1", (app_row["id"],)).fetchone()
    if prev and prev["status"] != "In progress":
        return jsonify(ok=False, error="An interview has already been taken for this application."), 409
    if prev:  # page was refreshed or closed: carry on where they left off
        transcript = json.loads(prev["transcript"])
        question, stage = prev["pending_question"], prev["pending_stage"]
        if not question:
            try:
                question, stage = interviewer.next_question(prev["name"], json.loads(prev["role_json"]), transcript)
            except interviewer.InterviewerError as e:
                return jsonify(ok=False, error=str(e)), 503
            db().execute("UPDATE interviews SET pending_question=?, pending_stage=? WHERE id=?", (question, stage, prev["id"]))
            db().commit()
        return jsonify(ok=True, id=prev["id"], token=prev["token"], question=question, stage=stage,
                       number=len(transcript) + 1, total=interviewer.TOTAL, warnings=prev["warnings"])

    r = data.get("role") or {}
    as_list = lambda v: [clean(x, 160) for x in v[:12]] if isinstance(v, list) else []
    role = {"title": app_row["role_title"], "dept": clean(r.get("dept"), 60), "about": clean(r.get("about"), 400),
            "skills": as_list(r.get("skills")), "tasks": as_list(r.get("tasks")), "reqs": as_list(r.get("reqs"))}
    try:
        question, stage = interviewer.next_question(app_row["name"], role, [])
    except interviewer.InterviewerError as e:
        return jsonify(ok=False, error=str(e)), 503

    token = secrets.token_urlsafe(24)
    cur = db().execute(
        """INSERT INTO interviews (token, app_id, ref, name, email, role_title, role_json, started_at,
           pending_question, pending_stage) VALUES (?,?,?,?,?,?,?,?,?,?)""",
        (token, app_row["id"], app_row["ref"], app_row["name"], app_row["email"], app_row["role_title"],
         json.dumps(role), now(), question, stage))
    db().commit()
    return jsonify(ok=True, id=cur.lastrowid, token=token, question=question, stage=stage,
                   number=1, total=interviewer.TOTAL)


@app.post("/api/interview/answer")
def iv_answer():
    data = request.get_json(silent=True) or {}
    row = _iv_load(data)
    if row["status"] != "In progress" or not row["pending_question"]:
        return jsonify(ok=False, ended=True, error="This interview has ended."), 409
    transcript = json.loads(row["transcript"])
    transcript.append({"stage": row["pending_stage"], "question": row["pending_question"],
                       "answer": clean(data.get("answer"), 6000),
                       "seconds": max(0, min(int(data.get("seconds") or 0), 3600))})
    db().execute("UPDATE interviews SET transcript=? WHERE id=?", (json.dumps(transcript), row["id"]))
    db().commit()

    if len(transcript) >= interviewer.TOTAL:
        _iv_finish(db().execute("SELECT * FROM interviews WHERE id=?", (row["id"],)).fetchone(), "Completed")
        return jsonify(ok=True, done=True)
    try:
        question, stage = interviewer.next_question(row["name"], json.loads(row["role_json"]), transcript)
    except interviewer.InterviewerError as e:
        # Keep the answer; let the candidate retry fetching the next question.
        db().execute("UPDATE interviews SET pending_question=NULL WHERE id=?", (row["id"],))
        db().commit()
        return jsonify(ok=False, retry=True, error=str(e)), 503
    db().execute("UPDATE interviews SET pending_question=?, pending_stage=? WHERE id=?", (question, stage, row["id"]))
    db().commit()
    return jsonify(ok=True, question=question, stage=stage, number=len(transcript) + 1, total=interviewer.TOTAL)


@app.post("/api/interview/next")
def iv_next():
    """Retry asking the next question after a temporary AI error."""
    data = request.get_json(silent=True) or {}
    row = _iv_load(data)
    if row["status"] != "In progress":
        return jsonify(ok=False, ended=True, error="This interview has ended."), 409
    transcript = json.loads(row["transcript"])
    if row["pending_question"]:
        return jsonify(ok=True, question=row["pending_question"], stage=row["pending_stage"],
                       number=len(transcript) + 1, total=interviewer.TOTAL)
    try:
        question, stage = interviewer.next_question(row["name"], json.loads(row["role_json"]), transcript)
    except interviewer.InterviewerError as e:
        return jsonify(ok=False, retry=True, error=str(e)), 503
    db().execute("UPDATE interviews SET pending_question=?, pending_stage=? WHERE id=?", (question, stage, row["id"]))
    db().commit()
    return jsonify(ok=True, question=question, stage=stage, number=len(transcript) + 1, total=interviewer.TOTAL)


@app.post("/api/interview/flag")
def iv_flag():
    data = request.get_json(silent=True) or {}
    row = _iv_load(data)
    if row["status"] != "In progress":
        return jsonify(ok=False, ended=True), 409
    kind = clean(data.get("type"), 40)
    flags = json.loads(row["flags"])
    flags.append({"at": now(), "type": kind, "detail": clean(data.get("detail"), 200)})
    warned = kind in SERIOUS_FLAGS and row["warnings"] < WARNINGS_SHOWN
    warnings = row["warnings"] + (1 if warned else 0)
    db().execute("UPDATE interviews SET flags=?, warnings=? WHERE id=?", (json.dumps(flags[-200:]), warnings, row["id"]))
    db().commit()
    # Every event is logged for the hiring team; the candidate is only warned twice and never removed.
    return jsonify(ok=True, warnings=warnings, warned=warned, ended=False)


@app.get("/api/interview/voice")
def iv_voice():
    """Maya reading the current question aloud (streamed MP3)."""
    row = _iv_load({"id": request.args.get("id"), "token": request.args.get("token")})
    if row["status"] != "In progress" or not row["pending_question"] or not voice.available():
        return jsonify(ok=False), 503
    return Response(voice.stream(row["pending_question"]), mimetype="audio/mpeg",
                    headers={"Cache-Control": "no-store"})


@app.post("/api/interview/audio")
def iv_audio():
    """Recording of one spoken answer (sent just before the answer text)."""
    row = _iv_load({"id": request.args.get("id"), "token": request.args.get("token")})
    if row["status"] != "In progress":
        return jsonify(ok=False), 409
    try:
        n = int(request.args.get("n", 0))
    except ValueError:
        return jsonify(ok=False), 400
    raw = request.get_data(cache=False)
    if not 1 <= n <= interviewer.TOTAL or not raw or len(raw) > 8_000_000:
        return jsonify(ok=False), 400
    ext = "ogg" if "ogg" in (request.content_type or "") else "webm"
    folder = os.path.join(SNAPS, str(row["id"]))
    os.makedirs(folder, exist_ok=True)
    with open(os.path.join(folder, f"answer_{n:02d}.{ext}"), "wb") as f:
        f.write(raw)
    return jsonify(ok=True)


@app.post("/api/interview/snap")
def iv_snap():
    data = request.get_json(silent=True) or {}
    row = _iv_load(data)
    if row["status"] != "In progress" or row["snaps"] >= MAX_SNAPS:
        return jsonify(ok=False), 409
    img = str(data.get("image", ""))
    if not img.startswith("data:image/jpeg;base64,") or len(img) > 400_000:
        return jsonify(ok=False), 400
    try:
        raw = base64.b64decode(img.split(",", 1)[1], validate=True)
    except ValueError:
        return jsonify(ok=False), 400
    folder = os.path.join(SNAPS, str(row["id"]))
    os.makedirs(folder, exist_ok=True)
    n = row["snaps"] + 1
    label = re.sub(r"[^a-z_]", "", clean(data.get("label"), 30).lower()) or "check"
    with open(os.path.join(folder, f"{n:03d}_{label}.jpg"), "wb") as f:
        f.write(raw)
    db().execute("UPDATE interviews SET snaps=? WHERE id=?", (n, row["id"]))
    db().commit()
    return jsonify(ok=True)


@app.post("/api/interview/end")
def iv_end():
    """The candidate's page ended the interview (rule broken, or they left)."""
    data = request.get_json(silent=True) or {}
    row = _iv_load(data)
    if row["status"] == "In progress":
        _iv_finish(row, "Terminated", clean(data.get("reason"), 200) or "Ended by the interview page")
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
    return jsonify(ok=True, statuses=STATUSES, storage=APPS.kind, items=APPS.all())


@app.patch("/admin/api/applications/<app_id>")
@admin_required
def admin_update_application(app_id):
    data = request.get_json(silent=True) or {}
    fields = {}
    if "status" in data:
        if data["status"] not in STATUSES:
            return jsonify(ok=False, error="Invalid status"), 400
        fields["status"] = data["status"]
    if "notes" in data:
        fields["notes"] = clean(data["notes"], 4000)
    if not fields:
        return jsonify(ok=False, error="Nothing to update"), 400
    if not APPS.update(app_id, fields):
        abort(404)
    return jsonify(ok=True)


@app.delete("/admin/api/applications/<app_id>")
@admin_required
def admin_delete_application(app_id):
    if not APPS.delete(app_id):
        abort(404)
    return jsonify(ok=True)


@app.get("/admin/resume/<app_id>")
def admin_resume(app_id):
    if not session.get("admin"):
        abort(401)
    found = APPS.resume(app_id)
    if not found:
        abort(404)
    data, name = found
    inline = request.args.get("view") == "1" and name.lower().endswith(".pdf")
    return send_file(io.BytesIO(data), as_attachment=not inline, download_name=name,
                     mimetype="application/pdf" if name.lower().endswith(".pdf") else None)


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


@app.get("/admin/try-interview")
def admin_try_interview():
    """Create a test application and open its interview, so the team can try the flow."""
    if not session.get("admin"):
        abort(401)
    from flask import redirect
    jobs = {"fe": "Frontend Developer"}
    role_id = clean(request.args.get("role"), 40) or "fe"
    invite = secrets.token_urlsafe(24)
    APPS.add({
        "ref": "ZL-" + secrets.token_hex(3).upper(), "invite_token": invite, "created_at": now(),
        "name": "Test Candidate", "email": "test@example.com", "role_id": role_id,
        "role_title": clean(request.args.get("title"), 160) or jobs.get(role_id, role_id),
        "why": "Test interview started from the admin panel.", "source": "Admin test",
        "resume_original": "test.txt",
    }, b"Test application created from the admin panel.", "test.txt", "text/plain")
    return redirect(f"/interview.html?t={invite}")


@app.get("/admin/email-preview")
def admin_email_preview():
    """What a candidate receives right after applying (sample data)."""
    if not session.get("admin"):
        abort(401)
    site = MAIL["site_url"] if MAIL else request.host_url
    _subject, _text, body = mailer.application_email("Priya", "Frontend Developer",
                                                     site.rstrip("/") + "/interview.html?t=sample")
    return Response(body, mimetype="text/html")


@app.get("/admin/export/applications.csv")
def admin_export():
    if not session.get("admin"):
        abort(401)
    rows = APPS.all()
    buf = io.StringIO()
    w = csv.writer(buf)
    cols = [c for c in store.APP_FIELDS if c != "ref"]
    w.writerow(cols)
    for r in rows:
        w.writerow([r.get(c, "") for c in cols])
    return Response("﻿" + buf.getvalue(), mimetype="text/csv",
                    headers={"Content-Disposition": "attachment; filename=applications.csv"})


@app.get("/admin/api/interviews")
@admin_required
def admin_interviews():
    rows = db().execute("""SELECT id, app_id, ref, name, email, role_title, started_at, ended_at, status,
                           end_reason, transcript, flags, warnings, snaps, evaluation, score, recommendation
                           FROM interviews ORDER BY id DESC""").fetchall()
    items = []
    for r in rows:
        d = dict(r)
        d["transcript"] = json.loads(d["transcript"])
        d["flags"] = json.loads(d["flags"])
        d["evaluation"] = json.loads(d["evaluation"]) if d["evaluation"] else None
        folder = os.path.join(SNAPS, str(r["id"]))
        files = sorted(os.listdir(folder)) if os.path.isdir(folder) else []
        d["snapFiles"] = [f for f in files if f.endswith(".jpg")]
        d["audioFiles"] = [f for f in files if f.startswith("answer_")]
        items.append(d)
    return jsonify(ok=True, items=items)


@app.delete("/admin/api/interviews/<int:iid>")
@admin_required
def admin_delete_interview(iid):
    """Delete an interview (lets the candidate take it again)."""
    db().execute("DELETE FROM interviews WHERE id=?", (iid,))
    db().commit()
    folder = os.path.join(SNAPS, str(iid))
    if os.path.isdir(folder):
        for name in os.listdir(folder):
            os.remove(os.path.join(folder, name))
        os.rmdir(folder)
    return jsonify(ok=True)


@app.get("/admin/audio/<int:iid>/<name>")
def admin_audio(iid, name):
    if not session.get("admin"):
        abort(401)
    if not re.fullmatch(r"answer_\d{2}\.(webm|ogg)", name):
        abort(404)
    return send_from_directory(os.path.join(SNAPS, str(iid)), name)


@app.get("/admin/snap/<int:iid>/<name>")
def admin_snap(iid, name):
    if not session.get("admin"):
        abort(401)
    if not re.fullmatch(r"\d{3}_[a-z_]+\.jpg", name):
        abort(404)
    return send_from_directory(os.path.join(SNAPS, str(iid)), name)


# ---------------------------------------------------------------- static site
PUBLIC_EXT = {".html", ".css", ".js", ".png", ".jpg", ".jpeg", ".svg", ".ico", ".webp"}


@app.after_request
def no_stale_pages(resp):
    # Always re-check pages, scripts and styles so visitors never see an old version.
    if request.path == "/" or request.path.endswith((".html", ".js", ".css")):
        resp.headers["Cache-Control"] = "no-cache"
    return resp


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
    print(f"  Password: {ADMIN_PASSWORD}   (saved in data/admin_password.txt)")
    print(f"  Applications stored in: {APPS.kind}")
    print("  Interviewer AI: " + (f"Gemini ({interviewer.MODEL})" if interviewer.ai_enabled() else "off, basic questions (add data/gemini_key.txt)"))
    print("  Application emails: " + ("on, from " + MAIL["from_email"] if MAIL else "off (add data/mail.json to turn on)"))
    print("  Interview: opens from each candidate's link (try it from the admin panel)")
    print()
    app.run(host="127.0.0.1", port=5000, debug=False, threaded=True)
