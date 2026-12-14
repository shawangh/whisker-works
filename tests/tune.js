// Level tuner: run the solution with the basket moved away, find where the yarn comes down at
// basket height, and suggest a basket x and three fish spots along the real path.
// usage: node tests/tune.js <levelIndex>
const WW = require("../js/world.js");
const LEVELS = require("../js/levels.js");

const i = +process.argv[2];
const L = JSON.parse(JSON.stringify(LEVELS[i]));
const basketY = L.basket.y;
L.basket = { x: -5000, y: basketY };
L.fish = [];
const S = WW.createWorld(L);
const plan = [...L.solution].sort((a, b) => a.t - b.t);
const path = [];
let firstTapTick = plan.length ? plan[0].t : 0, landX = null;
const target = basketY - 35; // aim for the yarn's centre to pass this height inside the basket
let prev = null;
while (S.tick < 60 * 25 && !S.lost) {
  while (plan.length && plan[0].t <= S.tick) WW.tap(S, plan.shift().tap);
  WW.step(S);
  const p = { x: S.yarn.position.x, y: S.yarn.position.y };
  if (S.tick > firstTapTick) path.push(p);
  if (prev && landX === null && prev.y < target && p.y >= target) landX = p.x;
  prev = p;
}
// Fish at 30%, 55% and 80% of the travelled distance.
const cum = [0];
for (let j = 1; j < path.length; j++) cum.push(cum[j - 1] + Math.hypot(path[j].x - path[j - 1].x, path[j].y - path[j - 1].y));
const total = cum[cum.length - 1];
const at = f => { const d = total * f; const j = cum.findIndex(c => c >= d); return [Math.round(path[j].x), Math.round(path[j].y)]; };
// Only use the part of the path before it reaches basket height.
const endIdx = path.findIndex(p => p.y >= target);
const sub = endIdx > 0 ? path.slice(0, endIdx) : path;
const cum2 = cum.slice(0, sub.length), tot2 = cum2[cum2.length - 1];
const at2 = f => { const d = tot2 * f; const j = cum2.findIndex(c => c >= d); return [Math.round(sub[j].x), Math.round(sub[j].y)]; };
console.log(JSON.stringify({ level: i + 1, name: LEVELS[i].name, landX: landX && Math.round(landX), fish: [at2(0.3), at2(0.55), at2(0.8)] }));
