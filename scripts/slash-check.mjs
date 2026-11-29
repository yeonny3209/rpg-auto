// 사용법: npm run build && node scripts/slash-check.mjs <출력폴더> — 직업별 공격 궤적(가벼운/강공격)을 찍는다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2] || "slash";
mkdirSync(out, { recursive: true });
const root = "/opt/pw-browsers";
const exe = existsSync(root) ? readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync) : undefined;
const server = spawn("npx", ["vite", "preview", "--port", "4174", "--strictPort"], { stdio: "ignore", detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: exe, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  await page.goto("http://localhost:4174/?demo");
  await page.waitForTimeout(1500);
  await page.click('.class-card[data-id="vanguard"]');
  await page.waitForTimeout(800);
  await page.evaluate(() => { let n = document.querySelector("canvas"); while (n && n !== document.body) { for (const sib of n.parentElement.children) if (sib !== n) sib.style.display = "none"; n = n.parentElement; } });
  for (const cls of ["vanguard", "tracker", "igniter"]) {
    await page.evaluate((cls) => { const g = window.__game; for (const e of g.enemies) { e.mesh.root.visible = false; e.attackCd = 999; } g.setClass(cls, false); g.player.pos.set(0, 0, 40); g.player.facing = 0.4; g.cam.dist = 6; g.cam.height = 5.5; g.cam.yaw = 0; }, cls);
    await page.waitForTimeout(500);
    await page.keyboard.press("j");
    await page.evaluate(() => { for (const sl of window.__game.fx.slashes) { sl.life = 0.5; sl.max = 3; } });
    await page.screenshot({ path: join(out, `${cls}.png`) });
  }
  // 스킬 연출: 전사 1(호) · 2(고리) · 4(버프)
  for (const key of ["1", "2", "4"]) {
    await page.evaluate(() => { const g = window.__game; g.setClass("vanguard", false); g.player.pos.set(0, 0, 40); g.player.facing = 0.4; g.player.sk.ember = 100; g.player.attackCd = 0; g.player.skillCd = {}; });
    await page.waitForTimeout(600);
    await page.keyboard.press(key);
    await page.evaluate(() => { for (const sl of window.__game.fx.slashes) { sl.life = 0.5; sl.max = 3; } });
    await page.screenshot({ path: join(out, `skill-${key}.png`) });
  }
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
