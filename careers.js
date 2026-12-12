// =========================================================
// Careers page: job listings, filters, details + application
// To add / edit a role, change the JOBS list below.
// =========================================================

const JOBS = [
  {
    id: "fsd", title: "Full Stack Developer Intern", dept: "Engineering", icon: "</>",
    mode: "Remote", location: "Remote, India", durations: [1, 3, 6], openings: 6, tag: "hot",
    skills: ["React", "Node.js", "REST APIs", "MongoDB"],
    about: "Join a product team building web platforms. You will build features end to end, from UI to APIs and database.",
    tasks: ["Build responsive UI components in React", "Develop REST APIs with Node.js / Express", "Design database schemas and write queries", "Take part in code reviews and sprint demos"],
    reqs: ["Basic knowledge of JavaScript, HTML and CSS", "Familiarity with React or any frontend framework", "Understanding of Git", "Pursuing or completed a degree in CS/IT or related field"]
  },
  {
    id: "fe", title: "Frontend Developer Intern", dept: "Engineering", icon: "◧",
    mode: "Remote", location: "Remote, India", durations: [1, 3, 6], openings: 4, tag: "new",
    skills: ["HTML/CSS", "JavaScript", "React", "Tailwind"],
    about: "Turn designs into fast, accessible and pixel-perfect web interfaces.",
    tasks: ["Convert Figma designs into responsive pages", "Build reusable UI components", "Improve page speed and accessibility", "Fix UI bugs reported by QA"],
    reqs: ["Good knowledge of HTML, CSS and JavaScript", "Basic React knowledge is a plus", "Eye for design detail"]
  },
  {
    id: "be", title: "Backend Developer Intern (Java / Spring Boot)", dept: "Engineering", icon: "⚙",
    mode: "Hybrid", location: "Mumbai (Hybrid)", durations: [3, 6], openings: 3,
    skills: ["Java", "Spring Boot", "SQL", "Microservices"],
    about: "Work on secure, scalable backend services for enterprise applications.",
    tasks: ["Build APIs with Spring Boot", "Write SQL queries and optimise them", "Write unit and integration tests", "Document APIs with Swagger/OpenAPI"],
    reqs: ["Strong Java and OOP fundamentals", "Basic SQL knowledge", "Understanding of REST concepts"]
  },
  {
    id: "app", title: "Mobile App Developer Intern (Flutter)", dept: "Engineering", icon: "▣",
    mode: "Remote", location: "Remote, India", durations: [3, 6], openings: 3,
    skills: ["Flutter", "Dart", "Firebase", "REST APIs"],
    about: "Build cross-platform Android and iOS apps used by real users.",
    tasks: ["Develop app screens in Flutter", "Integrate APIs and Firebase services", "Handle state management", "Test on real devices and fix bugs"],
    reqs: ["Basic Flutter/Dart or Android knowledge", "Understanding of mobile UI patterns", "A sample app or project is a plus"]
  },
  {
    id: "ds", title: "Data Science Intern", dept: "Data & AI", icon: "◔",
    mode: "Remote", location: "Remote, India", durations: [1, 3, 6], openings: 5, tag: "hot",
    skills: ["Python", "Pandas", "SQL", "Scikit-learn"],
    about: "Analyse business data and build models that support real decisions.",
    tasks: ["Clean and explore datasets", "Build and evaluate ML models", "Create visual reports and insights", "Present findings to the project team"],
    reqs: ["Python and basic statistics", "Pandas / NumPy familiarity", "Basic SQL"]
  },
  {
    id: "ai", title: "AI / ML Engineer Intern (GenAI)", dept: "Data & AI", icon: "✦",
    mode: "Remote", location: "Remote, India", durations: [3, 6], openings: 3, tag: "new",
    skills: ["Python", "LLMs", "RAG", "LangChain"],
    about: "Build GenAI features such as document assistants, chatbots and AI agents.",
    tasks: ["Build RAG pipelines over documents", "Integrate LLM APIs into apps", "Evaluate prompts and model outputs", "Write clean, tested Python services"],
    reqs: ["Strong Python", "Basic ML / NLP knowledge", "Curiosity about LLMs and AI agents"]
  },
  {
    id: "da", title: "Data Analyst Intern (Power BI / Excel)", dept: "Data & AI", icon: "▤",
    mode: "Remote", location: "Remote, India", durations: [1, 3, 6], openings: 4,
    skills: ["Excel", "Power BI", "SQL", "Reporting"],
    about: "Build dashboards and reports that business teams use every day.",
    tasks: ["Build Power BI dashboards", "Write SQL to pull and shape data", "Automate Excel reports", "Track KPIs for stakeholders"],
    reqs: ["Good Excel skills (pivots, lookups)", "Basic SQL", "Open to all streams, including commerce"]
  },
  {
    id: "cloud", title: "Cloud & DevOps Intern", dept: "Cloud & Security", icon: "☁",
    mode: "Remote", location: "Remote, India", durations: [3, 6], openings: 2,
    skills: ["AWS", "Docker", "Linux", "CI/CD"],
    about: "Help deploy, automate and monitor applications in the cloud.",
    tasks: ["Containerise apps with Docker", "Set up CI/CD pipelines", "Manage cloud resources on AWS/Azure", "Set up monitoring and alerts"],
    reqs: ["Linux command-line basics", "Networking fundamentals", "Interest in cloud certifications"]
  },
  {
    id: "sec", title: "Cybersecurity Analyst Intern", dept: "Cloud & Security", icon: "⛨",
    mode: "Hybrid", location: "Mumbai (Hybrid)", durations: [3, 6], openings: 2,
    skills: ["Networking", "OWASP", "Burp Suite", "Linux"],
    about: "Support security assessments and help harden applications and systems.",
    tasks: ["Run vulnerability scans", "Test web apps against OWASP Top 10", "Document findings and fixes", "Review security configurations"],
    reqs: ["Networking and OS fundamentals", "Basic knowledge of web security", "CTF or lab experience is a plus"]
  },
  {
    id: "qa", title: "QA / Software Testing Intern", dept: "Cloud & Security", icon: "✓",
    mode: "Remote", location: "Remote, India", durations: [1, 3, 6], openings: 3,
    skills: ["Manual testing", "Selenium", "Postman", "Test cases"],
    about: "Make sure every release is stable, fast and bug-free.",
    tasks: ["Write and run test cases", "Automate tests with Selenium", "Test APIs with Postman", "Report and track bugs"],
    reqs: ["Understanding of the software development lifecycle", "Attention to detail", "Basic programming knowledge"]
  },
  {
    id: "uiux", title: "UI/UX Design Intern", dept: "Design", icon: "◐",
    mode: "Remote", location: "Remote, India", durations: [1, 3, 6], openings: 3, tag: "new",
    skills: ["Figma", "Wireframing", "Prototyping", "User research"],
    about: "Design clean, user-friendly interfaces for web and mobile products.",
    tasks: ["Create wireframes and high-fidelity designs", "Build interactive prototypes", "Run quick usability tests", "Maintain the design system"],
    reqs: ["Figma skills", "A portfolio (even college projects)", "Understanding of basic UX principles"]
  },
  {
    id: "ba", title: "Business Analyst Intern", dept: "Business & Commerce", icon: "◎",
    mode: "Hybrid", location: "Mumbai (Hybrid)", durations: [3, 6], openings: 3,
    skills: ["Requirements", "Excel", "Documentation", "Process mapping"],
    about: "Bridge business teams and engineers by turning needs into clear requirements.",
    tasks: ["Gather requirements from stakeholders", "Write user stories and process flows", "Support sprint planning", "Prepare reports and presentations"],
    reqs: ["Strong communication skills", "Good Excel and PowerPoint", "BBA, B.Com, MBA or engineering students welcome"]
  },
  {
    id: "fin", title: "Finance & Accounts Intern", dept: "Business & Commerce", icon: "↗",
    mode: "Hybrid", location: "Mumbai (Hybrid)", durations: [1, 3, 6], openings: 2,
    skills: ["Tally", "GST", "Excel", "Bookkeeping"],
    about: "Support the finance team with accounting, compliance and reporting.",
    tasks: ["Maintain books of accounts", "Help with GST and TDS workflows", "Reconcile accounts", "Prepare monthly MIS reports"],
    reqs: ["B.Com / M.Com / BBA / CA-inter students", "Basic accounting knowledge", "Good Excel skills"]
  },
  {
    id: "hr", title: "HR & Talent Acquisition Intern", dept: "Business & Commerce", icon: "☺",
    mode: "Remote", location: "Remote, India", durations: [1, 3, 6], openings: 2,
    skills: ["Recruitment", "Screening", "Communication", "HR ops"],
    about: "Help us find and onboard great people across teams.",
    tasks: ["Source and screen candidates", "Schedule and coordinate interviews", "Support onboarding", "Maintain HR records"],
    reqs: ["Strong communication", "MBA/BBA (HR) or any stream with interest in HR", "Organised and proactive"]
  },
  {
    id: "dm", title: "Digital Marketing Intern", dept: "Marketing", icon: "➚",
    mode: "Remote", location: "Remote, India", durations: [1, 3, 6], openings: 3,
    skills: ["SEO", "Social media", "Google Ads", "Analytics"],
    about: "Grow our brand online through content, SEO and campaigns.",
    tasks: ["Plan and schedule social posts", "Do keyword research and on-page SEO", "Support ad campaigns", "Track and report campaign results"],
    reqs: ["Interest in digital marketing", "Good written English", "Basic knowledge of social platforms"]
  },
  {
    id: "content", title: "Content Writer Intern (Tech)", dept: "Marketing", icon: "✎",
    mode: "Remote", location: "Remote, India", durations: [1, 3], openings: 2,
    skills: ["Writing", "Research", "SEO writing", "Editing"],
    about: "Write clear blogs, case write-ups and website content about technology.",
    tasks: ["Write blogs and articles", "Research tech topics", "Edit and proofread content", "Optimise content for SEO"],
    reqs: ["Excellent written English", "Interest in technology", "Writing samples are a plus"]
  }
];

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const durText = d => d.map(x => `${x} mo`).join(" / ");

// ---- Filters ----
const depts = [...new Set(JOBS.map(j => j.dept))];
const fDept = $("#fDept"), fDur = $("#fDur"), fMode = $("#fMode"), q = $("#q");
depts.forEach(d => fDept.insertAdjacentHTML("beforeend", `<option>${esc(d)}</option>`));
$("#chips").innerHTML = `<button class="chip is-on" data-dept="">All</button>` +
  depts.map(d => `<button class="chip" data-dept="${esc(d)}">${esc(d)}</button>`).join("");

$("#chips").addEventListener("click", e => {
  const b = e.target.closest(".chip");
  if (!b) return;
  fDept.value = b.dataset.dept;
  render();
});
[q, fDept, fDur, fMode].forEach(el => el.addEventListener("input", render));
$("#reset").addEventListener("click", () => { q.value = fDept.value = fDur.value = fMode.value = ""; render(); });

function render() {
  const term = q.value.trim().toLowerCase();
  const list = JOBS.filter(j =>
    (!fDept.value || j.dept === fDept.value) &&
    (!fDur.value || j.durations.includes(+fDur.value)) &&
    (!fMode.value || j.mode === fMode.value) &&
    (!term || [j.title, j.dept, ...j.skills].join(" ").toLowerCase().includes(term))
  );
  document.querySelectorAll("#chips .chip").forEach(c => c.classList.toggle("is-on", c.dataset.dept === fDept.value));
  $("#count").textContent = `${list.length} open role${list.length === 1 ? "" : "s"}`;
  $("#empty").style.display = list.length ? "none" : "block";
  $("#jobs").innerHTML = list.map(j => `
    <article class="job" tabindex="0" data-id="${j.id}" aria-label="${esc(j.title)}">
      <div class="job__ic">${esc(j.icon)}</div>
      <div>
        <h3>${esc(j.title)}</h3>
        <div class="job__meta"><span>▸ ${esc(j.dept)}</span><span>⌖ ${esc(j.location)}</span><span>◷ ${durText(j.durations)}</span><span>👥 ${j.openings} openings</span></div>
        <div class="job__tags">${j.skills.map(s => `<span>${esc(s)}</span>`).join("")}</div>
      </div>
      <div class="job__side">
        ${j.tag === "hot" ? `<span class="badge badge--hot">Hiring fast</span>` : j.tag === "new" ? `<span class="badge badge--new">New</span>` : ""}
        <button class="btn btn--primary btn--sm" data-apply="${j.id}">Apply</button>
      </div>
    </article>`).join("");
}

// ---- Drawer ----
const drawer = $("#drawer"), bg = $("#drawerBg");
const aRole = $("#aRole");
aRole.innerHTML = `<option value="">Select position</option>` +
  JOBS.map(j => `<option value="${j.id}">${esc(j.title)}</option>`).join("") +
  `<option value="general">General application</option>`;

// Earliest start date = today
$("#startDate").min = new Date().toISOString().split("T")[0];

function showPane(name) {
  document.querySelectorAll(".drawer__tabs button").forEach(b => b.classList.toggle("is-on", b.dataset.pane === name));
  document.querySelectorAll(".pane").forEach(p => p.classList.toggle("is-on", p.id === `pane-${name}`));
  $(".drawer__body").scrollTop = 0;
}

function openJob(id, pane = "details") {
  const j = JOBS.find(x => x.id === id);
  if (j) {
    $("#dDept").textContent = j.dept;
    $("#dTitle").textContent = j.title;
    $("#dMeta").innerHTML = `<span>⌖ ${esc(j.location)}</span><span>◷ ${durText(j.durations)}</span><span>👥 ${j.openings} openings</span>`;
    $("#pane-details").innerHTML = `
      <div class="facts">
        <div><small>Work mode</small><strong>${esc(j.mode)}</strong></div>
        <div><small>Duration</small><strong>${durText(j.durations)}</strong></div>
        <div><small>Openings</small><strong>${j.openings}</strong></div>
      </div>
      <h4>About the role</h4><p>${esc(j.about)}</p>
      <h4>What you'll do</h4><ul>${j.tasks.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      <h4>What we're looking for</h4><ul>${j.reqs.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      <h4>Skills</h4><div class="job__tags">${j.skills.map(s => `<span>${esc(s)}</span>`).join("")}</div>
      <h4>What you'll get</h4><ul><li>Work on live project tasks with a real team</li><li>Weekly 1:1 mentor reviews</li><li>Internship certificate on completion</li><li>Letter of recommendation for strong performers</li></ul>
      <button class="btn btn--primary btn--block" style="margin-top:1.6rem" type="button" id="goApply">Apply for this role</button>`;
    $("#goApply").addEventListener("click", () => showPane("apply"));
    document.querySelector('.drawer__tabs [data-pane="details"]').style.display = "";
  } else {
    // General application
    $("#dDept").textContent = "General application";
    $("#dTitle").textContent = "Tell us about yourself";
    $("#dMeta").innerHTML = "";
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
$("#dClose").addEventListener("click", closeJob);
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
    form.reset();
    form.hidden = true; $("#success").hidden = false;
    $(".drawer__body").scrollTop = 0;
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
