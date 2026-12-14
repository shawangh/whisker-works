// End-to-end: drive real Chrome with touch taps through the menus and two levels.
// usage: node tests/e2e.js   (needs Chrome; uses the DevTools protocol, no extra packages)
const { spawn } = require("child_process");
const path = require("path"), fs = require("fs"), os = require("os");

const CHROME = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(p => fs.existsSync(p));
const URL = "file:///" + path.resolve(__dirname, "../index.html").replace(/\\/g, "/");
const PORT = 9333, sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), "ww-e2e-"));
  const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, "--window-size=1280,800", "--autoplay-policy=no-user-gesture-required", "about:blank"], { stdio: "ignore" });
  let fail = 0;
  const check = (ok, what) => { console.log(`${ok ? "PASS" : "FAIL"}  ${what}`); if (!ok) fail++; };
  try {
    let tabs;
    for (let i = 0; i < 40; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if (tabs.length) break; } catch (e) {} await sleep(250); }
    const ws = new WebSocket(tabs.find(t => t.type === "page").webSocketDebuggerUrl);
    await new Promise(r => ws.onopen = r);
    let id = 0; const pending = new Map(), errors = [];
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
      if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
      if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") errors.push(d.params.args.map(a => a.value).join(" ")); };
    const cmd = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    const js = async (expr) => (await cmd("Runtime.evaluate", { expression: expr, returnByValue: true })).result.result.value;
    const tap = async (x, y) => {
      await cmd("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await cmd("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    const tapEl = async (sel) => { const r = await js(`(()=>{const b=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`); await tap(r[0], r[1]); };
    // World point -> screen point, using the same letterbox maths as the game.
    const tapWorld = async (wx, wy) => { const [sx, sy] = await js(`(()=>{const s=Math.min(innerWidth/1280,innerHeight/720);return [(innerWidth-1280*s)/2+${wx}*s,(innerHeight-720*s)/2+${wy}*s]})()`); await tap(sx, sy); };

    await cmd("Runtime.enable"); await cmd("Page.enable");
    await cmd("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    await cmd("Page.navigate", { url: URL }); await sleep(1200);
    await js("localStorage.clear()"); await cmd("Page.reload"); await sleep(1200);

    check(await js("document.querySelectorAll('#profiles .card').length") === 2, "title shows two player cards");
    await tapEl("#profiles .card:nth-child(2) button.big"); await sleep(400);
    check(await js("document.getElementById('map').classList.contains('on')"), "tapping Play on player 2 opens the level map");
    check(await js("document.querySelectorAll('.lv.locked').length") === 9, "only level 1 is unlocked");
    await tapEl(".lv:nth-child(1)"); await sleep(500);
    check(await js("document.getElementById('hud').classList.contains('on')"), "level 1 starts");

    await tapWorld(600, 250); await sleep(3500);   // tap near (not on the centre of) the crate: finger padding
    check(await js("document.getElementById('winOverlay').classList.contains('on')"), "tapping the crate wins level 1");
    check(await js("document.querySelectorAll('#winFish svg.got').length") === 3, "all three fish caught");
    const saved = await js("JSON.parse(localStorage.getItem('whiskerworks.v1')).profiles[1].stars[0]");
    check(saved === 3, `progress saved to player 2 (stars[0] = ${saved})`);

    await tapEl("#winNext"); await sleep(500);
    check(await js("document.getElementById('lvName').textContent") === "2. Slide", "Next goes to level 2");
    await tapEl("#hintBtn"); await sleep(300);
    await tapWorld(150, 150); await sleep(200); // a miss: should do nothing harmful
    await tapWorld(220, 250); await sleep(9000);
    check(await js("document.getElementById('winOverlay').classList.contains('on')"), "level 2 solved by tapping its crate");

    await tapEl("#winMap"); await sleep(400);
    check(await js("document.querySelectorAll('.lv.locked').length") === 7, "two levels done unlocks level 3");
    check(errors.length === 0, `no page errors${errors.length ? ": " + errors.join(" | ") : ""}`);
    ws.close();
  } finally {
    chrome.kill();
  }
  console.log(fail ? `\n${fail} check(s) failed` : "\nall end-to-end checks pass");
  process.exit(fail ? 1 : 0);
})();
