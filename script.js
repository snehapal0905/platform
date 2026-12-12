// =========================================================
// Zenithal Labs: shared site behaviour (home + careers)
// =========================================================

// Loader
window.addEventListener("load", () => {
  setTimeout(() => document.getElementById("loader")?.classList.add("done"), 350);
});
// Safety: never keep the loader if load is slow (e.g. images)
setTimeout(() => document.getElementById("loader")?.classList.add("done"), 2500);

// Year
document.querySelectorAll(".year").forEach(el => (el.textContent = new Date().getFullYear()));

// Header on scroll + back-to-top
const header = document.getElementById("header");
const toTop = document.getElementById("toTop");
const onScroll = () => {
  const y = window.scrollY;
  header?.classList.toggle("is-scrolled", y > 40);
  toTop?.classList.toggle("show", y > 700);
};
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();
toTop?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

// Mobile nav
const nav = document.getElementById("nav");
const navToggle = document.getElementById("navToggle");
navToggle?.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  navToggle.classList.toggle("open", open);
  navToggle.setAttribute("aria-expanded", open);
});
nav?.querySelectorAll("a").forEach(a =>
  a.addEventListener("click", () => {
    nav.classList.remove("open");
    navToggle?.classList.remove("open");
    navToggle?.setAttribute("aria-expanded", "false");
  })
);
// Services dropdown opens on tap in mobile menu
document.querySelectorAll(".nav__drop > button").forEach(btn =>
  btn.addEventListener("click", () => btn.parentElement.classList.toggle("open"))
);

// Rotating words in hero
const rot = document.getElementById("rotator");
if (rot) {
  const words = [...rot.children];
  let i = 0;
  setInterval(() => {
    const cur = words[i];
    cur.classList.remove("is-on");
    cur.classList.add("is-out");
    setTimeout(() => cur.classList.remove("is-out"), 600);
    i = (i + 1) % words.length;
    words[i].classList.add("is-on");
  }, 2600);
}

// Infinite marquee: duplicate the track once
const mq = document.getElementById("marquee");
if (mq) mq.innerHTML += mq.innerHTML;

// Glow follows mouse on AI cards
document.querySelectorAll(".ai__card").forEach(card =>
  card.addEventListener("mousemove", e => {
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${e.clientX - r.left}px`);
    card.style.setProperty("--my", `${e.clientY - r.top}px`);
  })
);

// Count-up numbers
const countUp = el => {
  const end = +el.dataset.count;
  const suffix = el.dataset.suffix || "";
  const dur = 1400;
  const t0 = performance.now();
  const tick = t => {
    const p = Math.min((t - t0) / dur, 1);
    el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))) + suffix;
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

// Scroll reveal (with stagger for siblings)
const io = new IntersectionObserver(entries => {
  entries.forEach(en => {
    if (!en.isIntersecting) return;
    const el = en.target;
    const sibs = [...el.parentElement.children].filter(c => c.classList.contains("reveal"));
    const idx = Math.max(0, sibs.indexOf(el));
    el.style.transitionDelay = `${Math.min(idx, 6) * 80}ms`;
    el.classList.add("in");
    el.querySelectorAll?.("[data-count]").forEach(countUp);
    if (el.dataset.count) countUp(el);
    io.unobserve(el);
  });
}, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
document.querySelectorAll(".reveal, .reveal-l, .reveal-r").forEach(el => io.observe(el));

// Process connector line
const proc = document.getElementById("processLine");
if (proc) {
  new IntersectionObserver((en, obs) => {
    if (en[0].isIntersecting) { proc.classList.add("in"); obs.disconnect(); }
  }, { threshold: 0.4 }).observe(proc);
}

// Generic form validation helper (used by contact + careers)
window.validateForm = form => {
  let ok = true;
  form.querySelectorAll("input, select, textarea").forEach(el => {
    if (!el.willValidate) return;
    const bad = el.type === "checkbox" ? el.required && !el.checked : !el.checkValidity();
    if (el.type !== "checkbox" && el.type !== "file") el.classList.toggle("invalid", bad);
    if (bad) ok = false;
  });
  return ok;
};
document.addEventListener("input", e => e.target.classList?.remove("invalid"));

// Contact form (front-end only: connect to email/CRM backend later)
const contact = document.getElementById("contactForm");
contact?.addEventListener("submit", e => {
  e.preventDefault();
  const msg = contact.querySelector(".form__msg");
  msg.className = "form__msg";
  if (!validateForm(contact)) {
    msg.textContent = "Please fill in all required fields.";
    msg.classList.add("err");
    return;
  }
  const data = Object.fromEntries(new FormData(contact));
  const btn = contact.querySelector('button[type="submit"]');
  btn.disabled = true;
  fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })
    .then(r => r.json().then(o => ({ ok: r.ok && o.ok, error: o.error })))
    .then(out => {
      if (!out.ok) throw new Error(out.error || "Something went wrong. Please try again.");
      msg.textContent = `Thanks, ${data.name.trim().split(" ")[0]}! Our team will get back to you within one business day.`;
      msg.classList.add("ok");
      contact.reset();
    })
    .catch(err => {
      msg.textContent = location.protocol === "file:"
        ? "Start the server (python server.py) and open http://localhost:5000 to send messages."
        : err.message;
      msg.classList.add("err");
    })
    .finally(() => (btn.disabled = false));
});

// Service detail modal (home page)
const svcModal = document.getElementById("svcModal");
if (svcModal) {
  const $m = id => document.getElementById(id);
  let lastCard = null;
  const openSvc = card => {
    lastCard = card;
    $m("smNum").textContent = card.dataset.num;
    $m("smTitle").innerHTML = card.querySelector("h3").innerHTML;
    $m("smDesc").textContent = card.querySelector("p").textContent;
    $m("smTags").innerHTML = card.querySelector(".svc__tags").innerHTML;
    $m("smImg").src = card.dataset.img;
    svcModal.classList.add("open");
    svcModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    svcModal.querySelector(".svc-modal__close").focus();
  };
  const closeSvc = () => {
    svcModal.classList.remove("open");
    svcModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    lastCard?.focus({ preventScroll: true });
  };
  document.querySelectorAll(".svc").forEach(card => {
    card.addEventListener("click", () => openSvc(card));
    card.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openSvc(card); }
    });
  });
  svcModal.querySelectorAll("[data-close]").forEach(el => el.addEventListener("click", closeSvc));
  document.addEventListener("keydown", e => { if (e.key === "Escape" && svcModal.classList.contains("open")) closeSvc(); });
}
