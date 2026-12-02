// 사용법: npm run build && node scripts/perf-check.mjs — 장소별 draw call·삼각형·메시 수(모델 디테일 비용 측정). 느린 소프트웨어 렌더라 fps는 참고만.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2] || "village";
mkdirSync(out, { recursive: true });
const root = "/opt/pw-browsers";
const exe = existsSync(root) ? readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync) : undefined;
const server = spawn("npx", ["vite", "preview", "--port", "4179", "--strictPort"], { stdio: "ignore", detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: exe, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto("http://localhost:4179/?fresh");
  await page.waitForTimeout(1500);
  await page.click('.class-card[data-id="vanguard"]');
  await page.waitForTimeout(1500);
  const spots = [["마을 중앙", 0, 3], ["관문", 0, 14]];
  const bosses = await page.evaluate(() => window.__game.enemies.filter((e) => e.boss).map((e) => ({ id: e.id, x: e.pos.x, z: e.pos.z })));
  for (const b of bosses) spots.push([`보스 ${b.id}`, b.x, b.z + 14]);
  for (const [name, x, z] of spots) {
    await page.evaluate(([x, z]) => { const g = window.__game; g.player.pos.set(x, 0, z); }, [x, z]);
    await page.waitForTimeout(4000);
    const r = await page.evaluate(() => window.__game.renderStats());
    console.log(name.padEnd(18), JSON.stringify(r));
  }
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
