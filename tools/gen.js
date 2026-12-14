// Level generator for worlds 2-4. Builds each level along the yarn's simulated path, then a brute-force
// solver tries every tap combination and keeps the level only if the intended solution wins and almost
// nothing else does. usage: node tools/gen.js [seed]  -> writes js/levels-extra.js
const fs = require("fs"), path = require("path");
const WW = require("../js/world.js");

const SEED0 = +(process.argv[2] || 2026);
let seed = SEED0;
// mulberry32: exact 32-bit maths (the old LCG overflowed double precision and repeated after five levels)
const rnd = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rr = (a, b) => a + rnd() * (b - a);
const pickW = (opts) => { let t = rnd() * opts.reduce((s, o) => s + o[1], 0); for (const [v, w] of opts) if ((t -= w) <= 0) return v; return opts[0][0]; };

const BASKET_Y = 690, MAX_TICKS = 1100;

// Run a level: config taps first (a tick apart), then pop the start crate.
function sim(level, taps, keepPath = true) {
  const S = WW.createWorld(level);
  const plan = taps.map((id, i) => ({ t: 2 + i * 2, id })).concat([{ t: 4 + taps.length * 2, id: "c0" }]);
  const p = [];
  while (S.tick < MAX_TICKS && !S.won && !S.lost) {
    while (plan.length && plan[0].t <= S.tick) WW.tap(S, plan.shift().id);
    WW.step(S);
    if (keepPath && S.tick > 4 + taps.length * 2) p.push({ x: S.yarn.position.x, y: S.yarn.position.y, vx: S.yarn.velocity.x });
  }
  return { won: S.won, lost: S.lost, path: p, got: S.got, tick: S.tick };
}

const clone = (o) => JSON.parse(JSON.stringify(o));
const TILT_T = 10, WALL_T = 12;

// Axis-aligned bounds of every static part in a level (via the real bodies).
// Smallest gap between the newest stage's parts and every other part, measured on the real shapes.
function clearance(level, sid) {
  const S = WW.createWorld(level);
  const parts = S.parts.filter(b => !["yarn", "basket"].includes(b.plugin.kind));
  const mine = parts.filter(b => b.plugin.def._sid === sid), rest = parts.filter(b => b.plugin.def._sid !== sid);
  const segDist = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy))); return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); };
  const polyDist = (A, B) => {
    if (require("../js/vendor/matter.min.js").Collision.collides(A, B)) return 0;
    let d = 1e9;
    for (const [P, Q] of [[A, B], [B, A]]) for (const v of P.vertices) for (let k = 0; k < Q.vertices.length; k++) d = Math.min(d, segDist(v, Q.vertices[k], Q.vertices[(k + 1) % Q.vertices.length]));
    return d;
  };
  let d = 1e9, who = null;
  for (const m of mine) for (const o of rest) { const x = polyDist(m, o); if (x < d) { d = x; who = `${m.plugin.kind}#${sid} vs ${o.plugin.kind}#${o.plugin.def._sid}`; } }
  if (process.env.DBG && d < 16) { DBGC[who.replace(/#\d+/g, "")] = (DBGC[who.replace(/#\d+/g, "")] || 0) + 1; }
  return d;
}

function partBounds(level) {
  const S = WW.createWorld(level), out = [];
  for (const b of S.parts) {
    if (["yarn", "basket"].includes(b.plugin.kind)) continue;
    out.push({ id: b.plugin.def.id || b.plugin.def._sid, sid: b.plugin.def._sid, ...b.bounds });
  }
  return out;
}
const hit = (a, b, m = 0) => a.min.x - m < b.max.x && a.max.x + m > b.min.x && a.min.y - m < b.max.y && a.max.y + m > b.min.y;

function buildStage(type, dir, xl, ys, n, sid, spec) {
  // xl: x where the yarn reaches height ys - 34 (so a surface at ys catches it). dir: +1 rolls right.
  if (type === "tilt") {
    const w = Math.round(rr(...spec.tiltW)), a = +rr(...spec.tiltA).toFixed(2), cx = Math.round(xl + dir * w * 0.3);
    const cy = Math.round(ys + TILT_T - (xl - cx) * Math.tan(dir * a));
    const want = dir > 0 ? 1 : 0, start = rnd() < (spec.wrong || 0.85) ? 1 - want : want; // usually starts the wrong way
    return { tilts: [{ id: `t${n}`, _sid: sid, x: cx, y: cy, w, angles: [-a, a], start }], flips: start !== want ? [`t${n}`] : [],
      exit: { x: cx + dir * (w / 2) * Math.cos(a), y: cy + (w / 2) * Math.sin(a) } };
  }
  if (type === "door" || type === "bridge") {
    const w = Math.round(rr(...spec.rampW)), a = +rr(...spec.rampA).toFixed(2), cx = Math.round(xl + dir * w * 0.3);
    const cy = Math.round(ys + WALL_T - (xl - cx) * Math.tan(dir * a));
    const low = { x: cx + dir * (w / 2) * Math.cos(a), y: cy + (w / 2) * Math.sin(a) };
    const wall = { _sid: sid, x: cx, y: cy, w, a: dir * a };
    if (type === "door") {
      const c = { id: `c${n}`, _sid: sid, x: Math.round(low.x + dir * 30), y: Math.round(low.y - 30) };
      return { walls: [wall], crates: [c], pops: [c.id], exit: { x: low.x + dir * 70, y: low.y } };
    }
    const c = { id: `c${n}`, _sid: sid, x: Math.round(low.x + dir * 36), y: Math.round(low.y + 27) };
    return { walls: [wall], crates: [c], pops: [], decoys: [c.id], exit: { x: low.x + dir * 76, y: low.y } };
  }
  if (type === "bounce") {
    const a = +rr(0.3, 0.45).toFixed(2);
    return { bouncers: [{ _sid: sid, x: Math.round(xl), y: Math.round(ys + 14), a: dir * a }], exit: { x: xl, y: ys } };
  }
}

function merge(level, st) {
  for (const k of ["tilts", "walls", "crates", "bouncers"]) if (st[k]) level[k] = (level[k] || []).concat(st[k]);
}

const REJ = {};
const DBGC = {};
process.on('exit', () => { if (process.env.DBG) console.error('overlaps:', JSON.stringify(DBGC)); });
const rej = (k) => { REJ[k] = (REJ[k] || 0) + 1; return null; };
function tryLevel(spec) {
  const L = { yarn: null, crates: [], tilts: [], walls: [], bouncers: [], basket: { x: -5000, y: BASKET_Y }, fish: [] };
  const sx = Math.round(rr(180, 1100));
  L.yarn = { x: sx, y: 88 }; L.crates.push({ id: "c0", _sid: 0, x: sx, y: 150 });
  const intended = [], decoys = [];
  let n = 1, lastY = 188; // bottom of the start crate
  for (let s = 0; s < spec.stages; s++) {
    const r = sim(L, intended);
    if (!r.lost) return rej("r1@8"); // got stuck somewhere: bad layout
    const ys = Math.round(lastY + rr(spec.gap[0], spec.gap[1]));
    if (ys > 615) return rej("r2@10");
    const i = r.path.findIndex(p => p.y >= ys - 34);
    if (i < 0) return rej("r3@12");
    const xl = r.path[i].x;
    if (xl < 120 || xl > 1160) return rej("r4@14");
    // roll toward the side with room; else follow the yarn's motion
    let dir = xl > 860 ? -1 : xl < 420 ? 1 : (r.path[i].vx >= 0 ? 1 : -1);
    if (rnd() < 0.25 && xl > 450 && xl < 830) dir = -dir;
    const type = pickW(spec.types);
    const st = buildStage(type, dir, xl, ys, n, s + 1, spec);
    // the new parts must stay on screen, clear of other parts and of the path the yarn already took
    const T = clone(L); merge(T, st);
    const nb = partBounds(T).filter(b => b.sid === s + 1), ob = partBounds(T).filter(b => b.sid !== s + 1);
    if (nb.some(b => b.min.x < 40 || b.max.x > 1240 || b.max.y > 640)) return rej("r5@23");
    if (clearance(T, s + 1) < 16) return rej("r6@24");
    const before = r.path.slice(0, Math.max(0, i - 6));
    if (nb.some(b => before.some(p => p.x > b.min.x - 28 && p.x < b.max.x + 28 && p.y > b.min.y - 28 && p.y < b.max.y + 28))) return rej("r7@26");
    merge(L, st);
    intended.push(...(st.flips || []), ...(st.pops || []));
    decoys.push(...(st.decoys || []));
    n++;
    // space the next stage from the lowest point of this one (a bridge crate hangs below its ramp)
    lastY = Math.max(ys, st.exit.y, ...nb.map(b => b.max.y));
  }
  // where does it come down? put the basket there
  const r = sim(L, intended);
  if (!r.lost) return rej("r8@35");
  const j = r.path.findIndex(p => p.y >= BASKET_Y - 35);
  if (j < 0) return rej("r9@37");
  const bx = Math.round(r.path[j].x);
  if (bx < 200 || bx > 1080) return rej("r10@39");
  L.basket = { x: bx, y: BASKET_Y };
  // basket and cat must be clear of parts
  // the cat sits on whichever side of the basket has room
  const natural = L.yarn.x < bx - 20 ? 1 : L.yarn.x > bx + 20 ? -1 : 1, pb = partBounds(L);
  const sideOk = (side) => {
    const catBox = { min: { x: Math.min(bx - 95, bx + side * 137 - 62), y: BASKET_Y - 175 }, max: { x: Math.max(bx + 95, bx + side * 137 + 62), y: BASKET_Y } };
    return catBox.min.x > 0 && catBox.max.x < 1280 && !pb.some(b => hit(b, catBox, 6));
  };
  const side = sideOk(natural) ? natural : sideOk(-natural) ? -natural : 0;
  if (!side) return rej("r11@44");
  L.catSide = side > 0 ? "right" : "left";
  const win = sim(L, intended);
  if (!win.won) return rej("r12@46");

  if (intended.length < spec.minTaps || decoys.length < spec.minDecoys) return rej("r15@57");
  // brute force every combination of taps (start crate always last)
  const ids = [...L.tilts.map(t => t.id), ...L.crates.filter(c => c.id !== "c0").map(c => c.id)];
  if (ids.length > 10) return rej("r13@50");
  let wins = 0;
  for (let m = 0; m < (1 << ids.length); m++) {
    const taps = ids.filter((_, k) => m & (1 << k));
    if (sim(L, taps, false).won) wins++;
    if (wins > spec.maxWins) return rej("r14@55");
  }
  if (intended.length < spec.minTaps || decoys.length < spec.minDecoys) return rej("r15@57");
  return { L, intended, wins, tick: win.tick, decoys: decoys.length };
}

// fish at 30/55/80% of the path above basket height
function placeFish(L, intended) {
  const r = sim(L, intended); const sub = [];
  for (const p of r.path) { if (p.y >= BASKET_Y - 35) break; sub.push(p); }
  const cum = [0]; for (let k = 1; k < sub.length; k++) cum.push(cum[k - 1] + Math.hypot(sub[k].x - sub[k - 1].x, sub[k].y - sub[k - 1].y));
  const tot = cum[cum.length - 1];
  return [0.3, 0.55, 0.8].map(f => { const k = cum.findIndex(c => c >= tot * f); return [Math.round(sub[k].x), Math.round(sub[k].y)]; });
}

const NAMES = [
  "Hop and drop", "Back and forth", "Pounce", "Doorbell", "Tumble", "Tiptoe", "Swish", "Paws off", "Ladder", "Whisker way",
  "Double back", "Mind the gap", "Sneaky", "Boing boing", "Switchback", "Cat nap", "Twisty", "Careful now", "Long way down", "Purrfect",
  "Tightrope", "Maze", "Tricky", "Mousetrap", "Topsy turvy", "Night run", "Big leap", "Clockwork", "Grand tour", "Top cat",
];
// World 2 (11-20), world 3 (21-30), world 4 (31-40)
const SPECS = [
  { stages: 3, gap: [40, 75], minTaps: 2, minDecoys: 0, maxWins: 2, types: [["tilt", 5], ["door", 3], ["bridge", 1], ["bounce", 2]],
    tiltW: [240, 320], tiltA: [0.22, 0.32], rampW: [200, 280], rampA: [0.2, 0.3] },
  { stages: 4, gap: [34, 58], minTaps: 3, minDecoys: 0, maxWins: 2, types: [["tilt", 5], ["door", 3], ["bridge", 4], ["bounce", 2]],
    tiltW: [200, 260], tiltA: [0.18, 0.26], rampW: [180, 240], rampA: [0.16, 0.24] },
  { stages: 4, gap: [32, 54], minTaps: 4, minDecoys: 0, maxWins: 1, wrong: 0.97, types: [["tilt", 6], ["door", 4], ["bridge", 1], ["bounce", 1]],
    tiltW: [180, 240], tiltA: [0.16, 0.22], rampW: [170, 220], rampA: [0.15, 0.2] },
];

const out = [];
for (let li = 0; li < 30; li++) {
  const spec = SPECS[Math.floor(li / 10)];
  let res = null, tries = 0;
  while (!res) { tries++; res = tryLevel(spec); if (tries > 150000) { console.error(`level ${li + 11}: gave up`, JSON.stringify(REJ)); process.exit(1); } }
  const L = res.L;
  L.fish = placeFish(L, res.intended);
  L.solution = res.intended.map((id, k) => ({ t: 20 + k * 25, tap: id })).concat([{ t: 20 + res.intended.length * 25 + 20, tap: "c0" }]);
  L.name = NAMES[li];
  // strip generator-only fields
  for (const k of ["tilts", "walls", "crates", "bouncers"]) { L[k] = (L[k] || []).map(o => { const { _sid, ...rest } = o; return rest; }); if (!L[k].length) delete L[k]; }
  out.push(L);
  console.log(`${li + 11}. ${L.name}: ${res.intended.length} taps + release, ${res.decoys} decoy crate(s), ${res.wins} winning combo(s), ${(res.tick / 60).toFixed(1)}s, ${tries} tries`);
}
const body = out.map(L => "    " + JSON.stringify(L)).join(",\n");
fs.writeFileSync(path.join(__dirname, "../js/levels-extra.js"),
  `// Worlds 2-4, made by tools/gen.js (seed ${SEED0}). Regenerate rather than hand-edit.\n` +
  `(function (root, factory) {\n  if (typeof module === "object" && module.exports) module.exports = factory();\n  else root.WWLevelsExtra = factory();\n})(typeof self !== "undefined" ? self : this, function () {\n  return [\n${body}\n  ];\n});\n`);
console.log("wrote js/levels-extra.js");
