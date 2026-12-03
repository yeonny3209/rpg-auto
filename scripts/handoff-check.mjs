// 사용법: npm run build && node scripts/handoff-check.mjs <출력폴더>
// 임시 서버 + 두 접속자: A가 적을 때려 담당이 된 뒤 접속을 끊으면, B 화면의 그 적이 순간이동·체력 초기화 없이 B가 이어받는지 검증한다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
const outDir = process.argv[2] || "handoff";
mkdirSync(outDir, { recursive: true });
const root = "/opt/pw-browsers";
const exe = existsSync(root) ? readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync) : undefined;
const port = 8096, url = `http://127.0.0.1:${port}/`;
const server = spawn("node", ["server/index.mjs"], { env: { ...process.env, PORT: String(port), DATA_DIR: mkdtempSync(join(tmpdir(), "ember-srv-")) }, stdio: "ignore" });
await new Promise((r) => setTimeout(r, 1200));
const browser = await chromium.launch({ executablePath: exe, args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"] });
const errors = [], report = {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function join_(name, cls) {
  const p = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(url + `?class=${cls}&fresh`);
  await p.waitForSelector("#acct", { state: "visible", timeout: 30000 });
  await p.click("#acct"); await p.fill("#amName", name); await p.fill("#amPw", "pw12345");
  await p.click('button[data-a="register"]');
  return p;
}
try {
  const a = await join_("전사A", "vanguard"), b = await join_("궁수B", "tracker");
  for (const p of [a, b]) await p.waitForFunction(() => window.__game.net.onlineCount() >= 2, null, { timeout: 30000 });
  const idx = await a.evaluate(() => window.__game.enemies.findIndex((e) => !e.boss && !e.rift && e.def));
  const near = (p) => p.evaluate((i) => { const g = window.__game, e = g.enemies[i]; g.player.hp = g.player.maxHp = 999999; g.player.pos.set(e.pos.x, 0, e.pos.z - 7); g.cam.yaw = 0; g.cam.dist = 14; }, idx);
  await near(a); await near(b);
  await a.evaluate((i) => window.__game.hit(window.__game.enemies[i], 5, false, false, false), idx);
  await b.waitForFunction((i) => window.__game.enemies[i].owner === "전사A", idx, { timeout: 15000 });
  await sleep(2500);
  const snap = (p) => p.evaluate((i) => { const e = window.__game.enemies[i]; return { x: e.pos.x, z: e.pos.z, hp: e.hp, owner: e.owner, state: e.state }; }, idx);
  const before = await snap(b);
  await a.close();
  await b.waitForFunction((i) => window.__game.enemies[i].owner === null, idx, { timeout: 20000 });
  const samples = [];
  for (let k = 0; k < 12; k++) { samples.push(await snap(b)); await sleep(500); }
  const jump = Math.max(...samples.map((s) => Math.hypot(s.x - before.x, s.z - before.z)));
  report.before = before; report.maxJump = +jump.toFixed(2); report.hpKept = samples.every((s) => s.hp <= before.hp + 0.01 && s.hp > 0); report.last = samples.at(-1);
  report.ok = jump < 6 && report.hpKept;
} catch (e) { report.failure = String(e); }
await browser.close(); server.kill();
console.log("handoff:", JSON.stringify(report));
console.log("console errors:", errors.length ? errors.slice(0, 5).join(" | ") : "none");
