// Whisker Works: the physics world for one level.
// Shared by the game (browser) and the solver tests (node), so both run the same rules.
// The world steps at a fixed 60 Hz, so the same taps at the same ticks always give the same result.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./vendor/matter.min.js"));
  else root.WWWorld = factory(root.Matter);
})(typeof self !== "undefined" ? self : this, function (M) {
  "use strict";
  const { Engine, Bodies, Body, Composite, Constraint } = M;

  const W = 1280, H = 720, STEP = 1000 / 60;
  const YARN_R = 24, FISH_R = 26;
  const BASKET = { w: 170, wall: 70 };

  function createWorld(level) {
    const engine = Engine.create();
    engine.gravity.y = 1;
    engine.positionIterations = 10;
    engine.velocityIterations = 8;
    const S = {
      engine, level, tick: 0, parts: [], tappables: new Map(), constraints: [],
      fish: [], got: 0, won: false, lost: false, inBasket: 0, events: [], yarn: null, basket: null,
    };
    const add = (b, kind, def) => {
      b.plugin = { kind, def };
      Composite.add(engine.world, b);
      S.parts.push(b);
      return b;
    };

    for (const w of level.walls || [])
      add(Bodies.rectangle(w.x, w.y, w.w, w.h || 24, { isStatic: true, angle: w.a || 0, friction: 0.3 }), "wall", w);

    for (const c of level.crates || []) {
      const b = add(Bodies.rectangle(c.x, c.y, c.w || 76, c.h || 76, { isStatic: true, friction: 0.5 }), "crate", c);
      S.tappables.set(c.id, b);
    }

    for (const t of level.tilts || []) {
      const b = add(Bodies.rectangle(t.x, t.y, t.w || 240, 20, { isStatic: true, angle: t.angles[t.start || 0], friction: 0.02 }), "tilt", t);
      b.plugin.state = t.start || 0;
      S.tappables.set(t.id, b);
    }

    for (const p of level.bouncers || [])
      add(Bodies.rectangle(p.x, p.y, p.w || 150, 28, { isStatic: true, angle: p.a || 0, restitution: p.r || 0.95, friction: 0 }), "bouncer", p);

    for (const bx of level.boxes || [])
      add(bx.r
        ? Bodies.circle(bx.x, bx.y, bx.r, { density: bx.d || 0.004, friction: 0.05, frictionAir: 0.002, restitution: 0.1 })
        : Bodies.rectangle(bx.x, bx.y, bx.s || 60, bx.s || 60, { density: bx.d || 0.003, friction: bx.f || 0.6, frictionAir: bx.air ?? 0.01 }), "box", bx);

    // A seesaw: a dynamic plank pinned at its centre.
    for (const s of level.seesaws || []) {
      const b = add(Bodies.rectangle(s.x, s.y, s.w || 320, 18, { density: 0.002, friction: 0.4, angle: s.a || 0 }), "seesaw", s);
      const pin = Constraint.create({ pointA: { x: s.x, y: s.y }, bodyB: b, pointB: { x: 0, y: 0 }, stiffness: 1, length: 0 });
      Composite.add(engine.world, pin);
      S.constraints.push(pin);
      add(Bodies.polygon(s.x, s.y + 30, 3, 28, { isStatic: true, angle: -Math.PI / 2, isSensor: true }), "pivot", s);
    }

    // The basket: a U of three static parts. The cat sits in it.
    const k = level.basket, hw = BASKET.w / 2;
    S.basket = k;
    add(Bodies.rectangle(k.x, k.y - 8, BASKET.w, 16, { isStatic: true, friction: 0.9 }), "basket", k);
    add(Bodies.rectangle(k.x - hw, k.y - BASKET.wall / 2, 14, BASKET.wall, { isStatic: true, friction: 0.9 }), "basket", k);
    add(Bodies.rectangle(k.x + hw, k.y - BASKET.wall / 2, 14, BASKET.wall, { isStatic: true, friction: 0.9 }), "basket", k);

    S.fish = (level.fish || []).map(([x, y]) => ({ x, y, got: false }));

    // Bouncers: Matter's own restitution loses most of the energy, so reflect the yarn's
    // incoming velocity off the cushion's surface ourselves (strength p.k, default 1).
    S.bounceHit = null;
    M.Events.on(engine, "collisionStart", ev => {
      for (const pr of ev.pairs) {
        const a = pr.bodyA, b = pr.bodyB;
        const other = a === S.yarn ? b : b === S.yarn ? a : null;
        if (other && other.plugin && other.plugin.kind === "bouncer") S.bounceHit = other;
      }
    });

    S.yarn = add(Bodies.circle(level.yarn.x, level.yarn.y, YARN_R, {
      restitution: 0.3, friction: 0.03, frictionAir: 0.003, density: 0.0015,
    }), "yarn", level.yarn);
    return S;
  }

  // Tap a crate (pop it) or a tilt plank (flip it). Returns true if something changed.
  function tap(S, id) {
    const b = S.tappables.get(id);
    if (!b || S.won || S.lost) return false;
    if (b.plugin.kind === "crate") {
      Composite.remove(S.engine.world, b);
      S.parts.splice(S.parts.indexOf(b), 1);
      S.tappables.delete(id);
      S.events.push({ type: "pop", x: b.position.x, y: b.position.y });
    } else if (b.plugin.kind === "tilt") {
      const t = b.plugin.def, hw = (t.w || 240) / 2, ht = 10;
      // Which side of the plank is the yarn on, in the plank's own frame, before the flip?
      const toLocal = (a) => {
        const dx = S.yarn.position.x - b.position.x, dy = S.yarn.position.y - b.position.y;
        return { x: dx * Math.cos(a) + dy * Math.sin(a), y: -dx * Math.sin(a) + dy * Math.cos(a) };
      };
      const before = toLocal(b.angle);
      b.plugin.state = (b.plugin.state + 1) % t.angles.length;
      Body.setAngle(b, t.angles[b.plugin.state]);
      Body.setAngularVelocity(b, 0);
      // If the flip swung the plank into the yarn, put the yarn back on the side it was on.
      const after = toLocal(b.angle), clear = ht + YARN_R + 1;
      if (Math.abs(after.x) < hw + YARN_R && Math.abs(after.y) < clear) {
        const ly = before.y < 0 ? -clear : clear, a = b.angle;
        Body.setPosition(S.yarn, {
          x: b.position.x + after.x * Math.cos(a) - ly * Math.sin(a),
          y: b.position.y + after.x * Math.sin(a) + ly * Math.cos(a),
        });
        Body.setVelocity(S.yarn, { x: 0, y: 0 });
      }
      S.events.push({ type: "tilt", x: b.position.x, y: b.position.y });
      // Nudge a resting yarn so it notices the new slope.
      M.Sleeping.set(S.yarn, false);
    }
    return true;
  }

  function step(S) {
    if (S.won || S.lost) return;
    const v0 = { x: S.yarn.velocity.x, y: S.yarn.velocity.y };
    S.bounceHit = null;
    Engine.update(S.engine, STEP);
    S.tick++;
    if (S.bounceHit) {
      const bo = S.bounceHit, k = bo.plugin.def.k || 1;
      let nx = Math.sin(bo.angle), ny = -Math.cos(bo.angle);
      let d = v0.x * nx + v0.y * ny;
      if (d > 0) { nx = -nx; ny = -ny; d = -d; }
      if (d < -0.5) {
        Body.setVelocity(S.yarn, { x: (v0.x - 2 * d * nx) * k, y: (v0.y - 2 * d * ny) * k });
        S.events.push({ type: "boing", x: bo.position.x, y: bo.position.y });
      }
    }
    const p = S.yarn.position;
    for (const f of S.fish) {
      if (!f.got && Math.hypot(p.x - f.x, p.y - f.y) < YARN_R + FISH_R) {
        f.got = true; S.got++;
        S.events.push({ type: "fish", x: f.x, y: f.y });
      }
    }
    const k = S.basket;
    if (Math.abs(p.x - k.x) < BASKET.w / 2 - 6 && p.y > k.y - BASKET.wall - 10 && p.y < k.y) {
      if (++S.inBasket >= 20) { S.won = true; S.events.push({ type: "win" }); }
    } else S.inBasket = 0;
    if (p.y > H + 120 || p.x < -150 || p.x > W + 150) { S.lost = true; S.events.push({ type: "lost" }); }
  }

  return { W, H, STEP, YARN_R, FISH_R, BASKET, createWorld, tap, step };
});
