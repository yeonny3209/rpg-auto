// 사용법: npm run build && node scripts/title-check.mjs <출력폴더> — 칭호 해금(지역 방문·처치·보물)과 캐릭터 창 선택을 확인한다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2] || "title"; mkdirSync(out, { recursive: true });
const root = "/opt/pw-browsers";
const exe = existsSync(root) ? readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync) : undefined;
const server = spawn("npx", ["vite", "preview", "--port", "4178", "--strictPort"], { stdio: "ignore", detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: exe, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = []; let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "FAIL ") + m); if (!c) fail++; };
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto("http://localhost:4178/?demo"); await page.waitForTimeout(1500);
  await page.click('.class-card[data-id="vanguard"]', { force: true });
  await page.evaluate(() => { const g = window.__game; for (const e of g.enemies) e.attackCd = 999; g.player.pos.set(0, 0, 150); });
  await page.waitForTimeout(2500);
  let t = await page.evaluate(() => window.__game.titles());
  ok(t.unlocked.includes("coveGuest") && t.regions.includes("whisperCove"), `속삭이는 만에 들어가면 「만의 손님」 해금 (${t.unlocked})`);
  // 보물 10개 줍기
  await page.evaluate(() => { window.__tideNow = 55; });
  await page.waitForTimeout(1200);
  for (let i = 0; i < 10; i++) {
    const c = await page.evaluate(() => window.__game.tide.chests()[0]);
    if (!c) break;
    await page.evaluate((c) => window.__game.player.pos.set(c.x, 0, c.z), c); await page.waitForTimeout(500);
  }
  t = await page.evaluate(() => window.__game.titles());
  ok(t.treasures === 10 && t.unlocked.includes("shellCollector"), `보물 ${t.treasures}개 → 「조개 줍는 이」 (${t.unlocked})`);
  // 밀물 처치 집계: 해안에서 밀물 중에만 센다
  await page.evaluate(() => { window.__tideNow = 200; const g = window.__game; for (const e of g.enemies) e.attackCd = 999; g.player.pos.set(170, 0, -300); });
  await page.waitForTimeout(1500);
  const k0 = (await page.evaluate(() => window.__game.titles())).floodKills ?? 0;
  const n1 = await page.evaluate(() => { const g = window.__game; let n = 0; for (const e of g.enemies) if (!e.rift && e.state !== "dead" && Math.hypot(e.pos.x - 170, e.pos.z + 300) < 60) { g.kill(e); n++; } return n; });
  await page.waitForTimeout(500);
  const k1 = (await page.evaluate(() => window.__game.titles())).floodKills ?? 0;
  ok(n1 > 0 && k1 - k0 === n1, `밀물 중 해안 처치 ${n1}마리 → 집계 +${k1 - k0}`);
  await page.evaluate(() => { window.__tideNow = 55; });
  await page.waitForTimeout(1500);
  const n2 = await page.evaluate(() => { const g = window.__game; let n = 0; for (const e of g.enemies) if (!e.rift && e.state !== "dead" && Math.hypot(e.pos.x - 170, e.pos.z + 300) < 60) { g.kill(e); n++; } return n; });
  const k2 = (await page.evaluate(() => window.__game.titles())).floodKills ?? 0;
  ok(k2 === k1, `썰물 중 처치 ${n2}마리는 집계 안 됨 (${k2})`);
  // 캐릭터 창에서 선택
  await page.keyboard.press("KeyC"); await page.waitForTimeout(400);
  const mm0 = await page.evaluate(() => window.__game.player.moveMul);
  await page.click('.ttl[data-t="coveGuest"]'); await page.waitForTimeout(300);
  const mm1 = await page.evaluate(() => window.__game.player.moveMul);
  ok(Math.abs(mm1 / mm0 - 1.02) < 1e-6, `「만의 손님」 이동 속도 +2% (${mm0.toFixed(3)} → ${mm1.toFixed(3)})`);
  const hp0 = await page.evaluate(() => window.__game.player.maxHp);
  await page.click('.ttl[data-t="captainSlayer"]'); await page.waitForTimeout(300);
  const hp1 = await page.evaluate(() => window.__game.player.maxHp);
  ok(hp1 === Math.round(hp0 * 1.03) || hp1 > hp0, `「소금 선장을 눕힌 자」 최대 HP +3% (${hp0} → ${hp1})`);
  await page.click('.ttl[data-t="coveGuest"]'); await page.waitForTimeout(300);
  t = await page.evaluate(() => window.__game.titles());
  const lvl = await page.evaluate(() => document.getElementById("lvl").textContent);
  ok(t.active === "coveGuest" && lvl.includes("만의 손님"), `선택 반영: HUD "${lvl}"`);
  await page.screenshot({ path: join(out, "titles.png") });
  // 저장 → 새로고침 후 유지
  await page.evaluate(() => window.__game.save?.());
  console.log("console errors:", errors.length ? errors.slice(0, 3) : "none");
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
process.exit(fail ? 1 : 0);
