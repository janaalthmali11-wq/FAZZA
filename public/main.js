import {createUxTracker} from "./ux-metrics.js?v=28";
import { peer, stop, openRequest } from "./peer.js?v=28";
import { renderFlow, stopFlow, setFlowRequest, resetFlow, selectHelpOffers } from "./flow-ui.js?v=28";
import { renderFigma } from "./figma-ui.js?v=28";
import { sessionFetch, connect } from "./cloud.js?v=28";
import { mount, stopSharing } from "./sharing.js?v=28";
const $ = (s) => document.querySelector(s), view = $("#view"), id = () => crypto.randomUUID();
const blank = () => ({
  borrow: [],
  offer: "",
  replies: {},
  pm: (/* @__PURE__ */ new Date()).getHours() >= 17
});
let config;
let state = JSON.parse(localStorage.getItem("fazza-state")) || blank(), events = JSON.parse(localStorage.getItem("fazza-events")) || [], cloud, mode = "Offline", page = "welcome", attempt, toast, prior;
// The separate monitoring dataset is only created for consenting QA sessions.
const uxStatus = new URLSearchParams(location.search).get('ux');
if (uxStatus === '0') sessionStorage.removeItem('fazza-ux-consent');
if (uxStatus === '1' && !sessionStorage.getItem('fazza-ux-consent')) {
  if (window.confirm('Join the voluntary usability test? Fazza will record only anonymous screen events, request completion time, errors and accessibility triggers in Firebase. No names, contact details, messages or entered item data are collected. Cancel to use the app without this test tracking.')) sessionStorage.setItem('fazza-ux-consent','yes');
}
const ux = createUxTracker({
  enabled:()=>sessionStorage.getItem('fazza-ux-consent')==='yes' && !!cloud?.recordMetric,
  emit:event=>{ cloud?.recordMetric?.(event).catch(error=>console.warn('Optional UX metric not recorded:',error.code||error.message)); }
});
function announce(s) {
  clearTimeout(toast);
  $("#alert").textContent = s;
  toast = setTimeout(() => $("#alert").textContent = "", 3200);
}
function failed() {
  mode = "Sync error · check your connection";
  announce(mode);
}
function save() {
  if (cloud) cloud.save(state).catch(failed);
  else localStorage.setItem("fazza-state", JSON.stringify(state));
}
function log(kind, value = 1) {
  ux.log(kind,value);
  const e = { task: page, attempt, kind, value, time: Date.now(), id: id() };
  events.unshift(e);
  events = events.slice(0, 80);
  if (cloud) cloud.record(e).catch(failed);
  else localStorage.setItem("fazza-events", JSON.stringify(events));
}
function contrast(on, why) {
  document.body.classList.toggle("hc", on);
  localStorage.setItem("fazza-access-hc", on ? "1" : "0");
  log(why, +on);
  announce("High contrast " + (on ? "on" : "off"));
}
const button = (s, to, c = "") => '<button type="button" class="' + c + '" data-to="' + to + '">' + s + "</button>", primary = (s, to) => button(s, to, "primary"), actions = (...a) => '<div class="actions">' + a.join("") + "</div>", home = () => button("Back to Home", "home"), box = (s) => '<div class="panel">' + s + "</div>", heading = (s) => '<h2 class="center">' + s + "</h2>", row = (s, to) => button(s, to, "row"), tabs = (a, b, v) => '<div class="tabs">' + [a, b].map(
  (t) => '<button type="button" aria-pressed="' + (t === v) + '" data-to="' + t + '">' + t + "</button>"
).join("") + "</div>";
function draw(next) {
  if (next === "helpOffers") { selectHelpOffers(); next = "mineNeeds"; }
  stopFlow();
  stopSharing();
  stop();
  if (next === "activity" && page !== "activity") prior = page;
  ux.navigate(next);
  page = next;
  attempt = id();
  $("#alert").textContent = "";
  if (renderFlow(page, view, {state, draw, contrast, log, announce, logout, openRequest, updateProfile})) {scrollTo(0,0);return;}
  if (renderFigma(page, view, {state, draw, contrast, log, announce, authenticate, logout, postNeed, openRequest})) return;
  let title = "", back = "home", s = "";
  switch (page) {
    case "welcome":
      s = '<img class="welcome" src="assets/welcome.png" alt=""><h1 class="intro">Welcome to Fazza</h1><p class="center lead">Borrow what you need on campus, help others, and coordinate pickup.</p>' + actions(primary("Get started", "signin"));
      break;
    case "signin":
      title = "Campus exchange";
      back = "welcome";
      s = heading("Share with other students") + box("Your offers, requests and messages are linked to this browser profile. Use your own device. Clearing browser data removes your access.") + "<p>Arrange pickups in public campus spaces. Keep personal details out of listings and messages.</p>" + actions(primary("Continue", "home"));
      break;
    case "home":
      title = "Fazza";
      back = "signin";
      s = "<h2>Good " + (state.pm ? "evening" : "morning") + '</h2><div class="kit"><b>Class essentials</b><br>Pens, pencils and a calculator for class.</div>' + button("<b>I need an item</b><br>Choose what to borrow", "needs", "primary path") + button("<b>I can help</b><br>Browse student requests", "board", "location path") + button("<b>My requests</b><br>Track pickups and returns", "mineNeeds", "path") + '<div id="peer"></div>' + button("Messages", "threads") + '<div class="duo">' + button("Offer an item", "lend") + button("Campus offers", "borrow") + "</div>";
      break;
    case "needs":
    case "board":
    case "location":
    case "reviewNeed":
    case "cancelNeed":
    case "mineNeeds":
    case "threads":
    case "detail":
    case "score":
    case "consent":
    case "talk":
      title = { needs: "Choose item", board: "Browse requests", location: "Meeting point", reviewNeed: "Review request", cancelNeed: "Cancel request?", mineNeeds: "My requests", threads: "Messages", detail: "Request details", score: "Fazza Score", consent: "Contact choice", talk: "Private chat" }[page];
      back = { location: "needs", reviewNeed: "location", cancelNeed: "detail", detail: "mineNeeds", talk: "detail", consent: "detail" }[page] || "home";
      s = '<div id="peer" aria-busy="false">Loading…</div>';
      break;
    case "borrow":
    case "track":
    case "lend":
    case "mine":
    case "inbox":
    case "listing":
    case "chat":
      title = {
        borrow: "Borrow an item",
        track: "My requests",
        lend: "Offer an item",
        mine: "My offers",
        inbox: "Messages",
        listing: "Review request",
        chat: "Chat"
      }[page];
      if (page === "chat") back = "inbox";
      if (page === "mine") back = "profile";
      if (page === "listing") back = "borrow";
      s = (page === "mine" ? '<div class="offers-switch legacy-offers" aria-label="Offer type">'+button("Help offers","helpOffers")+button("Listed items","mine","selected")+'</div>' : "") + '<div id="live"></div>';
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
  if (!["welcome","signin","signup"].includes(page)) {
    const active = ["borrow","lend","listing","needs","location","reviewNeed"].includes(page) ? "items" : ["track","mine","inbox","chat","activity"].includes(page) ? "profile" : "home";
    const nav = [["home","🏠","Home"],["items","🎒","Items"],["profile","👤","My profile"]].map(([to, icon, label]) => '<button type="button" data-to="'+to+'"'+(active===to?' class="active" aria-current="page"':'')+'><span aria-hidden="true">'+icon+'</span>'+label+'</button>').join("");
    view.insertAdjacentHTML("beforeend", '<nav class="live-nav" aria-label="Main navigation">'+nav+'</nav>');
  }
  if ($("header")) $("header").insertAdjacentHTML("beforeend", '<button class="access" aria-label="Accessibility" aria-expanded="false">♿︎</button>');
  const h = $("h1");
  if(h){h.tabIndex = -1; h.focus({ preventScroll: true });}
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
async function authenticate(join, data) {
  resetFlow();
  if (!cloud) throw Error("Connection unavailable. Please retry.");
  if (cloud.authenticate) {
    await cloud.authenticate(join, data.email, data.password, data.name);
    cloud = await connect(config);
    state = await cloud.load() || blank();
  } else if (!["127.0.0.1","localhost"].includes(location.hostname)) throw Error("Email authentication is unavailable. Check Firebase configuration.");
  state.name = join ? data.name : (state.name || cloud.account?.name || data.name);
  state.email = cloud.account?.email || data.email;
  save();
}
async function updateProfile(patch) {
  if (typeof patch.avatar !== "string" || patch.avatar.length > 120000 ||
      (patch.avatar && !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(patch.avatar))) throw Error("Invalid profile details.");
  const current = state, next = {...state, avatar:patch.avatar};
  if (cloud) await cloud.save(next);
  else localStorage.setItem("fazza-state", JSON.stringify(next));
  if (state===current) Object.assign(state,next);
}
async function logout() {
  ux.stop();
  resetFlow();
  if (cloud?.logout) {
    await cloud.logout();
    cloud = await connect(config);
    state = await cloud.load() || blank();
  } else { state=blank(); localStorage.removeItem("fazza-live-session"); }
}
async function postNeed(item, spot, durationMinutes) {
  const response = await sessionFetch("/api/help", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"post",item,spot,durationMinutes})});
  if(!response.ok) throw Error("Could not post request. Try again.");
  const record=await response.json();
  log("post");setFlowRequest(record.id);openRequest(record.id);draw("detail");
}
async function boot() {
  try {
    config = await (await fetch("cloud-config.json", { cache: "no-store" })).json();
    const choice = new URLSearchParams(location.search).get("db");
    if (choice === "legacy" || !choice && ["127.0.0.1", "localhost"].includes(location.hostname)) config.database = "D1";
    if (config) {
      view.textContent = "Connecting to Fazza…";
      let db;
      try {
        db = await connect(config);
        if (config.database === "Firebase") localStorage.setItem("fz-activated", config.projectId);
      } catch (error) {
        if (choice || localStorage.getItem("fz-activated") === config.projectId) throw error;
        config.database = "D1";
        db = await connect(config);
        const notice = document.createElement("small");
        notice.textContent = "Firebase unavailable · Using the separate D1 database.";
        view.before(notice);
      }
      state = await db.load() || blank();
      cloud = db;
      mode = config.database === "Firebase" ? "Firebase · Cloud Firestore connected" : "D1 · Legacy database";
    }
  } catch (err) {
    view.innerHTML = '<h1>Connection unavailable</h1><p id="reason"></p><button class="primary" id="retry">Retry connection</button><a href="?db=legacy">Open previous D1 version</a>';
    $("#reason").textContent = err.code === "permission-denied" ? "Firestore access denied. Check the published rules for fazza-49e54." : "Check Firebase access and your connection. " + (err.code || "");
    $("#retry").onclick = () => location.reload();
    return;
  }
  if(cloud?.account){state.name ||= cloud.account.name;state.email ||= cloud.account.email;}
  draw(cloud?.account ? "home" : "welcome");
  if ("serviceWorker" in navigator)
    navigator.serviceWorker.register("./sw.js", {updateViaCache:"none"}).catch(() => {
    });
}
boot();
