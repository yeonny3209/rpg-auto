import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
// 사용법: npm run build && node scripts/chatter-check.mjs — 주민 곁에서 혼잣말 말풍선이 뜨는지 확인(헤드리스는 느려서 1분쯤 걸림).
const root = "/opt/pw-browsers";
const exe = readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync);
const server = spawn("npx", ["vite", "preview", "--port", "4178", "--strictPort"], { stdio: "ignore", detached: true, cwd: "/home/claude/rpg-auto" });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: exe, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto("http://localhost:4178/?fresh"); await page.waitForTimeout(1500);
  await page.click('.class-card[data-id="vanguard"]'); await page.waitForTimeout(1200);
  await page.evaluate(() => { const g = window.__game; g.player.pos.set(11, 0, -3); g.cam.yaw = 1.57; g.cam.dist = 6; g.cam.height = 3; });
  for (let i = 0; i < 100; i++) {
    await page.waitForTimeout(600);
    const t = await page.evaluate(() => [...document.querySelectorAll(".dmg.say")].map((e) => e.textContent));
    console.log(i, JSON.stringify(t));
    if (t.length) { await page.screenshot({ path: "say.png" }); break; }
  }
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
