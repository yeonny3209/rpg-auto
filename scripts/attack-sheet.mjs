// 사용법: npm run build && node scripts/attack-sheet.mjs <출력폴더> <front|side> <모션id,모션id,...> [프레임수=6]
// 모션 포즈를 시간 순서대로 찍어 한 장(행=모션, 열=시각)으로 이어 붙인다. 공격 모션 키프레임을 눈으로 확인할 때 쓴다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2] || "attack";
const view = process.argv[3] || "front";
const ids = (process.argv[4] || "vg_l1,vg_l2,vg_l3").split(",");
const N = Number(process.argv[5] || 6);
mkdirSync(out, { recursive: true });
const root = "/opt/pw-browsers";
const exe = existsSync(root) ? readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync) : undefined;
const PORT = 4181;
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: exe, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
const CW = 240, CH = 320; // 시트 칸 크기(잘라 낸 300x400을 줄여 붙인다)
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`http://localhost:${PORT}/?demo`);
  await page.waitForTimeout(1500);
  await page.click('.class-card[data-id="vanguard"]');
  await page.waitForTimeout(800);
  await page.evaluate(() => { let n = document.querySelector("canvas"); while (n && n !== document.body) { for (const sib of n.parentElement.children) if (sib !== n) sib.style.display = "none"; n = n.parentElement; } });
  const clsOf = (id) => ({ vg: "vanguard", gd: "vanguard", bs: "vanguard", tr: "tracker", sn: "tracker", sh: "tracker", ig: "igniter", py: "igniter", cr: "igniter", em: "vanguard" })[id.slice(0, 2)];
  const rows = [];
  for (const id of ids) {
    await page.evaluate(({ cls, view }) => {
      const g = window.__game;
      for (const e of g.enemies) { e.mesh.root.visible = false; e.attackCd = 999; }
      g.setClass(cls, false);
      g.player.pos.set(0, 0, 40); g.player.hp = g.player.maxHp;
      g.player.facing = view === "front" ? Math.PI + 0.55 : -Math.PI / 2;
      g.cam.dist = view === "front" ? 7.6 : 8.4; g.cam.height = 3.0; g.cam.yaw = 0;
      g.motion.freeze(false);
    }, { cls: clsOf(id), view });
    await page.waitForTimeout(900);
    await page.evaluate(() => window.__game.motion.freeze(true));
    const frames = [];
    for (let i = 0; i < N; i++) {
      const f = (i + 0.5) / N * 0.92;
      await page.evaluate(({ id, f }) => window.__game.motion.preview(id, f), { id, f });
      await page.waitForTimeout(320);
      frames.push((await page.screenshot({ clip: { x: 250, y: 90, width: 300, height: 400 } })).toString("base64"));
    }
    rows.push({ id, frames });
  }
  const sheet = await browser.newPage({ viewport: { width: 400, height: 400 } });
  const data = await sheet.evaluate(async ({ rows, CW, CH, N }) => {
    const c = document.createElement("canvas"); c.width = CW * N; c.height = (CH + 0) * rows.length; const x = c.getContext("2d");
    x.fillStyle = "#222"; x.fillRect(0, 0, c.width, c.height);
    for (let r = 0; r < rows.length; r++) for (let i = 0; i < N; i++) {
      const img = new Image(); img.src = "data:image/png;base64," + rows[r].frames[i]; await img.decode();
      x.drawImage(img, i * CW, r * CH, CW, CH);
      x.fillStyle = "#fff"; x.font = "14px sans-serif"; x.fillText(`${rows[r].id} ${i + 1}/${N}`, i * CW + 6, r * CH + 16);
    }
    return c.toDataURL("image/png").split(",")[1];
  }, { rows, CW, CH, N });
  const file = join(out, `${view}_${ids[0]}_${ids.length}.png`);
  writeFileSync(file, Buffer.from(data, "base64"));
  console.log("sheet:", file, "errors:", errors.length ? errors.slice(0, 3) : "none");
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
