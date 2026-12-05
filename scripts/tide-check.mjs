// 사용법: npm run build && node scripts/tide-check.mjs <출력폴더> — 속삭이는 만에서 썰물/밀물 표시, 보물 줍기, 이동 속도 감소를 확인한다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2] || "tide"; mkdirSync(out, { recursive: true });
const root = "/opt/pw-browsers";
const exe = existsSync(root) ? readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync) : undefined;
const server = spawn("npx", ["vite", "preview", "--port", "4176", "--strictPort"], { stdio: "ignore", detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: exe, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = []; let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "FAIL ") + m); if (!c) fail++; };
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto("http://localhost:4176/?demo"); await page.waitForTimeout(1500);
  await page.click('.class-card[data-id="vanguard"]'); await page.waitForTimeout(1200);
  // 썰물 한가운데(주기 0, t=55)로 시각 고정
  await page.evaluate(() => { window.__tideNow = 55; const g = window.__game; for (const e of g.enemies) e.attackCd = 999; g.player.pos.set(10, 0, 150); });
  await page.waitForTimeout(1500);
  const ebb = await page.evaluate(() => ({ tag: document.getElementById("tideTag").textContent, phase: window.__game.tide.now().phase, n: window.__game.tide.chests().length }));
  console.log(JSON.stringify(ebb));
  ok(ebb.phase === "ebb" && ebb.tag.startsWith("썰물"), "썰물 표시");
  ok(ebb.n === 14, "썰물이면 두 해안 보물 14개(6+8)");
  await page.screenshot({ path: join(out, "ebb.png") });
  // 가장 가까운 보물로 이동해 줍기
  await page.evaluate(() => { window.__game.player.quests = { active: { cove4: [0] }, done: ["cove1", "cove2", "cove3"] }; });
  const g0 = await page.evaluate(() => window.__game.player.gold);
  const c = await page.evaluate(() => window.__game.tide.chests().find((c) => c.region === "whisperCove"));
  await page.evaluate((c) => window.__game.player.pos.set(c.x, 0, c.z), c); await page.waitForTimeout(1200);
  const after = await page.evaluate(() => ({ gold: window.__game.player.gold, n: window.__game.tide.chests().length }));
  await page.screenshot({ path: join(out, "quest-treasure.png") });
  const qp = await page.evaluate(() => window.__game.player.quests.active.cove4);
  ok(JSON.stringify(qp) === "[1]", `퀘스트 「물 빠진 뒤에」 줍기 진행 ${JSON.stringify(qp)}`);
  ok(after.gold > g0 && after.n === 13, `보물 줍기: 골드 ${g0}→${after.gold}, 남은 ${after.n}`);
  // 밀물 한가운데(t=110+65)
  await page.evaluate(() => { window.__tideNow = 175; window.__game.player.pos.set(8, 0, 152); });
  await page.waitForTimeout(1500);
  const fl = await page.evaluate(() => ({ tag: document.getElementById("tideTag").textContent, phase: window.__game.tide.now().phase, n: window.__game.tide.chests().length, level: window.__game.tide.now().level }));
  console.log(JSON.stringify(fl));
  ok(fl.phase === "flood" && fl.tag.startsWith("밀물") && fl.n === 0 && fl.level > 0.99, "밀물 표시·보물 사라짐·수위 최대");
  await page.screenshot({ path: join(out, "flood.png") });
  // 이동 속도: 밀물/썰물 같은 시간 동안 걷는 거리 비교(중립 지역 vs 만)
  const run = async (t) => {
    await page.evaluate((t) => { window.__tideNow = t; const g = window.__game; g.hold(true); g.player.pos.set(-10, 0, 160); g.step(0.016, 3); }, t);
    await page.keyboard.down("KeyD");
    const x = await page.evaluate(() => { const g = window.__game; const x0 = g.player.pos.x; g.step(0.05, 40); return Math.abs(g.player.pos.x - x0) + Math.abs(g.player.pos.z - 160); });
    await page.keyboard.up("KeyD"); await page.evaluate(() => window.__game.hold(false));
    return x;
  };
  const xe = await run(55), xf = await run(175);
  ok(xe > 3 && xf < xe * 0.9 && xf > xe * 0.75, `밀물에 더 느리다(약 -15%): 썰물 ${xe.toFixed(2)}m vs 밀물 ${xf.toFixed(2)}m`);
  console.log("console errors:", errors.length ? errors.slice(0, 3) : "none");
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
process.exit(fail ? 1 : 0);
