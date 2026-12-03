// 사용법: npm run build && node scripts/rift-coop-check.mjs <출력폴더>
// 임시 서버 + 두 접속자: 둘 다 주간 균열에 들어가면 같은 방에서 서로가 보이는지(위치·개수) 검증한다. 균열 적은 각자 따로 생성된다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
const outDir = process.argv[2] || "riftcoop";
mkdirSync(outDir, { recursive: true });
const root = "/opt/pw-browsers";
const exe = existsSync(root) ? readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync) : undefined;
const port = 8097, url = `http://127.0.0.1:${port}/`;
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
  report.enter = [await a.evaluate(() => window.__game.rift.weekly()), await b.evaluate(() => window.__game.rift.weekly())];
  await sleep(3000);
  for (const p of [a, b]) await p.evaluate(() => { const g = window.__game; g.player.hp = g.player.maxHp = 999999; g.cam.dist = 14; });
  // 서로의 위치가 균열 방 안에서 보이는지: B 화면에서 A의 원격 모습까지 거리
  const info = (p) => p.evaluate(() => { const g = window.__game; return { me: { x: g.player.pos.x, z: g.player.pos.z }, online: g.net.onlineCount(), rift: g.rift.state() ? { room: g.rift.state().room } : null, enemies: g.enemies.filter((e) => e.rift).length }; });
  report.a = await info(a); report.b = await info(b);
  await sleep(2500);
  await b.screenshot({ path: join(outDir, "friend-in-rift.png") });
  report.sameArena = Math.hypot(report.a.me.x - report.b.me.x, report.a.me.z - report.b.me.z) < 30;
} catch (e) { report.failure = String(e); }
await browser.close(); server.kill();
console.log("riftcoop:", JSON.stringify(report));
console.log("console errors:", errors.length ? errors.slice(0, 5).join(" | ") : "none");
