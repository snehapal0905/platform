// Careers page: filters, job details and application form. Roles live in jobs.js.
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---- Icons ----
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const DEPT_ICONS = {
  "Engineering": '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
  "Data & AI": '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  "Cloud & Security": '<path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5a4.2 4.2 0 0 1-.5 8.5z"/>',
  "Design": '<path d="M12 19l7-7 3 3-7 7zM18 13l-1.5-7.5L2 2l3.5 14.5L13 18zM2 2l7.6 7.6"/><circle cx="11" cy="11" r="2"/>',
  "Business & Commerce": '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  "Marketing": '<path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1zM17 9a4 4 0 0 1 0 6"/>'
};
const deptIcon = d => svg(DEPT_ICONS[d] || '<circle cx="12" cy="12" r="8"/>');
const IC = {
  exp: svg('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'),
  time: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  pin: svg('<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>'),
  hour: svg('<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>'),
  users: svg('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 4.5a3.2 3.2 0 0 1 0 6.4M18 14.8c1.9.7 3 2.6 3 5.2"/>')
};

// ---- Derived job info ----
const DAY = 864e5;
const today = new Date(); today.setHours(0, 0, 0, 0);
const isLive = j => j.closesIn >= 0;
const isRecent = j => j.posted <= 7;
const postedDate = j => new Date(today - j.posted * DAY).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const leftText = j => !isLive(j) ? "Closed" : j.closesIn === 0 ? "Closes today" : `${j.closesIn} day${j.closesIn === 1 ? "" : "s"} left`;
const stipendText = j => j.stipend[0] ? `₹${j.stipend[0]}K – ₹${j.stipend[1]}K / month` : `Up to ₹${j.stipend[1]}K / month`;
const placeText = j => j.workplace === "Work from Home" ? "Work from Home" : `${j.workplace} · ${j.location}`;

// ---- Filter model ----
const uniq = arr => [...new Set(arr)];
const depts = uniq(JOBS.map(j => j.dept));
const SECTIONS = [
  { key: "timing", label: "Timing", opts: ["Full Time", "Part Time", "Contract"], test: (j, v) => v.includes(j.timing) },
  { key: "experience", label: "Experience", opts: ["Fresher", "Up to 1 year"], test: (j, v) => v.includes(j.experience) },
  { key: "stipend", label: "Stipend", opts: ["Up to ₹5K", "Up to ₹10K", "₹18K – ₹25K"],
    test: (j, v) => v.some(x => x === "Up to ₹5K" ? j.stipend[1] <= 5 : x === "Up to ₹10K" ? j.stipend[1] <= 10 : j.stipend[1] >= 18) },
  { key: "roles", label: "Roles", opts: depts, search: true, test: (j, v) => v.includes(j.dept) },
  { key: "posted", label: "Date posted", single: true, opts: ["Past 24 hours", "Past week", "Past month"],
    test: (j, v) => j.posted <= { "Past 24 hours": 1, "Past week": 7, "Past month": 30 }[v[0]] },
  { key: "status", label: "Status", opts: ["Live", "Recent", "Closed"],
    test: (j, v) => v.some(x => x === "Live" ? isLive(j) : x === "Closed" ? !isLive(j) : isRecent(j)) },
  { key: "sort", label: "Sort by", single: true, required: true, opts: ["Newest first", "Closing soon", "Stipend: high to low", "Most openings"] }
];
const SEC = Object.fromEntries(SECTIONS.map(s => [s.key, s]));
const DEFAULTS = () => ({ timing: [], experience: [], stipend: [], roles: [], posted: [], status: ["Live"], sort: ["Newest first"] });
let state = DEFAULTS();
const q = $("#q");

function matches(j, st, skip) {
  const term = q.value.trim().toLowerCase();
  if (term && ![j.title, j.dept, j.location, ...j.skills].join(" ").toLowerCase().includes(term)) return false;
  return SECTIONS.every(s => !s.test || s.key === skip || !st[s.key].length || s.test(j, st[s.key]));
}
function filtered(st) {
  const list = JOBS.filter(j => matches(j, st));
  const by = st.sort[0];
  return list.sort((a, b) =>
    by === "Closing soon" ? (isLive(b) - isLive(a)) || a.closesIn - b.closesIn :
    by === "Stipend: high to low" ? b.stipend[1] - a.stipend[1] || b.stipend[0] - a.stipend[0] :
    by === "Most openings" ? b.openings - a.openings : a.posted - b.posted);
}
const activeCount = st => SECTIONS.filter(s => s.key !== "sort").reduce((n, s) => n + st[s.key].length, 0);

// ---- Category row (roles) ----
function renderChips() {
  if (!$("#chips")) return;
  $("#chips").innerHTML = `<button class="cat${state.roles.length ? "" : " is-on"}" data-dept="">All roles</button>` +
    depts.map(d => `<button class="cat${state.roles.includes(d) ? " is-on" : ""}" data-dept="${esc(d)}">${deptIcon(d)}${esc(d)}</button>`).join("");
}
$("#chips")?.addEventListener("click", e => {
  const b = e.target.closest(".cat");
  if (!b) return;
  state.roles = b.dataset.dept ? [b.dataset.dept] : [];
  render();
});

// ---- Active filter tags ----
function renderActive() {
  if (!$("#activeF")) return;
  const tags = [];
  SECTIONS.forEach(s => { if (s.key !== "sort") state[s.key].forEach(v => tags.push([s.key, v])); });
  $("#activeF").innerHTML = tags.map(([k, v]) =>
    `<button class="tag-x" data-k="${k}" data-v="${esc(v)}"><small>${esc(SEC[k].label)}:</small> ${esc(v)} <span aria-hidden="true">&times;</span></button>`).join("");
  const n = activeCount(state);
  $("#fCount").textContent = n || "";
  $("#fCount").hidden = !n;
  document.querySelectorAll(".fbtn[data-sec]").forEach(b => {
    const k = b.dataset.sec;
    b.classList.toggle("is-on", k !== "all" && k !== "sort" && state[k] && state[k].length > 0);
  });
  $("#sortLabel").textContent = state.sort[0];
}
$("#activeF")?.addEventListener("click", e => {
  const t = e.target.closest(".tag-x");
  if (!t) return;
  state[t.dataset.k] = state[t.dataset.k].filter(v => v !== t.dataset.v);
  render();
});

// ---- Job list ----
function render() {
  const list = filtered(state);
  renderChips(); renderActive();
  if ($("#count")) $("#count").innerHTML = `<strong>${list.length}</strong> role${list.length === 1 ? "" : "s"} found`;
  $("#empty").style.display = list.length ? "none" : "block";
  $("#jobs").innerHTML = list.map(j => {
    const live = isLive(j);
    const flag = !live ? "Applications closed"
      : j.posted <= 3 ? "Be the first to apply"
      : j.tag === "hot" ? "Trending" : j.closesIn <= 7 ? `Closing in ${j.closesIn} day${j.closesIn === 1 ? "" : "s"}` : "";
    return `
    <article class="job${live ? "" : " is-closed"}" tabindex="0" data-id="${j.id}" aria-label="${esc(j.title)}">
      <h3>${esc(j.title)}</h3>
      <p class="job__meta">Work from Home <i>&bull;</i> ${esc(j.timing)} <i>&bull;</i> <b>Posted</b> ${postedDate(j)}</p>
      <p class="job__sum">${esc(j.about)}</p>
      <p class="job__pay"><b>Stipend</b> ${stipendText(j)}</p>
      <div class="job__foot">
        <span class="job__flag">${flag}</span>
        <span class="job__see">See job</span>
      </div>
    </article>`;
  }).join("");
}
q.addEventListener("input", render);
$("#reset")?.addEventListener("click", () => { q.value = ""; state = DEFAULTS(); render(); });

// ---- All-filters panel ----
const fModal = $("#fModal");
let draft, curSec, roleSearch = "";
function openFilters(sec = "timing") {
  draft = JSON.parse(JSON.stringify(state));
  curSec = sec === "all" ? "timing" : sec;
  roleSearch = "";
  drawFilters();
  fModal.classList.add("open"); fModal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}
function closeFilters() {
  fModal.classList.remove("open"); fModal.setAttribute("aria-hidden", "true");
  if (!drawer.classList.contains("open")) document.body.style.overflow = "";
}
function drawFilters() {
  $("#fNav").innerHTML = SECTIONS.map(s => {
    const n = s.key === "sort" ? 0 : draft[s.key].length;
    return `<button type="button" class="${s.key === curSec ? "is-on" : ""}" data-sec="${s.key}">${esc(s.label)}${n ? `<b>${n}</b>` : ""}</button>`;
  }).join("");
  const s = SEC[curSec];
  const opts = s.opts.filter(o => !s.search || o.toLowerCase().includes(roleSearch.toLowerCase()));
  const count = o => s.test ? JOBS.filter(j => matches(j, { ...draft, [s.key]: [o] }, null)).length : null;
  $("#fPane").innerHTML = `
    <div class="fpane__head"><h4>${esc(s.label)}</h4>${s.required ? "" : `<button type="button" class="link" id="fClearSec">Clear</button>`}</div>
    ${s.search ? `<label class="fsearch">${svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>')}<input id="fRoleQ" placeholder="Search roles" value="${esc(roleSearch)}"></label>` : ""}
    <div class="fopts${s.single ? " fopts--single" : ""}">${opts.map(o => {
      const on = draft[s.key].includes(o), c = count(o);
      return `<button type="button" class="fopt${on ? " is-on" : ""}" data-v="${esc(o)}" aria-pressed="${on}"><i></i><span>${esc(o)}</span>${c !== null ? `<small>${c}</small>` : ""}</button>`;
    }).join("") || `<p class="muted">No matching roles.</p>`}</div>`;
  const n = filtered(draft).length;
  $("#fApply").textContent = `Show ${n} result${n === 1 ? "" : "s"}`;
  const rq = $("#fRoleQ");
  if (rq) { rq.addEventListener("input", () => { roleSearch = rq.value; drawFilters(); const r = $("#fRoleQ"); r.focus(); r.setSelectionRange(r.value.length, r.value.length); }); }
}
$("#fNav").addEventListener("click", e => {
  const b = e.target.closest("button[data-sec]");
  if (b) { curSec = b.dataset.sec; roleSearch = ""; drawFilters(); }
});
$("#fPane").addEventListener("click", e => {
  if (e.target.closest("#fClearSec")) { draft[curSec] = []; drawFilters(); return; }
  const o = e.target.closest(".fopt");
  if (!o) return;
  const s = SEC[curSec], v = o.dataset.v, cur = draft[curSec];
  if (s.single) draft[curSec] = cur[0] === v && !s.required ? [] : [v];
  else draft[curSec] = cur.includes(v) ? cur.filter(x => x !== v) : [...cur, v];
  drawFilters();
});
$("#fClearAll").addEventListener("click", () => { draft = DEFAULTS(); draft.status = []; drawFilters(); });
$("#fApply").addEventListener("click", () => { state = draft; closeFilters(); render(); });
document.querySelectorAll("[data-fclose]").forEach(b => b.addEventListener("click", closeFilters));
document.querySelectorAll(".fbtn[data-sec]").forEach(b => b.addEventListener("click", () => openFilters(b.dataset.sec)));
document.addEventListener("keydown", e => { if (e.key === "Escape" && fModal.classList.contains("open")) closeFilters(); });

// ---- Drawer ----
const drawer = $("#drawer"), bg = $("#drawerBg");
const aRole = $("#aRole");
aRole.innerHTML = `<option value="">Select position</option>` +
  JOBS.filter(isLive).map(j => `<option value="${j.id}">${esc(j.title)}</option>`).join("") +
  `<option value="general">General application</option>`;

// Joining: a quick choice, or a specific date
const joinWhen = $("#joinWhen"), joinDate = $("#joinDate");
joinDate.min = new Date().toISOString().split("T")[0];
function syncJoin() {
  const custom = joinWhen.value === "date";
  $("#joinDateField").hidden = !custom;
  joinDate.required = custom;
  $("#startDate").value = custom
    ? (joinDate.value ? new Date(joinDate.value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "")
    : joinWhen.value;
}
joinWhen.addEventListener("change", syncJoin);
joinDate.addEventListener("change", syncJoin);

function showPane(name) {
  drawer.classList.toggle("on-apply", name === "apply");
  document.querySelectorAll(".drawer__tabs button").forEach(b => b.classList.toggle("is-on", b.dataset.pane === name));
  document.querySelectorAll(".pane").forEach(p => p.classList.toggle("is-on", p.id === `pane-${name}`));
  drawer.scrollTop = 0;
}

function openJob(id, pane = "details") {
  const j = JOBS.find(x => x.id === id);
  if (j) {
    $("#dDept").textContent = j.dept;
    $("#dTitle").textContent = j.title;
    $("#dMeta").innerHTML = `${IC.pin}<span>Work from Home &middot; ${esc(j.timing)}</span>`;
    $("#dStatus").innerHTML = !isLive(j) ? `${IC.hour}Applications closed`
      : j.posted <= 3 ? `${IC.time}Be the first to apply` : `${IC.hour}${leftText(j)}`;
    const closeDate = new Date(today.getTime() + j.closesIn * DAY).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    const li = arr => arr.map(t => `<li>${esc(t)}</li>`).join("");
    const similar = [...JOBS.filter(x => x !== j && isLive(x) && x.dept === j.dept), ...JOBS.filter(x => x !== j && isLive(x) && x.dept !== j.dept)].slice(0, 3);
    $("#pane-details").innerHTML = `
      <h4 class="jd-h">Job Description</h4>
      <div class="jd-text">
        <p><strong>${esc(j.title)}</strong><br><strong>Work from Home</strong></p>
        <p>${esc(j.about)} You will join our ${esc(j.dept)} team, work on live projects and have a mentor who reviews your work every week.</p>
        <p><strong>What you'll do:</strong></p><ul>${li(j.tasks)}</ul>
        <p><strong>What we're looking for:</strong></p><ul>${li(j.reqs)}</ul>
        <p><strong>What you'll get:</strong></p><ul>${li(["Hands-on work on live projects", "Weekly 1:1 reviews with a mentor", "Flexible, fully remote working", "Certificate and recommendation for great work"])}</ul>
      </div>
      <h4 class="jd-h">Required Skills</h4>
      <div class="jd-skills">${j.skills.map(x => `<span>${esc(x)}</span>`).join("")}</div>
      <h4 class="jd-h">About Us</h4>
      <p class="jd-about">Zenithal Labs designs, builds and scales software for growing businesses. Our teams work across engineering, data, AI, cloud, design and business, and everyone who joins learns on real client projects with experienced people alongside them.</p>
      <div class="jd-apply">${isLive(j) ? `<button class="jd-btn" type="button" id="goApply">Apply now</button>` : `<p class="closed-note">Applications for this role are closed.</p>`}</div>
      <h4 class="jd-h">Job Info</h4>
      <dl class="jd-info">
        <div><dt>Job Identification</dt><dd>ZL-${JOBS.indexOf(j) + 101}</dd></div>
        <div><dt>Job Category</dt><dd>${esc(j.dept)}</dd></div>
        <div><dt>Posting Date</dt><dd>${postedDate(j)}</dd></div>
        <div><dt>${isLive(j) ? "Apply Before" : "Closed On"}</dt><dd>${closeDate}</dd></div>
        <div><dt>Job Schedule</dt><dd>${esc(j.timing)}</dd></div>
        <div><dt>Work Mode</dt><dd>Work from Home</dd></div>
        <div><dt>Experience</dt><dd>${esc(j.experience)}</dd></div>
        <div><dt>Stipend</dt><dd>${stipendText(j)}</dd></div>
        <div><dt>Openings</dt><dd>${j.openings}</dd></div>
      </dl>
      ${similar.length ? `<h4 class="jd-h">Similar Jobs</h4>
      <div class="jd-similar">${similar.map(x => `
        <button type="button" class="jd-sim" data-sim="${x.id}">
          <strong>${esc(x.title)}</strong>
          <span>Work from Home &bull; <b>Posted</b> ${postedDate(x)}</span>
          <em>${stipendText(x)}</em>
        </button>`).join("")}</div>` : ""}`;
    document.querySelectorAll("[data-sim]").forEach(b => b.addEventListener("click", () => openJob(b.dataset.sim)));
    $("#goApply")?.addEventListener("click", () => showPane("apply"));
    document.querySelector('.drawer__tabs [data-pane="details"]').style.display = "";
  } else {
    // General application
    $("#dDept").textContent = "General application";
    $("#dTitle").textContent = "Tell us about yourself";
    $("#dMeta").innerHTML = "";
    $("#dStatus").innerHTML = "";
    document.querySelector('.drawer__tabs [data-pane="details"]').style.display = "none";
    pane = "apply";
  }
  aRole.value = j ? j.id : "general";
  resetApply();
  showPane(pane);
  drawer.classList.add("open"); bg.classList.add("open");
  drawer.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  history.replaceState(null, "", `#role=${j ? j.id : "general"}`);
  setTimeout(() => $("#dClose").focus(), 300);
}

function closeJob() {
  drawer.classList.remove("open"); bg.classList.remove("open");
  drawer.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  history.replaceState(null, "", "#openings");
}

$("#jobs").addEventListener("click", e => {
  const apply = e.target.closest("[data-apply]");
  if (apply) { e.stopPropagation(); openJob(apply.dataset.apply, "apply"); return; }
  const card = e.target.closest(".job");
  if (card) openJob(card.dataset.id);
});
$("#jobs").addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.classList.contains("job")) openJob(e.target.dataset.id);
});
document.querySelectorAll('[data-open="general"]').forEach(b => b.addEventListener("click", () => openJob("general", "apply")));
document.querySelectorAll(".drawer__tabs button").forEach(b => b.addEventListener("click", () => showPane(b.dataset.pane)));
$("#backToJd").addEventListener("click", () => showPane("details"));
$("#dClose").addEventListener("click", closeJob);
drawer.addEventListener("click", e => { if (e.target === drawer) closeJob(); });
$("#dShare").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(location.href); $("#dShareMsg").textContent = "Link copied"; }
  catch { $("#dShareMsg").textContent = location.href; }
  setTimeout(() => { $("#dShareMsg").textContent = ""; }, 2200);
});
bg.addEventListener("click", closeJob);
document.addEventListener("keydown", e => { if (e.key === "Escape" && drawer.classList.contains("open")) closeJob(); });
$("#doneBtn").addEventListener("click", closeJob);

// ---- Resume upload ----
const resume = $("#resume"), dz = $("#dropzone"), fileName = $("#fileName");
const MAX = 5 * 1024 * 1024;
const OK_EXT = /\.(pdf|docx?|DOCX?|PDF)$/;
function checkFile() {
  const f = resume.files[0];
  dz.classList.remove("invalid");
  if (!f) { fileName.textContent = ""; return false; }
  if (!OK_EXT.test(f.name)) { fileName.textContent = "Please upload a PDF, DOC or DOCX file."; dz.classList.add("invalid"); return false; }
  if (f.size > MAX) { fileName.textContent = "File is larger than 5 MB."; dz.classList.add("invalid"); return false; }
  fileName.textContent = `📄 ${f.name} (${(f.size / 1024).toFixed(0)} KB)`;
  return true;
}
resume.addEventListener("change", checkFile);
["dragenter", "dragover"].forEach(ev => dz.addEventListener(ev, () => dz.classList.add("drag")));
["dragleave", "drop"].forEach(ev => dz.addEventListener(ev, () => dz.classList.remove("drag")));

// ---- Application submit (front-end only) ----
const form = $("#applyForm"), msg = $("#applyMsg");
function resetApply() {
  form.hidden = false; $("#success").hidden = true;
  msg.textContent = ""; msg.className = "form__msg";
  fileName.textContent = ""; dz.classList.remove("invalid");
}
form.addEventListener("submit", e => {
  e.preventDefault();
  msg.className = "form__msg";
  const fieldsOk = validateForm(form);
  const fileOk = checkFile();
  if (!resume.files[0]) { dz.classList.add("invalid"); fileName.textContent = "Please upload your resume."; }
  if (!fieldsOk || !fileOk) {
    msg.textContent = "Please complete all required fields and upload a valid resume.";
    msg.classList.add("err");
    form.querySelector(".invalid")?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  submitApplication();
});

async function submitApplication() {
  const btn = form.querySelector('button[type="submit"]');
  const fd = new FormData(form);
  const job = JOBS.find(j => j.id === aRole.value);
  fd.append("roleTitle", job ? job.title : "General application");

  btn.disabled = true;
  btn.textContent = "Submitting…";
  try {
    const res = await fetch("/api/apply", { method: "POST", body: fd });
    const out = await res.json().catch(() => ({}));
    if (!res.ok || !out.ok) throw new Error(out.error || "Something went wrong. Please try again.");
    $("#refId").textContent = "Ref: " + out.ref;
    $("#interviewLink").href = "interview.html?ref=" + encodeURIComponent(out.ref);
    form.reset(); syncJoin();
    form.hidden = true; $("#success").hidden = false;
    drawer.scrollTop = 0;
  } catch (err) {
    msg.textContent = location.protocol === "file:"
      ? "The site is opened as a file. Start the server (python server.py) and open http://localhost:5000/careers.html"
      : err.message;
    msg.classList.add("err");
  } finally {
    btn.disabled = false;
    btn.textContent = "Submit application";
  }
}

// ---- Init ----
render();
const m = location.hash.match(/role=([\w-]+)/);
if (m) openJob(m[1], "details");

// Early careers programme tabs
document.querySelectorAll("[data-track]").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll("[data-track]").forEach(x => { x.classList.toggle("is-on", x === b); x.setAttribute("aria-selected", x === b); });
  document.querySelectorAll("[data-panel]").forEach(p => (p.hidden = p.dataset.panel !== b.dataset.track));
}));
