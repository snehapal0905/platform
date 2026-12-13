// =========================================================
// Zenithal Labs Interviewer: candidate side.
// Sign in -> rules & system check -> proctored interview -> done.
// Maya (the AI interviewer) speaks each question; answers are recorded and captioned.
// The questions come from the server; this file runs the room
// and the proctoring: camera, microphone, full screen, focus, screens.
// =========================================================
const $ = s => document.querySelector(s);
const ANSWER_SECONDS = 180;       // time per question
const SNAP_EVERY = 90e3;          // routine camera photo
const FLAG_COOLDOWN = 6e3;        // same rule can't warn twice within this window

const S = {
  invite: "", name: "", roleId: "", roleTitle: "", total: 8, maxWarnings: 3,
  id: null, token: null, stream: null, number: 0, question: "", stage: "intro",
  warnings: 0, live: false, busy: false, ended: false,
  timer: null, left: ANSWER_SECONDS, qStarted: 0, lastFlag: {}, intervals: [],
  phase: "", typing: false, recorder: null, chunks: [],
};

const show = id => ["#vSignin", "#vCheck", "#vRoom", "#vDone"].forEach(v => ($(v).hidden = v !== id));

async function post(url, body) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const out = await res.json().catch(() => ({}));
  return { status: res.status, ...out };
}
const auth = extra => ({ id: S.id, token: S.token, ...extra });

// ------------------------------------------------------------- 1. open the link
(async () => {
  S.invite = new URLSearchParams(location.search).get("t") || "";
  const fail = msg => { $("#linkTitle").textContent = "This link can't be used"; $("#linkText").textContent = msg; };
  if (!S.invite) return fail("Please open the interview from the link in your confirmation email.");
  const out = await post("/api/interview/verify", { invite: S.invite }).catch(() => ({ error: "Network error. Please refresh the page." }));
  if (!out.ok) return fail(out.error || "Something went wrong.");
  Object.assign(S, { name: out.name, roleId: out.roleId, roleTitle: out.roleTitle, total: out.total, maxWarnings: out.maxWarnings });
  $("#checkRole").textContent = S.roleTitle;
  $("#checkHello").textContent = `Hi ${S.name.split(" ")[0]}, before you begin`;
  $("#checkTotal").textContent = S.total;
  $("#ruleMax").textContent = S.maxWarnings;
  show("#vCheck");
  runChecks();
})();

// ------------------------------------------------------------- 2. system check
const sys = (k, state, text) => { const li = $(`#sysList [data-k="${k}"]`); li.className = state; li.querySelector("em").textContent = text; };
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const checks = { camera: false, mic: false, screen: false };

function updateStart() {
  const ready = checks.camera && checks.mic && checks.screen;
  $("#startBtn").disabled = !(ready && $("#agree").checked);
  $("#allowBtn").hidden = checks.camera && checks.mic;
}
$("#agree").addEventListener("change", updateStart);

async function runChecks() {
  // Browser: voice answers need speech recognition (Chrome / Edge). Typing always works.
  if (Recognition) sys("browser", "ok", "Supported");
  else sys("browser", "warn", "Voice answers unavailable, type instead");

  checkScreens();
  await getMedia();
}

function checkScreens() {
  if (window.screen.isExtended === true) { checks.screen = false; sys("screen", "bad", "Extra screen detected"); }
  else { checks.screen = true; sys("screen", "ok", "OK"); }
  updateStart();
}
if (window.screen.addEventListener) window.screen.addEventListener("change", () => {
  if (S.live) { if (window.screen.isExtended) flag("multi_screen", "A second screen was connected"); }
  else checkScreens();
});

async function getMedia() {
  $("#checkErr").textContent = "";
  try {
    S.stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: "user" }, audio: true });
  } catch (err) {
    const denied = err && (err.name === "NotAllowedError" || err.name === "SecurityError");
    sys("camera", "bad", denied ? "Blocked" : "Not found");
    sys("mic", "bad", denied ? "Blocked" : "Not found");
    $("#checkErr").textContent = denied
      ? "Camera and microphone access is required. Allow it in your browser's address bar, then press the button again."
      : "No camera or microphone was found. Connect one and try again.";
    updateStart();
    return;
  }
  const v = S.stream.getVideoTracks()[0], a = S.stream.getAudioTracks()[0];
  checks.camera = !!v && v.readyState === "live";
  checks.mic = !!a && a.readyState === "live";
  sys("camera", checks.camera ? "ok" : "bad", checks.camera ? "On" : "Not working");
  sys("mic", checks.mic ? "ok" : "bad", checks.mic ? "On, speak to test" : "Not working");
  $("#previewVideo").srcObject = S.stream;
  $("#camEmpty").hidden = true;
  micMeter(a);
  updateStart();
}
$("#allowBtn").addEventListener("click", getMedia);

function micMeter(track) {
  try {
    const ctx = new AudioContext();
    const an = ctx.createAnalyser(); an.fftSize = 512;
    ctx.createMediaStreamSource(new MediaStream([track])).connect(an);
    const buf = new Uint8Array(an.fftSize);
    const tick = () => {
      if (!$("#vCheck").hidden) {
        an.getByteTimeDomainData(buf);
        let peak = 0; for (const x of buf) peak = Math.max(peak, Math.abs(x - 128));
        $("#micMeter").value = Math.min(1, peak / 50);
        requestAnimationFrame(tick);
      } else ctx.close();
    };
    tick();
  } catch { /* meter is cosmetic */ }
}

// ------------------------------------------------------------- 3. start
$("#startBtn").addEventListener("click", async () => {
  $("#startBtn").disabled = true; $("#checkErr").textContent = "";
  try { await document.documentElement.requestFullscreen(); }
  catch { $("#checkErr").textContent = "Full screen is required. Allow full screen and press Start again."; updateStart(); return; }

  const job = (typeof JOBS !== "undefined" ? JOBS : []).find(j => j.id === S.roleId) || {};
  show("#vRoom");
  $("#liveBar").hidden = false;
  $("#barRole").textContent = S.roleTitle;
  $("#roomVideo").srcObject = S.stream;
  levelMeter(S.stream.getAudioTracks()[0]);
  phase("thinking");
  caption("Maya", "Joining the call…");

  const out = await post("/api/interview/start", {
    invite: S.invite,
    role: { dept: job.dept, about: job.about, skills: job.skills, tasks: job.tasks, reqs: job.reqs },
  }).catch(() => ({ error: "Network error. Please try again." }));

  if (!out.ok) {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    show("#vCheck"); $("#liveBar").hidden = true;
    $("#checkErr").textContent = out.error || "Could not start the interview.";
    updateStart();
    return;
  }
  S.id = out.id; S.token = out.token; S.live = true;
  if (out.warnings) { S.warnings = out.warnings; $("#warnCount").textContent = `${S.warnings} / ${S.maxWarnings}`; $("#warnCount").classList.add("hit"); }
  startProctoring();
  snap("start");
  askQuestion(out);
});

// ------------------------------------------------------------- the call
// Phases: speaking (Maya reads the question) -> listening (candidate answers, recorded) -> thinking.
function phase(p) {
  S.phase = p;
  $("#aiTile").classList.toggle("speaking", p === "speaking");
  $("#aiTile").classList.toggle("thinking", p === "thinking");
  $("#meTile").classList.toggle("speaking", p === "listening");
  $("#aiState").textContent = { speaking: "Speaking", listening: "Listening", thinking: "Thinking" }[p] || "";
  $("#recDot").hidden = p !== "listening";
  $("#phaseText").textContent = {
    speaking: "Maya is asking the question",
    listening: S.typing ? "Type your answer, then press Finish answer" : "Recording your answer. Press Finish answer when you're done",
    thinking: "Please wait",
  }[p];
  $("#submitBtn").disabled = p !== "listening";
  $("#repeatBtn").disabled = p !== "listening";
  $("#answer").disabled = p !== "listening";
}

function caption(who, text, interim = "") {
  $("#capWho").textContent = who;
  const el = $("#capText");
  el.textContent = text;
  if (interim) { const s = document.createElement("span"); s.className = "interim"; s.textContent = (text ? " " : "") + interim; el.appendChild(s); }
}

function askQuestion(q) {
  $("#roomErr").textContent = ""; $("#retryBtn").hidden = true;
  S.number = q.number; S.question = q.question; S.stage = q.stage;
  $("#qNum").textContent = `${q.number} / ${q.total}`;
  $("#answer").value = "";
  $("#qTime").textContent = "3:00"; $("#qTime").classList.remove("low");
  phase("speaking");
  caption("Maya", q.question);
  speak(q.question, startListening);
}

function startListening() {
  if (S.ended || S.phase !== "speaking") return;
  phase("listening");
  caption("You", "", S.typing ? "" : "Start speaking…");
  startRecording();
  if (!S.typing) startDictation();
  else $("#answer").focus();
  startTimer();
}

function startTimer() {
  clearInterval(S.timer);
  S.left = ANSWER_SECONDS; S.qStarted = Date.now();
  const draw = () => {
    const m = Math.floor(S.left / 60), s = String(S.left % 60).padStart(2, "0");
    $("#qTime").textContent = `${m}:${s}`;
    $("#qTime").classList.toggle("low", S.left <= 30);
  };
  draw();
  S.timer = setInterval(() => {
    S.left = Math.max(0, S.left - 1); draw();
    if (S.left === 0) { clearInterval(S.timer); submit(true); }
  }, 1000);
}

async function submit(timeUp = false) {
  if (S.busy || S.ended || S.phase !== "listening") return;
  const answer = $("#answer").value.trim();
  if (!answer && !timeUp) { $("#roomErr").textContent = "We didn't catch an answer yet. Speak, or press Type instead."; return; }
  S.busy = true;
  clearInterval(S.timer); stopDictation();
  const seconds = Math.round((Date.now() - S.qStarted) / 1000);
  phase("thinking");
  caption("You", answer || "(no answer)");
  const audio = await stopRecording();
  if (audio) await uploadAudio(S.number, audio);

  const out = await post("/api/interview/answer", auth({ answer, seconds }))
    .catch(() => ({ retry: true, error: "Network error." }));
  S.busy = false;
  if (out.done) return finish("complete");
  if (out.ended) return finish("ended", out.error);
  if (out.ok) return askQuestion(out);
  showRetry(out.error);
}

function showRetry(msg) {
  $("#roomErr").textContent = (msg || "Something went wrong.") + " Your answer was saved.";
  $("#retryBtn").hidden = false;
}
$("#retryBtn").addEventListener("click", async () => {
  $("#retryBtn").hidden = true; $("#roomErr").textContent = "";
  const out = await post("/api/interview/next", auth()).catch(() => ({ error: "Network error." }));
  if (out.ok) askQuestion(out);
  else if (out.ended) finish("ended", out.error);
  else showRetry(out.error);
});

$("#submitBtn").addEventListener("click", () => submit());
$("#answer").addEventListener("keydown", e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit(); });
$("#answer").addEventListener("input", () => { if (S.phase === "listening") caption("You", $("#answer").value); });
$("#repeatBtn").addEventListener("click", () => {
  if (S.phase !== "listening") return;
  stopDictation();
  caption("Maya", S.question);
  speak(S.question, () => { if (S.phase !== "listening") return; caption("You", $("#answer").value); if (!S.typing) startDictation(); });
});
$("#typeBtn").addEventListener("click", () => {
  S.typing = !S.typing;
  $("#answer").hidden = !S.typing;
  $("#typeBtn").textContent = S.typing ? "Speak instead" : "Type instead";
  if (S.phase !== "listening") return;
  phase("listening");
  if (S.typing) { stopDictation(); $("#answer").focus(); }
  else startDictation();
});

// ------------------------------------------------------------- Maya's voice
// Free neural voice from the server; the browser's own voice if that isn't available.
const player = new Audio();

function browserVoice() {
  const vs = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang));
  const female = /neerja|heera|swara|aria|jenny|zira|samantha|female|susan|hazel|libby|sonia/i;
  return vs.find(v => /en-IN/i.test(v.lang) && female.test(v.name)) || vs.find(v => female.test(v.name)) || vs[0];
}
if ("speechSynthesis" in window) speechSynthesis.getVoices();

async function speak(text, done) {
  let finished = false;
  const end = () => { if (!finished) { finished = true; clearTimeout(guard); done && done(); } };
  const guard = setTimeout(end, 5000 + text.split(/\s+/).length * 400);
  player.pause(); speechSynthesis.cancel();
  // streamed from the server: starts playing as soon as the first audio arrives
  player.src = `/api/interview/voice?id=${encodeURIComponent(S.id)}&token=${encodeURIComponent(S.token)}&q=${S.number}-${Date.now()}`;
  player.onended = end;
  player.onerror = () => fallbackVoice(text, end);
  try { await player.play(); } catch { fallbackVoice(text, end); }
}

function fallbackVoice(text, end) {
  if (!("speechSynthesis" in window)) return end();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const v = browserVoice(); if (v) u.voice = v;
  u.rate = 1.1;
  u.onend = end; u.onerror = end;
  speechSynthesis.speak(u);
}

// ------------------------------------------------------------- recording + live captions
function startRecording() {
  S.chunks = [];
  if (!window.MediaRecorder) return;
  try {
    const type = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg"].find(t => MediaRecorder.isTypeSupported(t)) || "";
    S.recorder = new MediaRecorder(new MediaStream(S.stream.getAudioTracks()), type ? { mimeType: type, audioBitsPerSecond: 32000 } : {});
    S.recorder.ondataavailable = e => { if (e.data && e.data.size) S.chunks.push(e.data); };
    S.recorder.start(1000);
  } catch { S.recorder = null; }
}
function stopRecording() {
  return new Promise(resolve => {
    const r = S.recorder; S.recorder = null;
    if (!r || r.state === "inactive") return resolve(null);
    r.onstop = () => resolve(S.chunks.length ? new Blob(S.chunks, { type: r.mimeType || "audio/webm" }) : null);
    try { r.stop(); } catch { resolve(null); }
  });
}
async function uploadAudio(number, blob) {
  if (blob.size > 8e6) return;
  await fetch(`/api/interview/audio?id=${encodeURIComponent(S.id)}&token=${encodeURIComponent(S.token)}&n=${number}`,
    { method: "POST", headers: { "Content-Type": blob.type || "audio/webm" }, body: blob }).catch(() => {});
}

let rec = null, recBase = "";
function startDictation() {
  if (!Recognition || rec) return;
  rec = new Recognition();
  rec.lang = "en-IN"; rec.continuous = true; rec.interimResults = true;
  recBase = $("#answer").value.replace(/\s*$/, "");
  rec.onresult = e => {
    let finalText = "", interim = "";
    for (let i = 0; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) finalText += t; else interim += t;
    }
    $("#answer").value = [recBase, finalText.trim()].filter(Boolean).join(" ");
    caption("You", $("#answer").value, interim.trim());
  };
  rec.onend = () => {
    if (rec && S.phase === "listening" && !S.typing) { recBase = $("#answer").value; try { rec.start(); } catch {} }
  };
  rec.onerror = e => { if (e.error === "not-allowed") { stopDictation(); $("#typeBtn").click(); } };
  try { rec.start(); } catch { rec = null; }
}
function stopDictation() {
  if (rec) { const r = rec; rec = null; try { r.stop(); } catch {} }
}
if (!Recognition) { S.typing = true; $("#answer").hidden = false; $("#typeBtn").hidden = true; }

function levelMeter(track) {
  try {
    const ctx = new AudioContext();
    const an = ctx.createAnalyser(); an.fftSize = 256;
    ctx.createMediaStreamSource(new MediaStream([track])).connect(an);
    const buf = new Uint8Array(an.fftSize), bars = [...document.querySelectorAll("#meLevel i")];
    const tick = () => {
      if (S.ended) return ctx.close();
      an.getByteTimeDomainData(buf);
      let peak = 0; for (const x of buf) peak = Math.max(peak, Math.abs(x - 128));
      const lvl = Math.min(1, peak / 45);
      bars.forEach((b, i) => (b.style.height = `${4 + lvl * (10 + i * 4) * (0.7 + Math.random() * 0.3)}px`));
      requestAnimationFrame(tick);
    };
    tick();
  } catch { /* cosmetic */ }
}

// ------------------------------------------------------------- proctoring
const RULES = {
  tab_hidden:      ["You switched away from the interview", "Switching tabs or minimising the browser is not allowed."],
  window_blur:     ["You left the interview window", "Clicking outside the interview or opening another window is not allowed."],
  fullscreen_exit: ["You exited full screen", "The interview must stay in full screen until you finish."],
  camera_off:      ["Your camera turned off", "Your camera must stay on for the whole interview."],
  camera_blocked:  ["Your camera is covered or too dark", "Make sure your face is clearly visible and well lit."],
  no_face:         ["We can't see your face", "Stay in front of the camera with your face visible."],
  multiple_faces:  ["More than one person detected", "You must be alone during the interview."],
  mic_off:         ["Your microphone turned off", "Your microphone must stay on for the whole interview."],
  multi_screen:    ["A second screen was detected", "Disconnect extra monitors. Only one screen is allowed."],
  paste:           ["Pasting is not allowed", "Answers must be written or spoken by you during the interview."],
  devtools:        ["That shortcut is not allowed", "Developer tools and page source are blocked during the interview."],
};

async function flag(type, detail = "") {
  if (!S.live || S.ended) return;
  const t = Date.now();
  if (t - (S.lastFlag[type] || 0) < FLAG_COOLDOWN) return;
  // tab switch also blurs the window: count it once
  if ((type === "window_blur" && t - (S.lastFlag.tab_hidden || 0) < 3000) || (type === "tab_hidden" && t - (S.lastFlag.window_blur || 0) < 3000)) return;
  S.lastFlag[type] = t;
  snap(type);
  const out = await post("/api/interview/flag", auth({ type, detail })).catch(() => null);
  if (!out) return;
  if (typeof out.warnings === "number") {
    S.warnings = out.warnings;
    $("#warnCount").textContent = `${S.warnings} / ${S.maxWarnings}`;
    $("#warnCount").classList.toggle("hit", S.warnings > 0);
  }
  if (out.warned) showWarning(type);
}

function showWarning(type) {
  const [title, text] = RULES[type] || ["Rule broken", ""];
  $("#warnStep").textContent = `Warning ${S.warnings} of ${S.maxWarnings}`;
  $("#warnTitle").textContent = title;
  $("#warnText").textContent = `${text} At ${S.maxWarnings} warnings the interview ends automatically.`;  // deterrent only
  $("#warn").hidden = false;
  $("#warnBtn").focus();
}
$("#warnBtn").addEventListener("click", async () => {
  if (!document.fullscreenElement) { try { await document.documentElement.requestFullscreen(); } catch { return; } }
  $("#warn").hidden = true;
});

function startProctoring() {
  // focus, tabs, full screen
  document.addEventListener("visibilitychange", () => { if (document.hidden) flag("tab_hidden", "Page hidden"); });
  window.addEventListener("blur", () => setTimeout(() => { if (!document.hasFocus() && !document.hidden) flag("window_blur", "Window lost focus"); }, 400));
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && S.live && !S.ended) flag("fullscreen_exit", "Left full screen"); });

  // copy / paste / right click / dev tools
  ["copy", "cut", "contextmenu", "drop", "dragstart"].forEach(ev => document.addEventListener(ev, e => e.preventDefault()));
  document.addEventListener("paste", e => { e.preventDefault(); flag("paste", "Tried to paste text"); });
  document.addEventListener("keydown", e => {
    const k = e.key.toLowerCase();
    if (k === "f12" || ((e.ctrlKey || e.metaKey) && e.shiftKey && ["i", "j", "c"].includes(k)) || ((e.ctrlKey || e.metaKey) && k === "u")) {
      e.preventDefault(); flag("devtools", `Pressed ${e.key}`);
    }
  });

  // leaving the page: ask first; reopening the link continues the interview
  window.addEventListener("beforeunload", e => { if (S.live && !S.ended) { e.preventDefault(); e.returnValue = ""; } });

  // camera and microphone tracks
  const v = S.stream.getVideoTracks()[0], a = S.stream.getAudioTracks()[0];
  v.addEventListener("ended", () => { camTag(false, "Camera off"); flag("camera_off", "Camera track ended"); });
  v.addEventListener("mute", () => setTimeout(() => { if (v.muted) { camTag(false, "Camera off"); flag("camera_off", "Camera muted"); } }, 3000));
  v.addEventListener("unmute", () => camTag(true));
  a.addEventListener("ended", () => flag("mic_off", "Microphone track ended"));

  // camera picture: covered / dark, and faces where the browser can detect them
  const probe = $("#probe").getContext("2d", { willReadFrequently: true });
  const video = $("#roomVideo");
  const detector = "FaceDetector" in window ? new window.FaceDetector({ fastMode: true, maxDetectedFaces: 3 }) : null;
  let darkCount = 0, noFaceSince = 0;
  S.intervals.push(setInterval(async () => {
    if (S.ended || video.readyState < 2) return;
    probe.drawImage(video, 0, 0, 64, 48);
    const d = probe.getImageData(0, 0, 64, 48).data;
    let sum = 0, sq = 0;
    for (let i = 0; i < d.length; i += 4) { const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; sum += y; sq += y * y; }
    const n = d.length / 4, mean = sum / n, sd = Math.sqrt(Math.max(0, sq / n - mean * mean));
    darkCount = mean < 18 || sd < 7 ? darkCount + 1 : 0;
    if (darkCount === 3) { camTag(false, "Camera blocked"); flag("camera_blocked", `Brightness ${mean.toFixed(0)}, contrast ${sd.toFixed(0)}`); }
    if (darkCount === 0) camTag(true);

    if (detector) {
      try {
        const faces = await detector.detect(video);
        if (faces.length > 1) flag("multiple_faces", `${faces.length} faces`);
        if (faces.length === 0) { noFaceSince ||= Date.now(); if (Date.now() - noFaceSince > 8000) { flag("no_face", "No face for 8 seconds"); noFaceSince = Date.now(); } }
        else noFaceSince = 0;
      } catch { /* detector not usable on this device */ }
    }
  }, 2000));

  S.intervals.push(setInterval(() => snap("check"), SNAP_EVERY));
}

function camTag(ok, text = "Camera on") {
  $("#camState").textContent = ok ? "Camera on" : text;
  $("#camState").classList.toggle("bad", !ok);
}

function snap(label) {
  const video = $("#roomVideo");
  if (!S.id || video.readyState < 2) return;
  const c = $("#snapCanvas"), ctx = c.getContext("2d");
  ctx.drawImage(video, 0, 0, c.width, c.height);
  post("/api/interview/snap", auth({ label, image: c.toDataURL("image/jpeg", 0.7) })).catch(() => {});
}

// ------------------------------------------------------------- 4. finish
function finish(kind, reason = "") {
  S.ended = true; S.live = false;
  clearInterval(S.timer); S.intervals.forEach(clearInterval);
  stopDictation(); speechSynthesis.cancel(); player.pause(); stopRecording();
  if (S.stream) S.stream.getTracks().forEach(t => t.stop());
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  $("#warn").hidden = true; $("#liveBar").hidden = true;
  const first = S.name.split(" ")[0];
  if (kind === "complete") {
    $("#doneTitle").textContent = "Interview complete";
    $("#doneText").textContent = `Thank you, ${first}. Your answers have been submitted to the hiring team for ${S.roleTitle}. We'll email you about the next steps within 1–3 working days.`;
  } else {
    $("#doneIc").textContent = "!"; $("#doneIc").classList.add("bad");
    $("#doneTitle").textContent = "Interview ended";
    $("#doneText").textContent = `${reason || "The interview was ended."} Your answers so far have been sent to the hiring team.`;
  }
  show("#vDone");
}
