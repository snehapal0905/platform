// =========================================================
// Job openings (shared by the careers page and the interviewer)
// To add / edit a role, change the JOBS list below.
// posted = days since the role was posted; closesIn = days until
// applications close (negative = closed).
// stipend = [min, max] in ₹ thousands per month
// (min 0 shows as "Up to ₹maxK").
// =========================================================

const JOBS = [
  {
    id: "fsd", title: "Full Stack Developer", dept: "Engineering", icon: "</>",
    workplace: "Work from Home", location: "Remote", timing: "Full Time", experience: "No prior experience required",
    stipend: [18, 25], posted: 2, closesIn: 21, openings: 6, tag: "hot",
    skills: ["React", "Node.js", "REST APIs", "MongoDB"],
    about: "Join a product team building web platforms. You will build features end to end, from UI to APIs and database.",
    tasks: ["Build responsive UI components in React", "Develop REST APIs with Node.js / Express", "Design database schemas and write queries", "Take part in code reviews and sprint demos"],
    reqs: ["Basic knowledge of JavaScript, HTML and CSS", "Familiarity with React or any frontend framework", "Understanding of Git", "Pursuing or completed a degree in CS/IT or related field"]
  },
  {
    id: "fe", title: "Frontend Developer", dept: "Engineering", icon: "◧",
    workplace: "Work from Home", location: "Remote", timing: "Full Time", experience: "No prior experience required",
    stipend: [0, 10], posted: 5, closesIn: 18, openings: 4, tag: "new",
    skills: ["HTML/CSS", "JavaScript", "React", "Tailwind"],
    about: "Turn designs into fast, accessible and pixel-perfect web interfaces.",
    tasks: ["Convert Figma designs into responsive pages", "Build reusable UI components", "Improve page speed and accessibility", "Fix UI bugs reported by QA"],
    reqs: ["Good knowledge of HTML, CSS and JavaScript", "Basic React knowledge is a plus", "Eye for design detail"]
  },
  {
    id: "be", title: "Backend Developer (Java / Spring Boot)", dept: "Engineering", icon: "⚙",
    workplace: "Work from Home", location: "Remote", timing: "Full Time", experience: "No prior experience required",
    stipend: [18, 25], posted: 9, closesIn: 12, openings: 3,
    skills: ["Java", "Spring Boot", "SQL", "Microservices"],
    about: "Work on secure, scalable backend services for enterprise applications.",
    tasks: ["Build APIs with Spring Boot", "Write SQL queries and optimise them", "Write unit and integration tests", "Document APIs with Swagger/OpenAPI"],
    reqs: ["Strong Java and OOP fundamentals", "Basic SQL knowledge", "Understanding of REST concepts"]
  },
  {
    id: "app", title: "Mobile App Developer (Flutter)", dept: "Engineering", icon: "▣",
    workplace: "Work from Home", location: "Remote", timing: "Full Time", experience: "No prior experience required",
    stipend: [0, 10], posted: 14, closesIn: 6, openings: 3,
    skills: ["Flutter", "Dart", "Firebase", "REST APIs"],
    about: "Build cross-platform Android and iOS apps used by real users.",
    tasks: ["Develop app screens in Flutter", "Integrate APIs and Firebase services", "Handle state management", "Test on real devices and fix bugs"],
    reqs: ["Basic Flutter/Dart or Android knowledge", "Understanding of mobile UI patterns", "A sample app or project is a plus"]
  },
  {
    id: "ds", title: "Data Science", dept: "Data & AI", icon: "◔",
    workplace: "Work from Home", location: "Remote", timing: "Full Time", experience: "No prior experience required",
    stipend: [18, 25], posted: 3, closesIn: 25, openings: 5, tag: "hot",
    skills: ["Python", "Pandas", "SQL", "Scikit-learn"],
    about: "Analyse business data and build models that support real decisions.",
    tasks: ["Clean and explore datasets", "Build and evaluate ML models", "Create visual reports and insights", "Present findings to the project team"],
    reqs: ["Python and basic statistics", "Pandas / NumPy familiarity", "Basic SQL"]
  },
  {
    id: "ai", title: "AI / ML Engineer (GenAI)", dept: "Data & AI", icon: "✦",
    workplace: "Work from Home", location: "Remote", timing: "Full Time", experience: "No prior experience required",
    stipend: [18, 25], posted: 1, closesIn: 30, openings: 3, tag: "new",
    skills: ["Python", "LLMs", "RAG", "LangChain"],
    about: "Build GenAI features such as document assistants, chatbots and AI agents.",
    tasks: ["Build RAG pipelines over documents", "Integrate LLM APIs into apps", "Evaluate prompts and model outputs", "Write clean, tested Python services"],
    reqs: ["Strong Python", "Basic ML / NLP knowledge", "Curiosity about LLMs and AI agents"]
  },
  {
    id: "da", title: "Data Analyst (Power BI / Excel)", dept: "Data & AI", icon: "▤",
    workplace: "Work from Home", location: "Remote", timing: "Part Time", experience: "No prior experience required",
    stipend: [0, 8], posted: 11, closesIn: 9, openings: 4,
    skills: ["Excel", "Power BI", "SQL", "Reporting"],
    about: "Build dashboards and reports that business teams use every day.",
    tasks: ["Build Power BI dashboards", "Write SQL to pull and shape data", "Automate Excel reports", "Track KPIs for stakeholders"],
    reqs: ["Good Excel skills (pivots, lookups)", "Basic SQL", "Open to all streams, including commerce"]
  },
  {
    id: "cloud", title: "Cloud & DevOps", dept: "Cloud & Security", icon: "☁",
    workplace: "Work from Home", location: "Remote", timing: "Contract", experience: "No prior experience required",
    stipend: [18, 25], posted: 20, closesIn: 4, openings: 2,
    skills: ["AWS", "Docker", "Linux", "CI/CD"],
    about: "Help deploy, automate and monitor applications in the cloud.",
    tasks: ["Containerise apps with Docker", "Set up CI/CD pipelines", "Manage cloud resources on AWS/Azure", "Set up monitoring and alerts"],
    reqs: ["Linux command-line basics", "Networking fundamentals", "Interest in cloud certifications"]
  },
  {
    id: "sec", title: "Cybersecurity Analyst", dept: "Cloud & Security", icon: "⛨",
    workplace: "Work from Home", location: "Remote", timing: "Full Time", experience: "No prior experience required",
    stipend: [0, 10], posted: 35, closesIn: -3, openings: 2,
    skills: ["Networking", "OWASP", "Burp Suite", "Linux"],
    about: "Support security assessments and help harden applications and systems.",
    tasks: ["Run vulnerability scans", "Test web apps against OWASP Top 10", "Document findings and fixes", "Review security configurations"],
    reqs: ["Networking and OS fundamentals", "Basic knowledge of web security", "CTF or lab experience is a plus"]
  },
  {
    id: "qa", title: "QA / Software Testing", dept: "Cloud & Security", icon: "✓",
    workplace: "Work from Home", location: "Remote", timing: "Contract", experience: "No prior experience required",
    stipend: [0, 8], posted: 7, closesIn: 14, openings: 3,
    skills: ["Manual testing", "Selenium", "Postman", "Test cases"],
    about: "Make sure every release is stable, fast and bug-free.",
    tasks: ["Write and run test cases", "Automate tests with Selenium", "Test APIs with Postman", "Report and track bugs"],
    reqs: ["Understanding of the software development lifecycle", "Attention to detail", "Basic programming knowledge"]
  },
  {
    id: "uiux", title: "UI/UX Design", dept: "Design", icon: "◐",
    workplace: "Work from Home", location: "Remote", timing: "Part Time", experience: "No prior experience required",
    stipend: [0, 8], posted: 4, closesIn: 20, openings: 3, tag: "new",
    skills: ["Figma", "Wireframing", "Prototyping", "User research"],
    about: "Design clean, user-friendly interfaces for web and mobile products.",
    tasks: ["Create wireframes and high-fidelity designs", "Build interactive prototypes", "Run quick usability tests", "Maintain the design system"],
    reqs: ["Figma skills", "A portfolio of design work", "Understanding of basic UX principles"]
  },
  {
    id: "ba", title: "Business Analyst", dept: "Business & Commerce", icon: "◎",
    workplace: "Work from Home", location: "Remote", timing: "Full Time", experience: "No prior experience required",
    stipend: [0, 10], posted: 16, closesIn: 8, openings: 3,
    skills: ["Requirements", "Excel", "Documentation", "Process mapping"],
    about: "Bridge business teams and engineers by turning needs into clear requirements.",
    tasks: ["Gather requirements from stakeholders", "Write user stories and process flows", "Support sprint planning", "Prepare reports and presentations"],
    reqs: ["Strong communication skills", "Good Excel and PowerPoint", "BBA, B.Com, MBA or engineering background"]
  },
  {
    id: "fin", title: "Finance & Accounts", dept: "Business & Commerce", icon: "↗",
    workplace: "Work from Home", location: "Remote", timing: "Full Time", experience: "No prior experience required",
    stipend: [0, 8], posted: 40, closesIn: -5, openings: 2,
    skills: ["Tally", "GST", "Excel", "Bookkeeping"],
    about: "Support the finance team with accounting, compliance and reporting.",
    tasks: ["Maintain books of accounts", "Help with GST and TDS workflows", "Reconcile accounts", "Prepare monthly MIS reports"],
    reqs: ["B.Com / M.Com / BBA / CA-inter background", "Basic accounting knowledge", "Good Excel skills"]
  },
  {
    id: "hr", title: "HR & Talent Acquisition", dept: "Business & Commerce", icon: "☺",
    workplace: "Work from Home", location: "Remote", timing: "Part Time", experience: "No prior experience required",
    stipend: [0, 5], posted: 6, closesIn: 15, openings: 2,
    skills: ["Recruitment", "Screening", "Communication", "HR ops"],
    about: "Help us find and onboard great people across teams.",
    tasks: ["Source and screen candidates", "Schedule and coordinate interviews", "Support onboarding", "Maintain HR records"],
    reqs: ["Strong communication", "MBA/BBA (HR) or any stream with interest in HR", "Organised and proactive"]
  },
  {
    id: "dm", title: "Digital Marketing", dept: "Marketing", icon: "➚",
    workplace: "Work from Home", location: "Remote", timing: "Part Time", experience: "No prior experience required",
    stipend: [0, 5], posted: 12, closesIn: 10, openings: 3,
    skills: ["SEO", "Social media", "Google Ads", "Analytics"],
    about: "Grow our brand online through content, SEO and campaigns.",
    tasks: ["Plan and schedule social posts", "Do keyword research and on-page SEO", "Support ad campaigns", "Track and report campaign results"],
    reqs: ["Interest in digital marketing", "Good written English", "Basic knowledge of social platforms"]
  },
  {
    id: "content", title: "Content Writer (Tech)", dept: "Marketing", icon: "✎",
    workplace: "Work from Home", location: "Remote", timing: "Contract", experience: "No prior experience required",
    stipend: [0, 5], posted: 28, closesIn: -1, openings: 2,
    skills: ["Writing", "Research", "SEO writing", "Editing"],
    about: "Write clear blogs, case write-ups and website content about technology.",
    tasks: ["Write blogs and articles", "Research tech topics", "Edit and proofread content", "Optimise content for SEO"],
    reqs: ["Excellent written English", "Interest in technology", "Writing samples are a plus"]
  }
];
