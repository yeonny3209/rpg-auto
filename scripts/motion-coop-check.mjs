// 사용법: npm run build && node scripts/motion-coop-check.mjs <출력폴더>
// 임시 서버 + 두 접속자: A가 공격·스킬을 쓰면 B 화면에서 A의 몸이 같은 모션을 재생하는지 검증하고 B 시점 스크린샷을 남긴다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
const outDir = process.argv[2] || "motioncoop";
mkdirSync(outDir, { recursive: true });
const root = "/opt/pw-browsers";
const exe = existsSync(root) ? readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync) : undefined;
const port = 8099, url = `http://127.0.0.1:${port}/`;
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
  const a = await join_("전사A", "vanguard"), b = await join_("관전B", "tracker");
  for (const p of [a, b]) await p.waitForFunction(() => window.__game.net.onlineCount() >= 2, null, { timeout: 30000 });
  await a.evaluate(() => { const g = window.__game; g.player.pos.set(20, 0, 20); g.player.sk.ember = 100; g.player.sk.cds.fill(0); });
  await b.evaluate(() => { const g = window.__game; g.player.pos.set(20, 0, 14); g.cam.yaw = 0; g.cam.dist = 9; });
  await sleep(1500);
  const seen = [];
  for (const [label, act] of (process.env.ONLY_EMOTE ? [["이모트(환호)", () => window.__game.emote("em_cheer")]] : [["콤보1", () => window.__game.attack()], ["스킬1", () => window.__game.cast(0)], ["스킬3", () => window.__game.cast(2)], ["이모트(환호)", () => window.__game.emote("em_cheer")]])) {
    await a.evaluate(() => { const g = window.__game; g.player.attackCd = 0; g.player.sk.cds.fill(0); g.player.sk.ember = 100; g.player.stamina.value = g.player.stamina.max; });
    await sleep(900);
    await a.evaluate(act);
    let got = null;
    for (let i = 0; i < 20 && !got; i++) { await sleep(40); const m = await b.evaluate(() => window.__game.net.remoteMotions()); if (m.length) got = m[0]; }
    if (label.startsWith("이모트")) { await sleep(700); await b.screenshot({ path: join(outDir, "friend-sees-emote.png") }); }
    if (label === "스킬1") { await sleep(120); await b.screenshot({ path: join(outDir, "friend-sees-skill.png") }); }
    seen.push({ label, got });
    await sleep(1600);
  }
  report.seen = seen;
  await sleep(process.env.ONLY_EMOTE ? 14000 : 5000);
  report.after = await b.evaluate(() => window.__game.net.remoteMotions());
  report.endedClean = (await b.evaluate(() => window.__game.net.remoteMotions())).length === 0;
} finally {
  console.log(JSON.stringify(report), "errors:", errors.length ? errors : "none");
  await browser.close(); server.kill();
}
