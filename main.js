import {refreshCoast,showCard} from "./concierge.js?v=fcb92434efdecefc";
import {worldDirection} from "./coast-view.js?v=fcb92434efdecefc";
import { InactivityTimer } from "./inactivity.js?v=fcb92434efdecefc";
import { PROJECTS, RESORT_STAFF, level } from "./resort.js?v=fcb92434efdecefc";
import { CAMPAIGN, nextEvent, startEvent, applyCampaign } from "./campaign.js?v=fcb92434efdecefc";
import {
  FrameClock,
  performanceProfile,
  readSmoothPreference,
} from "./performance.js?v=fcb92434efdecefc";
import { mountFeedback } from "./feedback.js?v=fcb92434efdecefc";
import { preloadFurniture } from "./furniture.js?v=fcb92434efdecefc";
import {
  RESTORATION,
  nextRestoration,
  restorationReady,
  finishRestoration,
} from "./restoration.js?v=fcb92434efdecefc";
import { createSeaAmbience } from "./ambience.js?v=fcb92434efdecefc";
import { createSoundEffects } from "./sound-effects.js?v=fcb92434efdecefc";
import { DECOR, decorAvailable, decorProgress, selectDecor } from "./decor.js?v=fcb92434efdecefc";
import { openingTask } from "./onboarding.js?v=fcb92434efdecefc";
import { BUILD } from "./build-config.js?v=fcb92434efdecefc";
import { BrowserSaveStore } from "./save-store.js?v=fcb92434efdecefc";
import { PlaytestLog } from "./playtest.js?v=fcb92434efdecefc";
import {
  OPENING_STEPS,
  openingComplete,
  grantOpeningHelp,
  nextOpeningStep,
  applyOpeningPolicy,
  fitsOpening,
} from "./opening.js?v=fcb92434efdecefc";
import {
  createGame,
  update,
  serialize,
  PADS,
  padPosition,
  ROOMS,
  CLEAN_SPOTS,
  roomCount,
  roomForPad,
  unlocked,
  workRate,
  moveRate,
  benefit,
  wageRate,
  onDuty,
  staffCount,
  price,
  complete,
  label,
  RECEPTION,
  RESTAURANT_SERVICE,
  roomRate,
  distance,
} from "./model.js?v=fcb92434efdecefc";
import {
  createHotel,
  serializeHotel,
  updateHotel,
  transferStaff,
  releaseStaff,
  totalWages,
  payrollRecovery,
  toggleBookings,
  floorMetrics,
  LIFT,
  travel,
} from "./hotel.js?v=fcb92434efdecefc";
import { HotelView } from "./view.js?v=fcb92434efdecefc";
import { RooftopView } from "./rooftop-view.js?v=fcb92434efdecefc";
import { roofValue } from "./rooftop.js?v=fcb92434efdecefc";
import { CHAPTERS, nextChapter, claimChapter } from "./journey.js?v=fcb92434efdecefc";
import { parseSave, SaveConflictError } from "./saves.js?v=fcb92434efdecefc";
const $ = (s) => document.querySelector(s),
  canvas = $("#game");
const storage = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key),
};
let saveStore = new BrowserSaveStore(storage, BUILD.namespace);
const nativeStorage = window.Capacitor?.getPlatform() === "ios";
let nativeInactive = false;
let savePending = Promise.resolve(),
  replacingHotel = false;
function queueSave(operation) {
  const result = savePending.then(operation);
  savePending = result.catch(() => {});
  return result;
}
const playtest = new PlaytestLog(
  storage,
  (BUILD.namespace || "prototype") + ":playtest",
  BUILD.version,
  { available: BUILD.logging && document.body.dataset.hotelPreview !== "true" },
);
let lastSavedRaw = null,
  saveConflict = false;
let saved,
  recoveredSave = false;
try {
  if (document.body.dataset.hotelPreview !== "true") {
    if (nativeStorage) {
      const { createNativeSaveStore } = await import("./native-save-store.js?v=fcb92434efdecefc");
      saveStore = await createNativeSaveStore(saveStore);
    }
    const loaded = await saveStore.load();
    lastSavedRaw = saveStore.raw();
    saved = loaded.value;
    recoveredSave = loaded.recovered;
  }
} catch (error) {
  if (nativeStorage) {
    $("#loading").textContent =
      "Your hotel could not be opened safely. Your saved files have been kept. Close and reopen Palm House to retry.";
    throw error;
  }
}
// Keep touch controls above the actual task panel, including wrapped upgrade details.
const footerLayout = new ResizeObserver(() => {
  const footer = document.querySelector("footer");
  document.documentElement.style.setProperty(
    "--hud-bottom",
    Math.ceil(
      footer.getBoundingClientRect().height +
        (parseFloat(getComputedStyle(footer).bottom) || 0) +
        12,
    ) + "px",
  );
});
footerLayout.observe(document.querySelector("footer"));
const preview = document.body.dataset.hotelPreview === "true";
if (preview)
  saved = {
    version: 5,
    cash: 31000,
    expanded: true,
    elevator: true,
    levels: [2, 2, 2, 2, 2, 2],
    staff: { receptionist: 1, cleaner: 1, runner: 1 },
    pool: true,
    cafe: true,
    upper: {
      version: 5,
      floor: 1,
      levels: [1, 0, 0, 0, 0, 0],
      staff: { receptionist: 1, cleaner: 1, runner: 1 },
    },
  };
if (preview && document.body.dataset.expansionPreview === "true") {
  Object.assign(saved, {
    wing: true,
    restaurantPlot: true,
    restaurant: true,
    diningExpansion: true,
    gym: true,
    gymUpgrade: true,
    kitchen: 2,
    servers: 2,
    extraDesk: true,
    levels: [2, 2, 2, 2, 2, 2, 2, 2],
    staff: { receptionist: 2, cleaner: 2, runner: 2 },
  });
}
if (preview && document.body.dataset.freshPreview === "true") saved = null;
if (preview && document.body.dataset.roofPreview === "true") {
  saved.upper.levels = [2, 2, 1, 1];
  saved.upper.roofUnlocked = true;
  saved.rooftop = {
    version: 5,
    floor: 2,
    cash: 31000,
    levels: [0, 0, 0, 0],
    poolLevel: 1,
    roofJuice: 1,
    roofSpa: 1,
    attendants: 1,
  };
}
let hotel = applyOpeningPolicy(createHotel(saved), BUILD.openingDemo);
if (preview && document.body.dataset.roofPreview === "true") {
  hotel.active = 2;
  hotel.floors[2].guests = Array.from({ length: 3 }, (_, i) => ({
    id: 100 + i,
    x: 3.2,
    z: 9 + i,
    phase: "roofArrive",
    room: -1,
    color: i + 1,
    satisfaction: 90,
  }));
}
if (preview && document.body.dataset.freshPreview !== "true")
  Object.assign(hotel.floors[0].player, LIFT);
let game = hotel.floors[hotel.active];
const seenDecor = new Set(
  DECOR.filter((style) => decorAvailable(hotel, style.id)).map(
    (style) => style.id,
  ),
);
let view,
  paused = false,
  keys = {},
  drag = null,
  frameRequest = null,
  saveTime = 0,
  toastTime = 0,
  muted = true,
  audio,
  seaAudio,
  audioActive = null,
  ambienceEnabled = false,
  soundEffects,
  lastCash = -1;
let soundSaved;
try {
  soundSaved = localStorage.getItem("palm-house-sound");
} catch {}
muted = soundSaved !== "on";
try {
  ambienceEnabled =
    localStorage.getItem((BUILD.namespace || "palm-house") + ":ambience") ===
    "on";
} catch {}
function unlockAudio() {
  if (muted) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (!seaAudio) seaAudio = createSeaAmbience(audio);
    soundEffects ??= createSoundEffects(audio);
    if (audio.state === "suspended") audioActive = null;
    syncAudio();
  } catch {}
}
function syncAudio() {
  if (!audio) return;
  const active =
    !muted && !paused && !saveConflict && !document.hidden && !nativeInactive;
  seaAudio?.setEnabled(active && ambienceEnabled);
  soundEffects?.setEnabled(active);
  if (active === audioActive) return;
  audioActive = active;
  const operation = active ? audio.resume() : audio.suspend();
  operation?.catch(() => {}); // Retry after the next deliberate interaction.
}
// Audio starts only after a deliberate interaction; never from an autoplay timer.
window.addEventListener("pointerdown", unlockAudio);
window.addEventListener("keydown", unlockAudio);

function save() {
  if (preview || saveConflict || replacingHotel) return;
  const value = nativeStorage
    ? structuredClone(serializeHotel(hotel))
    : serializeHotel(hotel);
  const failed = (error) => {
    if (error instanceof SaveConflictError) {
      showSaveConflict();
      return;
    }
    $("#save-status").textContent =
      "Saving unavailable · export a backup in Settings";
  };
  if (!nativeStorage) {
    // Browser lifecycle saves stay synchronous, including pagehide.
    try {
      lastSavedRaw = saveStore.write(value, lastSavedRaw);
      $("#save-status").textContent = "Progress saves on this device";
    } catch (error) {
      failed(error);
    }
    return;
  }
  return queueSave(async () => {
    if (saveConflict) return;
    try {
      lastSavedRaw = await saveStore.write(value, lastSavedRaw);
      $("#save-status").textContent = "Progress saved on this device";
    } catch (error) {
      failed(error);
    }
  });
}

function showSaveConflict() {
  if (saveConflict) return;
  saveConflict = true;
  paused = true;
  syncAudio();
  keys = {};
  release();
  const panel = document.createElement("div");
  panel.className = "save-conflict";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-label", "Hotel updated in another tab");
  const card = document.createElement("section"),
    title = document.createElement("h2"),
    detail = document.createElement("p"),
    reload = document.createElement("button");
  title.textContent = "Your hotel is open elsewhere";
  detail.textContent =
    "Another tab saved newer progress. This tab is paused to keep it safe. Close the other tab, then load the latest hotel here.";
  reload.textContent = "Load latest hotel";
  reload.onclick = () => location.reload();
  card.append(title, detail, reload);
  panel.append(card);
  document.body.append(panel);
  reload.focus();
}
window.addEventListener("storage", (event) => {
  if (
    !preview &&
    event.key === saveStore.key &&
    event.newValue !== lastSavedRaw
  )
    showSaveConflict();
});
function downloadJSON(value, filename) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
mountFeedback($("#book-settings"), BUILD.version);
$("#playtest-settings").hidden = !BUILD.logging;
if (BUILD.openingDemo) {
  $(".wing-plans").hidden = true;
  $(".next-chapter").hidden = true;
}
$("#playtest-consent").checked = playtest.enabled;
$("#build-label").textContent =
  BUILD.channel === "prototype"
    ? "Original hotel · progress preserved"
    : (BUILD.openingDemo ? "Opening demo · " : "Full hotel playtest · ") +
      BUILD.channel +
      " · " +
      BUILD.version;
function renderPlaytestSummary() {
  const summary = playtest.summary();
  $("#playtest-summary").textContent = playtest.enabled
    ? summary.sessions +
      " recorded visits · " +
      Math.floor(summary.activeSeconds / 60) +
      " active minutes · " +
      summary.purchases +
      " purchases. You choose whether to share these notes."
    : "Recording is off. You can play the entire demo without sharing anything.";
}
$("#playtest-consent").onchange = () => {
  playtest.consent($("#playtest-consent").checked);
  renderPlaytestSummary();
  $("#playtest-feedback").textContent = playtest.failed
    ? playtest.enabled
      ? "Browser storage is unavailable. You can still export this session's notes."
      : "Could not delete saved notes. Recording is off for this visit; your browser may retain the previous log."
    : playtest.enabled
      ? "Notes stay on this device until you choose to share them."
      : "Local playtest notes deleted.";
};
$("#export-playtest").onclick = () => {
  if (!playtest.enabled) {
    $("#playtest-feedback").textContent =
      "Recording is off. No notes to share.";
    return;
  }
  downloadJSON(playtest.data(), "palm-house-playtest.json");
  $("#playtest-feedback").textContent =
    "Downloaded. Inspect the file and share it with your host only if you wish.";
};
window.addEventListener("error", () => playtest.record("error", "runtime"));
window.addEventListener("unhandledrejection", () =>
  playtest.record("error", "promise"),
);
let welcomeVisible = false;
function showWelcome() {
  $("#demo-eyebrow").textContent = "YOUR LITTLE ESCAPE";
  $("#demo-continue").textContent = "Open my hotel →";
  $("#demo-feedback").hidden = true;
  $("#demo-footnote").textContent =
    "Your hotel pauses when you leave. Take your time.";
  welcomeVisible = true;
  $("#welcome-consent").checked = playtest.enabled;
  paused = true;
  release();
  keys = {};
  $("#demo-title").innerHTML = "A little hotel.<br>A new beginning.";
  $("#demo-description").textContent =
    "Start with $500 and one room. Stand behind reception to welcome a guest, then walk over their green cash. To buy something, walk onto its golden floor pad and stop moving. Stay there while the money pays in; step away to stop.";
  $("#demo-milestones").textContent = matchMedia("(pointer: coarse)").matches
    ? "Drag anywhere to walk · Pinch to zoom"
    : "Arrow keys or WASD to walk · Scroll to zoom";
  $("#welcome-consent-row").hidden = !BUILD.logging;
  $("#demo-dialog").hidden = false;
  $("#demo-continue").focus();
}
function showDemoEnd(done) {
  welcomeVisible = false;
  paused = true;
  release();
  keys = {};
  $("#demo-eyebrow").textContent = done
    ? "YOUR FIRST CHAPTER / COMPLETE"
    : "A GLIMPSE OF WHAT COMES NEXT";
  $("#demo-title").textContent = done
    ? "You've made a little escape."
    : "Room for a bigger dream.";
  $("#demo-description").textContent = done
    ? "Four rooms, a little bar and a team of your own. Thank you for helping shape Palm House. Your hotel stays open, so settle in for as long as you like."
    : "Beyond this opening demo: more rooms, a restaurant, a gym, sky suites and a rooftop pool. No purchase is available in this test, and no construction money has been taken.";
  const list = $("#demo-milestones");
  list.replaceChildren();
  for (const step of OPENING_STEPS) {
    const row = document.createElement("p");
    row.textContent =
      (step.value(hotel) >= step.goal ? "✓ " : "○ ") +
      step.title +
      " · " +
      Math.min(step.goal, step.value(hotel)) +
      "/" +
      step.goal;
    list.append(row);
  }
  $("#welcome-consent-row").hidden = true;
  $("#demo-continue").textContent = "Back to my hotel →";
  $("#demo-feedback").hidden = !BUILD.logging;
  $("#demo-footnote").textContent =
    "Tell your host: what felt satisfying, and what would you change?";
  $("#demo-dialog").hidden = false;
  $("#demo-continue").focus();
  if (done) sound("build");
}
$("#demo-continue").onclick = () => {
  if (welcomeVisible && BUILD.logging) {
    playtest.consent($("#welcome-consent").checked);
    $("#playtest-consent").checked = playtest.enabled;
  }
  welcomeVisible = false;
  $("#demo-dialog").hidden = true;
  paused = false;
  syncAudio();
  canvas.focus();
  save();
};
$("#demo-feedback").onclick = () => {
  $("#demo-dialog").hidden = true;
  management();
  bookSection("settings");
};
// Keep keyboard focus inside the foreground demo dialog.
$("#demo-dialog").addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    e.stopPropagation();
    $("#demo-continue").click();
  }
  if (e.key !== "Tab") return;
  const controls = [
    ...$("#demo-dialog").querySelectorAll("button,input"),
  ].filter((el) => el.getClientRects().length);
  const first = controls[0],
    end = controls.at(-1);
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    end.focus();
  } else if (!e.shiftKey && document.activeElement === end) {
    e.preventDefault();
    first.focus();
  }
});
function notify(t) {
  $("#toast").textContent = t;
  $("#toast").classList.add("show");
  toastTime = 3.5;
}
function sound(kind) {
  if (muted || !audioActive) return;
  try {
    soundEffects?.play(kind);
  } catch {}
}
function soundButton() {
  $("#sound").setAttribute("aria-label", muted ? "Enable sound" : "Mute sound");
  $("#sound .slash").style.display = muted ? "block" : "none";
  $("#sound").setAttribute("aria-pressed", String(!muted));
}
soundButton();
$("#sound").onclick = () => {
  muted = !muted;
  try {
    localStorage.setItem("palm-house-sound", muted ? "off" : "on");
  } catch {}
  soundButton();
  unlockAudio();
  syncAudio();
  sound("checkin");
};
$("#ambience").checked = ambienceEnabled;
$("#ambience").onchange = () => {
  ambienceEnabled = $("#ambience").checked;
  if (ambienceEnabled) {
    muted = false;
    soundButton();
  }
  try {
    localStorage.setItem(
      (BUILD.namespace || "palm-house") + ":ambience",
      ambienceEnabled ? "on" : "off",
    );
    localStorage.setItem("palm-house-sound", muted ? "off" : "on");
  } catch {}
  unlockAudio();
  syncAudio();
};
function pause(v, inactive = false) {
  $("#pause-title").textContent = inactive ? "Still playing?" : "A moment in the sun.";
  $("#pause-message").textContent = inactive
    ? "No movement for 60 seconds, so we paused your hotel. Income, wages and guests will wait for you."
    : "Your hotel is paused. Take your time.";
  $("#resume").textContent = inactive ? "Keep playing →" : "Back to my hotel →";
  paused = v;
  frameClock.reset();
  inactivity.reset();
  syncAudio();
  keys = {};
  release();
  $("#overlay").hidden = !v;
  $("#stat-guests").textContent = game.state.welcomed;
  $("#stat-earned").textContent = "$" + game.state.earned.toLocaleString();
  save();
  if (!v) canvas.focus();
}
$("#pause").onclick = () => pause(true);
$("#resume").onclick = () => pause(false);
$("#zoom").onclick = () => {
  view.manual = false;
  view.tracking = false;
  view.zoomFactor = 1;
  view.overview = !view.overview;
  view.setFrustum();
  $("#zoom").setAttribute("aria-pressed", String(view.overview));
  $("#zoom").setAttribute(
    "aria-label",
    view.overview ? "Follow my character" : "Show whole hotel",
  );
};
function arriveOnFloor() {
  release();
  keys = {};
  game = hotel.floors[hotel.active];
  view.dispose();
  view =
    hotel.active === 2
      ? new RooftopView(canvas, game)
      : new HotelView(canvas, game);
  view.followPlayer();
  notify(
    hotel.active === 2
      ? "The Sky Club · pool, sunshine and a little time to unwind."
      : hotel.active
        ? "Floor 2 · guests check in downstairs and take the elevator up."
        : "Welcome back to the garden lobby.",
  );
  canvas.classList.remove("floor-arrival");
  void canvas.offsetWidth;
  canvas.classList.add("floor-arrival");
  hud();
  save();
}
$("#travel").onclick = () => {
  if (!hotel.floors[0].state.expanded) {
    notify("Welcome guests in the mint circle behind reception.");
    view.manual = true;
    view.target.set(RECEPTION.x, 0, RECEPTION.z - 2);
    return;
  }
  notify(
    hotel.floors[1]
      ? "Walk into the elevator to change floors. Step out before returning."
      : "Build the $7,500 elevator on the gold square beside the entrance.",
  );
  view.manual = true;
  view.target.set(LIFT.x, 0, LIFT.z - 2);
};
function management() {
  $("#management").hidden = false;
  paused = true;
  syncAudio();
  keys = {};
  release();
  $("#finance-summary").textContent =
    "Last 60 seconds: $" +
    hotel.income +
    " earned − $" +
    hotel.wages +
    " wages = $" +
    (hotel.income - hotel.wages) +
    " operating profit.";
  $("#review-summary").textContent =
    Math.round(hotel.reputation) +
    "% satisfaction · " +
    hotel.reviews +
    " reviews · " +
    hotel.lost +
    " guests lost to long waits. Fast check-in and a comfortable stay improve your reputation.";
  $("#wage-summary").textContent =
    "Current team: $" +
    totalWages(hotel) +
    " per active minute. Your hotel pauses while this panel is open.";
  const body = $("#team-rows");
  body.replaceChildren();
  hotel.floors.forEach((g, floor) => {
    const heading = document.createElement("h3");
    heading.textContent = [
      "01 / Garden lobby",
      "02 / Sky suites",
      "03 / The Sky Club",
    ][floor];
    if (floor === 2) {
      body.append(heading);
      const info = document.createElement("p");
      info.textContent =
        "Pool visits earn $" +
        roofValue(g.state) +
        " · " +
        g.state.attendants +
        " pool hosts · wages $" +
        wageRate(g.state) +
        "/min";
      body.append(info);
      const release = document.createElement("button");
      release.textContent = "Release a pool host";
      release.disabled = !g.state.attendants;
      release.onclick = () => {
        g.state.attendants--;
        save();
        view.rebuild();
        management();
      };
      body.append(release);
      return;
    }
    body.append(heading);
    const metrics = floorMetrics(hotel, floor);
    const summary = document.createElement("p");
    summary.className = "floor-metrics";
    summary.textContent =
      metrics.occupied +
      " / " +
      metrics.built +
      " occupied · average booking wait " +
      (metrics.wait === null ? "—" : Math.round(metrics.wait) + "s") +
      " · last 60s profit $" +
      metrics.profit +
      " ($" +
      metrics.income +
      " income − $" +
      metrics.wages +
      " wages)";
    body.append(summary);
    for (const role of RESORT_STAFF.filter(
      (r) => r.floor === floor && level(g.state, r.key),
    )) {
      const info = document.createElement("p");
      const n = level(g.state, role.key);
      info.textContent = `${role.name.replace("Hire ", "")}: ${n} · $${role.wage * n + (15 * n * (n - 1)) / 2}/min · ${n > 1 ? "service + preparation team" : "automatic service"}`;
      const release = document.createElement("button");
      release.textContent = "Release one " + role.name.replace("Hire ", "");
      release.onclick = () => {
        g.state.resort.levels[role.key]--;
        const workers = (g.resortActors || []).filter(
          (a) => a.worker && a.project === role.project,
        );
        const last = workers.at(-1);
        g.resortActors = (g.resortActors || []).filter((a) => a !== last);
        save();
        view.rebuild();
        management();
      };
      body.append(info, release);
    }
    const bookingList = document.createElement("div");
    bookingList.className = "booking-list";
    g.state.levels.forEach((level, room) => {
      if (!level) return;
      const button = document.createElement("button");
      button.textContent =
        "Room " +
        (floor ? "2" : "0") +
        (room + 1) +
        " · " +
        (g.state.bookingsPaused[room]
          ? "Bookings paused"
          : g.state.dirty[room]
            ? "Needs cleaning"
            : g.guests.some(
                  (v) => v.room === room && !["exit", "gone"].includes(v.phase),
                )
              ? "Occupied"
              : "Ready") +
        " · $" +
        roomRate(g.state, room) +
        "/night";
      button.dataset.roomState = g.state.bookingsPaused[room]
        ? "paused"
        : g.state.dirty[room]
          ? "dirty"
          : g.guests.some(
                (v) => v.room === room && !["exit", "gone"].includes(v.phase),
              )
            ? "occupied"
            : "ready";
      button.setAttribute("aria-pressed", String(g.state.bookingsPaused[room]));
      button.onclick = () => {
        toggleBookings(hotel, floor, room);
        save();
        management();
      };
      bookingList.append(button);
    });
    body.append(bookingList);
    for (const [role, name] of [
      ["receptionist", "Reception"],
      ["cleaner", "Cleaning"],
      ["runner", "Cash runners"],
    ]) {
      if (floor === 1 && role === "receptionist") continue;
      const row = document.createElement("div");
      row.className = "team-row";
      const text = document.createElement("span");
      text.textContent = name + " · " + staffCount(g.state, role) + " / 3";
      row.append(text);
      if (hotel.floors.length > 1 && role !== "receptionist") {
        const button = document.createElement("button");
        button.textContent = "Move " + (floor ? "↓" : "↑");
        button.disabled =
          !staffCount(g.state, role) ||
          staffCount(hotel.floors[1 - floor].state, role) >= 3;
        button.onclick = () => {
          if (transferStaff(hotel, role, floor, 1 - floor)) {
            view.rebuild();
            save();
            management();
          } else
            $("#staff-feedback").textContent =
              "That worker is finishing a job. Try again once they return to the lobby.";
        };
        row.append(button);
      }
      const remove = document.createElement("button");
      remove.textContent = "Release";
      remove.disabled = !staffCount(g.state, role);
      remove.onclick = () => {
        if (releaseStaff(hotel, role, floor)) {
          view.rebuild();
          save();
          management();
        } else
          $("#staff-feedback").textContent =
            "That worker is finishing a job. Let them return to the lobby first.";
      };
      row.append(remove);
      body.append(row);
    }
    if (!floor && g.state.restaurant) {
      const row = document.createElement("div");
      row.className = "team-row";
      const title = document.createElement("span");
      title.textContent = "Restaurant servers · " + g.state.servers + " / 3";
      const release = document.createElement("button");
      release.textContent = "Release server";
      release.disabled = !g.state.servers;
      release.onclick = () => {
        g.state.servers--;
        view.rebuild();
        save();
        management();
      };
      row.append(title, release);
      body.append(row);
    }
  });
  renderJourney();
  renderDecor();
  $("#easygoing").checked = hotel.easygoing;
  renderPlaytestSummary();
}
$("#manage").onclick = management;
$("#close-management").onclick = () => {
  $("#management").hidden = true;
  paused = false;
  syncAudio();
  canvas.focus();
  hud();
};
function bookSection(name) {
  document
    .querySelectorAll(".book-panel")
    .forEach((el) => (el.hidden = el.id !== "book-" + name));
  document
    .querySelectorAll("[data-book]")
    .forEach((el) =>
      el.setAttribute("aria-pressed", String(el.dataset.book === name)),
    );
}
document
  .querySelectorAll("[data-book]")
  .forEach(
    (button) => (button.onclick = () => bookSection(button.dataset.book)),
  );
$("#chapter-line").onclick = () => {
  management();
  bookSection("journey");
};
function renderDecor() {
  const list = $("#decor-cards");
  list.replaceChildren();
  const progress = decorProgress(hotel);
  for (const style of DECOR) {
    const card = document.createElement("article");
    card.className = "decor-card";
    const swatches = document.createElement("div");
    swatches.className = "decor-swatches";
    swatches.setAttribute("aria-hidden", "true");
    style.palette.forEach((color) => {
      const swatch = document.createElement("span");
      swatch.style.backgroundColor = color;
      swatches.append(swatch);
    });
    const title = document.createElement("h3");
    title.textContent = style.name;
    const description = document.createElement("p");
    description.textContent = style.description;
    const button = document.createElement("button");
    const available = decorAvailable(hotel, style.id);
    button.disabled = !available || hotel.decor === style.id;
    button.textContent =
      hotel.decor === style.id
        ? "Selected"
        : available
          ? "Use " + style.name
          : "Keep playing to earn";
    const note = document.createElement("small");
    note.textContent = available
      ? "Earned · yours to switch any time"
      : `${Math.min(progress.guests, style.guests)}/${style.guests} guests welcomed` +
        (style.cleans
          ? ` · ${Math.min(progress.cleans, style.cleans)}/${style.cleans} rooms cleaned`
          : "");
    button.onclick = () => {
      if (!selectDecor(hotel, style.id)) return;
      view.setDecor(hotel.decor);
      view.render(0);
      save();
      renderDecor();
      notify(style.name + " · a fresh look for your hotel.");
    };
    card.append(swatches, title, description, note, button);
    list.append(card);
  }
}
function renderJourney() {
  const list = $("#journey-cards");
  list.replaceChildren();
  if (BUILD.openingDemo) {
    $(".book-intro").textContent =
      "A little welcome, a helpful team, a few lovely rooms. Rewards arrive automatically as you grow.";
    for (const [index, step] of OPENING_STEPS.entries()) {
      const card = document.createElement("article");
      const done = step.value(hotel) >= step.goal;
      card.className = "chapter-card" + (done ? " claimed" : "");
      const number = document.createElement("span"),
        body = document.createElement("div"),
        title = document.createElement("strong"),
        detail = document.createElement("small");
      number.className = "chapter-number";
      number.textContent = done ? "✓" : String(index + 1).padStart(2, "0");
      title.textContent = step.title;
      detail.textContent =
        step.detail +
        " · " +
        Math.min(step.goal, step.value(hotel)) +
        "/" +
        step.goal;
      body.append(title, detail);
      card.append(number, body);
      list.append(card);
    }
    return;
  }
  const littleRewards = renderRestoration(list);
  for (const [index, c] of CHAPTERS.filter(
    (c) =>
      !BUILD.openingDemo ||
      ["welcome", "rooms", "team", "flavour"].includes(c.id),
  ).entries()) {
    const claimed = hotel.claimed.includes(c.id),
      value = Math.min(c.goal, c.value(hotel)),
      ready = value >= c.goal;
    const card = document.createElement("article");
    card.className = "chapter-card" + (claimed ? " claimed" : "");
    const number = document.createElement("span");
    number.className = "chapter-number";
    number.textContent = claimed ? "✓" : String(index + 1).padStart(2, "0");
    const body = document.createElement("div"),
      title = document.createElement("strong"),
      detail = document.createElement("small");
    title.textContent = c.title;
    detail.textContent = c.detail + " · " + value + "/" + c.goal;
    body.append(title, detail);
    const reward = document.createElement("button");
    reward.textContent = claimed
      ? "Collected"
      : ready
        ? "Claim $" + c.reward
        : "$" + c.reward;
    reward.disabled = claimed || !ready;
    reward.onclick = () => {
      if (claimChapter(hotel, c.id)) {
        playtest.record("chapter", c.id);
        save();
        sound("build");
        notify(c.title + " · $" + c.reward + " reward");
        renderJourney();
        hud();
      }
    };
    card.append(number, body, reward);
    littleRewards.append(card);
  }
  for (const project of PROJECTS) {
    const floor = hotel.floors[project.floor];
    if (
      !floor ||
      (!level(floor.state, project.key) &&
        project.requires &&
        !floor.state[project.requires])
    )
      continue;
    const lv = level(floor.state, project.key),
      visits = floor.state.resort.visits[project.key] || 0;
    const card = document.createElement("article");
    card.className = "chapter-card";
    const body = document.createElement("div"),
      title = document.createElement("strong"),
      detail = document.createElement("small");
    title.textContent = project.name + " · " + lv + "/2";
    detail.textContent =
      ["Lobby", "Sky Suites", "Rooftop"][project.floor] +
      " · " +
      (lv
        ? visits +
          " visits · " +
          (floor.state.resort.claimed.includes(project.key)
            ? "Opening reward earned · "
            : Math.min(10, visits) + "/10 for $300 · ")
        : "Unlock on its gold floor pad · ") +
      project.benefit;
    body.append(title, detail);
    card.append(body);
    if (lv < project.cost.length) {
      const locate = document.createElement("button");
      locate.textContent = "Find pad";
      locate.onclick = () => {
        $("#close-management").click();
        if (hotel.active !== project.floor) {
          notify(
            "Take the lift to " +
              ["the lobby", "the Sky Suites", "the rooftop"][project.floor] +
              " to find this project.",
          );
          return;
        }
        view.manual = true;
        view.overview = false;
        view.setFrustum();
        view.target.set(project.x, 0, project.z - 1);
        notify(project.name + " · stand still on its gold pad to pay.");
      };
      card.append(locate);
    }
    list.append(card);
  }
}

function renderCampaign(list) {
  const event = nextEvent(hotel);
  const card = document.createElement("article");
  card.className = "restoration-card";
  const heading = document.createElement("h3");
  heading.textContent =
    "Your hotel campaign · " +
    hotel.campaign.completed.length +
    "/" +
    CAMPAIGN.length;
  card.append(heading);
  const add = (text) => {
    const p = document.createElement("p");
    p.textContent = text;
    card.append(p);
  };
  add(
    "Six guest events, at your pace. No deadline, no failure penalty. Your staff’s service counts, and progress saves when you leave.",
  );
  if (event) {
    const active = hotel.campaign.active === event.id;
    const title = document.createElement("h3");
    title.textContent = event.title;
    card.append(title);
    add(active ? event.tip : event.preparation);
    for (const goal of event.goals)
      add(
        goal.label +
          " · " +
          (active ? hotel.campaign.progress[goal.key] || 0 : 0) +
          "/" +
          goal.target,
      );
    add(
      "Service counts after you start. Reward: $" +
        event.reward +
        " · " +
        (hotel.campaign.guided
          ? "Opens " + event.unlock
          : "Earn a campaign stamp; your existing access stays available."),
    );
    const button = document.createElement("button");
    button.textContent = active
      ? "Event in progress · return to your hotel"
      : event.ready(hotel)
        ? "Start guest event"
        : "Prepare your hotel first";
    button.disabled = !active && !event.ready(hotel);
    button.onclick = () => {
      if (!active && !startEvent(hotel)) return;
      applyCampaign(hotel);
      save();
      $("#management").hidden = true;
      pause(false);
      hud();
      notify(event.title + " · no time limit. Your team can help.");
    };
    card.append(button);
  } else
    add(
      "All six campaign stamps earned. Enjoy your hotel and celebrate the grand opening in the chapters below.",
    );
  const trail = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = "Your event journey";
  trail.append(summary);
  for (const e of CAMPAIGN) {
    const p = document.createElement("p");
    p.textContent =
      (hotel.campaign.completed.includes(e.id) ? "✓ " : "○ ") + e.title;
    trail.append(p);
  }
  card.append(trail);
  list.append(card);
}
function renderRestoration(list) {
  renderCampaign(list);
  const intro = document.createElement("p");
  intro.textContent =
    "Restore your seaside escape, one chapter at a time. Work towards any goal now; celebrate chapters in order. Completed service counts never go backwards.";
  list.append(intro);
  for (const c of RESTORATION) {
    const done = hotel.restoration.includes(c.id);
    const card = document.createElement("article");
    card.className = "restoration-card" + (done ? " claimed" : "");
    const title = document.createElement("h3");
    title.textContent = (done ? "✓ " : "") + c.title;
    card.append(title);
    for (const goal of c.goals) {
      const line = document.createElement("p");
      line.textContent =
        goal.label +
        " · " +
        Math.min(goal.target, goal.value(hotel)) +
        "/" +
        goal.target;
      card.append(line);
    }
    const button = document.createElement("button");
    button.textContent = done
      ? "Celebrated"
      : nextRestoration(hotel)?.id !== c.id
        ? "Complete the previous chapter"
        : "Celebrate · +$" + c.reward;
    button.disabled = done || !restorationReady(hotel, c);
    if (
      !done &&
      c.id === "opening" &&
      hotel.campaign.guided &&
      hotel.campaign.completed.length < CAMPAIGN.length
    )
      button.textContent = "Finish the six guest events to celebrate";
    button.onclick = () => {
      if (!finishRestoration(hotel, c.id)) return;
      save();
      renderJourney();
      hud();
      view.render(0);
      notify(c.title + " · +$" + c.reward);
      if (c.id === "opening") showGrandOpening();
    };
    card.append(button);
    list.append(card);
  }
  const rewards = document.createElement("details");
  const heading = document.createElement("summary");
  const ready = CHAPTERS.filter(
    (c) => !hotel.claimed.includes(c.id) && c.value(hotel) >= c.goal,
  ).length;
  heading.textContent =
    "Little rewards along the way" + (ready ? " · " + ready + " ready" : "");
  rewards.append(heading);
  list.append(rewards);
  return rewards;
}
function showGrandOpening() {
  $("#management").hidden = true;
  welcomeVisible = false;
  paused = true;
  syncAudio();
  $("#demo-eyebrow").textContent = "PALM HOUSE / GRAND OPENING";
  $("#demo-title").textContent = "Your seaside escape is open.";
  $("#demo-description").textContent =
    "From one little room to a hotel full of life. You made a place for people to rest, gather and enjoy the sea. Thank you for bringing Palm House to life.";
  $("#demo-milestones").textContent =
    `${hotel.floors[0].state.welcomed} welcomes · ${hotel.happy} happy reviews · ${hotel.floors.slice(0, 2).reduce((n, g) => n + g.state.levels.filter(Boolean).length, 0)} rooms · 7 chapters completed`;
  $("#welcome-consent-row").hidden = true;
  $("#demo-feedback").hidden = true;
  $("#demo-footnote").textContent =
    "Keep welcoming guests and making it yours. No reset required.";
  $("#demo-continue").textContent = "Enjoy my hotel →";
  $("#demo-dialog").hidden = false;
  $("#demo-continue").focus();
}
$("#restart-hotel").onclick = () => {
  $("#restart-confirmation").hidden = false;
  $("#confirm-restart").focus();
};
$("#cancel-restart").onclick = () => {
  $("#restart-confirmation").hidden = true;
  $("#restart-hotel").focus();
};
$("#confirm-restart").onclick = async () => {
  if (replacingHotel) return;
  replacingHotel = true;
  try {
    const fresh = applyOpeningPolicy(createHotel(), BUILD.openingDemo);
    if (!preview)
      await queueSave(async () => {
        lastSavedRaw = await saveStore.restart(
          serializeHotel(fresh),
          serializeHotel(hotel),
          lastSavedRaw,
        );
      });
    hotel = fresh;
    seenDecor.clear();
    seenDecor.add("palm");
    playtest.record("restart", "fresh-hotel");
    playtest.seen.clear();
    playtest.flush();
    pendingRestore = null;
    $("#confirm-restore").hidden = true;
    $("#restart-confirmation").hidden = true;
    $("#management").hidden = true;
    arriveOnFloor();
    view.setDecor(hotel.decor);
    hud();
    view.render(0);
    showWelcome();
  } catch (error) {
    $("#restart-feedback").textContent =
      "Could not safely start again. Your current hotel has been kept. Download a backup and try again.";
    if (error instanceof SaveConflictError) showSaveConflict();
  } finally {
    replacingHotel = false;
  }
};

$("#easygoing").onchange = () => {
  hotel.easygoing = $("#easygoing").checked;
  save();
};
$("#export-save").onclick = async () => {
  const button = $("#export-save");
  button.disabled = true;
  try {
    if (window.Capacitor?.getPlatform() === "ios") {
      const { shareNativeBackup } = await import("./native-backup.js?v=fcb92434efdecefc");
      const result = await shareNativeBackup(serializeHotel(hotel));
      $("#backup-feedback").textContent = result.completed
        ? "Backup exported. Keep it somewhere safe."
        : "Export cancelled. Your hotel is unchanged.";
    } else {
      downloadJSON(serializeHotel(hotel), "palm-house-backup.json");
      $("#backup-feedback").textContent =
        "Backup download requested. Keep it somewhere safe.";
    }
  } catch {
    $("#backup-feedback").textContent =
      "Could not export your backup. Please try again; your hotel is unchanged.";
  } finally {
    button.disabled = false;
  }
};
let pendingRestore = null;
$("#import-save").onclick = () => $("#save-file").click();
$("#save-file").onchange = async () => {
  pendingRestore = null;
  $("#confirm-restore").hidden = true;
  const file = $("#save-file").files[0];
  if (!file) return;
  if (file.size > 2000000) {
    $("#backup-feedback").textContent =
      "That file is too large to be a Palm House save.";
    return;
  }
  pendingRestore = parseSave(await file.text());
  if (pendingRestore && BUILD.openingDemo && !fitsOpening(pendingRestore)) {
    pendingRestore = null;
    $("#backup-feedback").textContent =
      "This hotel extends beyond the opening demo. Keep this backup for the full prototype; your current demo is unchanged.";
    return;
  }
  $("#backup-feedback").textContent = pendingRestore
    ? "Backup found: $" +
      pendingRestore.cash.toLocaleString() +
      " and " +
      pendingRestore.levels.filter(Boolean).length +
      " downstairs rooms. Restoring replaces the current hotel; a local copy will be kept."
    : "This file is not a supported Palm House backup. Your hotel has not changed.";
  $("#confirm-restore").hidden = !pendingRestore;
};
$("#confirm-restore").onclick = async () => {
  if (!pendingRestore || replacingHotel) return;
  replacingHotel = true;
  try {
    const restored = applyOpeningPolicy(
      createHotel(pendingRestore),
      BUILD.openingDemo,
    );
    if (!preview)
      await queueSave(async () => {
        await saveStore.preserve(serializeHotel(hotel));
        lastSavedRaw = await saveStore.write(
          serializeHotel(restored),
          lastSavedRaw,
        );
      });
    hotel = restored;
    playtest.record("restore", "backup");
    pendingRestore = null;
    arriveOnFloor();
    management();
    bookSection("settings");
    $("#confirm-restore").hidden = true;
    $("#backup-feedback").textContent = "Your hotel is restored.";
  } catch {
    $("#backup-feedback").textContent =
      "Could not restore safely. Please keep your backup file.";
  } finally {
    replacingHotel = false;
  }
};
function openLift() {
  if (!$("#lift-dialog").hidden) return;
  paused = true;
  syncAudio();
  keys = {};
  release();
  const options = $("#lift-options");
  options.replaceChildren();
  ["Garden lobby", "Sky suites", "The Sky Club"].forEach((name, floor) => {
    if (!hotel.floors[floor]) return;
    const button = document.createElement("button");
    button.textContent =
      String(floor + 1).padStart(2, "0") +
      " · " +
      name +
      (hotel.active === floor ? " · You are here" : "");
    button.disabled = hotel.active === floor;
    button.onclick = () => {
      if (travel(hotel, floor)) {
        closeLift();
        arriveOnFloor();
      }
    };
    options.append(button);
  });
  $("#lift-dialog").hidden = false;
}
function closeLift() {
  hotel.liftChoice = false;
  hotel.liftReady = false;
  $("#lift-dialog").hidden = true;
  paused = false;
  syncAudio();
  canvas.focus();
}
$("#close-lift").onclick = closeLift;
let lastHotel,nextRefresh=0;
function inspect(pos){
 if(paused||saveConflict||!view)return;
 if(showCard(hotel,view,(message)=>{save();refreshCoast(hotel);hud();sound('build');notify(message)},pos)){
 paused=true;release();keys={};syncAudio();inactivity.reset();
 }
}
if(!$("#postcard"))canvas.insertAdjacentHTML("afterend",'<button id="postcard" hidden></button><dialog id="concierge"></dialog>');
$("#postcard").onclick=()=>inspect();
$("#concierge").onclose=()=>{paused=false;frameClock.reset();inactivity.reset();syncAudio();canvas.focus()};
function hud() {
 if(!BUILD.openingDemo&&!preview){
 $("#postcard").hidden=false;
 if(hotel!==lastHotel||hotel.clock>=nextRefresh||hotel.clock<nextRefresh-.25){
 lastHotel=hotel;nextRefresh=hotel.clock+.2;refreshCoast(hotel)
 }
 }
  for (const style of DECOR) {
    if (decorAvailable(hotel, style.id) && !seenDecor.has(style.id)) {
      seenDecor.add(style.id);
      notify(
        style.name + " earned · find your new colours in Hotel book → Décor.",
      );
    }
  }
  const s = game.state;
  if (s.cash !== lastCash) {
    $("#cash").textContent = s.cash.toLocaleString();
    if (s.cash > lastCash && lastCash >= 0) {
      $(".money").classList.remove("bump");
      void $(".money").offsetWidth;
      $(".money").classList.add("bump");
    }
    lastCash = s.cash;
  }
  const n = s.levels.filter(Boolean).length,
    score =
      s.levels.reduce((a, b) => a + b, 0) +
      Number(s.pool) +
      Number(s.desk) +
      Number(s.concierge) +
      Number(s.cafe) +
      Number(s.cleaner) +
      Number(s.runner),
    stars = Math.min(
      5,
      Math.max(
        1,
        Math.ceil(
          (hotel.floors.reduce(
            (sum, f) => sum + f.state.levels.reduce((a, b) => a + b, 0),
            0,
          ) +
            Number(hotel.floors[0].state.pool) +
            Number(hotel.floors[0].state.cafe) +
            Number(hotel.floors[0].state.restaurant) * 2 +
            Number(!!hotel.floors[2]) * 6) /
            6,
        ),
      ),
    );
  $("#rooms").textContent = n + " / " + roomCount(s) + " rooms";
  const dirtyCount = s.dirty.filter(Boolean).length;
  $("#housekeeping").textContent =
    (dirtyCount
      ? dirtyCount + " room" + (dirtyCount === 1 ? "" : "s") + " to clean"
      : "Rooms looking lovely") +
    " · " +
    n +
    "/" +
    roomCount(s);
  $("#staff").textContent =
    [
      ["receptionist", "Reception"],
      ["cleaner", "Cleaning"],
      ["runner", "Cash"],
    ]
      .filter(([role]) => staffCount(s, role))
      .map(([role, name]) => name + " ×" + staffCount(s, role))
      .join(" · ") || "Build your first team";
  if (hotel.active === 2) {
    $("#rooms").textContent = "Rooftop retreat";
    $("#housekeeping").textContent = game.guests.length + " guests unwinding";
    $("#staff").textContent = s.attendants
      ? "Pool hosts ×" + s.attendants
      : "Collect poolside cash or hire a host";
  }
  $("#payroll").textContent = s.wagesDue
    ? "Staff on break · $" + s.wagesDue + " wages due"
    : "Wages $" +
      wageRate(s) +
      "/min" +
      (wageRate(s) ? " · in " + Math.ceil(60 - s.payrollClock) + "s" : "");
  $("#payroll").classList.toggle("overdue", !onDuty(s));
  $("#stars").textContent = "★".repeat(stars) + "☆".repeat(5 - stars);
  $("#rank").textContent = [
    "A fresh start",
    "Finding your rhythm",
    "A seaside favourite",
    "A little luxury",
    "The perfect escape",
  ][stars - 1];
  $("#satisfaction").textContent =
    "☺ " + Math.round(hotel.reputation) + "% happy";
  $("#satisfaction").title =
    "Guest satisfaction from wait times and completed stays";
  $("#floor-name").textContent = [
    "01 · Garden lobby",
    "02 · Sky suites",
    "03 · Sky Club",
  ][hotel.active];
  $("#travel").textContent = hotel.floors[1]
    ? "Find elevator"
    : hotel.floors[0].state.expanded
      ? "Elevator · $7.5k"
      : "Find reception";
  const cycle = hotel.clock % 240;
  $("#rush").textContent =
    cycle >= 180 && cycle < 220
      ? "Tour group · " +
        hotel.rushHandled +
        "/5 welcomed · " +
        Math.ceil(220 - cycle) +
        "s"
      : "Tour group in " +
        Math.ceil(cycle < 180 ? 180 - cycle : 420 - cycle) +
        "s";
  $("#profit").textContent =
    "Last 60s · +$" +
    hotel.income.toLocaleString() +
    " income / −$" +
    hotel.wages.toLocaleString() +
    " wages";
  let title,
    detail,
    head = "YOUR NEXT LITTLE STEP",
    icon = "✦",
    progress = 0;
  if (game.active < 0 && hotel.active === 2) {
    title = game.piles.length
      ? "Collect your rooftop earnings"
      : "Welcome to the Sky Club";
    detail = game.piles.length
      ? "Pick up the cash by the pool, or hire a pool host."
      : "Guests visit after their stay · $" + roofValue(s) + " per visit.";
    head = "ABOVE IT ALL";
    icon = "☀";
  } else if (game.active >= 0) {
    const i = game.active,
      c = price(s, i);
    title = label(s, i) + " · $" + Math.ceil(c - s.paid[i]) + " to go";
    detail = s.cash
      ? benefit(s, i)
      : "Part-payment saved. Collect more cash to finish.";
    head = "GROW YOUR HOTEL";
    progress = (s.paid[i] / c) * 100;
    icon = "↑";
  } else if (game.purchaseLatch >= 0) {
    title = "Upgrade complete";
    detail = "Step off this square, then return if you want another.";
    head = "ALL SET";
    icon = "✓";
  } else if (s.wagesDue) {
    title = "Your team is taking a break";
    detail =
      "Earn $" +
      Math.max(0, s.wagesDue - s.cash) +
      " more to pay wages. You can check in and clean yourself.";
    head = "WAGES DUE · $" + s.wagesDue;
    icon = "$";
  } else if (game.cleanRoom >= 0) {
    title = "A little sparkle goes a long way";
    detail = "Stay still to finish cleaning this room.";
    head = "HOUSEKEEPING";
    icon = "✧";
    progress = s.cleaning[game.cleanRoom] * 100;
  } else if (s.dirty.some(Boolean) && (!s.cleaner || !onDuty(s))) {
    const i = s.dirty.findIndex(Boolean);
    title = "Freshen up room 0" + (i + 1);
    detail =
      BUILD.openingDemo && !unlocked(s, 8)
        ? "Stand in the room’s amber circle to clean. Open four rooms to hire help."
        : "Stand in the room’s amber circle, or hire a cleaner in the lobby.";
    head = "MAKE ROOM FOR THE NEXT GUEST";
    icon = "✧";
  } else if (
    s.restaurant &&
    game.player.present !== false &&
    distance(game.player, RESTAURANT_SERVICE) < 1.5
  ) {
    title = "Dinner service";
    const waiting = game.guests.filter((v) => v.phase === "restaurant").length;
    detail = waiting
      ? `${waiting} waiting for service · stay here to help · $${45 + s.kitchen * 15} per meal.`
      : `Ready for diners · $${45 + s.kitchen * 15} per meal. Servers each handle one order.`;
    head = "PALM KITCHEN";
    icon = "♧";
  } else if (s.gym && game.player.x > 14 && game.player.z < -13) {
    const exercising = game.guests.filter((v) =>
      ["gym", "toGym"].includes(v.phase),
    ).length;
    title = `${exercising} / ${s.gymUpgrade ? 6 : 3} gym spaces in use`;
    detail = `$${s.gymUpgrade ? 65 : 40} per workout · collect earnings by the entrance.`;
    head = "PALM WELLNESS";
    icon = "✦";
  } else if (s.restaurant && game.player.x > 14) {
    const diners = game.guests.filter((v) =>
      ["restaurant", "toRestaurant", "restaurantEating"].includes(v.phase),
    ).length;
    const queue = game.guests.filter((v) =>
      ["restaurantQueue", "toRestaurantQueue"].includes(v.phase),
    ).length;
    title = `${diners} / ${s.diningExpansion ? 6 : 3} tables in use${queue ? ` · ${queue} waiting` : ""}`;
    detail =
      onDuty(s) && s.servers
        ? `${s.servers} servers · $${45 + s.kitchen * 15} per meal. Help at the mint serving circle.`
        : "Stand in the mint serving circle to serve, or hire a server.";
    head = "PALM KITCHEN";
    icon = "♧";
  } else if (game.piles.length) {
    title = "A little pile of possibility";
    const nearest = [...game.piles].sort(
      (a, b) => distance(a, game.player) - distance(b, game.player),
    )[0];
    detail = s.runner
      ? "Your cash runner is collecting. You can help too."
      : s.floor
        ? "Collect the tips left by happy guests outside their rooms."
        : nearest.source === "pool"
          ? "Collect the green tips beside the bar."
          : nearest.source === "cafe"
            ? "Collect breakfast tips beside the coffee bar."
            : nearest.source === "gym"
              ? "Collect workout earnings by the gym entrance."
              : nearest.source === "restaurant"
                ? "Collect meal earnings beside Palm Kitchen."
                : nearest.z < 3
                  ? "Collect minibar earnings inside the guest rooms."
                  : "Walk over the green cash beside reception.";
    head = "COLLECT YOUR EARNINGS";
    icon = "$";
  } else if (game.service > 0) {
    title = "Making someone feel at home";
    detail = "Keep standing here to finish checking them in.";
    head = "WELCOME TO PALM HOUSE";
    progress =
      (game.service /
        ((s.desk ? 0.65 : 1.3) /
          (s.concierge && onDuty(s)
            ? workRate(s) * (1 + 0.35 * (staffCount(s, "receptionist") - 1))
            : 1))) *
      100;
    icon = "⌂";
  } else if (
    n === 6 &&
    s.training === 3 &&
    s.shoes === 3 &&
    s.levels.every((v) => v === 2) &&
    s.pool &&
    s.desk &&
    s.concierge &&
    s.cafe &&
    s.cleaner &&
    s.runner
  ) {
    title = s.elevator
      ? "Your next chapter is upstairs"
      : "Build upwards · $7,500";
    detail = "The elevator by the entrance opens four new room projects.";
    head = "THE SKY SUITES";
    icon = "★";
  } else if (s.cash >= 100) {
    const next = PADS.map((p) => padPosition(s, p))
      .sort(
        (a, b) => price(s, a.i) - s.paid[a.i] - (price(s, b.i) - s.paid[b.i]),
      )
      .find(
        (p) =>
          unlocked(s, p.i) &&
          !complete(s, p.i) &&
          !s.campaignLocks?.[p.i] &&
          s.cash >= price(s, p.i) - s.paid[p.i],
      );
    title = next ? label(s, next.i) : "Save for your next upgrade";
    detail = next
      ? benefit(s, next.i)
      : "Stand on a gold floor square to spend your cash.";
    head = "MAKE ROOM FOR MORE";
    icon = "↑";
  } else {
    const full = s.levels.every(
      (v, i) =>
        !v ||
        s.dirty[i] ||
        game.guests.some((g) => g.room === i && g.phase !== "exit"),
    );
    title = s.floor
      ? "Ready for upstairs arrivals"
      : full
        ? "A full house. A happy hotel."
        : "Welcome " + (s.welcomed ? "your next guest" : "your first guest");
    detail = s.floor
      ? "Guests check in downstairs and arrive by elevator. Keep their rooms fresh."
      : full
        ? "Guests will check out soon. Explore your next upgrade."
        : s.concierge
          ? "Your concierge is welcoming guests for you."
          : "Stand in the mint circle behind reception.";
    head = full ? "ROOMS ARE RESTING" : "MAKE YOURSELF AT HOME";
    icon = "⌂";
  }
  game.restorationCount = BUILD.openingDemo ? 0 : hotel.restoration.length;
  const chapter = nextChapter(hotel);
  const ready = CHAPTERS.some(
    (c) => !hotel.claimed.includes(c.id) && c.value(hotel) >= c.goal,
  );
  $("#manage").classList.toggle("reward-ready", ready);
  $("#chapter-line").textContent = chapter
    ? chapter.title +
      " · " +
      Math.min(chapter.goal, chapter.value(hotel)) +
      "/" +
      chapter.goal
    : "Your seaside escape";
  if (!BUILD.openingDemo) {
    const stage = nextRestoration(hotel);
    $("#chapter-line").textContent = stage
      ? stage.title +
        " · " +
        stage.goals.filter((g) => g.value(hotel) >= g.target).length +
        "/" +
        stage.goals.length
      : "Grand opening · your seaside escape";
    if (stage && restorationReady(hotel, stage))
      $("#manage").classList.add("reward-ready");
  }
  game.openingGuide = null;
  if (!s.floor && !openingComplete(hotel)) {
    const step = nextOpeningStep(hotel),
      task = openingTask(hotel);
    game.openingGuide = task;
    $("#chapter-line").textContent = step
      ? step.title +
        " · " +
        Math.min(step.goal, step.value(hotel)) +
        "/" +
        step.goal
      : "Your opening chapter is complete · ✦";
    if (game.active < 0 && game.cleanRoom < 0 && !s.wagesDue) {
      title = task.title;
      detail = task.detail;
      head = "YOUR NEXT LITTLE STEP";
    }
  }
  if (!BUILD.openingDemo && openingComplete(hotel)) {
    const event = nextEvent(hotel);
    if (event) {
      const active = hotel.campaign.active === event.id;
      const goal = event.goals.find(
        (g) => (hotel.campaign.progress[g.key] || 0) < g.target,
      );
      $("#chapter-line").textContent = active
        ? event.title +
          " · " +
          (goal
            ? (hotel.campaign.progress[goal.key] || 0) +
              "/" +
              goal.target +
              " " +
              goal.label.toLowerCase()
            : "Complete")
        : event.title +
          " · " +
          (event.ready(hotel) ? "Tap to start" : "View next goal");
      if (event.ready(hotel) && !active)
        $("#manage").classList.add("reward-ready");
      if (game.active < 0 && game.cleanRoom < 0 && !s.wagesDue) {
        title = event.title;
        detail = active
          ? (goal
              ? goal.label +
                " · " +
                (hotel.campaign.progress[goal.key] || 0) +
                "/" +
                goal.target +
                ". "
              : "") + "Your team’s service counts. No time limit."
          : event.ready(hotel)
            ? "Hotel book → Journey → Start guest event. No time limit."
            : event.preparation;
        head = active ? "YOUR GUEST EVENT" : "YOUR NEXT CHAPTER";
      }
    }
  }
  const nearbyUpgrade = PADS.map((p) => padPosition(s, p))
    .filter(
      (p) =>
        unlocked(s, p.i) && !complete(s, p.i) && distance(p, game.player) < 2.8,
    )
    .sort((a, b) => distance(a, game.player) - distance(b, game.player))[0];
  const inspectingUpgrade =
    nearbyUpgrade && game.cleanRoom < 0 && game.purchaseLatch < 0;
  if (inspectingUpgrade) {
    const i = nearbyUpgrade.i,
      remaining = Math.ceil(price(s, i) - s.paid[i]);
    title = label(s, i) + " · $" + remaining.toLocaleString();
    detail =
      s.campaignLocks?.[i] ||
      "Stand still on this pad to pay. " + (benefit(s, i) || "");
    head = s.campaignLocks?.[i]
      ? "SERVICE GOAL · NO MONEY TAKEN"
      : game.active === i
        ? "STAND STILL TO INVEST"
        : "NEARBY UPGRADE";
    progress = (s.paid[i] / price(s, i)) * 100;
    icon = "↑";
  }
  const serviceOrder = (game.resortActors || [])
    .filter((a) => !a.worker && a.phase === "resortWait")
    .map((a) => ({
      actor: a,
      project: PROJECTS.find((p) => p.key === a.project),
    }))
    .find(
      ({ actor, project }) =>
        distance(
          game.player,
          project.key === "roomService" ? actor.target : project.service,
        ) < 3,
    );
  if (serviceOrder && !inspectingUpgrade && game.cleanRoom < 0) {
    const { actor, project } = serviceOrder;
    title =
      project.key === "roomService"
        ? "Deliver the room-service order"
        : "Serve " + project.name.toLowerCase();
    detail =
      "Stand still in the mint ring to help. Hire staff on this area's gold pad to automate service. Receipts collect " +
      (s.floor ? "by the upstairs lounge." : "beside reception.");
    head = "GUEST WAITING · NO TIME LIMIT";
    progress = (actor.service / 3) * 100;
    icon = "✦";
  }
  const recovery = payrollRecovery(hotel);
  if (recovery && game.active < 0 && game.cleanRoom < 0) {
    const floorName = ["the lobby", "the Sky Suites", "the rooftop"][
      recovery.floor
    ];
    title = "Help your team get back to work";
    detail =
      hotel.active !== recovery.floor
        ? "Walk into the elevator to " +
          floorName +
          (recovery.cash
            ? " and collect the green cash."
            : ". Welcome guests and collect their payments.")
        : recovery.cash
          ? "Walk over the green cash. Wages are paid automatically; your event progress is safe."
          : "Welcome guests and clean rooms yourself to earn cash. Your event progress is safe.";
    head = "WAGES · $" + recovery.missing + " MORE NEEDED";
    icon = "$";
    game.openingGuide = {
      destination:
        hotel.active !== recovery.floor ? LIFT : recovery.destination,
      guide:
        hotel.active !== recovery.floor
          ? "Elevator to " + floorName
          : recovery.cash
            ? "Collect cash"
            : "Reception",
      pad: -1,
    };
  }
  document
    .querySelector(".objective")
    .classList.toggle("upgrade-inspect", !!inspectingUpgrade);
  $("#hint").textContent = title;
  $("#detail").textContent = detail;
  $("#objective-label").textContent = head;
  $("#objective-icon").textContent = icon;
  $("#objective-progress").style.width = progress + "%";
}
const pointers = new Map();
let pinch = null;
function release(e) {
  if (e) pointers.delete(e.pointerId);
  else pointers.clear();
  drag = null;
  pinch = null;
}
function position(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
canvas.addEventListener("pointerdown", (e) => {
  if (paused) return;
  e.preventDefault();
  canvas.focus();
  canvas.setPointerCapture(e.pointerId);
  const pos = position(e);
  pointers.set(e.pointerId, pos);
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = {
      distance: Math.hypot(a.x - b.x, a.y - b.y),
      zoom: view.zoomFactor,
      cx: (a.x + b.x) / 2,
      cy: (a.y + b.y) / 2,
    };
    drag = null;
    view.manual = true;
    return;
  }
  if (pointers.size > 2) return;
  const actor = view.project(game.player.x, 1, game.player.z),
    hit =
      e.pointerType === "touch" ||
      canvas.clientWidth <= 600 ||
      Math.hypot(pos.x - actor.x, pos.y - actor.y) <
        Math.max(27, Math.min(46, canvas.clientHeight / 20));
  drag = {
    id: e.pointerId,
    x: pos.x,
    y: pos.y,
    lastX: pos.x,
    lastY: pos.y,
    dx: 0,
    dz: 0,
    mode: hit ? "move" : "pan",
    started: performance.now(),
  };
  if (!hit) view.manual = true;
  else if(e.pointerType!=="touch")view.followPlayer();
  unlockAudio();
});
canvas.addEventListener("pointermove", (e) => {
  if (!pointers.has(e.pointerId)) return;
  const pos = position(e);
  pointers.set(e.pointerId, pos);
  if (pinch && pointers.size >= 2) {
    const [a, b] = [...pointers.values()],
      cx = (a.x + b.x) / 2,
      cy = (a.y + b.y) / 2;
    view.setZoom(
      (pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y)) /
        Math.max(1, pinch.distance),
    );
    view.pan(cx - pinch.cx, cy - pinch.cy);
    pinch.cx = cx;
    pinch.cy = cy;
    return;
  }
  if (!drag || drag.id !== e.pointerId) return;
  if(Math.hypot(pos.x-drag.x,pos.y-drag.y)>6)drag.moved=true;
  if(!drag.moved)return;
  if (drag.mode === "pan") {
    view.pan(pos.x - drag.lastX, pos.y - drag.lastY);
  } else {
    let x = pos.x - drag.x,
      z = pos.y - drag.y,
      f = Math.max(1, Math.hypot(x, z) / 42);
    drag.dx = x / f / 42;
    drag.dz = z / f / 42;
  }
  drag.lastX = pos.x;
  drag.lastY = pos.y;
});
canvas.addEventListener("pointerup",e=>{
 if(drag?.id===e.pointerId&&!drag.moved&&performance.now()-drag.started<450)inspect(position(e));
});
for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
  canvas.addEventListener(name, release);
canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    view.setZoom(view.zoomFactor * Math.exp(-e.deltaY * 0.0015));
  },
  { passive: false },
);
$("#zoom-in").onclick = () => view.setZoom(view.zoomFactor * 1.2);
$("#zoom-out").onclick = () => view.setZoom(view.zoomFactor / 1.2);
window.addEventListener("keydown", (e) => {
  if($("#concierge").open)return;
  const k = e.key.toLowerCase();
  if (
    [
      "arrowup",
      "arrowdown",
      "arrowleft",
      "arrowright",
      "w",
      "a",
      "s",
      "d",
    ].includes(k)
  ) {
    if (paused) return;
    keys[k] = true;
    view.followPlayer();
    e.preventDefault();
  }
  if (k === "escape") {
    if (!$("#demo-dialog").hidden) {
      $("#demo-continue").click();
      return;
    }
    if (!$("#lift-dialog").hidden) {
      closeLift();
      return;
    }
    if (!$("#management").hidden) $("#close-management").click();
    else pause(!paused);
  }
});
window.addEventListener("keyup", (e) => (keys[e.key.toLowerCase()] = false));
window.addEventListener("blur", () => {
  keys = {};
  release();
  save();
});
document.addEventListener("visibilitychange", () => {
  if (frameRequest != null) cancelAnimationFrame(frameRequest);
  frameRequest = null;
  frameClock.reset();
  inactivity.reset();
  scheduleFrame();
  syncAudio();
  keys = {};
  release();
  save();
  playtest.flush();
});
window.addEventListener("pagehide", () => {
  save();
  playtest.flush();
});
window.addEventListener("resize", () => view?.resize());
const frameClock = new FrameClock();
const inactivity = new InactivityTimer();
window.addEventListener("palm-house-background", () => {
  if (!nativeStorage) return;
  nativeInactive = true;
  if (frameRequest != null) cancelAnimationFrame(frameRequest);
  frameRequest = null;
  keys = {};
  release();
  frameClock.reset();
  inactivity.reset();
  syncAudio();
  save();
});
window.addEventListener("palm-house-foreground", () => {
  if (!nativeStorage) return;
  nativeInactive = false;
  frameClock.reset();
  inactivity.reset();
  syncAudio();
  scheduleFrame();
});
const touchDevice = window.matchMedia("(pointer: coarse)").matches;
let smoothAnimation = readSmoothPreference();
$("#smooth-animation").checked = smoothAnimation;
$("#smooth-animation").onchange = () => {
  smoothAnimation = $("#smooth-animation").checked;
  try {
    localStorage.setItem("palm-house-smooth", smoothAnimation ? "on" : "off");
  } catch {}
  frameClock.reset();
  inactivity.reset();
  view?.resize();
};
function scheduleFrame() {
  if (frameRequest == null && !document.hidden && !nativeInactive && view)
    frameRequest = requestAnimationFrame(frame);
}
function frame(t) {
  frameRequest = null;
  if (document.hidden || nativeInactive) return;
  scheduleFrame();
  const fps =
    paused || saveConflict
      ? 4
      : performanceProfile(touchDevice, smoothAnimation, 1, 1).fps;
  const dt = frameClock.step(t, fps);
  if (dt === null) return;
  syncAudio();
  if (inactivity.expired(t, game.player, paused || saveConflict)) {
    pause(true, true);
    $("#resume").focus();
    return;
  }
  if (!paused && !saveConflict && !document.hidden && !nativeInactive) {
    const input =
      drag?.mode === "move"
        ? { x: drag.dx, z: drag.dz }
        : {
            x:
              Number(!!(keys.d || keys.arrowright)) -
              Number(!!(keys.a || keys.arrowleft)),
            z:
              Number(!!(keys.s || keys.arrowdown)) -
              Number(!!(keys.w || keys.arrowup)),
          };
    if (Math.hypot(input.x, input.z) > 0.05) view.followPlayer();
    updateHotel(hotel, dt, worldDirection(input.x,input.z));
    playtest.tick(dt);
    if (BUILD.openingDemo || BUILD.logging) {
      for (const reward of grantOpeningHelp(hotel, true)) {
        playtest.record("chapter", reward.id);
        notify(reward.title + " · +$" + reward.reward);
        sound("build");
      }
      for (const c of CHAPTERS.filter((c) =>
        ["welcome", "rooms", "team", "flavour"].includes(c.id),
      )) {
        if (claimChapter(hotel, c.id)) {
          playtest.record("chapter", c.id);
          notify(
            c.title + " · $" + c.reward + " for your next little improvement",
          );
          sound("build");
        }
      }
      for (const step of OPENING_STEPS)
        if (step.value(hotel) >= step.goal)
          playtest.record("step", step.id, true);
      if (openingComplete(hotel) && !hotel.openingCelebrated) {
        hotel.openingCelebrated = true;
        playtest.record("opening-complete", "opening", true);
        if (BUILD.openingDemo) showDemoEnd(true);
        else
          notify(
            "Your opening chapter is complete · the full hotel awaits. Find your next chapter in the Hotel book.",
          );
        save();
      }
    }
    if (game !== hotel.floors[hotel.active]) arriveOnFloor();
    if (hotel.liftChoice) openLift();
    for (const e of hotel.events) {
      if (e.type === "notice") notify(e.text);
      if (e.type === "campaignComplete") {
        save();
        sound("build");
        playtest.record("campaign", e.id);
      }
    }
    if (Math.hypot(input.x, input.z) > 0.05)
      playtest.record("step", "move", true);
    for (const e of game.events) {
      if (e.type === "collect") playtest.record("step", "collect", true);
      if (e.type === "demoBoundary") {
        playtest.record("boundary", "garden");
        showDemoEnd(openingComplete(hotel));
      }
      if (e.type === "wages")
        notify(
          e.resumed
            ? "Wages paid · your team is back on duty."
            : "Team wages paid · $" + e.amount,
        );
      if (e.type === "wagesDue")
        notify("Staff on break · earn $" + e.amount + " to cover wages.");
      view.event(e);
      if (
        [
          "build",
          "collect",
          "checkin",
          "spend",
          "clean",
          "runnerCollect",
        ].includes(e.type)
      )
        sound(e.type);
      if (e.type === "clean" && game.cleanRoom === e.room)
        notify("Fresh sheets. Happy guests. Room ready!");
      if (e.type === "build") {
        playtest.record("purchase", hotel.active + ":" + e.i);
        const r = roomForPad(e.i);
        notify(
          e.i >= 28
            ? "A new chapter of your retreat is ready!"
            : e.i >= 25
              ? "Lobby income upgraded · more from each guest!"
              : e.i >= 15
                ? label(game.state, e.i) + " ready!"
                : r >= 0
                  ? game.state.levels[r] === 1
                    ? "A new room is ready!"
                    : "Suite upgraded · higher room payments."
                  : e.i === 10
                    ? (game.state.floor === 1 ? "Sky wing" : "Garden wing") +
                      " open! Two furnished rooms are ready."
                    : e.i === 11
                      ? "Training complete · your team works faster."
                      : e.i === 12
                        ? "New shoes · a little more spring in your step."
                        : [6, 8, 9].includes(e.i)
                          ? "New teammate hired · wages now $" +
                            wageRate(game.state) +
                            "/min."
                          : e.i === 4
                            ? "Bar open · guests leave $20 after a drink."
                            : e.i === 7
                              ? "Breakfast open · guests leave $15 after coffee."
                              : "Reception upgraded · faster check-in.",
        );
        save();
      }
    }
    saveTime += dt;
    if (saveTime > 2) {
      save();
      playtest.flush();
      saveTime = 0;
    }
    toastTime -= dt;
    if (toastTime <= 0) $("#toast").classList.remove("show");
    hud();
    view.setDecor(hotel.decor);
    view.render(dt);
  }
  scheduleFrame();
}
try {
  await preloadFurniture();
  view =
    hotel.active === 2
      ? new RooftopView(canvas, game)
      : new HotelView(canvas, game);
  hud();
  view.setDecor(hotel.decor);
  view.render(0.016);
  $("#loading").hidden = true;
  if (recoveredSave) notify("Your backup restored your hotel safely.");
  else if (!saved) notify("Welcome to Palm House · $500 to make it yours.");
  if (!saved) showWelcome();
  scheduleFrame();
} catch (error) {
  console.error(error);
  $("#loading h2").textContent = "Your hotel needs WebGL";
  $("#loading p").textContent =
    "Try opening this link in Safari or a recent browser with graphics enabled.";
}
