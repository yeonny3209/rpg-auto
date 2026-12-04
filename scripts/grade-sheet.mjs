// 사용법: npm run build && node scripts/grade-sheet.mjs <출력폴더> — 무기 희귀도 5단계를 찍는다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2] || "models";
mkdirSync(out, { recursive: true });
const root = "/opt/pw-browsers";
const exe = existsSync(root) ? readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync) : undefined;
const server = spawn("npx", ["vite", "preview", "--port", "4175", "--strictPort"], { stdio: "ignore", detached: true });
await new Promise((r) => setTimeout(r, 4500));
const browser = await chromium.launch({ executablePath: exe, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto("http://localhost:4175/?demo");
  await page.waitForTimeout(1500);
  await page.click('.class-card[data-id="vanguard"]');
  await page.waitForTimeout(800);
  await page.evaluate((c) => { window.__close = c; }, process.argv[4] === "close");
  await page.evaluate(() => { let n = document.querySelector("canvas"); while (n && n !== document.body) { for (const sib of n.parentElement.children) if (sib !== n) sib.style.display = "none"; n = n.parentElement; } });
  const tiers = process.env.BASES ? ["rustySword:common", "emberBlade:common", "rustySword:rare", "emberBlade:rare", "emberBlade:legendary"] : ["common", "uncommon", "rare", "epic", "legendary"];
  for (const t of tiers) {
    await page.evaluate((t) => {
      const g = window.__game;
      for (const e of g.enemies) { e.mesh.root.visible = false; e.attackCd = 999; }
      g.player.pos.set(0, 0, 40); g.player.hp = g.player.maxHp; g.playerMesh.visible = true;
      const [b, r] = t.includes(":") ? t.split(":") : [null, t]; if (b) g.player.equipment.weapon.baseId = b; g.player.equipment.weapon.rarity = r; g.setClass("vanguard", false);
      g.player.facing = Math.PI - 1.3; g.cam.dist = 3.4; g.cam.height = 1.5; g.cam.yaw = 0;
    }, t);
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(out, `grade-${t.replace(":", "_")}.png`), clip: { x: 150, y: 20, width: 500, height: 560 } });
  }
  console.log("errors:", errors.length ? errors.slice(0, 3) : "none");
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
