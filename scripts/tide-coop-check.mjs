// 사용법: npm run build && node scripts/tide-coop-check.mjs <출력폴더>
// 임시 서버 + 두 접속자: A가 실제 시계로 밀물/썰물 상태와 보물 조개 자리가 두 화면에서 같은지 검증한다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
const outDir = process.argv[2] || "tidecoop";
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
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "FAIL ") + m); if (!c) fail++; };
try {
  const a = await join_("전사A", "vanguard"), b = await join_("궁수B", "tracker");
  for (const p of [a, b]) await p.waitForFunction(() => window.__game.net.onlineCount() >= 2, null, { timeout: 30000 });
  await sleep(1500);
  const snap = (p) => p.evaluate(() => { const t = window.__game.tide.now(); return { phase: t.phase, cycle: t.cycle, left: t.left, chests: window.__game.tide.chests().map((c) => [Math.round(c.x * 10) / 10, Math.round(c.z * 10) / 10]) }; });
  const [sa, sb] = await Promise.all([snap(a), snap(b)]);
  report.a = { ...sa, chests: sa.chests.length }; report.b = { ...sb, chests: sb.chests.length };
  ok(sa.phase === sb.phase && sa.cycle === sb.cycle && Math.abs(sa.left - sb.left) < 3, `같은 상태: ${sa.phase} 주기 ${sa.cycle}, 남은 ${sa.left.toFixed(1)}s vs ${sb.left.toFixed(1)}s`);
  if (sa.phase === "ebb") ok(JSON.stringify(sa.chests) === JSON.stringify(sb.chests) && sa.chests.length === 14, `보물 자리 동일 ${sa.chests.length}개`);
  else ok(sa.chests.length === 0 && sb.chests.length === 0, "밀물이면 보물 없음(양쪽)");
  console.log(JSON.stringify(report));
  console.log("page errors:", errors.length ? errors.slice(0, 3) : "none");
} finally { await browser.close(); server.kill(); }
process.exit(fail ? 1 : 0);
