// Each set starts from the day its predecessor is built. No offline timers.
export const stops = [
  [
    "Beach parasols",
    150,
    [
      ["Mia", "Welcome two guests", "welcomed", 2, 60],
      ["Leo", "Collect a cash pile yourself", "pickups", 1, 35],
      ["Pip", "Open a second bedroom", "rooms", 2, 80],
    ],
  ],
  [
    "Flower promenade",
    600,
    [
      ["Pip", "Freshen up 8 bedrooms", "cleaned", 8, 130],
      ["Mia", "Give two rooms double beds", "doubles", 2, 160],
      ["Leo", "Serve 8 drinks at Palm Bar", "drinks", 8, 140],
    ],
  ],
  [
    "Boardwalk",
    1400,
    [
      ["Leo", "Serve 15 breakfasts", "breakfast", 15, 240],
      ["Mia", "Open six bedrooms", "rooms", 6, 260],
      ["Pip", "Collect 5 cash piles yourself", "pickups", 5, 210],
    ],
  ],
  [
    "Sailing club",
    3200,
    [
      ["Leo", "Serve 24 restaurant meals", "meals", 24, 450],
      ["Pip", "Host 6 garden teas", "garden", 6, 350],
      ["Mia", "Welcome 20 gym visitors", "workouts", 20, 400],
    ],
  ],
  [
    "Marina",
    6000,
    [
      ["Mia", "Refresh 20 upstairs rooms", "upperCleaned", 20, 650],
      ["Pip", "Deliver 8 room service orders", "roomService", 8, 500],
      ["Leo", "Host 10 Sky café readers", "skyCafe", 10, 650],
    ],
  ],
  [
    "Harbour lighthouse",
    12000,
    [
      ["Leo", "Welcome 30 rooftop guests", "roofVisits", 30, 950],
      ["Mia", "Upgrade 12 rooms to doubles", "doubles", 12, 1200],
      ["Pip", "Host 15 sunset dinners", "sunset", 15, 900],
    ],
  ],
];
import { serviceTotals } from "./campaign.js?v=fcb92434efdecefc";
const count = (n) => (Number.isSafeInteger(n) && n >= 0 ? Math.min(n, 1e9) : 0);
export function restoreCoast(data) {
  const stage = Math.min(count(data?.stage), stops.length);
  const baseline = {};
  for (const [, , key] of stops[stage]?.[2] || [])
    baseline[key] = count(data?.baseline?.[key]);
  return {
    stage,
    baseline,
    claimed: [0, 1, 2].filter(
      (i) => Array.isArray(data?.claimed) && data.claimed.includes(i),
    ),
    pickups: count(data?.pickups),
  };
}
function totals(h) {
  const [a, b, c] = h.floors.map((f) => f.state);
  const rooms = [...a.levels, ...(b?.levels || [])];
  return {
    ...serviceTotals(h),
    rooms: rooms.filter(Boolean).length,
    doubles: rooms.filter((l) => l === 2).length,
    pickups: h.coast.pickups,
    garden: a.resort.visits.garden,
    roomService: b?.resort.visits.roomService || 0,
    skyCafe: b?.resort.visits.skyCafe || 0,
    sunset: c?.resort.visits.sunset || 0,
  };
}
export function requests(h) {
  const now = totals(h);
  return (stops[h.coast.stage]?.[2] || []).map(
    ([name, title, key, goal, reward], i) => {
      const progress = Math.min(
        goal,
        Math.max(0, now[key] - (h.coast.baseline[key] || 0)),
      );
      return {
        name,
        title,
        goal,
        reward,
        progress,
        ready: progress === goal,
        claimed: h.coast.claimed.includes(i),
      };
    },
  );
}
export function redeem(h, i) {
  const c = h.coast,
    stop = stops[c.stage];
  if (!stop) return false;
  let delta;
  if (i === "build") {
    if (c.claimed.length !== 3 || h.floors[0].state.cash < stop[1])
      return false;
    delta = -stop[1];
    const baseline = totals(h);
    delete baseline.rooms;
    delete baseline.doubles;
    h.coast = restoreCoast({
      stage: c.stage + 1,
      baseline,
      pickups: c.pickups,
    });
  } else {
    const row = requests(h)[i];
    if (!Number.isInteger(i) || !row?.ready || row.claimed) return false;
    c.claimed.push(i);
    delta = row.reward;
  }
  for (const floor of h.floors) floor.state.cash += delta;
  return true;
}
