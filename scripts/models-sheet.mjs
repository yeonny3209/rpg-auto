// 사용법: npm run build && node scripts/models-sheet.mjs <출력폴더> — 적 13종 모델을 하나씩 가까이서 찍는다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2] || "models";
mkdirSync(out, { recursive: true });
const root = "/opt/pw-browsers";
const exe = existsSync(root) ? readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync) : undefined;
const server = spawn("npx", ["vite", "preview", "--port", "4174", "--strictPort"], { stdio: "ignore", detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: exe, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto("http://localhost:4174/?demo");
  await page.waitForTimeout(1500);
  await page.click('.class-card[data-id="vanguard"]');
  await page.waitForTimeout(800);
  await page.evaluate((c) => { window.__close = c; }, process.argv[4] === "close");
  const list = (process.argv[3] || "").split(",").filter(Boolean).length ? process.argv[3].split(",") : ["ashCrawler", "ashSpitter", "ashCharger", "boarKing", "cinderWarden", "mireLeech", "sporeCaster", "bogBrute", "mireMother", "glassScuttler", "shardSpitter", "duneRusher", "glassColossus"];
  await page.evaluate(() => { let n = document.querySelector("canvas"); while (n && n !== document.body) { for (const sib of n.parentElement.children) if (sib !== n) sib.style.display = "none"; n = n.parentElement; } });
  await page.evaluate((o) => { window.__sizes = o; }, {"ashCrawler": 0.7, "ashSpitter": 0.55, "ashCharger": 1.05, "boarKing": 2.1, "cinderWarden": 1.6, "mireLeech": 0.75, "sporeCaster": 0.6, "bogBrute": 1.15, "mireMother": 2.3, "glassScuttler": 0.85, "shardSpitter": 0.65, "duneRusher": 1.25, "glassColossus": 2.6, "rimeHound": 0.9, "icicleArcher": 0.75, "frostKnight": 1.3, "frozenLord": 2.7, "cinderRevenant": 1.0, "ashSeer": 0.85, "abyssWarden": 1.5, "ashLord": 3.0, "tideCrawler": 1.05, "lanternWraith": 0.9, "wreckBrute": 1.6, "brineCaptain": 3.0, "sandSnapper": 0.75, "foamEmber": 0.6, "kelpLurker": 1.15, "shellWarden": 1.7});
  for (const id of list) {
    await page.evaluate((id) => {
      const g = window.__game;
      for (const e of g.enemies) { e.mesh.root.visible = false; e.attackCd = 999; }
      const kind = id.split(":")[0], nid = id.split(":")[1];
      g.player.pos.set(0, 0, 40); g.player.hp = g.player.maxHp; g.playerMesh.visible = kind === "player";
      if (window.__sheet) window.__sheet.parent.remove(window.__sheet);
      if (kind === "player") { if (nid) g.setClass(nid, false); window.__sheet = { parent: { remove() {} } }; g.player.facing = Math.PI + 0.5; const cu = window.__close; g.cam.dist = cu ? 2.0 : 4.2; g.cam.height = cu ? 1.75 : 2.0; g.cam.yaw = 0; return; }
      const r = kind === "npc" ? g.makeNpc(nid, 0, 40) : g.makeModel(id, 0, 40); window.__sheet = r;
      r.rotation.y = Math.PI + 0.5;
      const s = r.children[0] ? 1 : 1;
      const sz = kind === "npc" ? 0.3 : Math.max(0.7, window.__sizes[id]); g.cam.dist = 5 + sz * (sz > 2 ? 7 : 4.2); g.cam.height = 2.2 + sz * (sz > 2 ? 3 : 1.9); g.cam.yaw = 0;
    }, id);
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(out, `${id.replace(":", "-")}.png`) });
  }
  console.log("errors:", errors.length ? errors.slice(0, 3) : "none");
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
