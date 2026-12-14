// Whisker Works level tests. usage: node tests/run.js
// 1. The stored solution wins and catches all three fish.
// 2. Doing nothing does not win (the level is a puzzle, not a screensaver).
// 3. Late taps: children tap slowly. Replay with each tap pushed later, by fixed and random delays.
// 4. Skip the key idea: for levels with planks, popping crates alone must not win.
const LEVELS = require("../js/levels.js");
const { run } = require("./sim.js");

let seed = 12345;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

let failures = 0;
const rows = [];
LEVELS.forEach((L, i) => {
  const sol = run(L, L.solution);
  const none = run(L, []);
  // Late taps: the k-th tap moved later by up to `spread` ticks, keeping the order.
  let lateOk = 0, lateN = 0;
  const trials = [];
  for (const fixed of [15, 45, 90]) trials.push(L.solution.map((s, k) => ({ t: s.t + fixed * (k + 1), tap: s.tap })));
  for (let n = 0; n < 12; n++) {
    let t = 0;
    trials.push(L.solution.map(s => { t = Math.max(t + 10, s.t + Math.floor(rnd() * 120)); return { t, tap: s.tap }; }));
  }
  for (const tr of trials) { lateN++; if (run(L, tr).won) lateOk++; }
  const hasTilt = (L.tilts || []).length > 0;
  const crateOnly = hasTilt ? run(L, L.solution.filter(s => s.tap.startsWith("c"))) : null;

  const ok1 = sol.won && sol.fish === 3 && sol.of === 3;
  const ok2 = !none.won;
  const ok3 = lateOk / lateN >= 0.8;
  const ok4 = crateOnly === null || !crateOnly.won;
  if (!(ok1 && ok2 && ok3 && ok4)) failures++;
  rows.push([`${i + 1}. ${L.name}`, ok1 ? `win ${(sol.tick / 60).toFixed(1)}s, fish ${sol.fish}/3` : `FAIL (${sol.won ? "won" : "no win"}, fish ${sol.fish}/${sol.of})`,
    ok2 ? "ok" : "FAIL", `${ok3 ? "" : "FAIL "}${lateOk}/${lateN}`, crateOnly === null ? "n/a" : ok4 ? "ok" : "FAIL"]);
});

const head = ["level", "solution", "no taps", "late taps", "crates only"];
const w = head.map((h, c) => Math.max(h.length, ...rows.map(r => r[c].length)));
const line = r => r.map((x, c) => x.padEnd(w[c])).join("  ");
console.log(line(head)); console.log(w.map(n => "-".repeat(n)).join("  "));
rows.forEach(r => console.log(line(r)));
console.log(failures ? `\n${failures} level(s) failing` : `\nall ${LEVELS.length} levels pass`);
process.exit(failures ? 1 : 0);
