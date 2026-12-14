// Whisker Works levels. World is 1280 x 720, y points down.
// Each level carries its own solution: taps at ticks (60 per second). The tests replay these,
// and the hint paw in the game points at the next tap in the list.
// World 1 (levels 1-10) is hand-made here; worlds 2-4 come from js/levels-extra.js (tools/gen.js).
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    let extra = [];
    try { extra = require("./levels-extra.js"); } catch (e) { /* not generated yet */ }
    module.exports = factory().concat(extra);
  } else root.WWLevels = factory().concat(root.WWLevelsExtra || []);
})(typeof self !== "undefined" ? self : this, function () {
  return [
    {
      name: "Pop!",
      yarn: { x: 640, y: 218 },
      crates: [{ id: "c1", x: 640, y: 280 }],
      basket: { x: 640, y: 660 },
      fish: [[640, 344], [640, 448], [640, 556]],
      solution: [{ t: 30, tap: "c1" }],
    },
    {
      name: "Slide",
      yarn: { x: 220, y: 188 },
      crates: [{ id: "c1", x: 220, y: 250 }],
      walls: [{ x: 500, y: 430, w: 640, a: 0.2 }],
      basket: { x: 900, y: 690 },
      fish: [[358, 365], [600, 414], [837, 470]],
      solution: [{ t: 30, tap: "c1" }],
    },
    {
      name: "Tilt",
      yarn: { x: 560, y: 266 },
      tilts: [{ id: "t1", x: 560, y: 300, w: 300, angles: [0, 0.35] }],
      basket: { x: 805, y: 680 },
      fish: [[701, 315], [762, 417], [789, 543]],
      solution: [{ t: 30, tap: "t1" }],
    },
    {
      name: "Which way?",
      yarn: { x: 640, y: 108 },
      crates: [{ id: "c1", x: 640, y: 170 }],
      tilts: [{ id: "t1", x: 640, y: 380, w: 360, angles: [-0.3, 0.3] }],
      basket: { x: 890, y: 690 },
      fish: [[640, 327], [778, 387], [870, 517]],
      solution: [{ t: 20, tap: "t1" }, { t: 60, tap: "c1" }],
    },
    {
      name: "Boing",
      yarn: { x: 200, y: 138 },
      crates: [{ id: "c1", x: 200, y: 200 }],
      bouncers: [{ x: 230, y: 560, a: 0.35 }],
      walls: [{ x: 640, y: 600, w: 24, h: 240 }],
      basket: { x: 845, y: 690 },
      fish: [[200, 502], [442, 343], [704, 457]],
      solution: [{ t: 30, tap: "c1" }],
    },
    {
      // The yarn leans on a crate at the low end of a plank. Popping that crate drops it in the pit;
      // flip the plank, then open the far door.
      name: "Doorway",
      yarn: { x: 560, y: 300 },
      tilts: [{ id: "t1", x: 640, y: 360, w: 320, angles: [-0.22, 0.22] }],
      crates: [{ id: "c1", x: 445, y: 360 }, { id: "c2", x: 835, y: 300 }],
      basket: { x: 875, y: 690 },
      fish: [[725, 344], [834, 409], [861, 540]],
      solution: [{ t: 20, tap: "t1" }, { t: 80, tap: "c2" }],
    },
    {
      // Drop the heavy box on the high end of the seesaw to fling the yarn.
      name: "Seesaw",
      yarn: { x: 290, y: 597 },
      seesaws: [{ id: "s1", x: 440, y: 590, w: 340, a: -0.34 }],
      walls: [{ x: 280, y: 668, w: 60, h: 24 }, { x: 252, y: 590, w: 14, h: 80 }],
      boxes: [{ x: 600, y: 235, s: 70, d: 0.06 }],
      crates: [{ id: "c1", x: 600, y: 310 }],
      basket: { x: 730, y: 715 },
      fish: [[364, 325], [553, 266], [654, 491]],
      solution: [{ t: 90, tap: "c1" }],
    },
    {
      // Three planks in a zigzag. Two of them start the wrong way round.
      name: "Zigzag",
      yarn: { x: 160, y: 88 },
      crates: [{ id: "c1", x: 160, y: 150 }],
      tilts: [
        { id: "t1", x: 300, y: 260, w: 320, angles: [-0.3, 0.3] },
        { id: "t2", x: 620, y: 420, w: 320, angles: [-0.3, 0.3] },
        { id: "t3", x: 400, y: 560, w: 320, angles: [-0.3, 0.3] },
      ],
      basket: { x: 615, y: 690 },
      fish: [[359, 243], [530, 400], [454, 541]],
      solution: [{ t: 15, tap: "t1" }, { t: 30, tap: "t3" }, { t: 60, tap: "c1" }],
    },
    {
      // A heavy ball rolls down the ramp and bumps the yarn off its shelf.
      name: "Bowling",
      yarn: { x: 790, y: 386 },
      walls: [
        { x: 320, y: 290, w: 420, a: 0.6 },
        { x: 650, y: 420, w: 340 },
      ],
      boxes: [{ x: 170, y: 100, r: 32 }],
      crates: [{ id: "c1", x: 170, y: 172 }],
      basket: { x: 960, y: 690 },
      fish: [[871, 429], [906, 507], [931, 590]],
      solution: [{ t: 30, tap: "c1" }],
    },
    {
      // Everything at once: a boing, a plank to flip, and a door to open.
      name: "Big finish",
      yarn: { x: 1100, y: 88 },
      crates: [{ id: "c1", x: 1100, y: 150 }, { id: "c2", x: 430, y: 430 }],
      bouncers: [{ x: 1080, y: 400, a: -0.35 }],
      tilts: [{ id: "t1", x: 620, y: 420, w: 300, angles: [0.25, -0.25] }],
      basket: { x: 295, y: 690 },
      fish: [[1009, 272], [722, 315], [433, 440]],
      solution: [{ t: 15, tap: "t1" }, { t: 30, tap: "c2" }, { t: 60, tap: "c1" }],
    },
  ];
});
