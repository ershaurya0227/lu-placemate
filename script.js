"use strict";
/* LU PlaceMate - plain HTML/CSS/JS demo. Data lives in localStorage in this
   browser only. Passwords are plain text in the demo data: never use a real one.
   User input is only ever inserted with textContent / DOM nodes, never innerHTML. */

var STATE_KEY = "luPlaceMateStateV3";
var SESSION_KEY = "luPlaceMateSessionV2";
var THEME_KEY = "luPlaceMateTheme";

/* ---------- storage (wrapped, so file:// and private mode do not crash) ---------- */
function storageGet(key) { try { return window.localStorage.getItem(key); } catch (e) { return null; } }
function storageSet(key, value) { try { window.localStorage.setItem(key, value); return true; } catch (e) { return false; } }
function storageRemove(key) { try { window.localStorage.removeItem(key); } catch (e) { /* ignore */ } }

function datePlus(days) {
  var d = new Date(); d.setDate(d.getDate() + days);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function fmtDate(iso) {
  if (!iso) return "-";
  var d = new Date(iso + "T00:00:00");
  return isNaN(d) ? iso : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
function uid(prefix) { return prefix + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function clone(x) { return JSON.parse(JSON.stringify(x)); }

function seedState() {
  var jobs = clone(window.SEED_JOBS).map(function (j) {
    j.deadline = datePlus(j.deadlineOffset); delete j.deadlineOffset; return j;
  });
  var events = clone(window.SEED_EVENTS).map(function (e) {
    e.date = datePlus(e.dateOffset); delete e.dateOffset; return e;
  });
  return {
    users: clone(window.SEED_USERS),
    jobs: jobs,
    events: events,
    applications: [
      { id: "app-seed-1", jobId: "job-1", studentEmail: "aarav.sharma@placemate.demo", status: "Shortlisted", appliedOn: datePlus(-6), updatedOn: datePlus(-2) },
      { id: "app-seed-2", jobId: "job-1", studentEmail: "fatima.khan@placemate.demo", status: "Applied", appliedOn: datePlus(-5), updatedOn: datePlus(-5) },
      { id: "app-seed-3", jobId: "job-3", studentEmail: "ananya.verma@placemate.demo", status: "Interview", appliedOn: datePlus(-9), updatedOn: datePlus(-1) },
      { id: "app-seed-4", jobId: "job-2", studentEmail: "rohan.gupta@placemate.demo", status: "Offer", appliedOn: datePlus(-20), updatedOn: datePlus(-3) }
    ],
    notifications: [
      { id: "note-seed-1", email: "aarav.sharma@placemate.demo", text: "Sample update: you were shortlisted for Graduate Engineer Trainee at Gomti Systems.", date: datePlus(-2), read: false },
      { id: "note-seed-2", email: "ananya.verma@placemate.demo", text: "Sample update: interview stage for Management Trainee Sales at Nawab Retail Group.", date: datePlus(-1), read: false }
    ],
    eventRegistrations: []
  };
}

var state = loadState();
function loadState() {
  try {
    var raw = storageGet(STATE_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.jobs)) return parsed;
    }
  } catch (e) { /* fall through to seed */ }
  var seeded = seedState();
  storageSet(STATE_KEY, JSON.stringify(seeded));
  return seeded;
}
function saveState() {
  if (!storageSet(STATE_KEY, JSON.stringify(state))) {
    toast("Could not save in this browser. Data may not survive a refresh.");
  }
}
function resetDemoData() {
  state = seedState();
  saveState();
  storageRemove(SESSION_KEY);
  renderAuthNav();
  toast("Demo data reset. Seed accounts and sample drives restored.");
  location.hash = "#home";
  route();
}

/* ---------- session and theme ---------- */
function currentUser() {
  var email = storageGet(SESSION_KEY);
  if (!email) return null;
  return state.users.find(function (u) { return u.email === email; }) || null;
}
function setSession(email) {
  if (email) storageSet(SESSION_KEY, email); else storageRemove(SESSION_KEY);
  renderAuthNav();
}
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  var btn = document.getElementById("themeBtn");
  if (btn) btn.textContent = theme === "dark" ? "Light theme" : "Dark theme";
}

/* ---------- small DOM helpers (textContent only) ---------- */
function el(tag, className, text) {
  var node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}
function link(href, text, className) {
  var a = el("a", className || "", text); a.href = href; return a;
}
function button(text, className, onClick) {
  var b = el("button", className || "btn", text); b.type = "button";
  if (onClick) b.addEventListener("click", onClick);
  return b;
}
function badge(text) {
  var kind = "";
  if (["Approved", "Offer", "Open", "Verified", "Shortlisted"].indexOf(text) >= 0) kind = " badge-ok";
  else if (["Pending", "Interview", "Scheduled", "Shortlist", "Applied"].indexOf(text) >= 0) kind = " badge-warn";
  else if (["Rejected", "Closed", "Withdrawn", "Not verified"].indexOf(text) >= 0) kind = " badge-bad";
  return el("span", "badge" + kind, text);
}
function emptyBox(text) { return el("p", "empty", text); }
function noteBox(text) { var n = el("div", "note"); n.appendChild(el("p", "", text)); return n; }
function pageHead(eyebrow, title, lead) {
  var wrap = el("div", "page-head");
  if (eyebrow) wrap.appendChild(el("p", "eyebrow", eyebrow));
  wrap.appendChild(el("h1", "", title));
  if (lead) wrap.appendChild(el("p", "lead", lead));
  return wrap;
}
/* Build a table from header labels and rows of nodes/strings. */
function makeTable(headers, rows, caption) {
  var wrap = el("div", "table-wrap");
  var table = el("table");
  if (caption) table.appendChild(el("caption", "", caption));
  var thead = el("thead"), hrow = el("tr");
  headers.forEach(function (h) { var th = el("th", "", h); th.scope = "col"; hrow.appendChild(th); });
  thead.appendChild(hrow); table.appendChild(thead);
  var tbody = el("tbody");
  rows.forEach(function (cells) {
    var tr = el("tr");
    cells.forEach(function (cell, i) {
      var td = el("td"); td.setAttribute("data-label", headers[i] || "");
      if (cell instanceof Node) td.appendChild(cell); else td.textContent = cell === null || cell === undefined ? "-" : String(cell);
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody); wrap.appendChild(table);
  return wrap;
}
function factList(pairs) {
  var ul = el("ul", "fact-list");
  pairs.forEach(function (pair) {
    var li = el("li");
    li.appendChild(el("span", "", pair[0]));
    var value = el("span");
    if (pair[1] instanceof Node) value.appendChild(pair[1]); else value.textContent = String(pair[1]);
    li.appendChild(value); ul.appendChild(li);
  });
  return ul;
}

/* ---------- toast and confirm dialog ---------- */
var toastTimer = null;
function toast(message) {
  var box = document.getElementById("toast");
  box.textContent = message; box.hidden = false;
  box.classList.remove("show"); void box.offsetWidth; box.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(function () { box.hidden = true; }, 4200);
}
function confirmAction(message) {
  return new Promise(function (resolve) {
    var dialog = document.getElementById("confirmDialog");
    document.getElementById("confirmText").textContent = message;
    var yes = document.getElementById("confirmYes");
    var no = document.getElementById("confirmNo");
    function done(value) {
      yes.removeEventListener("click", onYes); no.removeEventListener("click", onNo);
      if (dialog.open) dialog.close();
      resolve(value);
    }
    function onYes() { done(true); }
    function onNo() { done(false); }
    yes.addEventListener("click", onYes); no.addEventListener("click", onNo);
    if (typeof dialog.showModal === "function") dialog.showModal();
    else resolve(window.confirm(message));
  });
}

/* ---------- domain helpers ---------- */
function facultyOf(programme) {
  if (/^B\.Tech/.test(programme) || programme === "BCA" || programme === "MCA") return "Engineering and Technology";
  if (programme === "MBA" || programme === "BBA") return "Institute of Management Sciences";
  if (programme === "B.Com") return "Commerce";
  return "Other";
}
function jobById(id) { return state.jobs.find(function (j) { return j.id === id; }) || null; }
function userByEmail(email) { return state.users.find(function (u) { return u.email === email; }) || null; }
function notify(email, text) {
  state.notifications.unshift({ id: uid("note"), email: email, text: text, date: datePlus(0), read: false });
}
function eligibility(user, job) {
  var reasons = [];
  if (!user) reasons.push("Log in as a student to apply.");
  else if (user.role !== "Student") reasons.push("Only student accounts can apply for drives.");
  else {
    if (!user.verified) reasons.push("Your profile is not verified yet. The placement officer verifies profiles before applications open.");
    if (job.programmes.indexOf(user.programme) < 0) reasons.push("This drive is for " + job.programmes.join(", ") + ". Your programme is " + user.programme + ".");
    if (user.cgpa === null || user.cgpa === undefined || user.cgpa === "") reasons.push("Add your CGPA to your profile before applying.");
    else if (Number(user.cgpa) < Number(job.minCgpa)) reasons.push("Minimum CGPA for this drive is " + job.minCgpa + ". Your CGPA is " + user.cgpa + ".");
  }
  if (job.status !== "Approved") reasons.push("This drive is not approved yet, so applications are not open.");
  if (!job.open) reasons.push("This drive is closed.");
  if (job.deadline < datePlus(0)) reasons.push("The deadline for this drive has passed.");
  return { ok: reasons.length === 0, reasons: reasons };
}
function myApplication(email, jobId) {
  return state.applications.find(function (a) { return a.studentEmail === email && a.jobId === jobId; }) || null;
}
function profileCompletion(user) {
  var checks = [user.name, user.roll && user.roll !== "-", user.programme, user.cgpa, user.skills, user.resumeName, user.verified];
  var done = checks.filter(Boolean).length;
  return Math.round((done / checks.length) * 100);
}

/* ---------- form helpers with inline validation ---------- */
function field(labelText, control, errorText) {
  var wrap = el("div", "field");
  var id = control.id || uid("field");
  control.id = id;
  var label = el("label", "", labelText); label.htmlFor = id;
  var error = el("p", "field-error", errorText || "Check this field.");
  error.id = id + "-error";
  control.setAttribute("aria-describedby", error.id);
  wrap.appendChild(label); wrap.appendChild(control); wrap.appendChild(error);
  return wrap;
}
function textInput(name, type, value, placeholder) {
  var input = el("input"); input.name = name; input.type = type || "text";
  if (value !== undefined && value !== null) input.value = value;
  if (placeholder) input.placeholder = placeholder;
  return input;
}
function selectInput(name, options, value) {
  var select = el("select"); select.name = name;
  options.forEach(function (opt) {
    var o = el("option", "", opt.label); o.value = opt.value;
    if (String(opt.value) === String(value)) o.selected = true;
    select.appendChild(o);
  });
  return select;
}
function markInvalid(control, invalid) {
  var wrap = control.closest ? control.closest(".field") : null;
  if (wrap) wrap.classList.toggle("invalid", !!invalid);
  control.setAttribute("aria-invalid", invalid ? "true" : "false");
  return !invalid;
}
function passwordField(labelText, name) {
  var input = textInput(name, "password", "", "At least 6 characters");
  input.autocomplete = name === "password" ? "current-password" : "new-password";
  var toggle = button("Show", "btn btn-ghost btn-small", function () {
    var show = input.type === "password";
    input.type = show ? "text" : "password";
    toggle.textContent = show ? "Hide" : "Show";
    toggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
  });
  toggle.setAttribute("aria-label", "Show password");
  var wrap = el("div", "password-wrap"); wrap.appendChild(input); wrap.appendChild(toggle);
  var outer = field(labelText, wrap, "Password must be at least 6 characters.");
  /* field() set the id on the wrapper; point the label at the input instead */
  var label = outer.querySelector("label");
  input.id = uid("password"); label.htmlFor = input.id;
  return { node: outer, input: input };
}

/* ---------- public views ---------- */
function daysLeft(iso) {
  return Math.max(0, Math.round((new Date(iso + "T00:00:00") - new Date(datePlus(0) + "T00:00:00")) / 86400000));
}
function openJobs() {
  return state.jobs.filter(function (j) { return j.status === "Approved" && j.open && j.deadline >= datePlus(0); })
    .sort(function (a, b) { return a.deadline < b.deadline ? -1 : 1; });
}

/* Editorial register: open drives as a ruled newspaper list.
   The programme/CGPA check marks which drives you can apply for. */
function flightSky(user) {
  var apps = state.applications.filter(function (a) { return a.studentEmail === user.email && jobById(a.jobId); });
  var wrap = el("section", "flight");
  wrap.appendChild(el("p", "eyebrow", "Your applications"));
  wrap.appendChild(el("h2", "", "Applications register"));
  if (!apps.length) {
    wrap.appendChild(emptyBox("No applications yet. Apply to a drive and it is entered in this register."));
    return wrap;
  }
  var ul = el("ul", "register-list");
  apps.forEach(function (app) {
    var job = jobById(app.jobId);
    var li = el("li", "register-row");
    var main = el("div", "register-main");
    var h3 = el("h3"); h3.appendChild(link("#job/" + job.id, job.role)); main.appendChild(h3);
    main.appendChild(el("p", "job-meta", job.company + ", " + job.location + ". " + job.packageLabel + "."));
    li.appendChild(main);
    li.appendChild(badge(app.status));
    ul.appendChild(li);
  });
  wrap.appendChild(ul);
  return wrap;
}

/* The moment of applying: a plain black editorial overlay, line-art kite. */
var finderChoice = null;
function svg(tag, attrs) {
  var node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
  return node;
}
function kiteShape() {
  var s = svg("svg", { viewBox: "0 0 60 84", "aria-hidden": "true", class: "kite-line" });
  s.appendChild(svg("path", { d: "M30 2L57 30L30 62L3 30Z M3 30Q30 10 57 30M30 2V62M30 62L21 76H39Z",
    fill: "none", stroke: "currentColor", "stroke-width": "1.6" }));
  return s;
}
function catchKite(job) {
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var stage = el("div", "catch"); stage.setAttribute("aria-hidden", "true");
  stage.appendChild(kiteShape());
  var words = el("p", "", "पकड़ लिया!"); words.lang = "hi";
  words.appendChild(el("span", "", "Application entered. " + job.role + " is in your register."));
  stage.appendChild(words);
  document.body.appendChild(stage);
  window.setTimeout(function () { stage.remove(); }, 2400);
}

function driveRegister() {
  var user = currentUser();
  var mine = user && user.role === "Student" ? user : null;
  if (!finderChoice || mine) finderChoice = {
    programme: mine ? mine.programme : (finderChoice ? finderChoice.programme : "B.Tech CSE"),
    cgpa: mine && mine.cgpa ? mine.cgpa : (finderChoice ? finderChoice.cgpa : 7.5) };
  var jobs = openJobs();
  var section = el("section", "register"); section.setAttribute("aria-label", "Open drives register");
  var head = el("div", "register-head");
  head.appendChild(el("p", "eyebrow", "The register"));
  head.appendChild(el("h2", "", "Open drives"));
  head.appendChild(el("p", "lead", "Every open drive, in closing-date order. Set your programme and CGPA and the register marks the ones you can apply for."));
  section.appendChild(head);

  var controls = el("div", "register-controls");
  var programme = selectInput("finderProgramme", window.PROGRAMMES.map(function (p) { return { value: p, label: p }; }), finderChoice.programme);
  var range = textInput("finderCgpa", "range");
  range.min = "5"; range.max = "10"; range.step = "0.1"; range.value = finderChoice.cgpa;
  var output = el("output", "cgpa-value");
  var cgpaBox = field("Your CGPA", range); cgpaBox.appendChild(output);
  var summary = el("p", "register-count"); summary.setAttribute("aria-live", "polite");
  controls.appendChild(field("Your programme", programme));
  controls.appendChild(cgpaBox);
  controls.appendChild(summary);
  section.appendChild(controls);

  var list = el("ul", "job-list register-drives");
  var rows = jobs.map(function (job) {
    var li = el("li", "job-row");
    var date = el("time", "job-date"); date.dateTime = job.deadline;
    var d = new Date(job.deadline + "T00:00:00");
    date.appendChild(el("strong", "", d.getDate()));
    date.appendChild(el("span", "", "last date, " + d.toLocaleDateString("en-IN", { month: "short" })));
    var body = el("div", "job-body");
    body.appendChild(el("p", "job-kicker", (window.CATEGORY_LABELS[job.category] || job.category) + (job.type === "Internship" ? " · Internship" : " · Job")));
    var h3 = el("h3"); h3.appendChild(link("#job/" + job.id, job.role)); body.appendChild(h3);
    body.appendChild(el("p", "job-company", job.company + ", " + job.location));
    body.appendChild(el("p", "job-meta", "For " + job.programmes.join(", ") + ". CGPA " + job.minCgpa + " or above."));
    var verdict = el("p", "eligibility"); body.appendChild(verdict);
    var pay = el("div", "job-pay");
    pay.appendChild(el("span", "pay-figure", job.packageLabel));
    var days = daysLeft(job.deadline);
    pay.appendChild(el("span", days <= 7 ? "closing-soon" : "days-left",
      days <= 7 ? "Closing soon — " + days + (days === 1 ? " day left" : " days left")
                : days + (days === 1 ? " day left" : " days left")));
    li.appendChild(date); li.appendChild(body); li.appendChild(pay);
    list.appendChild(li);
    return { job: job, node: li, verdict: verdict };
  });
  if (!rows.length) section.appendChild(emptyBox("No drives are open right now."));
  else section.appendChild(list);

  function update() {
    finderChoice = { programme: programme.value, cgpa: Number(range.value) };
    output.textContent = finderChoice.cgpa.toFixed(1);
    var yes = 0;
    rows.forEach(function (r) {
      var right = r.job.programmes.indexOf(programme.value) >= 0;
      var ok = right && finderChoice.cgpa >= r.job.minCgpa;
      if (ok) yes++;
      r.node.classList.toggle("ineligible", !ok);
      r.verdict.textContent = ok ? "You can apply."
        : right ? "Not yet — needs CGPA " + r.job.minCgpa + "."
        : "Not open to " + programme.value + ".";
      r.verdict.className = "eligibility " + (ok ? "can" : "cannot");
    });
    summary.textContent = "";
    summary.appendChild(el("strong", "", yes));
    summary.appendChild(el("span", "", "of " + rows.length + " drives are open to you"));
  }
  programme.addEventListener("change", update); range.addEventListener("input", update);
  update();
  return section;
}

function viewHome(main) {
  var jobs = openJobs();
  var hero = el("section", "hero frontpage");
  var edition = el("div", "edition-line");
  edition.appendChild(el("span", "edition-place", "Lucknow · Badshah Bagh and Jankipuram"));
  edition.appendChild(el("span", "edition-date", new Date().toLocaleDateString("en-IN",
    { weekday: "long", day: "numeric", month: "long", year: "numeric" })));
  edition.appendChild(el("span", "edition-count", jobs.length + " drives open"));
  hero.appendChild(edition);
  var hindi = el("p", "hindi", "लखनऊ विश्वविद्यालय के छात्रों के लिए"); hindi.lang = "hi";
  hero.appendChild(hindi);
  hero.appendChild(el("h1", "", "LU PlaceMate"));
  hero.appendChild(el("p", "deck",
    "Job drives, applications and placement records for students, the Central Placement Cell and recruiters, across both campuses."));
  var actions = el("div", "actions hero-actions");
  actions.appendChild(link("#jobs", "View open drives", "btn"));
  actions.appendChild(link("#how", "How applications work", "btn btn-ghost"));
  hero.appendChild(actions);
  main.appendChild(hero);
  main.appendChild(driveRegister());

  var figures = el("section", "figures"); figures.setAttribute("aria-label", "The university in numbers");
  [["1920", "Established, as successor to Canning College"],
   ["A++", "NAAC accreditation grade"],
   ["10 and 53", "Faculties and departments"],
   ["3,341", "Placements and internships recorded up to April 2024"]
  ].forEach(function (pair) {
    var cell = el("div", "figure"); cell.appendChild(el("strong", "", pair[0])); cell.appendChild(el("span", "", pair[1]));
    figures.appendChild(cell);
  });
  main.appendChild(figures);

  var section = el("section", "section");
  section.appendChild(el("p", "eyebrow", "Deadlines"));
  section.appendChild(el("h2", "", "Closing soonest"));
  section.appendChild(jobList(jobs.slice(0, 4), "No drives are open right now."));
  section.appendChild(el("p", "sample-label", "All drives and companies here are made up for this student project."));
  var more = el("div", "actions"); more.appendChild(link("#jobs", "See all drives", "btn btn-ghost"));
  section.appendChild(more);
  main.appendChild(section);
}

function jobList(jobs, emptyText) {
  if (!jobs.length) return emptyBox(emptyText || "No drives match. Try clearing the search or filters.");
  var ul = el("ul", "job-list");
  jobs.forEach(function (job) {
    var li = el("li", "job-row");
    var date = el("time", "job-date"); date.dateTime = job.deadline;
    var d = new Date(job.deadline + "T00:00:00");
    date.appendChild(el("strong", "", d.getDate()));
    date.appendChild(el("span", "", "last date, " + d.toLocaleDateString("en-IN", { month: "short" })));
    var body = el("div", "job-body");
    body.appendChild(el("p", "job-kicker", (window.CATEGORY_LABELS[job.category] || job.category) + (job.type === "Internship" ? " · Internship" : " · Job")));
    var h3 = el("h3"); h3.appendChild(link("#job/" + job.id, job.role)); body.appendChild(h3);
    body.appendChild(el("p", "job-company", job.company + ", " + job.location));
    body.appendChild(el("p", "job-meta", "For " + job.programmes.join(", ") + ". CGPA " + job.minCgpa + " or above."));
    var pay = el("div", "job-pay");
    pay.appendChild(el("span", "pay-figure", job.packageLabel));
    var days = daysLeft(job.deadline);
    pay.appendChild(el("span", days <= 7 ? "closing-soon" : "days-left",
      days <= 7 ? "Closing soon — " + days + (days === 1 ? " day left" : " days left")
                : days + (days === 1 ? " day left" : " days left")));
    li.appendChild(date); li.appendChild(body); li.appendChild(pay); ul.appendChild(li);
  });
  return ul;
}

function viewAbout(main) {
  main.appendChild(pageHead("About", "About the university and this project",
    "The University of Lucknow is a public state university in Lucknow, Uttar Pradesh. It grew out of Canning College and began teaching in July 1921. Its Central Placement Cell was set up in 2017."));
  var grid = el("div", "two-col");
  var facts = el("section", "panel");
  facts.appendChild(el("h2", "", "University facts"));
  facts.appendChild(factList([
    ["Motto", "Light and Learning"], ["Type", "Public state university"],
    ["Main campus", "Badshah Bagh, University Road"], ["Second campus", "Jankipuram"],
    ["Area", "About 219 acres (two campuses)"], ["Accreditation", "NAAC A++, UGC Category-I"],
    ["Institutes", "16"], ["Faculties and departments", "10 and 53"]
  ]));
  grid.appendChild(facts);
  var recruiters = el("section", "panel");
  recruiters.appendChild(el("h2", "", "Reported recruiters"));
  recruiters.appendChild(el("p", "", "Reported from past years. Check with the placement cell for the current list. Names are shown as text only; no company logos are used."));
  var tags = el("ul", "tag-list");
  ["TCS", "Wipro", "HCL", "ICICI Bank", "HDFC Bank", "Genpact", "Deloitte"].forEach(function (name) {
    tags.appendChild(el("li", "", name));
  });
  recruiters.appendChild(tags);
  grid.appendChild(recruiters);
  main.appendChild(grid);
  main.appendChild(noteBox("LU PlaceMate is a student project. It is not an official University of Lucknow website, and it does not use the university logo or crest."));
}

function viewProgrammes(main) {
  main.appendChild(pageHead("Programmes", "Programmes covered",
    "The university lists ten faculties, including Ayurveda and Unani. These are the programme groups the placement cell commonly reaches out to."));
  var groups = [
    ["Engineering and Technology (Jankipuram)", "B.Tech Civil, CSE, Electrical, ECE and Mechanical; BCA; MCA; part-time M.Tech."],
    ["Institute of Management Sciences (Jankipuram)", "MBA (including retail management and five-year), BBA, B.Com (Hons)."],
    ["Commerce", "B.Com and M.Com, including online."],
    ["Science", "B.Sc and M.Sc."],
    ["Arts, Education and Fine Arts", "BA, MA, B.Ed, M.Ed, MSW."],
    ["Law", "LLB (3-year) and LLM."]
  ];
  var grid = el("div", "three-col");
  groups.forEach(function (g) {
    var card = el("section", "panel");
    card.appendChild(el("h2", "", g[0])); card.appendChild(el("p", "", g[1]));
    grid.appendChild(card);
  });
  main.appendChild(grid);
}

function viewHow(main) {
  main.appendChild(pageHead("How applications work", "From profile to offer, in plain steps"));
  var steps = el("ol", "steps");
  [
    ["Register and complete your profile", "Add your programme, CGPA, skills and resume. The placement officer verifies student profiles."],
    ["Check eligibility before you apply", "Each drive lists eligible programmes and a minimum CGPA. If you are not eligible, the drive page says why."],
    ["Apply once per drive", "You can withdraw an application from your dashboard if you change your mind."],
    ["Track each stage", "Profile verified, Applied, Shortlisted, Interview, then Offer or Rejected. Updates from recruiters and the placement officer appear in your dashboard and notifications."],
    ["Attend talks and events", "Register for workshops, mock tests and pre-placement talks from the Events page."]
  ].forEach(function (s) {
    var li = el("li"); li.appendChild(el("strong", "", s[0])); li.appendChild(el("p", "", s[1])); steps.appendChild(li);
  });
  main.appendChild(steps);
  var actions = el("div", "actions");
  actions.appendChild(link("#jobs", "View open drives", "btn"));
  actions.appendChild(link("#register", "Create a student account", "btn btn-ghost"));
  main.appendChild(actions);
}

function viewContact(main) {
  main.appendChild(pageHead("Contact", "Central Placement Cell"));
  var panel = el("section", "panel");
  panel.appendChild(factList([
    ["Address", "Central Placement Cell, University of Lucknow, Lucknow 226007, Uttar Pradesh"],
    ["Placement", "placement_cell@lkouniv.ac.in"],
    ["Internships", "internship_cpc@lkouniv.ac.in"]
  ]));
  var p = el("p", "", "Website: ");
  var a = link("https://www.lkouniv.ac.in/en/page/counselling-and-placement-cell", "lkouniv.ac.in — counselling and placement cell");
  a.target = "_blank"; a.rel = "noopener";
  p.appendChild(a); panel.appendChild(p);
  var mail = el("div", "actions");
  mail.appendChild(link("mailto:placement_cell@lkouniv.ac.in", "Email the placement cell", "btn btn-ghost"));
  mail.appendChild(link("mailto:internship_cpc@lkouniv.ac.in", "Email about internships", "btn btn-ghost"));
  panel.appendChild(mail);
  main.appendChild(panel);
  main.appendChild(noteBox("Details are from the university's public website and may change."));
}

/* ---------- jobs ---------- */
function viewJobs(main) {
  main.appendChild(pageHead("Jobs", "Open drives",
    "All companies, roles and packages below are fictional sample data for this student project."));
  var categories = [["all", "All"], ["btech", "B.Tech"], ["mbabba", "MBA/BBA"], ["mcabca", "MCA/BCA"], ["commercearts", "Commerce and Arts"]];
  var activeCategory = "all";
  var chips = el("div", "chips"); chips.setAttribute("role", "group"); chips.setAttribute("aria-label", "Filter by programme group");
  var results = el("div"); results.setAttribute("aria-live", "polite");

  var search = textInput("q", "search", "", "Role or company");
  var locations = Array.from(new Set(state.jobs.map(function (j) { return j.location; }))).sort();
  var locationSel = selectInput("location", [{ value: "all", label: "All locations" }].concat(
    locations.map(function (l) { return { value: l, label: l }; })), "all");
  var typeSel = selectInput("type", [
    { value: "all", label: "Jobs and internships" }, { value: "Job", label: "Jobs only" },
    { value: "Internship", label: "Internships only" }], "all");
  var sortSel = selectInput("sort", [
    { value: "deadline", label: "Deadline, soonest first" },
    { value: "package", label: "Package, highest first" }], "deadline");

  var filters = el("div", "filters");
  filters.appendChild(field("Search by role or company", search));
  filters.appendChild(field("Location", locationSel));
  filters.appendChild(field("Type", typeSel));
  filters.appendChild(field("Sort by", sortSel));
  var clearBtn = button("Clear filters", "btn btn-ghost", function () {
    search.value = ""; locationSel.value = "all"; typeSel.value = "all"; sortSel.value = "deadline";
    activeCategory = "all"; syncChips(); render();
  });
  var clearWrap = el("div", "field"); clearWrap.appendChild(el("label", "", " ")); clearWrap.appendChild(clearBtn);
  filters.appendChild(clearWrap);

  function syncChips() {
    Array.prototype.forEach.call(chips.children, function (chip) {
      chip.setAttribute("aria-pressed", chip.dataset.category === activeCategory ? "true" : "false");
    });
  }
  categories.forEach(function (pair) {
    var chip = button(pair[1], "chip", function () { activeCategory = pair[0]; syncChips(); render(); });
    chip.dataset.category = pair[0];
    chips.appendChild(chip);
  });
  syncChips();

  function render() {
    var q = search.value.trim().toLowerCase();
    var jobs = state.jobs.filter(function (j) { return j.status === "Approved"; });
    if (activeCategory !== "all") jobs = jobs.filter(function (j) { return j.category === activeCategory; });
    if (locationSel.value !== "all") jobs = jobs.filter(function (j) { return j.location === locationSel.value; });
    if (typeSel.value !== "all") jobs = jobs.filter(function (j) { return j.type === typeSel.value; });
    if (q) jobs = jobs.filter(function (j) {
      return j.role.toLowerCase().indexOf(q) >= 0 || j.company.toLowerCase().indexOf(q) >= 0;
    });
    jobs.sort(function (a, b) {
      return sortSel.value === "package" ? b.packageLpa - a.packageLpa : (a.deadline < b.deadline ? -1 : 1);
    });
    while (results.firstChild) results.removeChild(results.firstChild);
    results.appendChild(el("p", "", jobs.length + (jobs.length === 1 ? " drive" : " drives") + " shown. Sample data."));
    results.appendChild(jobList(jobs));
  }
  [search, locationSel, typeSel, sortSel].forEach(function (control) {
    control.addEventListener("input", render); control.addEventListener("change", render);
  });
  main.appendChild(chips); main.appendChild(filters); main.appendChild(results);
  render();
}

function viewJobDetail(main, id) {
  var job = jobById(id);
  if (!job || job.status !== "Approved") {
    main.appendChild(pageHead("Jobs", "Drive not found"));
    main.appendChild(emptyBox("This drive does not exist, or it has not been approved yet."));
    var back = el("div", "actions"); back.appendChild(link("#jobs", "Back to all drives", "btn"));
    main.appendChild(back); return;
  }
  var user = currentUser();
  main.appendChild(pageHead("Sample drive", job.role, job.company + ", " + job.location + " (" + job.type.toLowerCase() + ")"));
  var grid = el("div", "two-col");
  var left = el("section", "panel");
  left.appendChild(el("h2", "", "About the role")); left.appendChild(el("p", "", job.description));
  left.appendChild(el("h2", "", "Selection rounds"));
  var rounds = el("ol");
  job.rounds.forEach(function (r) { rounds.appendChild(el("li", "", r)); });
  left.appendChild(rounds);
  grid.appendChild(left);
  var right = el("section", "panel");
  right.appendChild(el("h2", "", "Eligibility and deadline"));
  right.appendChild(factList([
    ["Package / stipend", job.packageLabel], ["Eligible programmes", job.programmes.join(", ")],
    ["Minimum CGPA", String(job.minCgpa)], ["Deadline", fmtDate(job.deadline)],
    ["Status", job.open ? "Open" : "Closed"], ["Data", "Sample data"]
  ]));
  var check = eligibility(user, job);
  var existing = user ? myApplication(user.email, job.id) : null;
  if (existing && existing.status !== "Withdrawn") {
    right.appendChild(noteBox("You have already applied. Current status: " + existing.status + ". See your dashboard for the tracker."));
    var go = el("div", "actions"); go.appendChild(link("#applications", "Go to my applications", "btn"));
    right.appendChild(go);
  } else if (check.ok) {
    right.appendChild(el("p", "", "You meet the eligibility rules for this sample drive."));
    right.appendChild(button(existing ? "Apply again" : "Apply", "btn", function () {
      if (existing) { existing.status = "Applied"; existing.updatedOn = datePlus(0); }
      else state.applications.push({ id: uid("app"), jobId: job.id, studentEmail: user.email, status: "Applied", appliedOn: datePlus(0), updatedOn: datePlus(0) });
      notify(user.email, "Application submitted for " + job.role + " at " + job.company + ".");
      saveState(); toast("Application submitted for " + job.role + "."); catchKite(job);
      location.hash = "#applications";
    }));
  } else {
    right.appendChild(el("h3", "", "Why you cannot apply yet"));
    var ul = el("ul");
    check.reasons.forEach(function (r) { ul.appendChild(el("li", "", r)); });
    right.appendChild(ul);
    var acts = el("div", "actions");
    if (!user) acts.appendChild(link("#login", "Log in to apply", "btn"));
    else if (user.role === "Student") acts.appendChild(link("#profile", "Complete my profile", "btn btn-ghost"));
    acts.appendChild(link("#jobs", "Back to all drives", "btn btn-ghost"));
    right.appendChild(acts);
  }
  grid.appendChild(right);
  main.appendChild(grid);
}

/* ---------- events ---------- */
function viewEvents(main) {
  var user = currentUser();
  main.appendChild(pageHead("Events", "Placement events",
    "Dates are calculated from today for the demo. Events and venues are sample data."));
  var events = state.events.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  if (!events.length) { main.appendChild(emptyBox("No events listed right now.")); return; }
  var rows = events.map(function (ev) {
    var actionCell = el("span", "row-actions");
    var registered = user && state.eventRegistrations.some(function (r) { return r.eventId === ev.id && r.email === user.email; });
    if (!user) actionCell.appendChild(link("#login", "Log in to register"));
    else if (user.role !== "Student") actionCell.textContent = "Students only";
    else if (registered) {
      actionCell.appendChild(badge("Registered"));
      actionCell.appendChild(document.createTextNode(" "));
      actionCell.appendChild(button("Cancel", "btn btn-ghost btn-small", function () {
        state.eventRegistrations = state.eventRegistrations.filter(function (r) { return !(r.eventId === ev.id && r.email === user.email); });
        saveState(); toast("Registration cancelled for " + ev.title + "."); route();
      }));
    } else {
      actionCell.appendChild(button("Register", "btn btn-small", function () {
        state.eventRegistrations.push({ id: uid("reg"), eventId: ev.id, email: user.email, date: datePlus(0) });
        notify(user.email, "Registered for " + ev.title + " on " + fmtDate(ev.date) + " (sample event).");
        saveState(); toast("Registered for " + ev.title + "."); route();
      }));
    }
    return [fmtDate(ev.date), ev.title + (ev.kind === "Talk" ? " (pre-placement talk)" : ""), ev.audience, ev.venue || "-", badge(ev.status), actionCell];
  });
  main.appendChild(makeTable(["Date", "Event", "Audience", "Venue", "Status", "Action"], rows, "Sample events"));
}

/* ---------- login and register ---------- */
function demoAccountsPanel() {
  var details = el("details");
  details.appendChild(el("summary", "", "Demo accounts"));
  details.appendChild(el("p", "", "Seed accounts for testing. Demo only. Do not enter a real password."));
  var rows = window.SEED_USERS.map(function (u) { return [u.role, u.name, u.email, u.password]; });
  details.appendChild(makeTable(["Role", "Name", "Email", "Password"], rows, "Demo accounts"));
  var acts = el("div", "actions");
  acts.appendChild(button("Reset demo data", "btn btn-ghost btn-small", function () {
    confirmAction("Reset all demo data? Registered accounts, applications and edits in this browser will be removed.").then(function (yes) {
      if (yes) resetDemoData();
    });
  }));
  details.appendChild(acts);
  return details;
}

function viewAuth(main, startTab) {
  if (currentUser()) { location.hash = "#dashboard"; return; }
  var wrap = el("div", "auth-wrap");
  wrap.appendChild(pageHead("Account", startTab === "register" ? "Create a student account" : "Log in"));
  wrap.appendChild(noteBox("Demo only. Do not enter a real password."));
  var tabs = el("div", "tabs"); tabs.setAttribute("role", "tablist");
  var loginTab = button("Login", "", function () { show("login"); });
  var registerTab = button("Register", "", function () { show("register"); });
  loginTab.setAttribute("role", "tab"); registerTab.setAttribute("role", "tab");
  tabs.appendChild(loginTab); tabs.appendChild(registerTab);
  wrap.appendChild(tabs);

  /* login form */
  var loginForm = el("form"); loginForm.noValidate = true;
  var roleSel = selectInput("role", ["Student", "Placement Officer", "Recruiter"].map(function (r) { return { value: r, label: r }; }), "Student");
  var loginEmail = textInput("email", "email", "", "name@placemate.demo"); loginEmail.autocomplete = "email";
  var loginPass = passwordField("Password", "password");
  var loginMsg = el("p", "form-message"); loginMsg.setAttribute("aria-live", "polite");
  loginForm.appendChild(field("Role", roleSel));
  loginForm.appendChild(field("Email", loginEmail, "Enter a valid email address."));
  loginForm.appendChild(loginPass.node);
  var loginBtn = el("button", "btn", "Login"); loginBtn.type = "submit";
  loginForm.appendChild(loginBtn); loginForm.appendChild(loginMsg);
  loginForm.addEventListener("submit", function (event) {
    event.preventDefault();
    var email = loginEmail.value.trim().toLowerCase();
    var ok = markInvalid(loginEmail, !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
    ok = markInvalid(loginPass.input, loginPass.input.value.length < 1) && ok;
    if (!ok) { loginMsg.className = "form-message error"; loginMsg.textContent = "Check the highlighted fields."; return; }
    var user = userByEmail(email);
    if (!user || user.password !== loginPass.input.value) {
      loginMsg.className = "form-message error"; loginMsg.textContent = "Email or password is incorrect."; return;
    }
    if (user.role !== roleSel.value) {
      loginMsg.className = "form-message error";
      loginMsg.textContent = "This is a " + user.role + " account. Change the role above and try again."; return;
    }
    setSession(user.email);
    toast("Welcome, " + user.name + ".");
    location.hash = "#dashboard";
  });

  /* register form (students) */
  var registerForm = el("form"); registerForm.noValidate = true;
  var regName = textInput("name", "text", "", "Full name"); regName.autocomplete = "name";
  var regRoll = textInput("roll", "text", "", "Roll number, for example LU-CS-101");
  var regProgramme = selectInput("programme", window.PROGRAMMES.map(function (p) { return { value: p, label: p }; }), "B.Tech CSE");
  var regEmail = textInput("email", "email", "", "name@placemate.demo"); regEmail.autocomplete = "email";
  var regPass = passwordField("Password (minimum 6 characters)", "newPassword");
  var regMsg = el("p", "form-message"); regMsg.setAttribute("aria-live", "polite");
  registerForm.appendChild(field("Full name", regName, "Enter your full name."));
  registerForm.appendChild(field("Roll number", regRoll, "Enter your roll number."));
  registerForm.appendChild(field("Programme", regProgramme));
  registerForm.appendChild(field("Email", regEmail, "Enter a valid email address. Demo accounts use @placemate.demo."));
  registerForm.appendChild(regPass.node);
  var regBtn = el("button", "btn", "Create account"); regBtn.type = "submit";
  registerForm.appendChild(regBtn); registerForm.appendChild(regMsg);
  registerForm.addEventListener("submit", function (event) {
    event.preventDefault();
    var email = regEmail.value.trim().toLowerCase();
    var ok = markInvalid(regName, regName.value.trim().length < 2);
    ok = markInvalid(regRoll, regRoll.value.trim().length < 2) && ok;
    ok = markInvalid(regEmail, !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) && ok;
    ok = markInvalid(regPass.input, regPass.input.value.length < 6) && ok;
    if (!ok) { regMsg.className = "form-message error"; regMsg.textContent = "Check the highlighted fields."; return; }
    if (userByEmail(email)) {
      markInvalid(regEmail, true);
      regMsg.className = "form-message error";
      regMsg.textContent = "An account with this email already exists. Use Login instead."; return;
    }
    state.users.push({
      id: uid("user"), role: "Student", name: regName.value.trim(), roll: regRoll.value.trim(),
      programme: regProgramme.value, cgpa: null, skills: "", resumeName: "", resumeSize: 0,
      verified: false, email: email, password: regPass.input.value
    });
    notify(email, "Welcome to LU PlaceMate (demo). Complete your profile, then ask the placement officer to verify it.");
    notify("officer@placemate.demo", "New student registered: " + regName.value.trim() + " (" + regProgramme.value + "). Profile needs verification.");
    saveState();
    setSession(email);
    toast("Account created. Complete your profile next.");
    location.hash = "#profile";
  });

  function show(which) {
    loginForm.hidden = which !== "login";
    registerForm.hidden = which !== "register";
    loginTab.setAttribute("aria-selected", which === "login" ? "true" : "false");
    registerTab.setAttribute("aria-selected", which === "register" ? "true" : "false");
  }
  wrap.appendChild(loginForm); wrap.appendChild(registerForm);
  wrap.appendChild(demoAccountsPanel());
  main.appendChild(wrap);
  show(startTab === "register" ? "register" : "login");
}

/* ---------- shared dashboard pieces ---------- */
function requireRole(main, roles) {
  var user = currentUser();
  if (!user) {
    main.appendChild(pageHead("Account", "Log in first"));
    main.appendChild(emptyBox("You need to log in to see this page."));
    var acts = el("div", "actions"); acts.appendChild(link("#login", "Go to login", "btn"));
    main.appendChild(acts); return null;
  }
  if (roles && roles.indexOf(user.role) < 0) {
    main.appendChild(pageHead("Account", "Not available for your role"));
    main.appendChild(emptyBox("This page is for " + roles.join(" and ") + " accounts. You are logged in as " + user.role + "."));
    var acts2 = el("div", "actions"); acts2.appendChild(link("#dashboard", "Go to my dashboard", "btn"));
    main.appendChild(acts2); return null;
  }
  return user;
}
function dashNav(user, current) {
  var items = [["#dashboard", "Dashboard"]];
  if (user.role === "Student") items = items.concat([["#profile", "My profile"], ["#applications", "My applications"], ["#notifications", "Notifications"], ["#jobs", "Open drives"], ["#events", "Events"]]);
  if (user.role === "Recruiter") items = items.concat([["#recruiter/company", "Company profile"], ["#recruiter/drives", "My drives"], ["#recruiter/new", "Create drive"], ["#recruiter/applicants", "Applicants"], ["#recruiter/talks", "Pre-placement talks"]]);
  if (user.role === "Placement Officer") items = items.concat([["#officer/students", "Students"], ["#officer/drives", "Drive approvals"], ["#officer/events", "Manage events"], ["#officer/reports", "Reports"]]);
  var ul = el("ul", "subnav");
  items.forEach(function (item) {
    var li = el("li"); var a = link(item[0], item[1]);
    if (item[0] === current) a.setAttribute("aria-current", "page");
    li.appendChild(a); ul.appendChild(li);
  });
  return ul;
}
function tracker(user, application) {
  var stages = ["Profile verified", "Applied", "Shortlisted", "Interview", "Offer"];
  var status = application ? application.status : null;
  var reached = 0;
  if (user.verified) reached = 1;
  if (status === "Applied") reached = Math.max(reached, 2);
  if (status === "Shortlisted") reached = 3;
  if (status === "Interview") reached = 4;
  if (status === "Offer") reached = 5;
  var ol = el("ol", "tracker"); ol.setAttribute("aria-label", "Application tracker");
  stages.forEach(function (stage, i) {
    var li = el("li", "", stage);
    if (status === "Rejected" && i === 4) { li.textContent = "Rejected"; li.className = "rejected"; }
    else if (status === "Withdrawn" && i === 1) { li.textContent = "Withdrawn"; li.className = "rejected"; }
    else if (i < reached) li.className = "done";
    else if (i === reached) li.className = "current";
    ol.appendChild(li);
  });
  return ol;
}

function viewDashboard(main) {
  var user = requireRole(main, null); if (!user) return;
  var head = el("div", "dash-head");
  var title = el("div");
  title.appendChild(el("h1", "", "Welcome, " + user.name));
  title.appendChild(el("p", "lead", user.role + " account"));
  head.appendChild(title);
  head.appendChild(button("Logout", "btn btn-ghost", logout));
  main.appendChild(head);
  main.appendChild(dashNav(user, "#dashboard"));

  if (user.role === "Student") {
    main.appendChild(flightSky(user));
    var pct = profileCompletion(user);
    var panel = el("section", "panel");
    panel.appendChild(el("h2", "", "Your profile"));
    panel.appendChild(factList([
      ["Roll number", user.roll], ["Programme", user.programme],
      ["CGPA", user.cgpa === null || user.cgpa === undefined ? "Not added" : String(user.cgpa)],
      ["Profile status", badge(user.verified ? "Verified" : "Not verified")],
      ["Resume", user.resumeName ? user.resumeName : "Not uploaded"]
    ]));
    panel.appendChild(el("p", "", "Profile completion: " + pct + "%"));
    var meter = el("div", "meter"); meter.setAttribute("role", "progressbar");
    meter.setAttribute("aria-valuenow", String(pct)); meter.setAttribute("aria-valuemin", "0"); meter.setAttribute("aria-valuemax", "100");
    var fill = el("div", "meter-fill"); fill.style.width = pct + "%"; meter.appendChild(fill);
    panel.appendChild(meter);
    var acts = el("div", "actions"); acts.appendChild(link("#profile", "Edit profile", "btn"));
    panel.appendChild(acts);
    main.appendChild(panel);
    main.appendChild(el("h2", "", "Recent applications"));
    main.appendChild(applicationTable(user, 3));
    var unread = state.notifications.filter(function (n) { return n.email === user.email && !n.read; }).length;
    main.appendChild(noteBox(unread ? "You have " + unread + " unread notification(s). Open Notifications to read them." : "No unread notifications."));
  } else if (user.role === "Recruiter") {
    var myJobs = state.jobs.filter(function (j) { return j.ownerEmail === user.email; });
    var myApps = state.applications.filter(function (a) {
      var j = jobById(a.jobId); return j && j.ownerEmail === user.email;
    });
    main.appendChild(makeTable(["Measure", "Count"], [
      ["Your drives", String(myJobs.length)],
      ["Awaiting officer approval", String(myJobs.filter(function (j) { return j.status === "Pending"; }).length)],
      ["Applications to your drives", String(myApps.length)]
    ], "Recruiter summary (sample data)"));
    var acts2 = el("div", "actions");
    acts2.appendChild(link("#recruiter/new", "Create a drive", "btn"));
    acts2.appendChild(link("#recruiter/applicants", "See applicants", "btn btn-ghost"));
    main.appendChild(acts2);
  } else {
    main.appendChild(makeTable(["Measure", "Count"], [
      ["Students", String(state.users.filter(function (u) { return u.role === "Student"; }).length)],
      ["Profiles waiting for verification", String(state.users.filter(function (u) { return u.role === "Student" && !u.verified; }).length)],
      ["Drives waiting for approval", String(state.jobs.filter(function (j) { return j.status === "Pending"; }).length)],
      ["Applications (all sample drives)", String(state.applications.length)],
      ["Offers (all sample drives)", String(state.applications.filter(function (a) { return a.status === "Offer"; }).length)]
    ], "Placement cell summary, calculated from demo data"));
    var acts3 = el("div", "actions");
    acts3.appendChild(link("#officer/drives", "Review drive approvals", "btn"));
    acts3.appendChild(link("#officer/reports", "Open reports", "btn btn-ghost"));
    main.appendChild(acts3);
  }
}
function logout() {
  setSession(null); toast("Logged out."); location.hash = "#home"; route();
}

/* ---------- student ---------- */
function viewProfile(main) {
  var user = requireRole(main, ["Student"]); if (!user) return;
  main.appendChild(pageHead("Student", "My profile"));
  main.appendChild(dashNav(user, "#profile"));
  var pct = profileCompletion(user);
  main.appendChild(el("p", "", "Profile completion: " + pct + "% · Status: " + (user.verified ? "Verified" : "Not verified yet")));
  var meter = el("div", "meter"); var fill = el("div", "meter-fill"); fill.style.width = pct + "%"; meter.appendChild(fill);
  main.appendChild(meter);
  if (!user.verified) main.appendChild(noteBox("Your profile is not verified yet. The placement officer verifies profiles; you can still complete every field below."));

  var form = el("form"); form.noValidate = true;
  var nameInput = textInput("name", "text", user.name);
  var programmeSel = selectInput("programme", window.PROGRAMMES.map(function (p) { return { value: p, label: p }; }), user.programme);
  var cgpaInput = textInput("cgpa", "number", user.cgpa === null ? "" : user.cgpa, "For example 8.4");
  cgpaInput.step = "0.01"; cgpaInput.min = "0"; cgpaInput.max = "10";
  var skillsInput = textInput("skills", "text", user.skills || "", "For example Python, SQL, Excel");
  var resumeInput = textInput("resume", "file"); resumeInput.accept = "application/pdf,.pdf";
  var msg = el("p", "form-message"); msg.setAttribute("aria-live", "polite");
  form.appendChild(field("Full name", nameInput, "Enter your full name."));
  form.appendChild(factList([["Roll number", user.roll], ["Email", user.email]]));
  form.appendChild(field("Programme", programmeSel));
  form.appendChild(field("CGPA (0 to 10)", cgpaInput, "Enter a CGPA between 0 and 10."));
  form.appendChild(field("Skills (comma separated)", skillsInput));
  form.appendChild(field("Resume PDF, up to 1 MB" + (user.resumeName ? " (current: " + user.resumeName + ")" : ""), resumeInput, "Resume must be a PDF file up to 1 MB."));
  form.appendChild(el("p", "sample-label", "For privacy, this demo stores only the resume file name and size in this browser, not the file itself."));
  var saveBtn = el("button", "btn", "Save profile"); saveBtn.type = "submit";
  form.appendChild(saveBtn); form.appendChild(msg);
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var cgpa = cgpaInput.value === "" ? null : Number(cgpaInput.value);
    var ok = markInvalid(nameInput, nameInput.value.trim().length < 2);
    ok = markInvalid(cgpaInput, cgpa !== null && (isNaN(cgpa) || cgpa < 0 || cgpa > 10)) && ok;
    var file = resumeInput.files && resumeInput.files[0];
    var fileOk = !file || ((file.type === "application/pdf" || /\.pdf$/i.test(file.name)) && file.size <= 1024 * 1024);
    ok = markInvalid(resumeInput, !fileOk) && ok;
    if (!ok) { msg.className = "form-message error"; msg.textContent = "Check the highlighted fields. Resume must be a PDF up to 1 MB."; return; }
    user.name = nameInput.value.trim(); user.programme = programmeSel.value;
    user.cgpa = cgpa; user.skills = skillsInput.value.trim();
    if (file) { user.resumeName = file.name; user.resumeSize = file.size; }
    saveState(); renderAuthNav();
    msg.className = "form-message ok"; msg.textContent = "Profile saved. Completion is now " + profileCompletion(user) + "%.";
    toast("Profile saved.");
  });
  var panel = el("section", "panel"); panel.appendChild(form); main.appendChild(panel);
}

function applicationTable(user, limit) {
  var apps = state.applications.filter(function (a) { return a.studentEmail === user.email; })
    .sort(function (a, b) { return a.updatedOn < b.updatedOn ? 1 : -1; });
  if (limit) apps = apps.slice(0, limit);
  if (!apps.length) return emptyBox("No applications yet. Open drives to find a sample drive you are eligible for.");
  var rows = apps.map(function (app) {
    var job = jobById(app.jobId);
    var action = el("span");
    if (job) action.appendChild(link("#job/" + job.id, "View drive"));
    if (app.status !== "Withdrawn" && app.status !== "Offer" && app.status !== "Rejected") {
      action.appendChild(document.createTextNode(" "));
      action.appendChild(button("Withdraw", "btn btn-ghost btn-small", function () {
        confirmAction("Withdraw your application for " + (job ? job.role : "this drive") + "?").then(function (yes) {
          if (!yes) return;
          app.status = "Withdrawn"; app.updatedOn = datePlus(0);
          notify(user.email, "You withdrew your application for " + (job ? job.role : "a drive") + " (sample).");
          saveState(); toast("Application withdrawn."); route();
        });
      }));
    }
    return [job ? job.role : "Drive removed", job ? job.company : "-", fmtDate(app.appliedOn), badge(app.status), action];
  });
  return makeTable(["Role", "Company", "Applied on", "Status", "Action"], rows, "Application history");
}

function viewApplications(main) {
  var user = requireRole(main, ["Student"]); if (!user) return;
  main.appendChild(pageHead("Student", "My applications"));
  main.appendChild(dashNav(user, "#applications"));
  main.appendChild(flightSky(user));
  main.appendChild(applicationTable(user, 0));
  var apps = state.applications.filter(function (a) { return a.studentEmail === user.email; });
  if (apps.length) {
    main.appendChild(el("h2", "", "Trackers"));
    apps.forEach(function (app) {
      var job = jobById(app.jobId);
      var panel = el("section", "panel");
      panel.appendChild(el("h3", "", (job ? job.role + " — " + job.company : "Drive removed") + " · " + app.status));
      panel.appendChild(tracker(user, app));
      main.appendChild(panel);
    });
  }
}

function viewNotifications(main) {
  var user = requireRole(main, null); if (!user) return;
  main.appendChild(pageHead("Account", "Notifications"));
  main.appendChild(dashNav(user, "#notifications"));
  var notes = state.notifications.filter(function (n) { return n.email === user.email; });
  if (!notes.length) { main.appendChild(emptyBox("No notifications yet. Application and event updates will appear here.")); return; }
  var acts = el("div", "actions");
  acts.appendChild(button("Mark all as read", "btn btn-ghost btn-small", function () {
    notes.forEach(function (n) { n.read = true; }); saveState(); toast("All notifications marked as read."); route();
  }));
  main.appendChild(acts);
  var rows = notes.map(function (n) {
    var action = n.read ? badge("Read") : button("Mark read", "btn btn-ghost btn-small", function () {
      n.read = true; saveState(); route();
    });
    return [fmtDate(n.date), n.text, action];
  });
  main.appendChild(makeTable(["Date", "Message", "Action"], rows, "Your notifications"));
}

/* ---------- recruiter ---------- */
function viewCompany(main) {
  var user = requireRole(main, ["Recruiter"]); if (!user) return;
  main.appendChild(pageHead("Recruiter", "Company profile"));
  main.appendChild(dashNav(user, "#recruiter/company"));
  if (!user.companyProfile) user.companyProfile = { company: "", location: "", website: "", about: "" };
  var form = el("form"); form.noValidate = true;
  var company = textInput("company", "text", user.companyProfile.company);
  var locationInput = textInput("location", "text", user.companyProfile.location);
  var website = textInput("website", "url", user.companyProfile.website, "https://example.com");
  var about = el("textarea"); about.name = "about"; about.rows = 4; about.value = user.companyProfile.about || "";
  var msg = el("p", "form-message"); msg.setAttribute("aria-live", "polite");
  form.appendChild(field("Company name (sample company)", company, "Enter the company name."));
  form.appendChild(field("Location", locationInput, "Enter the location."));
  form.appendChild(field("Website (optional)", website, "Enter a full web address starting with https://"));
  form.appendChild(field("About the company", about));
  var save = el("button", "btn", "Save company profile"); save.type = "submit";
  form.appendChild(save); form.appendChild(msg);
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var ok = markInvalid(company, company.value.trim().length < 2);
    ok = markInvalid(locationInput, locationInput.value.trim().length < 2) && ok;
    ok = markInvalid(website, website.value.trim() !== "" && !/^https?:\/\/.+\..+/.test(website.value.trim())) && ok;
    if (!ok) { msg.className = "form-message error"; msg.textContent = "Check the highlighted fields."; return; }
    user.companyProfile = { company: company.value.trim(), location: locationInput.value.trim(), website: website.value.trim(), about: about.value.trim() };
    user.programme = company.value.trim() + " (sample company)";
    saveState(); msg.className = "form-message ok"; msg.textContent = "Company profile saved."; toast("Company profile saved.");
  });
  var panel = el("section", "panel"); panel.appendChild(form); main.appendChild(panel);
}

function driveForm(main, user, existing) {
  var isEdit = !!existing;
  main.appendChild(pageHead("Recruiter", isEdit ? "Edit drive" : "Create a drive",
    isEdit ? "Changes to an approved drive keep it approved in this demo." : "New drives go to the placement officer for approval before students can see them."));
  main.appendChild(dashNav(user, isEdit ? "#recruiter/drives" : "#recruiter/new"));
  var job = existing || { role: "", company: (user.companyProfile && user.companyProfile.company) || "", location: (user.companyProfile && user.companyProfile.location) || "", type: "Job", category: "btech", packageLpa: "", packageLabel: "", programmes: [], minCgpa: 6.5, deadline: datePlus(21), rounds: ["Aptitude test", "Interview"], description: "" };
  var form = el("form"); form.noValidate = true;
  var role = textInput("role", "text", job.role);
  var company = textInput("company", "text", job.company);
  var locationInput = textInput("location", "text", job.location);
  var typeSel = selectInput("type", [{ value: "Job", label: "Job" }, { value: "Internship", label: "Internship" }], job.type);
  var categorySel = selectInput("category", Object.keys(window.CATEGORY_LABELS).map(function (k) { return { value: k, label: window.CATEGORY_LABELS[k] }; }), job.category);
  var packageInput = textInput("packageLpa", "number", job.packageLpa, "For example 5.0");
  packageInput.step = "0.1"; packageInput.min = "0";
  var packageLabel = textInput("packageLabel", "text", job.packageLabel, "For example 5.0 LPA, or Rs 20,000 per month stipend");
  var minCgpa = textInput("minCgpa", "number", job.minCgpa); minCgpa.step = "0.1"; minCgpa.min = "0"; minCgpa.max = "10";
  var deadline = textInput("deadline", "date", job.deadline);
  var rounds = textInput("rounds", "text", job.rounds.join(", "), "Comma separated, for example Aptitude test, Interview");
  var description = el("textarea"); description.name = "description"; description.rows = 4; description.value = job.description || "";
  var progFieldset = el("fieldset");
  progFieldset.appendChild(el("legend", "", "Eligible programmes"));
  var progChecks = window.PROGRAMMES.map(function (p) {
    var row = el("label", "check-row");
    var box = el("input"); box.type = "checkbox"; box.value = p; box.checked = job.programmes.indexOf(p) >= 0;
    row.appendChild(box); row.appendChild(el("span", "", p));
    progFieldset.appendChild(row);
    return box;
  });
  var progError = el("p", "field-error", "Choose at least one eligible programme.");
  progFieldset.appendChild(progError);
  var msg = el("p", "form-message"); msg.setAttribute("aria-live", "polite");
  form.appendChild(field("Role", role, "Enter the role title."));
  form.appendChild(field("Company (sample company)", company, "Enter the company name."));
  form.appendChild(field("Location", locationInput, "Enter the location."));
  form.appendChild(field("Type", typeSel));
  form.appendChild(field("Programme group for filtering", categorySel));
  form.appendChild(field("Package in LPA (number, used for sorting; use a small number for stipends)", packageInput, "Enter a number, for example 5.0."));
  form.appendChild(field("Package label shown to students", packageLabel, "Enter the label, for example 5.0 LPA."));
  form.appendChild(field("Minimum CGPA", minCgpa, "Enter a CGPA between 0 and 10."));
  form.appendChild(field("Deadline", deadline, "Choose a future deadline."));
  form.appendChild(field("Rounds (comma separated)", rounds, "List at least one round."));
  form.appendChild(field("Description", description, "Write a short, plain description."));
  form.appendChild(progFieldset);
  var save = el("button", "btn", isEdit ? "Save changes" : "Submit drive for approval"); save.type = "submit";
  form.appendChild(save); form.appendChild(msg);
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var chosen = progChecks.filter(function (b) { return b.checked; }).map(function (b) { return b.value; });
    var ok = markInvalid(role, role.value.trim().length < 2);
    ok = markInvalid(company, company.value.trim().length < 2) && ok;
    ok = markInvalid(locationInput, locationInput.value.trim().length < 2) && ok;
    ok = markInvalid(packageInput, packageInput.value === "" || isNaN(Number(packageInput.value)) || Number(packageInput.value) < 0) && ok;
    ok = markInvalid(packageLabel, packageLabel.value.trim().length < 2) && ok;
    ok = markInvalid(minCgpa, isNaN(Number(minCgpa.value)) || Number(minCgpa.value) < 0 || Number(minCgpa.value) > 10) && ok;
    ok = markInvalid(deadline, !deadline.value || deadline.value < datePlus(0)) && ok;
    ok = markInvalid(rounds, rounds.value.trim().length < 2) && ok;
    ok = markInvalid(description, description.value.trim().length < 10) && ok;
    progError.style.display = chosen.length ? "none" : "block";
    if (!chosen.length) ok = false;
    if (!ok) { msg.className = "form-message error"; msg.textContent = "Check the highlighted fields."; return; }
    var values = {
      role: role.value.trim(), company: company.value.trim(), location: locationInput.value.trim(),
      type: typeSel.value, category: categorySel.value, packageLpa: Number(packageInput.value),
      packageLabel: packageLabel.value.trim(), programmes: chosen, minCgpa: Number(minCgpa.value),
      deadline: deadline.value, rounds: rounds.value.split(",").map(function (s) { return s.trim(); }).filter(Boolean),
      description: description.value.trim()
    };
    if (isEdit) {
      Object.assign(existing, values);
      saveState(); toast("Drive updated."); location.hash = "#recruiter/drives";
    } else {
      var created = Object.assign({ id: uid("job"), ownerEmail: user.email, status: "Pending", open: true }, values);
      state.jobs.push(created);
      notify("officer@placemate.demo", "New sample drive waiting for approval: " + created.role + " at " + created.company + ".");
      saveState(); toast("Drive submitted. The placement officer must approve it before students can see it.");
      location.hash = "#recruiter/drives";
    }
  });
  var panel = el("section", "panel"); panel.appendChild(form); main.appendChild(panel);
}

function viewRecruiterDrives(main) {
  var user = requireRole(main, ["Recruiter"]); if (!user) return;
  main.appendChild(pageHead("Recruiter", "My drives"));
  main.appendChild(dashNav(user, "#recruiter/drives"));
  var mine = state.jobs.filter(function (j) { return j.ownerEmail === user.email; });
  if (!mine.length) {
    main.appendChild(emptyBox("You have not created any drives yet."));
  } else {
    var rows = mine.map(function (job) {
      var count = state.applications.filter(function (a) { return a.jobId === job.id; }).length;
      var actions = el("span");
      actions.appendChild(link("#recruiter/edit/" + job.id, "Edit"));
      actions.appendChild(document.createTextNode(" "));
      actions.appendChild(button(job.open ? "Close" : "Reopen", "btn btn-ghost btn-small", function () {
        job.open = !job.open; saveState();
        toast(job.open ? "Drive reopened." : "Drive closed."); route();
      }));
      actions.appendChild(document.createTextNode(" "));
      actions.appendChild(button("Delete", "btn btn-danger btn-small", function () {
        confirmAction("Delete the drive \"" + job.role + "\"? Its applications will also be removed from this demo.").then(function (yes) {
          if (!yes) return;
          state.jobs = state.jobs.filter(function (j) { return j.id !== job.id; });
          state.applications = state.applications.filter(function (a) { return a.jobId !== job.id; });
          saveState(); toast("Drive deleted."); route();
        });
      }));
      return [job.role, job.location, job.packageLabel, fmtDate(job.deadline), badge(job.status), badge(job.open ? "Open" : "Closed"), String(count), actions];
    });
    main.appendChild(makeTable(["Role", "Location", "Package", "Deadline", "Approval", "State", "Applications", "Action"], rows, "Your sample drives"));
  }
  var acts = el("div", "actions"); acts.appendChild(link("#recruiter/new", "Create a drive", "btn"));
  main.appendChild(acts);
}

function viewApplicants(main) {
  var user = requireRole(main, ["Recruiter"]); if (!user) return;
  main.appendChild(pageHead("Recruiter", "Applicants for my drives",
    "You only see applicants for drives owned by your recruiter account. Status changes appear in the student's dashboard and notifications."));
  main.appendChild(dashNav(user, "#recruiter/applicants"));
  var mine = state.jobs.filter(function (j) { return j.ownerEmail === user.email; });
  var filterSel = selectInput("drive", [{ value: "all", label: "All my drives" }].concat(
    mine.map(function (j) { return { value: j.id, label: j.role }; })), "all");
  var results = el("div");
  function render() {
    while (results.firstChild) results.removeChild(results.firstChild);
    var apps = state.applications.filter(function (a) {
      var job = jobById(a.jobId);
      return job && job.ownerEmail === user.email && (filterSel.value === "all" || a.jobId === filterSel.value);
    });
    if (!apps.length) { results.appendChild(emptyBox("No applicants for the selected drive yet.")); return; }
    var rows = apps.map(function (app) {
      var student = userByEmail(app.studentEmail);
      var job = jobById(app.jobId);
      var actions = el("span");
      [["Shortlisted", "Shortlist"], ["Interview", "Interview"], ["Offer", "Offer"], ["Rejected", "Reject"]].forEach(function (pair) {
        if (app.status === pair[0] || app.status === "Withdrawn") return;
        actions.appendChild(button(pair[1], "btn btn-ghost btn-small", function () {
          app.status = pair[0]; app.updatedOn = datePlus(0);
          notify(app.studentEmail, "Update on " + (job ? job.role : "your application") + " at " + (job ? job.company : "the company") + " (sample): status is now " + pair[0] + ".");
          saveState(); toast("Status updated to " + pair[0] + ". The student can see it in their dashboard."); render();
        }));
        actions.appendChild(document.createTextNode(" "));
      });
      if (!actions.firstChild) actions.textContent = "-";
      return [
        student ? student.name : app.studentEmail,
        student ? student.programme : "-",
        student && student.cgpa !== null ? String(student.cgpa) : "-",
        student ? (student.skills || "-") : "-",
        job ? job.role : "-", badge(app.status), actions
      ];
    });
    results.appendChild(makeTable(["Student", "Programme", "CGPA", "Skills", "Drive", "Status", "Change status"], rows, "Applicants (sample data)"));
  }
  filterSel.addEventListener("change", render);
  main.appendChild(field("Drive", filterSel));
  main.appendChild(results);
  render();
}

function viewTalks(main) {
  var user = requireRole(main, ["Recruiter"]); if (!user) return;
  main.appendChild(pageHead("Recruiter", "Pre-placement talks",
    "Scheduled talks appear on the public Events page as sample events, and students can register."));
  main.appendChild(dashNav(user, "#recruiter/talks"));
  var form = el("form"); form.noValidate = true;
  var title = textInput("title", "text", "", "For example Gomti Systems pre-placement talk");
  var date = textInput("date", "date", datePlus(7));
  var audience = textInput("audience", "text", "", "For example B.Tech CSE, ECE");
  var venue = textInput("venue", "text", "", "Venue (sample)");
  var msg = el("p", "form-message"); msg.setAttribute("aria-live", "polite");
  form.appendChild(field("Talk title", title, "Enter a title."));
  form.appendChild(field("Date", date, "Choose a future date."));
  form.appendChild(field("Audience", audience, "Say who the talk is for."));
  form.appendChild(field("Venue", venue, "Enter a venue."));
  var save = el("button", "btn", "Schedule talk"); save.type = "submit";
  form.appendChild(save); form.appendChild(msg);
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var ok = markInvalid(title, title.value.trim().length < 3);
    ok = markInvalid(date, !date.value || date.value < datePlus(0)) && ok;
    ok = markInvalid(audience, audience.value.trim().length < 2) && ok;
    ok = markInvalid(venue, venue.value.trim().length < 2) && ok;
    if (!ok) { msg.className = "form-message error"; msg.textContent = "Check the highlighted fields."; return; }
    state.events.push({ id: uid("event"), title: title.value.trim(), audience: audience.value.trim(), status: "Scheduled", date: date.value, venue: venue.value.trim() + " (sample)", kind: "Talk", ownerEmail: user.email });
    saveState(); toast("Pre-placement talk scheduled. It is now on the Events page."); route();
  });
  var panel = el("section", "panel"); panel.appendChild(form); main.appendChild(panel);
  var mine = state.events.filter(function (e) { return e.ownerEmail === user.email; });
  main.appendChild(el("h2", "", "Your scheduled talks"));
  if (!mine.length) main.appendChild(emptyBox("No talks scheduled yet."));
  else main.appendChild(makeTable(["Date", "Talk", "Audience", "Venue", "Status"],
    mine.map(function (e) { return [fmtDate(e.date), e.title, e.audience, e.venue, badge(e.status)]; }), "Your talks (sample)"));
}

/* ---------- placement officer ---------- */
function viewOfficerStudents(main) {
  var user = requireRole(main, ["Placement Officer"]); if (!user) return;
  main.appendChild(pageHead("Placement Officer", "Students", "Verify profiles and search by name, roll number, programme or email."));
  main.appendChild(dashNav(user, "#officer/students"));
  var search = textInput("q", "search", "", "Search students");
  var results = el("div");
  function render() {
    while (results.firstChild) results.removeChild(results.firstChild);
    var q = search.value.trim().toLowerCase();
    var students = state.users.filter(function (u) { return u.role === "Student"; });
    if (q) students = students.filter(function (u) {
      return [u.name, u.roll, u.programme, u.email].join(" ").toLowerCase().indexOf(q) >= 0;
    });
    if (!students.length) { results.appendChild(emptyBox("No students match that search.")); return; }
    var rows = students.map(function (s) {
      var action = button(s.verified ? "Mark not verified" : "Verify profile", "btn btn-small" + (s.verified ? " btn-ghost" : ""), function () {
        s.verified = !s.verified;
        notify(s.email, s.verified ? "Your profile has been verified by the placement officer (demo)." : "Your profile verification was removed by the placement officer (demo).");
        saveState(); toast(s.name + (s.verified ? " verified." : " marked not verified.")); render();
      });
      return [s.name, s.roll, s.programme, s.cgpa === null ? "-" : String(s.cgpa), s.email,
        badge(s.verified ? "Verified" : "Not verified"), profileCompletion(s) + "%", action];
    });
    results.appendChild(makeTable(["Name", "Roll", "Programme", "CGPA", "Email", "Profile", "Complete", "Action"], rows, "Students (demo accounts)"));
  }
  search.addEventListener("input", render);
  main.appendChild(field("Search students", search));
  main.appendChild(results);
  render();
}

function viewOfficerDrives(main) {
  var user = requireRole(main, ["Placement Officer"]); if (!user) return;
  main.appendChild(pageHead("Placement Officer", "Drive approvals",
    "Students only see approved drives. Approving or rejecting a drive notifies the recruiter in this demo data."));
  main.appendChild(dashNav(user, "#officer/drives"));
  var pending = state.jobs.filter(function (j) { return j.status === "Pending"; });
  main.appendChild(el("h2", "", "Waiting for approval"));
  if (!pending.length) main.appendChild(emptyBox("No drives are waiting for approval."));
  else {
    var rows = pending.map(function (job) {
      var actions = el("span");
      actions.appendChild(button("Approve", "btn btn-small", function () {
        job.status = "Approved";
        notify(job.ownerEmail, "Your sample drive \"" + job.role + "\" was approved and is now visible to students.");
        saveState(); toast("Drive approved and visible to students."); route();
      }));
      actions.appendChild(document.createTextNode(" "));
      actions.appendChild(button("Reject", "btn btn-danger btn-small", function () {
        confirmAction("Reject the drive \"" + job.role + "\"? Students will not see it.").then(function (yes) {
          if (!yes) return;
          job.status = "Rejected"; job.open = false;
          notify(job.ownerEmail, "Your sample drive \"" + job.role + "\" was not approved by the placement officer.");
          saveState(); toast("Drive rejected."); route();
        });
      }));
      return [job.role, job.company, job.location, job.packageLabel, job.programmes.join(", "), fmtDate(job.deadline), actions];
    });
    main.appendChild(makeTable(["Role", "Company", "Location", "Package", "Programmes", "Deadline", "Action"], rows, "Pending drives"));
  }
  main.appendChild(el("h2", "", "All drives"));
  var allRows = state.jobs.map(function (job) {
    return [job.role, job.company, badge(job.status), badge(job.open ? "Open" : "Closed"), fmtDate(job.deadline)];
  });
  main.appendChild(makeTable(["Role", "Company", "Approval", "State", "Deadline"], allRows, "All sample drives"));
}

function viewOfficerEvents(main) {
  var user = requireRole(main, ["Placement Officer"]); if (!user) return;
  main.appendChild(pageHead("Placement Officer", "Manage events", "Events are sample data. Changes appear on the public Events page."));
  main.appendChild(dashNav(user, "#officer/events"));
  var editing = null;
  var form = el("form"); form.noValidate = true;
  var title = textInput("title", "text");
  var date = textInput("date", "date", datePlus(7));
  var audience = textInput("audience", "text");
  var venue = textInput("venue", "text");
  var statusSel = selectInput("status", ["Open", "Scheduled", "Shortlist", "Closed"].map(function (s) { return { value: s, label: s }; }), "Open");
  var msg = el("p", "form-message"); msg.setAttribute("aria-live", "polite");
  var saveBtn = el("button", "btn", "Add event"); saveBtn.type = "submit";
  var cancelBtn = button("Cancel editing", "btn btn-ghost", function () { editing = null; form.reset(); date.value = datePlus(7); saveBtn.textContent = "Add event"; cancelBtn.hidden = true; });
  cancelBtn.hidden = true;
  form.appendChild(field("Event title", title, "Enter a title."));
  form.appendChild(field("Date", date, "Choose a future date."));
  form.appendChild(field("Audience", audience, "Say who the event is for."));
  form.appendChild(field("Venue", venue, "Enter a venue."));
  form.appendChild(field("Status", statusSel));
  var formActs = el("div", "actions"); formActs.appendChild(saveBtn); formActs.appendChild(cancelBtn);
  form.appendChild(formActs); form.appendChild(msg);
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var ok = markInvalid(title, title.value.trim().length < 3);
    ok = markInvalid(date, !date.value || date.value < datePlus(0)) && ok;
    ok = markInvalid(audience, audience.value.trim().length < 2) && ok;
    ok = markInvalid(venue, venue.value.trim().length < 2) && ok;
    if (!ok) { msg.className = "form-message error"; msg.textContent = "Check the highlighted fields."; return; }
    if (editing) {
      editing.title = title.value.trim(); editing.date = date.value; editing.audience = audience.value.trim();
      editing.venue = venue.value.trim(); editing.status = statusSel.value;
      toast("Event updated.");
    } else {
      state.events.push({ id: uid("event"), title: title.value.trim(), date: date.value, audience: audience.value.trim(), venue: venue.value.trim(), status: statusSel.value, kind: "Event" });
      toast("Event added to the Events page.");
    }
    saveState(); route();
  });
  var panel = el("section", "panel"); panel.appendChild(form); main.appendChild(panel);

  var events = state.events.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  if (!events.length) { main.appendChild(emptyBox("No events listed.")); return; }
  var rows = events.map(function (ev) {
    var actions = el("span");
    actions.appendChild(button("Edit", "btn btn-ghost btn-small", function () {
      editing = ev; title.value = ev.title; date.value = ev.date; audience.value = ev.audience;
      venue.value = ev.venue || ""; statusSel.value = ev.status;
      saveBtn.textContent = "Save event"; cancelBtn.hidden = false;
      title.focus(); window.scrollTo(0, 0);
    }));
    actions.appendChild(document.createTextNode(" "));
    actions.appendChild(button("Delete", "btn btn-danger btn-small", function () {
      confirmAction("Delete the event \"" + ev.title + "\"? Student registrations for it will also be removed.").then(function (yes) {
        if (!yes) return;
        state.events = state.events.filter(function (e) { return e.id !== ev.id; });
        state.eventRegistrations = state.eventRegistrations.filter(function (r) { return r.eventId !== ev.id; });
        saveState(); toast("Event deleted."); route();
      });
    }));
    var regs = state.eventRegistrations.filter(function (r) { return r.eventId === ev.id; }).length;
    return [fmtDate(ev.date), ev.title, ev.audience, badge(ev.status), String(regs), actions];
  });
  main.appendChild(makeTable(["Date", "Event", "Audience", "Status", "Registrations", "Action"], rows, "Sample events"));
}

function reportRows(groupBy) {
  var groups = {};
  state.applications.forEach(function (app) {
    var student = userByEmail(app.studentEmail);
    var job = jobById(app.jobId);
    if (!student || !job) return;
    var key = groupBy === "faculty" ? facultyOf(student.programme) : student.programme;
    if (!groups[key]) groups[key] = { name: key, applications: 0, offers: 0, highest: 0 };
    groups[key].applications += 1;
    if (app.status === "Offer") {
      groups[key].offers += 1;
      groups[key].highest = Math.max(groups[key].highest, Number(job.packageLpa) || 0);
    }
  });
  return Object.keys(groups).sort().map(function (k) { return groups[k]; });
}
function barChart(rows, valueKey, label) {
  var wrap = el("div");
  var max = Math.max.apply(null, rows.map(function (r) { return r[valueKey]; }).concat([1]));
  rows.forEach(function (r) {
    var row = el("div", "bar-row");
    row.appendChild(el("span", "", r.name));
    var track = el("div", "bar-track");
    var fill = el("div", "bar-fill"); fill.style.width = Math.round((r[valueKey] / max) * 100) + "%";
    track.appendChild(fill); row.appendChild(track);
    row.appendChild(el("strong", "", String(r[valueKey])));
    wrap.appendChild(row);
  });
  wrap.setAttribute("aria-label", label);
  return wrap;
}
function csvCell(value) {
  var s = String(value === null || value === undefined ? "" : value);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function buildReportCsv() {
  var lines = [["Group type", "Group", "Applications", "Offers", "Highest package among offers (LPA)"].join(",")];
  [["Faculty", reportRows("faculty")], ["Programme", reportRows("programme")]].forEach(function (pair) {
    pair[1].forEach(function (r) {
      lines.push([pair[0], r.name, r.applications, r.offers, r.offers ? r.highest : ""].map(csvCell).join(","));
    });
  });
  return lines.join("\n") + "\n";
}
function viewReports(main) {
  var user = requireRole(main, ["Placement Officer"]); if (!user) return;
  main.appendChild(pageHead("Placement Officer", "Reports",
    "Calculated from the demo data in this browser. Nothing here is hard-coded, and all drives are sample data."));
  main.appendChild(dashNav(user, "#officer/reports"));
  [["By faculty", reportRows("faculty")], ["By programme", reportRows("programme")]].forEach(function (pair) {
    main.appendChild(el("h2", "", pair[0]));
    if (!pair[1].length) { main.appendChild(emptyBox("No applications yet, so there is nothing to report.")); return; }
    main.appendChild(makeTable(["Group", "Applications", "Offers", "Highest package among offers"],
      pair[1].map(function (r) { return [r.name, String(r.applications), String(r.offers), r.offers ? r.highest.toFixed(1) + " LPA" : "-"]; }),
      pair[0] + " report"));
    main.appendChild(el("h3", "", "Applications chart"));
    main.appendChild(barChart(pair[1], "applications", pair[0] + " applications chart"));
  });
  var acts = el("div", "actions");
  acts.appendChild(button("Download report as CSV", "btn", function () {
    var blob = new Blob([buildReportCsv()], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = el("a"); a.href = url; a.download = "lu-placemate-report.csv";
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast("CSV report downloaded.");
  }));
  main.appendChild(acts);
}

/* ---------- routing ---------- */
function renderAuthNav() {
  var host = document.getElementById("authNav");
  if (!host) return;
  while (host.firstChild) host.removeChild(host.firstChild);
  var user = currentUser();
  if (user) {
    host.appendChild(link("#dashboard", "Dashboard"));
    var unread = state.notifications.filter(function (n) { return n.email === user.email && !n.read; }).length;
    host.appendChild(link("#notifications", unread ? "Notifications (" + unread + ")" : "Notifications"));
    host.appendChild(button("Logout", "btn btn-ghost btn-small", logout));
  } else {
    host.appendChild(link("#login", "Login"));
    host.appendChild(link("#register", "Register", "btn btn-small"));
  }
}

var TITLES = {
  home: "LU PlaceMate — Placement portal concept", about: "About — LU PlaceMate",
  jobs: "Open drives — LU PlaceMate", programmes: "Programmes — LU PlaceMate",
  events: "Events — LU PlaceMate", contact: "Contact — LU PlaceMate",
  how: "How applications work — LU PlaceMate", login: "Login — LU PlaceMate",
  register: "Register — LU PlaceMate", dashboard: "Dashboard — LU PlaceMate"
};

function route() {
  var main = document.getElementById("main");
  var hash = (location.hash || "#home").replace(/^#/, "");
  var parts = hash.split("/").filter(Boolean);
  var page = parts[0] || "home";
  while (main.firstChild) main.removeChild(main.firstChild);
  main.setAttribute("aria-busy", "true");
  renderAuthNav();
  Array.prototype.forEach.call(document.querySelectorAll(".primary-nav a"), function (a) {
    if (a.getAttribute("href") === "#" + page) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  var nav = document.getElementById("primaryNav");
  var menuBtn = document.getElementById("menuBtn");
  if (nav) nav.classList.remove("open");
  if (menuBtn) { menuBtn.setAttribute("aria-expanded", "false"); menuBtn.setAttribute("aria-label", "Open menu"); }

  try {
    if (page === "home") viewHome(main);
    else if (page === "about") viewAbout(main);
    else if (page === "programmes") viewProgrammes(main);
    else if (page === "how") viewHow(main);
    else if (page === "contact") viewContact(main);
    else if (page === "jobs") viewJobs(main);
    else if (page === "job") viewJobDetail(main, parts[1]);
    else if (page === "events") viewEvents(main);
    else if (page === "login") viewAuth(main, "login");
    else if (page === "register") viewAuth(main, "register");
    else if (page === "dashboard") viewDashboard(main);
    else if (page === "profile") viewProfile(main);
    else if (page === "applications") viewApplications(main);
    else if (page === "notifications") viewNotifications(main);
    else if (page === "recruiter" && parts[1] === "company") viewCompany(main);
    else if (page === "recruiter" && parts[1] === "drives") viewRecruiterDrives(main);
    else if (page === "recruiter" && parts[1] === "new") {
      var recruiter = requireRole(main, ["Recruiter"]); if (recruiter) driveForm(main, recruiter, null);
    } else if (page === "recruiter" && parts[1] === "edit") {
      var editor = requireRole(main, ["Recruiter"]);
      if (editor) {
        var existing = jobById(parts[2]);
        if (existing && existing.ownerEmail === editor.email) driveForm(main, editor, existing);
        else { main.appendChild(pageHead("Recruiter", "Drive not found")); main.appendChild(emptyBox("That drive does not exist, or it belongs to another recruiter.")); }
      }
    }
    else if (page === "recruiter" && parts[1] === "applicants") viewApplicants(main);
    else if (page === "recruiter" && parts[1] === "talks") viewTalks(main);
    else if (page === "officer" && parts[1] === "students") viewOfficerStudents(main);
    else if (page === "officer" && parts[1] === "drives") viewOfficerDrives(main);
    else if (page === "officer" && parts[1] === "events") viewOfficerEvents(main);
    else if (page === "officer" && parts[1] === "reports") viewReports(main);
    else {
      main.appendChild(pageHead("Not found", "Page not found"));
      main.appendChild(emptyBox("That page does not exist in this demo. Use the menu above, or go back to the home page."));
      var acts = el("div", "actions"); acts.appendChild(link("#home", "Go to home", "btn"));
      main.appendChild(acts);
    }
  } catch (error) {
    while (main.firstChild) main.removeChild(main.firstChild);
    main.appendChild(pageHead("Error", "Something went wrong"));
    main.appendChild(emptyBox("This page could not be shown. Try refreshing, or reset the demo data from the footer."));
    if (window.console && console.error) console.error(error);
  }
  document.title = TITLES[page] || "LU PlaceMate";
  main.removeAttribute("aria-busy");
  main.classList.remove("route-in"); void main.offsetWidth; main.classList.add("route-in");
  window.scrollTo(0, 0);
}

/* ---------- startup ---------- */
function init() {
  applyTheme(storageGet(THEME_KEY) === "dark" ? "dark" : "light");
  document.getElementById("themeBtn").addEventListener("click", function () {
    var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    storageSet(THEME_KEY, next); applyTheme(next);
    toast(next === "dark" ? "Dark theme on." : "Light theme on.");
  });
  var menuBtn = document.getElementById("menuBtn");
  var nav = document.getElementById("primaryNav");
  menuBtn.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });
  document.getElementById("resetBtnFooter").addEventListener("click", function () {
    confirmAction("Reset all demo data? Registered accounts, applications and edits in this browser will be removed.").then(function (yes) {
      if (yes) resetDemoData();
    });
  });
  window.addEventListener("hashchange", route);
  route();
}

/* Small read-only hook so the flow can be checked in automated tests. */
window.LUPlaceMate = {
  getState: function () { return state; },
  buildReportCsv: buildReportCsv,
  eligibility: eligibility,
  resetDemoData: resetDemoData
};

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
