// 사용법: npm run build && node scripts/patrol-check.mjs <출력폴더> — 주민 순찰 위치를 시간별로 샘플링하고 한 장 찍는다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2] || "village";
mkdirSync(out, { recursive: true });
const root = "/opt/pw-browsers";
const exe = existsSync(root) ? readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync) : undefined;
const server = spawn("npx", ["vite", "preview", "--port", "4176", "--strictPort"], { stdio: "ignore", detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: exe, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto("http://localhost:4176/?fresh");
  await page.waitForTimeout(1500);
  await page.click('.class-card[data-id="vanguard"]');
  await page.waitForTimeout(1200);
  await page.evaluate(() => { const g = window.__game; g.player.pos.set(0, 0, 14); g.cam.yaw = 3.14; g.cam.dist = 26; g.cam.height = 21; });
  for (let i = 0; i < 10; i++) { await page.waitForTimeout(10000); console.log(i * 10, JSON.stringify(await page.evaluate(() => window.__game.residentPos()))); }
  await page.screenshot({ path: join(out, "patrol.png") });
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
