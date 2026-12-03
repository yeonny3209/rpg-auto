// 사용법: npm run build && node scripts/attack-live.mjs <출력폴더> <vanguard|tracker|igniter> <combo|heavy|1|2|3|4> [장수=12] [프레임 간격 초=0.06]
// 실제 게임 루프에서 공격을 눌러 가며 연속 캡처해 한 장으로 붙인다. 궤적·히트스톱·카메라 연출까지 포함한 실제 화면 확인용.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2] || "live";
const cls = process.argv[3] || "vanguard";
const seq = process.argv[4] || "combo";
const N = Number(process.argv[5] || 12);
const DT = Number(process.argv[6] || 0.06);
mkdirSync(out, { recursive: true });
const root = "/opt/pw-browsers";
const exe = existsSync(root) ? readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync) : undefined;
const PORT = 4182;
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: exe, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`http://localhost:${PORT}/?demo`);
  await page.waitForTimeout(1500);
  await page.click('.class-card[data-id="vanguard"]');
  await page.waitForTimeout(800);
  await page.evaluate(({ cls }) => {
    const g = window.__game;
    g.setClass(cls, false);
    for (const e of g.enemies) { e.mesh.root.visible = false; e.attackCd = 999; }
    g.player.pos.set(0, 0, 40); g.player.facing = 0; g.player.hp = g.player.maxHp; g.player.sk.ember = 100; g.player.stamina.value = 100;
    const t = g.enemies.find((e) => !e.boss && e.state !== "dead") || g.enemies[0];
    t.pos.set(0, 0, 42.6); t.mesh.root.visible = true; t.hp = 9999; t.def.hp = 9999; t.attackCd = 9999; window.__target = t;
    g.cam.yaw = 0.95; g.cam.dist = 8; g.cam.height = 4.4;
    g.hold(true); g.step(0.05, 40); // 카메라가 자리 잡도록
    document.querySelectorAll("#hud, .hud").forEach((n) => (n.style.display = "none"));
  }, { cls });
  await page.waitForTimeout(1200);
  const frames = [];
  const press = async () => {
    if (seq === "combo") await page.keyboard.press("j");
    else if (seq === "heavy") { await page.keyboard.down("k"); await page.evaluate(() => window.__game.step(0.5)); await page.keyboard.up("k"); }
    else await page.keyboard.press(seq);
  };
  for (let i = 0; i < N; i++) {
    if (seq === "combo" ? i % 2 === 0 : i === 1) {
      await page.evaluate(() => { const g = window.__game, t = window.__target; if (!g.swing()) t.pos.set(g.player.pos.x + Math.sin(g.player.facing) * 2.6, 0, g.player.pos.z + Math.cos(g.player.facing) * 2.6); });
      await press();
    }
    await page.evaluate((dt) => window.__game.step(dt), DT);
    const info = await page.evaluate(() => { const s = window.__game.swing(); return s ? `${s.id} ${s.t.toFixed(2)}/${s.total.toFixed(2)}` : "-"; });
    frames.push({ info, img: (await page.screenshot({ clip: { x: 400, y: 210, width: 480, height: 300 } })).toString("base64") });
  }
  const sheet = await browser.newPage({ viewport: { width: 400, height: 400 } });
  const cols = 4, CW = 480, CH = 300;
  const data = await sheet.evaluate(async ({ frames, cols, CW, CH }) => {
    const rows = Math.ceil(frames.length / cols);
    const c = document.createElement("canvas"); c.width = CW * cols; c.height = CH * rows; const x = c.getContext("2d");
    for (let i = 0; i < frames.length; i++) {
      const img = new Image(); img.src = "data:image/png;base64," + frames[i].img; await img.decode();
      x.drawImage(img, (i % cols) * CW, Math.floor(i / cols) * CH, CW, CH);
      x.fillStyle = "#fff"; x.font = "bold 14px sans-serif"; x.shadowColor = "#000"; x.shadowBlur = 3; x.fillText(frames[i].info, (i % cols) * CW + 6, Math.floor(i / cols) * CH + 18);
    }
    return c.toDataURL("image/png").split(",")[1];
  }, { frames, cols, CW, CH });
  const file = join(out, `live_${cls}_${seq}.png`);
  writeFileSync(file, Buffer.from(data, "base64"));
  console.log("sheet:", file, "errors:", errors.length ? errors.slice(0, 3) : "none");
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
