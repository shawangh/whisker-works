// Level lab: run one level's solution headless and print what the yarn did.
// usage: node tests/sim.js <levelIndex> [--trace] [--none]
const WW = require("../js/world.js");
const LEVELS = require("../js/levels.js");

function run(level, taps, maxTicks = 60 * 25, trace = false) {
  const S = WW.createWorld(level);
  const plan = [...taps].sort((a, b) => a.t - b.t);
  const path = [];
  while (S.tick < maxTicks && !S.won && !S.lost) {
    while (plan.length && plan[0].t <= S.tick) WW.tap(S, plan.shift().tap);
    WW.step(S);
    if (trace && S.tick % 10 === 0) path.push([Math.round(S.yarn.position.x), Math.round(S.yarn.position.y)]);
  }
  return { won: S.won, lost: S.lost, tick: S.tick, fish: S.got, of: S.fish.length,
           end: [Math.round(S.yarn.position.x), Math.round(S.yarn.position.y)], path };
}

module.exports = { run };

if (require.main === module) {
  const i = +process.argv[2];
  const L = LEVELS[i];
  const none = process.argv.includes("--none");
  const r = run(L, none ? [] : L.solution, undefined, process.argv.includes("--trace"));
  console.log(`#${i + 1} ${L.name}: ${r.won ? "WON" : r.lost ? "LOST" : "STUCK"} at tick ${r.tick}, fish ${r.fish}/${r.of}, yarn ends ${r.end}`);
  if (r.path.length) console.log(r.path.map(p => p.join(",")).join("  "));
}
