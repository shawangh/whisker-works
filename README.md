# Whisker Works

A physics puzzle game about cats, for two players aged 6–9, played on Amazon Fire tablets in the browser.
Demo project 2 of 3. Started 2026-12-13.

Each level has a ball of yarn somewhere above, and a cat waiting beside its basket. Tap things to get the
yarn into the basket, and catch the three fish on the way.

| Thing | Tap it? | What it does |
|---|---|---|
| Wooden crate | Yes | Pops and disappears |
| Blue plank with a yellow pin | Yes | Flips to its other angle |
| Pink cushion | No | Bounces the yarn |
| HEAVY box, purple ball, seesaw | No | Real physics: they fall, roll, and fling |

The game needs no reading to play. The paw button shows what to tap next, the arrow button restarts, and
the yarn resets by itself if it falls off. Each child has a save slot. Tap the cat's face to change its
colour, and type a name under it. Level N+1 unlocks when level N is done.

**40 levels in four worlds** of 10: Living room (1–10, hand-made, teaches each part), Garden (11–20,
about 2 taps), Attic (21–30, 3 taps), and Rooftop (31–40, 4 taps, exactly one winning combination).
In worlds 2–4 some crates are **doors** (pop them) and some are **bridges** the yarn rolls across
(leave them), and planks usually start the wrong way round. Setting everything up before popping the
start crate is the puzzle.

## Run it on this PC

Open `index.html` in Chrome or Edge. Nothing to install.

## Put it on the Fire tablets (Amazon Kids profile)

1. **Host it.** The tablets need a web address. GitHub Pages and Netlify both work and are free.
   This repo is set up for GitHub Pages (see below).
2. **Allow the site for each child.** Do this in the parent settings, either on the tablet (Amazon Kids
   settings, with the parent PIN) or at parents.amazon.com. Open the child's profile, go to adding content,
   choose **Websites**, and add the game's address. Make sure the child's **web browser** is turned on.
   *Amazon renames these menus from time to time, so the labels may differ a little.*
3. **Open it once on each tablet** from the child's profile, while on wifi. Turn the tablet sideways.

**Not yet verified on a real Fire tablet:** whether the Amazon Kids browser keeps the game working offline
(the service worker), and whether it keeps the save slots between sessions (localStorage). Test both before
a car trip.

## How it is built

| Path | What |
|---|---|
| `js/world.js` | The physics rules for a level: bodies, taps, fish, win and lose. Fixed 60 Hz steps, so the same taps always give the same result |
| `js/levels.js` | World 1: 10 hand-made levels. Each stores its own solution, which the tests replay and the hint paw follows |
| `js/levels-extra.js` | Worlds 2–4: 30 generated levels. **Regenerate with `node tools/gen.js 2026`; don't hand-edit** |
| `tools/gen.js` | The level generator (see below) |
| `js/game.js` | Drawing, the cat, touch input, menus, synthesised sound, and saves |
| `js/vendor/matter.min.js` | Matter.js 0.20.0 physics (MIT licence), kept locally so the game works offline |
| `sw.js`, `manifest.webmanifest` | Offline cache and install details. **Bump `VERSION` in `sw.js` whenever a file changes** |
| `tests/` | `run.js` level tests, `e2e.js` touch test in real Chrome, `sim.js` and `tune.js` level-design tools |

Two engine changes made the physics fair for children:

- **Bouncers reflect the yarn's speed exactly.** Matter.js's own bounce lost about 85% of the energy.
- **Flipping a plank never pushes the yarn through it.** Children tap planks while the yarn is resting
  on them, and without this fix the yarn fell straight through.

## The level generator (worlds 2–4)

`tools/gen.js` builds each level along the yarn's simulated path. It places a plank, ramp and door, ramp
and bridge, or bouncer where the yarn actually lands, simulates again, and places the next part. Each
candidate must stay on screen, keep a 16 px gap between parts (measured on the real shapes), and leave
room for the basket and the cat. A **brute-force solver** then tries every combination of taps. A level is
kept only if the intended solution wins and at most 1–2 combinations win (exactly 1 in world 4). Accepted
levels then go through `tests/run.js` like the hand-made ones. The random numbers are seeded
(mulberry32), so the same seed gives the same 30 levels.

## Tests

```
node tests/run.js    # every level: solution wins with 3 fish; doing nothing doesn't win;
                     # 15 late-tap replays (children tap slowly); popping crates alone doesn't win
node tests/e2e.js    # real Chrome, touch taps: menus, two levels, saves, unlocks, no page errors
```

Designing a level: `node tests/tune.js <n>` runs the solution with the basket moved out of the way and
prints where the yarn lands, with three fish spots along its real path.

## Known limits

- The three fish lie on the solution path, so solving a level nearly always catches all three. Bonus fish
  that need an extra move would make them mean more.
- Worlds 3–4 lean on planks and doors, so many levels look alike. Bridges (the decoys) rarely make it
  through the uniqueness filter, because popping one usually opens a second route.
- A full generator run takes about 30 minutes, mostly on world 4.
- It has been tested in desktop Chrome only. Fire tablets use the Silk browser, which is built on Chromium,
  so it should behave the same, but that has not been checked on a device.
