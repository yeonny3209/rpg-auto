// 사용법: npm run build && node scripts/specfx-check.mjs <출력폴더> — 수호기사 맹세·광전사 광폭화 시전 직후/지속 중 연출을 찍는다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2] || "specfx";
mkdirSync(out, { recursive: true });
const root = "/opt/pw-browsers";
const exe = existsSync(root) ? readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync) : undefined;
const server = spawn("npx", ["vite", "preview", "--port", "4177", "--strictPort"], { stdio: "ignore", detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: exe, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto("http://localhost:4177/?fresh");
  await page.waitForTimeout(1500);
  await page.click('.class-card[data-id="vanguard"]');
  await page.waitForTimeout(1200);
  for (const [spec, slot, name] of [["guardian", "4", "oath"], ["berserker", "4", "frenzy"]]) {
    await page.evaluate((spec) => { const g = window.__game; g.player.spec = spec; g.player.pos.set(0, 0, 60); g.player.hp = g.player.maxHp; g.player.sk.ember = 100; g.player.sk.cds = [0, 0, 0, 0]; g.player.stamina.cur = 999; g.cam.yaw = 3.14; g.cam.dist = 7; g.cam.height = 3; }, spec);
    await page.waitForTimeout(800);
    await page.keyboard.press(slot);
    await page.waitForTimeout(2500);
    console.log(name, JSON.stringify(await page.evaluate(() => ({ spec: window.__game.player.spec, buff: window.__game.player.buff.t, bar: [...document.querySelectorAll("#skillbar .n")].map((e) => e.textContent) }))));
    await page.screenshot({ path: join(out, `specfx-${name}.png`) });
  }
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
