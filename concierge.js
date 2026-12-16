import { requests, redeem, stops } from "./postcards.js?v=fcb92434efdecefc";
import {
  PADS,
  ROOMS,
  roomForPad,
  unlocked,
  complete,
  price,
  label,
  benefit,
  padPosition,
  roomRate,
  cafeOffset,
  roomCount,
} from "./model.js?v=fcb92434efdecefc";
import { PROJECTS, level } from "./resort.js?v=fcb92434efdecefc";
import { worldDirection } from "./coast-view.js?v=fcb92434efdecefc";
import { roofValue } from "./rooftop.js?v=fcb92434efdecefc";
const money = (n) => "$" + n.toLocaleString("en-US");
const faces = { Mia: "👩🏽‍💼", Leo: "👨🏻‍🍳", Pip: "👩🏿‍🌾" };
const messages = [
  [
    "My friends are at the front desk. Can you check them in?",
    "See those notes by reception? Walk over them to bank your first payment.",
    "My sister wants to stay too. Stand on a gold pad in an empty room.",
  ],
  [
    "A family reunion is coming. Could you put fresh sheets on the beds?",
    "Two couples would love a little extra space. Try the pads inside the rooms.",
    "I’ve mixed a new cooler. Open Palm Bar and let guests try it.",
  ],
  [
    "We’re serving pastries at the end of the hall. Can you fill the breakfast tables?",
    "We’re running out of keys. Let’s open the Garden Wing.",
    "Can you help with collections? Pick up cash before the runners do.",
  ],
  [
    "Dinner rush! Help at the kitchen counter or hire a server.",
    "Tea outside? Meet me in the garden past the main entrance.",
    "Our walking club needs a warm-up. Open the gym above the restaurant.",
  ],
  [
    "Let’s get the Sky Suites ready. Upstairs cleaners can help.",
    "The guests upstairs would love breakfast in bed. Try the room service kitchen.",
    "I’ve filled the shelves. Bring readers to the café beside the Sky Lounge.",
  ],
  [
    "Let’s throw a pool party. Guests take the lift after their stay.",
    "We need double beds for a wedding party. Rooms on both floors count.",
    "One last dinner under the stars. Set up sunset dining on the roof.",
  ],
];
const badge = document.querySelector("#postcard"),
  dialog = document.querySelector("#concierge");
let last = "";
export function refreshCoast(h) {
  h.floors[0].coastStage = h.coast.stage;
  const rows = requests(h).filter((r) => !r.claimed),
    r = rows.find((r) => r.ready) || rows[0];
  const stage = stops[h.coast.stage];
  const html = r
    ? "<em>" +
      faces[r.name] +
      "</em><span><small>" +
      r.name +
      " · " +
      (r.ready ? "Claim " : "+") +
      money(r.reward) +
      "</small>" +
      r.title +
      " <b>" +
      r.progress +
      "/" +
      r.goal +
      '</b><progress value="' +
      r.progress +
      '" max="' +
      r.goal +
      '"></progress></span>'
    : "<em>🌴</em>" +
      (stage
        ? "Build " + stage[0] + " · " + money(stage[1])
        : "Seafront complete");
  if (last !== html) {
    badge.innerHTML = last = html;
    badge.classList.toggle("ready", !!r?.ready || (!r && !!stage));
  }
}
function selection(view, pos) {
  const s = view.game.state;
  const p = view.project(0, 0.3, 0);
  const d = worldDirection(
    ((pos.x - p.x) * 2 * view.camera.top) / view.height,
    ((pos.y - p.y) * 2 * view.camera.top) / view.height / 0.8,
  );
  const near = (x, z, w = 1.15, l = w) =>
    Math.abs(d.x - x) <= w && Math.abs(d.z - z) <= l;
  const pad = PADS.map((a) => padPosition(s, a)).find(
    (a) => near(a.x, a.z) && unlocked(s, a.i) && !complete(s, a.i),
  );
  if (pad) return [pad.i];
  const room = ROOMS.slice(0, roomCount(s)).findIndex((a) =>
    near(a.x, a.z, 3.8, 3.5),
  );
  if (room >= 0) return [PADS.find((a) => roomForPad(a.i) === room).i];
  if (s.floor === 2)
    return near(-5, 3, 5, 3) && level(s, "cabanas")
      ? [48]
      : near(7, 6, 4, 3) && level(s, "sunset")
        ? [49]
        : near(0, 0, 11, 14)
          ? [29, 30, 31, 32, 48, 49, 50]
          : [];
  if (near(0, -10.7 + cafeOffset(s), 2.7, 2))
    return s.floor ? [17] : s.cafe ? [26] : [7];
  if (s.floor === 1)
    return s.lounge && near(24, -1, 10, 7) ? [46, 47, 55, 56] : [];
  if (near(0, 7, 3, 1.8)) return [5, 6, 24];
  if (near(-8, 10, 3, 2)) return s.pool ? [25] : [4];
  if (s.gym && near(24, -21, 10, 9)) return [37, 40, 41];
  if (s.restaurantPlot && near(24, -3, 10, 9))
    return s.restaurant ? [34, 35, 42, 43, 23] : [22];
  if (s.expanded && near(0, 25, 11, 5)) return [39, 52];
  if (s.expanded && near(24, 16, 10, 8)) return [38, 51];
  if (s.expanded && near(-8, 19, 3, 1)) return [44, 53];
  if (s.expanded && near(7, 19, 3, 1)) return [45, 54];
  return [];
}
export function showCard(h, view, finish, pos) {
  const s = view.game.state;
  const ids = pos ? selection(view, pos).filter((i) => unlocked(s, i)) : [];
  if (pos && !ids.length) return false;
  const room = ids.length ? roomForPad(ids[0]) : -1;
  const stage = h.coast.stage,
    stop = stops[stage];
  const headings = {
    17: "Guest lounge",
    5: "Reception",
    25: "Palm Bar",
    26: "Sunrise Coffee",
    34: "Palm Kitchen",
    37: "Palm Wellness",
    29: "Sky Club",
  };
  const title = pos
    ? room >= 0
      ? ROOMS[room].name
      : headings[ids[0]] ||
        PROJECTS.find((p) => p.i === ids[0])?.name ||
        label(s, ids[0])
    : stop?.[0] || "A harbour of your own";
  dialog.innerHTML =
    '<button class="dismiss" aria-label="Close">×</button><small>' +
    (pos
      ? "PROPERTY GUIDE · FLOOR " + (s.floor + 1)
      : "SEAFRONT · " + stage + " OF 6 BUILT") +
    "</small><h2>" +
    title +
    "</h2>";
  dialog.querySelector("button").onclick = () => dialog.close();
  const add = (tag, text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    dialog.append(el);
    return el;
  };
  if (pos) {
    if (room >= 0)
      add(
        "p",
        ["Unfurnished", "Single bed", "Double bed"][s.levels[room]] +
          (s.levels[room]
            ? " · " + money(roomRate(s, room)) + " per night"
            : "") +
          " · " +
          s.levels[room] +
          "/2",
      );
    if (s.floor === 2) add("p", money(roofValue(s)) + " per rooftop visit");
    for (const i of ids) {
      const done = complete(s, i),
        project = PROJECTS.find((p) => p.i === i);
      const row = add("article", "");
      const name = done
        ? project?.name || label(s, i).replace(/ \d+\/\d+$/, "")
        : label(s, i);
      row.innerText = done
        ? "✓ " + (room >= 0 ? "Suite" : name) + " · Complete"
        : name + " · " + money(price(s, i) - s.paid[i]) + " remaining";
      if (!done || project || [5, 24, 34, 37, 17].includes(i)) {
        const info = document.createElement("p");
        info.textContent = done
          ? project?.benefit || benefit(s, i)
          : benefit(s, i);
        if (project)
          info.textContent += " · " + s.resort.visits[project.key] + " visits";
        row.append(info);
      }
      if (!done) {
        const meter = document.createElement("progress");
        meter.max = price(s, i);
        meter.value = s.paid[i];
        row.append(meter);
        row.append(
          money(s.paid[i]) + " of " + money(price(s, i)) + " invested",
        );
      }
    }
    add("p", "Stand still on a gold pad to invest. Step away to stop paying.");
  } else {
    add(
      "p",
      stop
        ? "Complete the three requests to build on the beach beside reception. Tap a room, facility or gold pad to inspect it."
        : "All six landmarks are yours. Enjoy the view from the lobby!",
    );
    requests(h).forEach((r, i) => {
      const row = add("article", "");
      row.innerHTML =
        "<strong>" +
        faces[r.name] +
        " " +
        r.name +
        "</strong><p>" +
        r.title +
        " · " +
        r.progress +
        "/" +
        r.goal +
        '</p><progress value="' +
        r.progress +
        '" max="' +
        r.goal +
        '"></progress>';
      const btn = document.createElement("button");
      btn.disabled = !r.ready || r.claimed;
      btn.textContent = r.claimed
        ? "✓ Claimed"
        : (r.ready ? "Claim " : "+") + money(r.reward);
      btn.onclick = () => {
        if (redeem(h, i)) {
          finish("+" + money(r.reward) + " · Thank you from " + r.name);
          showCard(h, view, finish);
        }
      };
      row.append(btn);
      if (!r.claimed) {
        const note = document.createElement("div");
        note.className = "request-note";
        note.textContent = messages[stage][i];
        row.append(note);
      }
    });
    if (stop) {
      const build = add("button", "Build " + stop[0] + " · " + money(stop[1]));
      build.disabled = h.coast.claimed.length < 3 || s.cash < stop[1];
      build.onclick = () => {
        if (redeem(h, "build")) {
          dialog.close();
          finish(stop[0] + " built on the seafront!");
          if (!s.floor) {
            view.manual = true;
            view.overview = false;
            view.setFrustum();
            view.target.set(-16, 0, [8, 2, 1, 1, -3, -9][stage]);
          }
        }
      };
    }
    add(
      "p",
      stops.map(([name], i) => (i < stage ? "✓ " : "") + name).join("  ›  "),
    );
  }
  if (!dialog.open) dialog.showModal();
  return true;
}
