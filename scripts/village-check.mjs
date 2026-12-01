// 사용법: npm run build && node scripts/village-check.mjs <출력폴더> — 마을 전경과 집 근접을 찍는다.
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
  const views = [["wide", 0, 1, 0, 26, 21], ["west", -9, 2, -1.2, 14, 7], ["east", 9, 2, 1.2, 14, 7], ["south", -2, -6, 3.14, 15, 8], ["garden", 11, -3, 1.57, 9, 5], ["yard", -8, 8, -0.6, 9, 5], ["plaza", 0, 8, 3.14, 11, 12], ["farmer", 9, -3, 1.57, 8, 4], ["villager", -9, 5.5, -1.3, 8, 4], ["gate", 0, 11, 0, 9, 3]];
  for (const [n, x, z, yaw, dist, h] of views) {
    await page.evaluate(([x, z, yaw, dist, h]) => { const g = window.__game; g.player.pos.set(x, 0, z); g.player.hp = g.player.maxHp; g.cam.yaw = yaw; g.cam.dist = dist; g.cam.height = h; }, [x, z, yaw, dist, h]);
    await page.waitForTimeout(1800);
    await page.screenshot({ path: join(out, `village-${n}.png`) });
  }
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
