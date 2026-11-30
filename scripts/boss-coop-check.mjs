// 사용법: npm run build && node scripts/boss-coop-check.mjs <출력폴더>
// 임시 서버 + 두 접속자: A가 재의 군주를 때려 담당이 되면, 군주가 까는 바닥 장판이 B 화면에도 생기는지 검증한다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
const outDir = process.argv[2] || "bosscoop";
mkdirSync(outDir, { recursive: true });
const root = "/opt/pw-browsers";
const exe = existsSync(root) ? readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync) : undefined;
const port = 8098, url = `http://127.0.0.1:${port}/`;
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
  const idx = await a.evaluate(() => window.__game.enemies.findIndex((e) => e.id === "ashLord"));
  report.idx = idx;
  const near = (p) => p.evaluate((i) => { const g = window.__game, e = g.enemies[i]; g.player.hp = g.player.maxHp = 999999; g.player.pos.set(e.pos.x, 0, e.pos.z - 9); g.cam.yaw = 0; g.cam.dist = 20; g.cam.height = 12; }, idx);
  await near(a); await near(b);
  await a.evaluate((i) => window.__game.hit(window.__game.enemies[i], 1, false, false, false), idx);
  await b.waitForFunction((i) => window.__game.enemies[i].owner === "전사A", idx, { timeout: 15000 });
  report.owner = "전사A";
  // 장판이 B 화면에도 생길 때까지(보스 패턴은 무작위라 몇 번 기다린다)
  let seenB = 0, seenA = 0, shot = false;
  for (let i = 0; i < 700 && !shot; i++) {
    await a.evaluate(() => { window.__game.player.hp = 999999; });
    await b.evaluate(() => { window.__game.player.hp = 999999; });
    seenA = Math.max(seenA, await a.evaluate(() => window.__game.pools.length));
    const nb = await b.evaluate(() => window.__game.pools.length);
    seenB = Math.max(seenB, nb);
    if (nb >= 3) { await sleep(200); await b.screenshot({ path: join(outDir, "friend-sees-pools.png") }); shot = true; }
    await sleep(100);
  }
  Object.assign(report, { maxPoolsOwner: seenA, maxPoolsFriend: seenB, shot });
  // 피격 판정: B를 장판 안쪽에 세워 두고, 장판이 터지는 순간 B의 체력이 깎이는지 본다(체력은 더 이상 고정하지 않음)
  await b.evaluate(() => { const g = window.__game; g.player.hp = g.player.maxHp = 5000; });
  let hit = null;
  for (let i = 0; i < 900 && !hit; i++) {
    const r = await b.evaluate(() => {
      const g = window.__game, pl = g.pools[0];
      if (!pl) return null;
      g.player.pos.set(pl.x, 0, pl.z); // 장판 한가운데로
      return { n: g.pools.length, t: pl.t, delay: pl.delay, hp: g.player.hp };
    });
    if (r && r.t > r.delay * 0.5) {
      const before = r.hp;
      for (let k = 0; k < 40; k++) { await sleep(60); const now = await b.evaluate(() => ({ hp: window.__game.player.hp, n: window.__game.pools.length })); if (now.hp < before) { hit = { before, after: now.hp, lost: before - now.hp }; break; } if (now.n === 0) break; }
    }
    await sleep(60);
  }
  report.friendPoolHit = hit;
} catch (e) { report.failure = String(e); }
await browser.close(); server.kill();
console.log("bosscoop:", JSON.stringify(report));
console.log("console errors:", errors.length ? errors.slice(0, 5).join(" | ") : "none");
