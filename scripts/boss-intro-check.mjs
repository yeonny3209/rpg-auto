// 사용법: npm run build && node scripts/grade-sheet.mjs <출력폴더> — 보스 첫 조우 연출을 찍는다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2] || "models";
mkdirSync(out, { recursive: true });
const root = "/opt/pw-browsers";
const exe = existsSync(root) ? readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync) : undefined;
const server = spawn("npx", ["vite", "preview", "--port", "4176", "--strictPort"], { stdio: "ignore", detached: true });
await new Promise((r) => setTimeout(r, 4500));
const browser = await chromium.launch({ executablePath: exe, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto("http://localhost:4176/?demo");
  await page.waitForTimeout(1500);
  await page.click('.class-card[data-id="vanguard"]');
  await page.waitForTimeout(800);
  await page.evaluate((c) => { window.__close = c; }, process.argv[4] === "close");
  await page.evaluate(() => {
    const g = window.__game;
    const b = g.enemies.find((e) => e.boss);
    for (const e of g.enemies) if (e !== b) { e.mesh.root.visible = false; e.attackCd = 999; }
    g.player.pos.set(b.pos.x + 7, 0, b.pos.z + 7); g.player.hp = g.player.maxHp;
    b.state = "chase";
  });
  for (const [i, ms] of [[1, 450], [2, 900]]) {
    await page.waitForTimeout(ms);
    await page.screenshot({ path: join(out, `boss-intro-${i}.png`) });
  }
  await page.evaluate(() => { const b = window.__game.enemies.find((e) => e.boss); window.__game.kill(b, { reward: false }); });
  await page.waitForTimeout(1500);
  console.log("state:", await page.evaluate(() => window.__game.enemies.find((e) => e.boss).state));
  console.log("felled banner:", await page.evaluate(() => document.getElementById("bossIntro").textContent));
  await page.screenshot({ path: join(out, "boss-felled.png") });
  console.log("errors:", errors.length ? errors.slice(0, 3) : "none");
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
