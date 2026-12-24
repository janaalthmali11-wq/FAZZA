import {createTracker, consent, setConsent, susQuestions, susScore} from "./ux-metrics.js";
import { peer, stop } from "./peer.js";
import { mount, stopSharing } from "./sharing.js";
const $ = (s) => document.querySelector(s), view = $("#view"), id = () => crypto.randomUUID();
const blank = () => ({
  borrow: [],
  offer: "",
  replies: {},
  pm: (/* @__PURE__ */ new Date()).getHours() >= 17
});
let config, signedIn=false;
let state = JSON.parse(localStorage.getItem("fazza-state")) || blank(), events = JSON.parse(localStorage.getItem("fazza-events")) || [], cloud, mode = "Offline", page = "welcome", attempt, toast, prior;
const tracker = createTracker(e => cloud?.metric ? cloud.metric(e).catch(() => announce("Optional analytics could not sync.")) : Promise.resolve(), () => consent() && !!cloud?.metric);
function announce(s) {
  clearTimeout(toast);
  $("#alert").textContent = s;
  toast = setTimeout(() => $("#alert").textContent = "", 3200);
}
function failed() {
  mode = "Sync error · check Activity";
  announce(mode);
}
function save() {
  if (cloud) cloud.save(state).catch(failed);
  else localStorage.setItem("fazza-state", JSON.stringify(state));
}
function log(kind, value = 1) {
  tracker.event(page, kind, value);
  const e = { task: page, attempt, kind, value, time: Date.now(), id: id() };
  events.unshift(e);
  events = events.slice(0, 80);
  if (cloud) cloud.record(e).catch(failed);
  else localStorage.setItem("fazza-events", JSON.stringify(events));
}
function contrast(on, why) {
  document.body.classList.toggle("hc", on);
  $("#contrast").setAttribute("aria-pressed", on);
  log(why, +on);
  announce("High contrast " + (on ? "on" : "off"));
}
$("#contrast").onclick = () => contrast(!document.body.classList.contains("hc"), "manual contrast");
$("#log").onclick = () => {
  if (!signedIn) return;
  if (page !== "activity") {
    prior = page;
    draw("activity");
  } else draw(prior);
};
const button = (s, to, c = "") => '<button type="button" class="' + c + '" data-to="' + to + '">' + s + "</button>", primary = (s, to) => button(s, to, "primary"), actions = (...a) => '<div class="actions">' + a.join("") + "</div>", home = () => button("Back to Home", "home"), box = (s) => '<div class="panel">' + s + "</div>", heading = (s) => '<h2 class="center">' + s + "</h2>", row = (s, to) => button(s, to, "row"), tabs = (a, b, v) => '<div class="tabs">' + [a, b].map(
  (t) => '<button type="button" aria-pressed="' + (t === v) + '" data-to="' + t + '">' + t + "</button>"
).join("") + "</div>";
function draw(next) {
  if (!signedIn && !["welcome","signin","signup"].includes(next)) next="signin";
  stopSharing();
  stop();
  tracker.navigate(page, next);
  page = next;
  attempt = id();
  $("#alert").textContent = "";
  $("#log").textContent = page === "activity" ? "Close activity" : "Activity";
  let title = "", back = "home", s = "";
  switch (page) {
    case "welcome":
      s = '<img class="welcome" src="assets/welcome.png" alt=""><h1 class="intro">Welcome to Fazza</h1><p class="center lead">Borrow what you need on campus, help others, and coordinate pickup.</p>' + actions(primary("Get started", "signin"));
      break;
    case "signin":
    case "signup":
      title = page === "signup" ? "Create account" : "Log in";
      back = "welcome";
      s = '<div class="login-intro"><img src="assets/icon192.png" alt="" width="64" height="64"><h2>'+ (page==="signup"?"Join Fazza":"Welcome back") +'</h2><p>Campus borrowing and helping.</p></div>' +
      (config?.database!=="Firebase"?'<div class="panel"><small>Local test mode · use a fictional email and test password. Accounts and test data disappear when the server stops.</small></div>':'') +
      '<form id="auth-form"><label>Email<input name="email" type="email" autocomplete="email" required placeholder="student@example.com"></label><label>Password<input name="password" type="password" autocomplete="'+(page==="signup"?"new-password":"current-password")+'" minlength="6" maxlength="128" required placeholder="At least 6 characters"></label><p id="auth-error" role="alert"></p><button class="primary">'+(page==="signup"?"Create account":"Log in")+'</button></form>' +
      button(page==="signup"?"Already have an account? Log in":"New to Fazza? Create account",page==="signup"?"signin":"signup");
      break;
    case "settings":
      title="Account settings";
      s='<label class="analytics-consent"><input id="analytics-opt" type="checkbox" '+(consent()?"checked":"")+'>Share optional usability statistics for the course evaluation (no contact details or content).</label>'+button("Sign out","logout")+home();
      break;
    case "celebration":
      title="Thank you!";
      s='<section class="celebrate"><div class="celebrate-icon" aria-hidden="true">✓</div><h2>Fazza makes a difference!</h2><p>Thank you for helping your campus community. You make the world better.</p><small>Item handoff confirmed.</small></section>'+primary("Back to Home","home")+button("My requests","mineNeeds");
      break;
    case "home":
      title = "Fazza";
      back = "settings";
      s = "<h2>Good " + (state.pm ? "evening" : "morning") + '</h2><div class="kit"><b>Class essentials</b><br>Pens, pencils and a calculator for class.</div>' + button("<b>I need an item</b><br>Choose what to borrow", "needs", "primary path") + button('<b>I can help</b><br>Browse student requests<br><small id="help-count" aria-live="polite">Checking available requests…</small>', "board", "location path") + button("<b>My requests</b><br>Track pickups and returns", "mineNeeds", "path") + '<div id="peer"></div>' + '<div class="duo">' + button("Offer an item", "lend") + button("Campus offers", "borrow") + "</div>" + button("Usability feedback", "feedback") + button("Account settings", "settings") + '<small><a href="dashboard.html">Monitoring dashboard</a> · Authorized team only</small>';
      break;
    case "needs":
    case "board":
    case "location":
    case "reviewNeed":
    case "cancelNeed":
    case "mineNeeds":
    case "detail":
    case "score":
      title = { needs: "Choose item", board: "Browse requests", location: "Meeting point", reviewNeed: "Review request", cancelNeed: "Cancel request?", mineNeeds: "My requests", detail: "Request details", score: "Fazza Score",  }[page];
      back = { location: "needs", reviewNeed: "location", cancelNeed: "detail", detail: "mineNeeds",  }[page] || "home";
      s = '<div id="peer" aria-busy="false">Loading…</div>';
      break;
    case "borrow":
    case "track":
    case "lend":
    case "mine":
    case "listing":
    case "loanDetail":
      title = {
        borrow: "Borrow an item",
        track: "My requests",
        lend: "Offer an item",
        mine: "My offers",
        
        listing: "Review request",
        loanDetail: "Request details"
      }[page];
      if (page === "loanDetail") back = "track";
      if (page === "listing") back = "borrow";
      s = '<div id="live"></div>';
      break;
    case "feedback":
      title = "Usability feedback";
      s = '<p>Optional feedback for the usability study. No names or free-text responses.</p>' + (!consent() || !cloud?.metric ? box("To share feedback, enable optional analytics in Account settings and connect to Firebase.") + button("Analytics settings","settings") : '<form id="feedback-form"><label>Overall experience<select name="sentiment" required><option value="">Select a rating</option><option value="1">Positive</option><option value="0">Neutral</option><option value="-1">Negative</option></select></label><details><summary>Optional System Usability Scale (SUS)</summary><p>1 = Strongly disagree; 5 = Strongly agree. Answer all 10 or leave all blank.</p>' + susQuestions.map((q,i)=>'<label>'+ (i+1) + '. '+q+'<select name="sus'+i+'"><option value="">Not answered</option>'+[1,2,3,4,5].map(n=>'<option>'+n+'</option>').join("")+'</select></label>').join("") + '</details><div id="feedback-error" role="alert"></div><button class="primary">Submit feedback</button></form>') + home();
      break;
    case "activity":
      title = "Activity";
      back = prior;
      s = box(
        "<b>" + mode + "</b>Latest 80 events · This browser only."
      ) + '<div id="list"></div>' + actions(button("Close activity", prior));
      break;
  }
  view.innerHTML = (title ? '<header><button class="plain" aria-label="Back" data-to="' + back + '">‹</button><h1>' + title + "</h1></header>" : "") + s;
  if ($("#peer")) peer({ page, draw, button, primary, box, log, contrast, announce });
  if ($("#live"))
    mount({
      page,
      draw,
      announce,
      log,
      contrast,
      cloud,
      box,
      button,
      primary,
      root: $("#live")
    });
  if (page === "activity") showEvents();
  if ($("#auth-form")) $("#auth-form").onsubmit = async e => {
    e.preventDefault();const form=e.target, data=new FormData(form), register=page==="signup";form.querySelector("button").disabled=true;
    try{
      const {connect}=await import("./cloud.js");
      cloud=await connect(config,{email:data.get("email"),password:data.get("password"),register});
      state=await cloud.load()||blank(); setConsent(false); signedIn=true;mode=config.database==="Firebase"?"Firebase · Cloud Firestore connected":"Local test database";
      form.reset();draw("home");
    }catch(err){$("#auth-error").textContent=err.code==="permission-denied"?"Account signed in, but Firestore rules need the Phase 4 update.": "Could not sign in. Check credentials, provider or connection.";form.querySelector("button").disabled=false;}
  };
  if ($("#analytics-opt")) $("#analytics-opt").onchange = e => setConsent(e.target.checked);
  if ($("#feedback-form")) $("#feedback-form").onsubmit = e => {
    e.preventDefault();
    const d = new FormData(e.target), answers = susQuestions.map((_,i)=>d.get("sus"+i));
    if (answers.some(Boolean) && !answers.every(Boolean)) { $("#feedback-error").textContent = "Please answer all 10 SUS questions or leave all blank."; return; }
    tracker.feedback(Number(d.get("sentiment")), answers.every(Boolean) ? susScore(answers.map(Number)) : null);
    draw("home"); announce("Feedback submitted for syncing.");
  };
  if ($("header")) $("header").insertAdjacentHTML("beforeend", '<button class="access" aria-label="Accessibility" aria-expanded="false">♿︎</button>');
  const h = $("h1");
  h.tabIndex = -1;
  h.focus({ preventScroll: true });
  scrollTo(0, 0);
}
async function showEvents() {
  const target = $("#list");
  try {
    const data = cloud ? await cloud.list() : events;
    target.textContent = data.length ? "" : "No events yet.";
    for (const e of data) {
      const el = document.createElement("div");
      el.className = "entry";
      el.textContent = new Date(e.time).toLocaleTimeString() + " · " + e.task + " · " + e.kind + " · " + e.value;
      target.append(el);
    }
  } catch {
    target.textContent = "Could not load cloud events. Check your connection.";
  }
}
view.onclick = (e) => {
  if (e.target.closest(".access")) {
    const b = e.target.closest(".access");
    if ($("#settings")) {
      $("#settings").remove();
      b.setAttribute("aria-expanded", "false");
      return;
    }
    b.setAttribute("aria-expanded", "true");
    $("header").insertAdjacentHTML("afterend", '<div id="settings" class="panel">' + ["Larger text", "High contrast", "Reduced motion"].map((x, i) => '<button data-mode="' + i + '" aria-pressed="' + document.body.classList.contains(["large", "hc", "still"][i]) + '">' + x + "</button>").join("") + "</div>");
    return;
  }
  if (e.target.hasAttribute("data-mode")) {
    const mode2 = ["large", "hc", "still"][+e.target.dataset.mode], on = !document.body.classList.contains(mode2);
    if (mode2 === "hc") contrast(on, "manual contrast");
    else document.body.classList.toggle(mode2, on);
    e.target.setAttribute("aria-pressed", on);
    return;
  }
  const t = e.target.closest("[data-to]")?.dataset.to;
  if (!t) return;
  if(t==="logout"){(async()=>{try{await cloud?.signOut?.();}finally{location.reload();}})();return;}
  let next = t;
  switch (t) {
    case "Morning":
    case "Evening":
      state.pm = t === "Evening";
      next = "home";
      break;
  }
  if (next !== t) {
    log(t);
    save();
  }
  draw(next);
};
async function boot(){
  try{
    config=await (await fetch("cloud-config.json",{cache:"no-store"})).json();
    if(["127.0.0.1","localhost"].includes(location.hostname) && new URLSearchParams(location.search).get("db")!=="firebase")config.database="D1";
    draw("welcome");
    if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{});
  }catch{view.textContent="Could not load Fazza. Reload to retry.";}
}
boot();
