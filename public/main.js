import { peer, stop } from "./peer.js";
import { mount, stopSharing } from "./sharing.js";
const $ = (s) => document.querySelector(s), view = $("#view"), id = () => crypto.randomUUID();
const blank = () => ({
  borrow: [],
  offer: "",
  replies: {},
  pm: (/* @__PURE__ */ new Date()).getHours() >= 17
});
let state = JSON.parse(localStorage.getItem("fazza-state")) || blank(), events = JSON.parse(localStorage.getItem("fazza-events")) || [], cloud, mode = "Offline", page = "welcome", attempt, toast, prior;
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
  if (page !== "activity") {
    prior = page;
    draw("activity");
  } else draw(prior);
};
const button = (s, to, c = "") => '<button type="button" class="' + c + '" data-to="' + to + '">' + s + "</button>", primary = (s, to) => button(s, to, "primary"), actions = (...a) => '<div class="actions">' + a.join("") + "</div>", home = () => button("Back to Home", "home"), box = (s) => '<div class="panel">' + s + "</div>", heading = (s) => '<h2 class="center">' + s + "</h2>", row = (s, to) => button(s, to, "row"), tabs = (a, b, v) => '<div class="tabs">' + [a, b].map(
  (t) => '<button type="button" aria-pressed="' + (t === v) + '" data-to="' + t + '">' + t + "</button>"
).join("") + "</div>";
function draw(next) {
  stopSharing();
  stop();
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
      if (page === "listing") back = "borrow";
      s = '<div id="live"></div>';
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
async function boot() {
  try {
    const config = await (await fetch("cloud-config.json", { cache: "no-store" })).json();
    const choice = new URLSearchParams(location.search).get("db");
    if (choice === "legacy" || !choice && ["127.0.0.1", "localhost"].includes(location.hostname)) config.database = "D1";
    if (config) {
      view.textContent = "Connecting to Fazza…";
      const { connect } = await import("./cloud.js");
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
        document.querySelector("footer").before(notice);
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
  draw("welcome");
  if ("serviceWorker" in navigator)
    navigator.serviceWorker.register("./sw.js").catch(() => {
    });
}
boot();
