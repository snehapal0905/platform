// Year in footer
document.getElementById("year").textContent = new Date().getFullYear();

// Sticky header shadow
const header = document.querySelector(".header");
const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 10);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

// Mobile nav
const nav = document.getElementById("nav");
const toggle = document.getElementById("navToggle");
toggle.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  toggle.setAttribute("aria-expanded", open);
});
nav.querySelectorAll("a").forEach(a =>
  a.addEventListener("click", () => {
    nav.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
  })
);

// Domain tabs
document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("is-active"));
    document.querySelectorAll(".domain-grid").forEach(p => p.classList.remove("is-active"));
    tab.classList.add("is-active");
    document.querySelector(`[data-panel="${tab.dataset.tab}"]`).classList.add("is-active");
  });
});

// Plan buttons preselect duration in the form
document.querySelectorAll("[data-plan]").forEach(btn => {
  btn.addEventListener("click", () => {
    const radio = document.querySelector(`input[name="duration"][value="${btn.dataset.plan}"]`);
    if (radio) radio.checked = true;
  });
});

// Certificate verification (demo: replace with a real API/database lookup)
const DEMO_CERTS = {
  "ZL-2026-04817": "Valid certificate: Full Stack Development, 3 Months (Professional)"
};
document.getElementById("verifyForm").addEventListener("submit", e => {
  e.preventDefault();
  const id = document.getElementById("certId").value.trim().toUpperCase();
  const out = document.getElementById("verifyResult");
  out.className = "verify__result";
  if (!id) {
    out.textContent = "Please enter a certificate ID.";
    out.classList.add("err");
  } else if (DEMO_CERTS[id]) {
    out.textContent = "✓ " + DEMO_CERTS[id];
    out.classList.add("ok");
  } else {
    out.textContent = "No certificate found with this ID. Please check the ID and try again.";
    out.classList.add("err");
  }
});

// Application form (front-end only: connect to a backend / Google Sheet / email service later)
const form = document.getElementById("applyForm");
const msg = document.getElementById("formMsg");
form.addEventListener("submit", e => {
  e.preventDefault();
  let ok = true;
  form.querySelectorAll("input[required], select[required]").forEach(el => {
    const bad = el.type === "checkbox" ? !el.checked : !el.checkValidity();
    if (el.type !== "radio") el.classList.toggle("invalid", bad);
    if (bad) ok = false;
  });
  msg.className = "form__msg";
  if (!ok) {
    msg.textContent = "Please fill in all fields correctly.";
    msg.classList.add("err");
    return;
  }
  const data = Object.fromEntries(new FormData(form));
  console.log("Application:", data);
  msg.textContent = `Thank you, ${data.name.split(" ")[0]}! We have received your application for ${data.domain} (${data.duration}). Check your email within 48 hours.`;
  msg.classList.add("ok");
  form.reset();
});
form.querySelectorAll("input, select").forEach(el =>
  el.addEventListener("input", () => el.classList.remove("invalid"))
);

// Reveal on scroll
const io = new IntersectionObserver(entries => {
  entries.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
  });
}, { threshold: .12 });
document.querySelectorAll(".section__head, .domain, .plan, .steps li, .why__item, .verify, .faq, .form")
  .forEach(el => { el.classList.add("reveal"); io.observe(el); });
