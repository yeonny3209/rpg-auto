// 사용법: npm run build && node scripts/rift-loot-check.mjs <출력폴더> — 조수 균열 클리어 보상(소금 결정·진주)과 균열 칭호를 확인한다.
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
  await page.goto("http://localhost:4178/?demo"); await page.waitForTimeout(800);
  await page.evaluate(() => localStorage.setItem("emberlands.rift", JSON.stringify({ best: 0, unlocked: 100, bestTime: {}, clears: 0, weekly: -1 })));
  await page.reload(); await page.waitForTimeout(1500);
  await page.click('.class-card[data-id="vanguard"]', { force: true });
  await page.waitForTimeout(800);
  // 조수 테마가 나올 때까지 시작(시드 무작위) — 다른 테마면 포기하고 다시
  let st = null;
  for (let i = 0; i < 40; i++) {
    await page.evaluate(() => { const g = window.__game; g.player.hp = g.player.maxHp; g.rift.start(80); });
    st = await page.evaluate(() => window.__game.rift.state());
    if (st && st.theme === "coast") break;
    await page.evaluate(() => window.__game.rift.abandon()); await page.waitForTimeout(150);
  }
  ok(st && st.theme === "coast", `조수 균열 시작 (${JSON.stringify(st)})`);
  const before = await page.evaluate(() => ({ ...window.__game.player.bag }));
  for (let i = 0; i < 700; i++) {
    const s = await page.evaluate(() => { const g = window.__game; g.player.hp = g.player.maxHp; for (const e of g.enemies) if (e.rift && e.state !== "dead") g.kill(e); return g.rift.state(); });
    if (!s) break; await page.waitForTimeout(300);
  }
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => ({ bag: { ...window.__game.player.bag }, titles: window.__game.titles() }));
  const salt = (after.bag.saltCrystal ?? 0) - (before.saltCrystal ?? 0), pearl = (after.bag.deepPearl ?? 0) - (before.deepPearl ?? 0);
  ok(salt >= 12 && pearl >= 2, `80단계 보상(적 드롭 포함): 소금 결정 +${salt}(≥12), 심해 진주 +${pearl}(≥2)`);
  ok(after.titles.unlocked.includes("tideRift") && after.titles.unlocked.includes("riftWalker"), `균열 칭호 해금 (${after.titles.unlocked})`);
  await page.keyboard.press("KeyC"); await page.waitForTimeout(500);
  await page.screenshot({ path: join(out, "rift-loot.png") });
  console.log("console errors:", errors.length ? errors.slice(0, 3) : "none");
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
process.exit(fail ? 1 : 0);
