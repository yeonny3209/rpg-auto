// 사용법: npm run build && node scripts/board-check.mjs <출력폴더> [레벨] — 의뢰 게시판에 올라오는 의뢰(보스 토벌 포함)를 찍는다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2] || "board", lv = Number(process.argv[3] || 33);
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
  // 보스 토벌이 보일 때까지 의뢰 시드를 바꿔 가며 연다
  for (let seed = 1; seed < 60; seed++) {
    await page.evaluate(([lv, seed]) => { const g = window.__game, p = g.player; p.lv.level = lv; p.bounty = { seed, active: null, done: 0 }; const n = g.npcs?.find?.((x) => x.def?.id === "captain"); if (n) p.pos.set(n.pos.x + 1.2, 0, n.pos.z); }, [lv, seed]);
    await page.waitForTimeout(300);
    await page.keyboard.press("KeyF"); await page.waitForTimeout(300);
    const btn = await page.$('#dialog button[data-act="board"]');
    if (!btn) { await page.keyboard.press("Escape"); continue; }
    await btn.click(); await page.waitForTimeout(250);
    const rows = await page.evaluate(() => [...document.querySelectorAll("#dialog .shop-row")].map((e) => e.textContent));
    if (rows.some((t) => t.includes("보스 토벌"))) { console.log(rows.join("\n")); await page.screenshot({ path: join(out, "board-boss.png") }); break; }
    await page.keyboard.press("Escape"); await page.waitForTimeout(200);
  }
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
