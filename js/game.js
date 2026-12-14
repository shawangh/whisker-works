// Whisker Works: rendering, input, menus, sound, and saves. Physics lives in world.js.
(function () {
  "use strict";
  const WW = window.WWWorld, LEVELS = window.WWLevels;
  const { W, H, STEP, YARN_R, FISH_R, BASKET } = WW;
  const $ = (id) => document.getElementById(id);
  const canvas = $("game"), ctx = canvas.getContext("2d");
  const params = new URLSearchParams(location.search);

  // ---------- Save data (one slot per child) ----------
  const CAT_COLORS = [
    { name: "ginger", fur: "#f4a340", dark: "#d27f1f", belly: "#ffe2bd" },
    { name: "smoky", fur: "#9aa3ad", dark: "#6f7883", belly: "#e8ecef" },
    { name: "midnight", fur: "#3b3b46", dark: "#24242c", belly: "#77778a" },
    { name: "snow", fur: "#f4f1ec", dark: "#cfc8bd", belly: "#ffffff" },
    { name: "cocoa", fur: "#8a5a3c", dark: "#643f28", belly: "#d9b291" },
  ];
  const SAVE_KEY = "whiskerworks.v1";
  let save;
  try { save = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { save = null; }
  if (!save || !Array.isArray(save.profiles)) {
    save = { profiles: [{ name: "Player 1", color: 0, stars: {} }, { name: "Player 2", color: 1, stars: {} }], mute: false };
  }
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode: play on */ } };
  let who = 0;
  const me = () => save.profiles[who];
  const unlocked = (i) => i === 0 || me().stars[i - 1] !== undefined;

  // ---------- Sound (synthesised, so there are no audio files to load) ----------
  let actx = null;
  const audio = () => {
    if (save.mute) return null;
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (actx.state === "suspended") actx.resume();
    return actx;
  };
  function tone(freq, dur, type = "sine", vol = 0.2, slideTo = null, delay = 0) {
    const a = audio(); if (!a) return;
    const t0 = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol = 0.25, hp = 800) {
    const a = audio(); if (!a) return;
    const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    f.type = "highpass"; f.frequency.value = hp; g.gain.value = vol;
    s.buffer = buf; s.connect(f).connect(g).connect(a.destination); s.start();
  }
  const SFX = {
    pop: () => { noise(0.12, 0.35, 600); tone(320, 0.1, "square", 0.08, 160); },
    tilt: () => { tone(520, 0.07, "triangle", 0.18); tone(780, 0.08, "triangle", 0.14, null, 0.06); },
    boing: () => tone(180, 0.35, "sine", 0.3, 520),
    fish: () => { tone(880, 0.12, "triangle", 0.2); tone(1320, 0.18, "triangle", 0.18, null, 0.08); },
    lost: () => tone(420, 0.45, "sawtooth", 0.08, 140),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, "triangle", 0.2, null, i * 0.11)),
    meow: () => { tone(520, 0.18, "sawtooth", 0.07, 820); tone(820, 0.3, "sawtooth", 0.06, 430, 0.16); },
    tap: () => tone(300, 0.05, "sine", 0.08),
  };

  // ---------- Icons ----------
  const svg = (inner, vb = "0 0 100 100") => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  const ICON = {
    home: svg('<path d="M14 50 50 18l36 32" fill="none" stroke="#4a2f1f" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="M26 46v38h48V46" fill="#ff9f43" stroke="#4a2f1f" stroke-width="8" stroke-linejoin="round"/>'),
    reset: svg('<path d="M78 50a28 28 0 1 1-9-20.5" fill="none" stroke="#4a2f1f" stroke-width="11" stroke-linecap="round"/><path d="M60 14l16 16-21 6z" fill="#4a2f1f" stroke="#4a2f1f" stroke-width="5" stroke-linejoin="round"/>'),
    hint: svg('<ellipse cx="50" cy="66" rx="22" ry="18" fill="#ff9f43"/><ellipse cx="24" cy="42" rx="9" ry="12" fill="#ff9f43"/><ellipse cx="40" cy="26" rx="9" ry="12" fill="#ff9f43"/><ellipse cx="60" cy="26" rx="9" ry="12" fill="#ff9f43"/><ellipse cx="76" cy="42" rx="9" ry="12" fill="#ff9f43"/>'),
    grid: svg('<g fill="#4a2f1f"><rect x="14" y="14" width="30" height="30" rx="7"/><rect x="56" y="14" width="30" height="30" rx="7"/><rect x="14" y="56" width="30" height="30" rx="7"/><rect x="56" y="56" width="30" height="30" rx="7"/></g>'),
    next: svg('<path d="M34 18 72 50 34 82z" fill="#fff" stroke="#fff" stroke-width="8" stroke-linejoin="round"/>'),
    soundOn: svg('<path d="M16 38h16l20-16v56L32 62H16z" fill="#4a2f1f"/><path d="M64 34a20 20 0 0 1 0 32M72 24a34 34 0 0 1 0 52" fill="none" stroke="#4a2f1f" stroke-width="8" stroke-linecap="round"/>'),
    soundOff: svg('<path d="M16 38h16l20-16v56L32 62H16z" fill="#4a2f1f"/><path d="M64 38l22 24M86 38 64 62" stroke="#c0392b" stroke-width="9" stroke-linecap="round"/>'),
    lock: svg('<rect x="24" y="44" width="52" height="40" rx="8" fill="#8b5a2b"/><path d="M34 44V32a16 16 0 0 1 32 0v12" fill="none" stroke="#8b5a2b" stroke-width="9"/>'),
  };
  const fishSvg = (got) => svg(`<path d="M18 50c14-22 44-24 60 0-16 24-46 22-60 0z" fill="${got ? "#ff9f43" : "#e6d5c3"}"/><path d="M76 50 94 34v32z" fill="${got ? "#ff9f43" : "#e6d5c3"}"/><circle cx="34" cy="46" r="5" fill="${got ? "#4a2f1f" : "#cdb8a2"}"/>`);

  // ---------- Layout ----------
  let dpr = 1, scale = 1, ox = 0, oy = 0;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = window.innerWidth, ch = window.innerHeight;
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    scale = Math.min(cw / W, ch / H); ox = (cw - W * scale) / 2; oy = (ch - H * scale) / 2;
  }
  window.addEventListener("resize", resize); resize();

  // ---------- Screens ----------
  let mode = "title";
  function show(m) {
    mode = m;
    $("title").classList.toggle("on", m === "title");
    $("map").classList.toggle("on", m === "map");
    $("hud").classList.toggle("on", m === "play");
    $("winOverlay").classList.toggle("on", false);
    if (m === "title") buildTitle();
    if (m === "map") buildMap();
  }

  function drawFace(c, color, mood = "happy") {
    const g = c.getContext("2d"), s = c.width;
    g.clearRect(0, 0, s, s); g.save(); g.scale(s / 200, s / 200);
    drawCatHead(g, 100, 112, CAT_COLORS[color], mood, 0, 0, 1.25, 0);
    g.restore();
  }

  function buildTitle() {
    const box = $("profiles"); box.innerHTML = "";
    save.profiles.forEach((p, i) => {
      const card = document.createElement("div"); card.className = "card";
      const face = document.createElement("canvas"); face.className = "face"; face.width = face.height = 320;
      drawFace(face, p.color);
      face.addEventListener("click", () => { p.color = (p.color + 1) % CAT_COLORS.length; persist(); drawFace(face, p.color); SFX.meow(); });
      const name = document.createElement("input"); name.value = p.name; name.maxLength = 12; name.setAttribute("aria-label", "Name");
      name.addEventListener("change", () => { p.name = name.value.trim() || `Player ${i + 1}`; persist(); });
      const count = document.createElement("div"); count.className = "count";
      const fishTotal = Object.values(p.stars).reduce((a, b) => a + b, 0);
      count.innerHTML = `${fishTotal} / ${LEVELS.length * 3}`;
      const go = document.createElement("button"); go.className = "big"; go.textContent = "Play";
      go.addEventListener("click", () => { who = i; audio(); SFX.tap(); goFullscreen(); show("map"); });
      card.append(face, name, count, go); box.append(card);
    });
    $("muteBtn").innerHTML = save.mute ? ICON.soundOff : ICON.soundOn;
  }

  // Four worlds of ten levels, each with its own wall colours.
  const WORLDS = [
    { name: "Living room", top: "#fdf1e3", bottom: "#f6d6b4", dot: "rgba(226,166,91,0.10)" },
    { name: "Garden", top: "#eef8e6", bottom: "#cde8bb", dot: "rgba(90,160,80,0.13)" },
    { name: "Attic", top: "#f3ecf8", bottom: "#dccbeb", dot: "rgba(140,100,180,0.13)" },
    { name: "Rooftop", top: "#e2ebfb", bottom: "#b4c8ec", dot: "rgba(70,100,170,0.15)" },
  ];
  const PER_WORLD = 10, WORLD_COUNT = Math.ceil(LEVELS.length / PER_WORLD);
  const worldOf = (i) => Math.min(WORLDS.length - 1, Math.floor(i / PER_WORLD));
  let page = 0;
  const firstOpen = () => { let i = 0; while (i < LEVELS.length - 1 && me().stars[i] !== undefined) i++; return i; };

  function buildMap(keepPage) {
    if (!keepPage) page = worldOf(firstOpen());
    $("mapWho").textContent = `${me().name} \u00b7 ${WORLDS[page].name}`;
    const box = $("levels"); box.innerHTML = "";
    for (let i = page * PER_WORLD; i < Math.min(LEVELS.length, (page + 1) * PER_WORLD); i++) {
      const b = document.createElement("button"); b.className = "lv" + (unlocked(i) ? "" : " locked");
      const got = me().stars[i];
      b.innerHTML = unlocked(i)
        ? `<div>${i + 1}</div><div class="fishrow">${[0, 1, 2].map(k => fishSvg(got !== undefined && k < got)).join("")}</div>`
        : `<div style="width:45%;height:45%">${ICON.lock}</div>`;
      b.addEventListener("click", () => { if (unlocked(i)) { SFX.tap(); startLevel(i); } else SFX.lost(); });
      box.append(b);
    }
    $("worldPrev").classList.toggle("off", page === 0);
    $("worldNext").classList.toggle("off", page >= WORLD_COUNT - 1);
    $("worldDots").innerHTML = Array.from({ length: WORLD_COUNT }, (_, k) => `<span class="${k === page ? "on" : ""}"></span>`).join("");
  }

  function goFullscreen() {
    const el = document.documentElement;
    try { if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => {}); } catch (e) { /* not allowed here */ }
  }

  // ---------- Play state ----------
  let S = null, levelIdx = 0, acc = 0, last = 0, endTimer = 0, hint = null, hintUntil = 0;
  let particles = [], trail = [], squash = new Map(), mood = "watch", flyFish = [], paused = false;

  function startLevel(i) {
    levelIdx = i; S = WW.createWorld(LEVELS[i]);
    particles = []; trail = []; squash = new Map(); flyFish = []; endTimer = 0; hint = null; mood = "watch";
    $("lvName").textContent = `${i + 1}. ${LEVELS[i].name}`;
    renderHudFish();
    show("play");
  }
  function renderHudFish() { $("hudFish").innerHTML = S.fish.map(f => fishSvg(f.got)).join(""); }

  // The hint paw points at the next step of the stored solution that isn't done yet.
  function nextHint() {
    const L = LEVELS[levelIdx], want = new Map();
    for (const t of L.tilts || []) want.set(t.id, t.start || 0);
    for (const s of L.solution) {
      const b = S.tappables.get(s.tap);
      if (!b) continue; // crate already popped
      if (b.plugin.kind === "crate") return b;
      const t = b.plugin.def; want.set(s.tap, (want.get(s.tap) + 1) % t.angles.length);
      if (b.plugin.state !== want.get(s.tap)) return b;
    }
    return null;
  }

  function toWorld(e) { return { x: (e.clientX - ox) / scale, y: (e.clientY - oy) / scale }; }
  function pick(pt) {
    let best = null, bestD = 1e9;
    const pad = 26; // generous: small fingers
    for (const b of S.tappables.values()) {
      const d = b.plugin.def, hw = (d.w || (b.plugin.kind === "tilt" ? 240 : 76)) / 2, hh = (b.plugin.kind === "tilt" ? 10 : (d.h || 76) / 2);
      const dx = pt.x - b.position.x, dy = pt.y - b.position.y, a = b.angle;
      const lx = dx * Math.cos(a) + dy * Math.sin(a), ly = -dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) <= hw + pad && Math.abs(ly) <= hh + pad) {
        const dist = Math.hypot(dx, dy); if (dist < bestD) { bestD = dist; best = b; }
      }
    }
    return best;
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (mode !== "play" || !S || S.won || S.lost) return;
    e.preventDefault();
    const pt = toWorld(e), b = pick(pt);
    if (b) {
      const id = [...S.tappables.entries()].find(([, v]) => v === b)[0];
      WW.tap(S, id);
      if (hint === b) hint = null;
    } else {
      particles.push({ x: pt.x, y: pt.y, r: 6, life: 0.35, max: 0.35, kind: "ring" });
    }
  });

  $("homeBtn").innerHTML = ICON.grid; $("homeBtn").onclick = () => { SFX.tap(); show("map"); };
  $("resetBtn").innerHTML = ICON.reset; $("resetBtn").onclick = () => { SFX.tap(); startLevel(levelIdx); };
  $("hintBtn").innerHTML = ICON.hint; $("hintBtn").onclick = () => { hint = nextHint(); hintUntil = performance.now() + 4000; SFX.meow(); };
  $("worldPrev").innerHTML = ICON.next.replace("<svg", '<svg style="transform:scaleX(-1)"').replace(/#fff/g, "#4a2f1f");
  $("worldNext").innerHTML = ICON.next.replace(/#fff/g, "#4a2f1f");
  $("worldPrev").onclick = () => { if (page > 0) { page--; SFX.tap(); buildMap(true); } };
  $("worldNext").onclick = () => { if (page < WORLD_COUNT - 1) { page++; SFX.tap(); buildMap(true); } };
  $("mapHome").innerHTML = ICON.home; $("mapHome").onclick = () => { SFX.tap(); show("title"); };
  $("winMap").innerHTML = ICON.grid; $("winMap").onclick = () => { SFX.tap(); show("map"); };
  $("winAgain").innerHTML = ICON.reset; $("winAgain").onclick = () => { SFX.tap(); startLevel(levelIdx); };
  $("winNext").innerHTML = ICON.next;
  $("winNext").onclick = () => { SFX.tap(); if (levelIdx + 1 < LEVELS.length) startLevel(levelIdx + 1); else show("map"); };
  $("muteBtn").onclick = () => { save.mute = !save.mute; persist(); $("muteBtn").innerHTML = save.mute ? ICON.soundOff : ICON.soundOn; if (!save.mute) SFX.meow(); };

  function handleEvents() {
    for (const ev of S.events.splice(0)) {
      if (ev.type === "pop") {
        SFX.pop();
        for (let i = 0; i < 14; i++) particles.push({ x: ev.x + (Math.random() - .5) * 60, y: ev.y + (Math.random() - .5) * 60,
          vx: (Math.random() - .5) * 9, vy: -Math.random() * 8 - 2, rot: Math.random() * 6, life: 0.9, max: 0.9, kind: "chip" });
      } else if (ev.type === "tilt") SFX.tilt();
      else if (ev.type === "boing") { SFX.boing(); for (const p of S.parts) if (p.plugin.kind === "bouncer" && Math.hypot(p.position.x - ev.x, p.position.y - ev.y) < 1) squash.set(p, 1); }
      else if (ev.type === "fish") {
        SFX.fish(); renderHudFish();
        flyFish.push({ x: ev.x, y: ev.y, t: 0 });
        for (let i = 0; i < 10; i++) particles.push({ x: ev.x, y: ev.y, vx: Math.cos(i / 10 * 6.28) * 5, vy: Math.sin(i / 10 * 6.28) * 5, life: 0.6, max: 0.6, kind: "spark" });
      } else if (ev.type === "win") {
        mood = "happy"; SFX.win(); setTimeout(SFX.meow, 450);
        for (let i = 0; i < 18; i++) particles.push({ x: S.basket.x + (Math.random() - .5) * 120, y: S.basket.y - 140, vx: (Math.random() - .5) * 4, vy: -Math.random() * 4 - 1, life: 1.6, max: 1.6, kind: "heart" });
        const prev = me().stars[levelIdx];
        if (prev === undefined || S.got > prev) { me().stars[levelIdx] = S.got; persist(); }
        endTimer = 1.4;
      } else if (ev.type === "lost") { mood = "sad"; SFX.lost(); endTimer = 1.2; }
    }
  }

  function showWin() {
    $("winFish").innerHTML = S.fish.map((f, i) => fishSvg(f.got).replace("<svg", `<svg class="${f.got ? "got" : ""}" style="animation-delay:${i * 0.15}s"`)).join("");
    $("winNext").style.visibility = levelIdx + 1 < LEVELS.length ? "visible" : "hidden";
    $("winOverlay").classList.add("on");
  }

  // ---------- Drawing ----------
  function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }

  function drawBackground(g, t) {
    const wd = WORLDS[mode === "play" ? worldOf(levelIdx) : mode === "map" ? page : 0];
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, wd.top); grd.addColorStop(1, wd.bottom);
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    g.fillStyle = wd.dot;
    for (let y = 30; y < H; y += 60) for (let x = (y / 60) % 2 ? 30 : 60; x < W; x += 60) { g.beginPath(); g.arc(x, y, 5, 0, 6.283); g.fill(); }
    // window with a moon, top right (menus only: in play it would sit under the fish counter)
    if (mode !== "play") {
    g.save(); g.translate(1110, 70);
    rr(g, -70, -50, 140, 100, 12); g.fillStyle = "#cfe8ff"; g.fill(); g.lineWidth = 8; g.strokeStyle = "#c08a52"; g.stroke();
    g.fillStyle = "#fff6c9"; g.beginPath(); g.arc(30, -14, 16, 0, 6.283); g.fill();
    g.strokeStyle = "#c08a52"; g.lineWidth = 6; g.beginPath(); g.moveTo(0, -50); g.lineTo(0, 50); g.moveTo(-70, 0); g.lineTo(70, 0); g.stroke();
    g.restore();
    }
    // a soft "drop zone" at the bottom so falling off reads as falling
    const fade = g.createLinearGradient(0, H - 40, 0, H);
    fade.addColorStop(0, "rgba(120,80,50,0)"); fade.addColorStop(1, "rgba(120,80,50,0.18)");
    g.fillStyle = fade; g.fillRect(0, H - 40, W, 40);
  }

  function polyPath(g, b) { const v = b.vertices; g.beginPath(); g.moveTo(v[0].x, v[0].y); for (let i = 1; i < v.length; i++) g.lineTo(v[i].x, v[i].y); g.closePath(); }

  function drawBody(g, b, t) {
    const k = b.plugin.kind, d = b.plugin.def;
    if (k === "wall") {
      polyPath(g, b); g.fillStyle = "#8b5a2b"; g.fill(); g.lineWidth = 3; g.strokeStyle = "#6b4220"; g.stroke();
    } else if (k === "crate") {
      const s = (d.w || 76);
      g.save(); g.translate(b.position.x, b.position.y); g.rotate(b.angle);
      const pulse = 1 + Math.sin(t * 3 + b.position.x) * 0.025;
      g.scale(pulse, pulse);
      rr(g, -s / 2, -s / 2, s, s, 8); g.fillStyle = "#e9b26c"; g.fill(); g.lineWidth = 5; g.strokeStyle = "#b5763a"; g.stroke();
      g.strokeStyle = "#c88a4a"; g.lineWidth = 6; g.beginPath(); g.moveTo(-s / 2 + 8, -s / 2 + 8); g.lineTo(s / 2 - 8, s / 2 - 8); g.moveTo(s / 2 - 8, -s / 2 + 8); g.lineTo(-s / 2 + 8, s / 2 - 8); g.stroke();
      g.restore();
    } else if (k === "tilt") {
      const w = d.w || 240;
      g.save(); g.translate(b.position.x, b.position.y); g.rotate(b.angle);
      rr(g, -w / 2, -10, w, 20, 10); g.fillStyle = "#4aa3df"; g.fill(); g.lineWidth = 4; g.strokeStyle = "#2d6f9e"; g.stroke();
      g.fillStyle = "rgba(255,255,255,0.35)"; rr(g, -w / 2 + 8, -7, w - 16, 5, 3); g.fill();
      g.restore();
      // pivot pin and a little curved arrow: "tap to flip"
      g.fillStyle = "#ffd34d"; g.beginPath(); g.arc(b.position.x, b.position.y, 9, 0, 6.283); g.fill();
      g.strokeStyle = "#c79a1c"; g.lineWidth = 3; g.stroke();
      g.save(); g.translate(b.position.x, b.position.y + 34); g.strokeStyle = "rgba(45,111,158,0.55)"; g.lineWidth = 4;
      g.beginPath(); g.arc(0, 0, 14, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
      g.restore();
    } else if (k === "bouncer") {
      const w = d.w || 150, sq = squash.get(b) || 0;
      g.save(); g.translate(b.position.x, b.position.y); g.rotate(b.angle); g.scale(1 + sq * 0.12, 1 - sq * 0.35);
      rr(g, -w / 2, -14, w, 28, 14); g.fillStyle = "#ff7eb6"; g.fill(); g.lineWidth = 4; g.strokeStyle = "#d94f8c"; g.stroke();
      g.fillStyle = "rgba(255,255,255,0.5)"; for (let x = -w / 2 + 22; x < w / 2 - 10; x += 26) { g.beginPath(); g.arc(x, 0, 3.5, 0, 6.283); g.fill(); }
      g.restore();
    } else if (k === "box") {
      if (d.r) {
        g.save(); g.translate(b.position.x, b.position.y); g.rotate(b.angle);
        g.fillStyle = "#5b4b8a"; g.beginPath(); g.arc(0, 0, d.r, 0, 6.283); g.fill();
        g.fillStyle = "rgba(255,255,255,0.25)"; g.beginPath(); g.arc(-d.r * 0.35, -d.r * 0.35, d.r * 0.3, 0, 6.283); g.fill();
        g.fillStyle = "#3d3160"; [[8, -6], [-4, 8], [12, 10]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 4, 0, 6.283); g.fill(); });
        g.restore();
      } else {
        polyPath(g, b); g.fillStyle = "#7a5a40"; g.fill(); g.lineWidth = 5; g.strokeStyle = "#523a28"; g.stroke();
        g.save(); g.translate(b.position.x, b.position.y); g.rotate(b.angle);
        g.fillStyle = "#e8d6c0"; g.font = "bold 22px Trebuchet MS, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("HEAVY", 0, 1);
        g.restore();
      }
    } else if (k === "seesaw") {
      const w = d.w || 320;
      g.save(); g.translate(b.position.x, b.position.y); g.rotate(b.angle);
      rr(g, -w / 2, -9, w, 18, 6); g.fillStyle = "#b97a43"; g.fill(); g.lineWidth = 4; g.strokeStyle = "#7d4f26"; g.stroke();
      g.restore();
    } else if (k === "pivot") {
      g.fillStyle = "#6b4220"; g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(d.x - 30, d.y + 50); g.lineTo(d.x + 30, d.y + 50); g.closePath(); g.fill();
    }
  }

  function drawFish(g, f, t, i) {
    if (f.got) return;
    const bob = Math.sin(t * 3 + i) * 4;
    g.save(); g.translate(f.x, f.y + bob); g.scale(0.9, 0.9);
    g.fillStyle = "rgba(255,159,67,0.18)"; g.beginPath(); g.arc(0, 0, FISH_R + 6, 0, 6.283); g.fill();
    g.fillStyle = "#ff9f43";
    g.beginPath(); g.moveTo(-26, 0); g.bezierCurveTo(-14, -18, 14, -18, 22, 0); g.bezierCurveTo(14, 18, -14, 18, -26, 0); g.fill();
    g.beginPath(); g.moveTo(18, 0); g.lineTo(34, -13); g.lineTo(34, 13); g.closePath(); g.fill();
    g.fillStyle = "#4a2f1f"; g.beginPath(); g.arc(-12, -3, 3.5, 0, 6.283); g.fill();
    g.restore();
  }

  function drawYarn(g, y) {
    // a loose thread trailing behind
    if (trail.length > 2) {
      g.strokeStyle = "#e8475f"; g.lineWidth = 3; g.lineCap = "round"; g.beginPath();
      g.moveTo(trail[0].x, trail[0].y); for (const p of trail) g.lineTo(p.x, p.y); g.stroke();
    }
    g.save(); g.translate(y.position.x, y.position.y); g.rotate(y.angle);
    g.fillStyle = "#e8475f"; g.beginPath(); g.arc(0, 0, YARN_R, 0, 6.283); g.fill();
    g.strokeStyle = "#b52c43"; g.lineWidth = 3;
    for (const a of [-0.6, 0, 0.6]) { g.beginPath(); g.ellipse(0, 0, YARN_R * 0.95, YARN_R * 0.45, a + 0.8, 0, 6.283); g.stroke(); }
    g.beginPath(); g.ellipse(0, 0, YARN_R * 0.45, YARN_R * 0.95, 0.3, 0, 6.283); g.stroke();
    g.fillStyle = "rgba(255,255,255,0.25)"; g.beginPath(); g.arc(-8, -9, 7, 0, 6.283); g.fill();
    g.restore();
  }

  function drawCatHead(g, x, y, c, md, lookX, lookY, s, t) {
    g.save(); g.translate(x, y); g.scale(s, s);
    // ears
    for (const sx of [-1, 1]) {
      g.fillStyle = c.fur; g.beginPath(); g.moveTo(sx * 40, -18); g.lineTo(sx * 46, -62); g.lineTo(sx * 10, -42); g.closePath(); g.fill();
      g.fillStyle = "#ffb3c1"; g.beginPath(); g.moveTo(sx * 36, -26); g.lineTo(sx * 41, -52); g.lineTo(sx * 18, -40); g.closePath(); g.fill();
    }
    g.fillStyle = c.fur; g.beginPath(); g.ellipse(0, 0, 50, 44, 0, 0, 6.283); g.fill();
    g.fillStyle = c.dark; // forehead stripes
    for (const sx of [-12, 0, 12]) { g.beginPath(); g.ellipse(sx, -34, 4, 9, sx * 0.02, 0, 6.283); g.fill(); }
    g.fillStyle = c.belly; g.beginPath(); g.ellipse(0, 18, 26, 18, 0, 0, 6.283); g.fill();
    // eyes
    const ink = c.name === "midnight" ? "#1a1a1a" : "#3a2a1f";
    for (const sx of [-1, 1]) {
      const ex = sx * 19, ey = -4;
      if (md === "happy") {
        g.strokeStyle = ink; g.lineWidth = 4.5; g.lineCap = "round"; g.beginPath(); g.arc(ex, ey + 4, 9, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
      } else {
        g.fillStyle = c.name === "midnight" ? "#d9f07a" : "#ffffff";
        g.beginPath(); g.ellipse(ex, ey, 11, md === "sad" ? 9 : 12, 0, 0, 6.283); g.fill();
        g.fillStyle = ink; g.beginPath(); g.ellipse(ex + lookX * 4, ey + lookY * 4 + (md === "sad" ? 2 : 0), 5.5, 8, 0, 0, 6.283); g.fill();
        g.fillStyle = "#fff"; g.beginPath(); g.arc(ex + lookX * 4 - 2, ey + lookY * 4 - 3, 2.2, 0, 6.283); g.fill();
        if (md === "sad") { g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); g.moveTo(ex - 10, ey - 13 - sx * 3); g.lineTo(ex + 10, ey - 13 + sx * 3); g.stroke(); }
      }
    }
    // nose, mouth, whiskers
    g.fillStyle = "#ff8fa3"; g.beginPath(); g.moveTo(-6, 9); g.lineTo(6, 9); g.lineTo(0, 15); g.closePath(); g.fill();
    g.strokeStyle = ink; g.lineWidth = 2.5; g.lineCap = "round"; g.beginPath();
    if (md === "sad") { g.arc(0, 27, 6, Math.PI * 1.15, Math.PI * 1.85); }
    else { g.moveTo(0, 15); g.quadraticCurveTo(-5, 22, -10, 18); g.moveTo(0, 15); g.quadraticCurveTo(5, 22, 10, 18); }
    g.stroke();
    g.strokeStyle = c.name === "midnight" ? "rgba(255,255,255,.6)" : "rgba(60,40,30,.55)"; g.lineWidth = 2;
    for (const sx of [-1, 1]) for (const dy of [-3, 4]) { g.beginPath(); g.moveTo(sx * 24, 12 + dy); g.lineTo(sx * 56, 8 + dy * 2.2); g.stroke(); }
    g.restore();
  }

  // The cat sits beside its basket, on the side away from where the yarn comes in,
  // so falling yarn and nearby planks never cross its face.
  function catSide() {
    const L = LEVELS[levelIdx];
    if (L.catSide) return L.catSide === "left" ? -1 : 1;
    return L.yarn.x < S.basket.x - 20 ? 1 : L.yarn.x > S.basket.x + 20 ? -1 : 1;
  }

  function drawCatAndBasketBack(g, t) {
    const k = S.basket, c = CAT_COLORS[me().color], hw = BASKET.w / 2, s = catSide();
    const cx = k.x + s * (hw + 52), hop = mood === "happy" ? Math.abs(Math.sin(t * 7)) * -14 : 0;
    // tail, on the far side
    const wag = Math.sin(t * (mood === "happy" ? 9 : 2.2)) * (mood === "happy" ? 0.5 : 0.25);
    g.save(); g.translate(cx + s * 40, k.y - 22 + hop); g.scale(s, 1); g.rotate(-0.3 + wag);
    g.strokeStyle = c.fur; g.lineWidth = 16; g.lineCap = "round"; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(44, -14, 40, -66); g.stroke();
    g.restore();
    // body
    g.fillStyle = c.fur; g.beginPath(); g.ellipse(cx, k.y - 44 + hop, 50, 46, 0, 0, 6.283); g.fill();
    g.fillStyle = c.belly; g.beginPath(); g.ellipse(cx - s * 6, k.y - 36 + hop, 26, 30, 0, 0, 6.283); g.fill();
    // head follows the yarn with its eyes
    const hy = k.y - 112 + hop, dx = S.yarn.position.x - cx, dy = S.yarn.position.y - hy, dl = Math.hypot(dx, dy) || 1;
    const bobY = mood === "happy" ? 0 : Math.sin(t * 2) * 1.5;
    drawCatHead(g, cx, hy + bobY, c, mood === "watch" ? "look" : mood, dx / dl, dy / dl, 0.92, t);
    // basket inside
    g.fillStyle = "#7a4a22"; rr(g, k.x - hw, k.y - BASKET.wall, BASKET.w, BASKET.wall, 10); g.fill();
  }

  function drawCatPaw(g) {
    const k = S.basket, c = CAT_COLORS[me().color], s = catSide();
    const px = k.x + s * (BASKET.w / 2 - 4), py = k.y - BASKET.wall - 2;
    g.fillStyle = c.fur; g.beginPath(); g.ellipse(px, py, 17, 12, 0, 0, 6.283); g.fill();
    g.strokeStyle = c.dark; g.lineWidth = 2; g.beginPath();
    for (const o of [-6, 0, 6]) { g.moveTo(px + o, py + 2); g.lineTo(px + o, py + 9); }
    g.stroke();
  }

  function drawBasketFront(g) {
    const k = S.basket, hw = BASKET.w / 2 + 7, top = k.y - BASKET.wall + 6;
    g.save();
    g.beginPath(); g.moveTo(k.x - hw, top); g.lineTo(k.x + hw, top); g.lineTo(k.x + hw - 10, k.y + 2); g.lineTo(k.x - hw + 10, k.y + 2); g.closePath();
    g.fillStyle = "#c98a4b"; g.fill(); g.clip();
    g.strokeStyle = "#a96c33"; g.lineWidth = 4;
    for (let y = top + 10; y < k.y; y += 13) { g.beginPath(); g.moveTo(k.x - hw, y); g.lineTo(k.x + hw, y); g.stroke(); }
    for (let x = k.x - hw; x < k.x + hw; x += 20) { g.beginPath(); g.moveTo(x, top); g.lineTo(x + 6, k.y); g.stroke(); }
    g.restore();
    rr(g, k.x - hw - 4, top - 8, hw * 2 + 8, 14, 7); g.fillStyle = "#e0a361"; g.fill(); g.strokeStyle = "#a96c33"; g.lineWidth = 3; g.stroke();
  }

  function drawHint(g, t) {
    if (!hint || performance.now() > hintUntil || !S.tappables.has([...S.tappables.entries()].find(([, v]) => v === hint)?.[0])) { hint = null; return; }
    const p = hint.position, s = 1 + Math.sin(t * 8) * 0.12;
    g.save(); g.translate(p.x, p.y - 64); g.scale(s, s);
    g.fillStyle = "rgba(255,255,255,0.9)"; g.beginPath(); g.arc(0, 0, 34, 0, 6.283); g.fill();
    g.fillStyle = "#ff9f43";
    g.beginPath(); g.ellipse(0, 8, 13, 11, 0, 0, 6.283); g.fill();
    [[-15, -6], [-6, -16], [6, -16], [15, -6]].forEach(([x, y]) => { g.beginPath(); g.ellipse(x, y, 5.5, 7, 0, 0, 6.283); g.fill(); });
    g.restore();
    g.strokeStyle = "rgba(255,159,67,0.9)"; g.lineWidth = 5; g.setLineDash([10, 8]); g.lineDashOffset = -t * 40;
    g.beginPath(); g.arc(p.x, p.y, 58, 0, 6.283); g.stroke(); g.setLineDash([]);
  }

  function drawParticles(g, dt) {
    for (const p of particles) {
      p.life -= dt; const a = Math.max(0, p.life / p.max);
      if (p.vx !== undefined) { p.x += p.vx; p.y += p.vy; p.vy += p.kind === "heart" ? -0.02 : 0.35; }
      g.globalAlpha = a;
      if (p.kind === "chip") { g.save(); g.translate(p.x, p.y); g.rotate(p.rot += 0.2); g.fillStyle = "#d29a55"; g.fillRect(-7, -4, 14, 8); g.restore(); }
      else if (p.kind === "spark") { g.fillStyle = "#ffd34d"; g.beginPath(); g.arc(p.x, p.y, 5, 0, 6.283); g.fill(); }
      else if (p.kind === "heart") {
        g.fillStyle = "#ff6f91"; g.save(); g.translate(p.x, p.y); g.scale(1.1, 1.1); g.beginPath();
        g.moveTo(0, 6); g.bezierCurveTo(-14, -4, -8, -16, 0, -8); g.bezierCurveTo(8, -16, 14, -4, 0, 6); g.fill(); g.restore();
      } else if (p.kind === "ring") { g.strokeStyle = "#8b5a2b"; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, p.r += 2, 0, 6.283); g.stroke(); }
    }
    g.globalAlpha = 1;
    particles = particles.filter(p => p.life > 0);
  }

  function render(t, dt) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#f2cfa8"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    drawBackground(ctx, t);
    if (mode === "play" && S) {
      drawCatAndBasketBack(ctx, t);
      for (const b of S.parts) if (!["yarn", "basket"].includes(b.plugin.kind)) drawBody(ctx, b, t);
      S.fish.forEach((f, i) => drawFish(ctx, f, t, i)); // on top, so a fish behind a door crate still shows
      drawYarn(ctx, S.yarn);
      drawBasketFront(ctx);
      drawCatPaw(ctx);
      drawHint(ctx, t);
      drawParticles(ctx, dt);
      for (const [b, v] of squash) { const nv = v - dt * 4; nv <= 0 ? squash.delete(b) : squash.set(b, nv); }
    }
    ctx.restore();
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (mode === "play" && S && !paused) {
      acc += dt * 1000;
      let n = 0;
      while (acc >= STEP && n < 5) { WW.step(S); acc -= STEP; n++; }
      if (n === 5) acc = 0;
      trail.push({ x: S.yarn.position.x - Math.cos(S.yarn.angle) * YARN_R, y: S.yarn.position.y - Math.sin(S.yarn.angle) * YARN_R });
      if (trail.length > 14) trail.shift();
      handleEvents();
      if (endTimer > 0) {
        endTimer -= dt;
        if (endTimer <= 0) { if (S.won) showWin(); else if (S.lost) startLevel(levelIdx); }
      }
    }
    render(now / 1000, dt);
    requestAnimationFrame(frame);
  }

  // ---------- Dev hooks for screenshots: ?play=N&sim=ticks&who=0 ----------
  if (params.has("who")) who = +params.get("who");
  if (params.has("play")) {
    startLevel(+params.get("play") - 1);
    if (params.has("sim")) {
      const n = +params.get("sim"), plan = [...LEVELS[levelIdx].solution];
      for (let i = 0; i < n; i++) { while (plan.length && plan[0].t <= S.tick) WW.tap(S, plan.shift().tap); WW.step(S); }
      S.events.length = 0; renderHudFish(); paused = true;
      if (S.won) mood = "happy";
    }
    if (params.has("hint")) { hint = nextHint(); hintUntil = 1e12; }
  } else if (params.get("screen") === "map") show("map");
  else show("title");

  requestAnimationFrame(frame);

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
