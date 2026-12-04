// 사용법: npm run build && node scripts/pvp-check.mjs <출력폴더>
// PvP 검증: 두 접속자 중 A가 B를 때리면 B 체력이 줄고, 쓰러져도 잔불을 잃지 않으며 봉화에서 일어난다.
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
  await a.evaluate(() => { const g = window.__game; g.player.pos.set(20, 0, 20); g.player.facing = 0; g.player.sk.ember = 100; });
  await b.evaluate(() => { const g = window.__game; g.player.pos.set(20, 0, 21.4); g.player.embers.held = 7; });
  await a.waitForFunction(() => { const r = window.__game.net.remoteInfo()[0]; return r && Math.abs(r.x - 20) < 0.5 && Math.abs(r.z - 21.4) < 0.5; }, null, { timeout: 60000 }); // 느린 헤드리스에서 상대 위치가 따라올 때까지
  report.aSees = await a.evaluate(() => window.__game.net.remoteInfo());
  report.aPos = await a.evaluate(() => [window.__game.player.pos.x, window.__game.player.pos.z]);
  const hp0 = await b.evaluate(() => window.__game.player.hp);
  let hp1 = hp0;
  for (let i = 0; i < 12 && hp1 >= hp0; i++) {
    await a.evaluate(() => { const g = window.__game; g.player.facing = 0; g.player.attackCd = 0; g.player.stamina.value = g.player.stamina.max; g.attack(); });
    await sleep(700);
    hp1 = await b.evaluate(() => window.__game.player.hp);
  }
  report.damaged = { hp0, hp1 };
  await b.evaluate(() => { window.__game.player.hp = 1; });
  for (let i = 0; i < 12; i++) {
    const dead = await b.evaluate(() => window.__game.player.dead);
    if (dead) break;
    await a.evaluate(() => { const g = window.__game; g.player.facing = 0; g.player.attackCd = 0; g.player.stamina.value = g.player.stamina.max; g.attack(); });
    await sleep(700);
  }
  report.bDead = await b.evaluate(() => window.__game.player.dead);
  report.embersKept = await b.evaluate(() => window.__game.player.embers.held);
  await sleep(3500);
  report.respawned = await b.evaluate(() => ({ dead: window.__game.player.dead, hp: window.__game.player.hp, max: window.__game.player.maxHp }));
  report.spawnProtect = await b.evaluate(() => window.__game.player.skillInvT);
  // PvP 끄기: B가 설정에서 PvP를 끄면 A의 공격이 B에게 들어가지 않는다
  await b.evaluate(() => { document.querySelector("#setBtn").click(); const c = document.querySelector("#setPvp"); c.click(); window.__game.player.hp = window.__game.player.maxHp; });
  await sleep(1500);
  report.bPvpOff = await b.evaluate(() => document.querySelector("#setPvp").checked === false);
  const hpOff0 = await b.evaluate(() => window.__game.player.hp);
  for (let i = 0; i < 4; i++) {
    await a.evaluate(() => { const g = window.__game; g.player.facing = 0; g.player.attackCd = 0; g.player.stamina.value = g.player.stamina.max; g.attack(); });
    await sleep(700);
  }
  report.noDamageWhenOff = (await b.evaluate(() => window.__game.player.hp)) === hpOff0;
  // A 화면에서 B의 이름표(PvP 꺼짐: ⚔ 없음)와 PvP를 켠 뒤(⚔ 있음)를 비교하는 스크린샷
  await b.evaluate(() => { window.__game.player.pos.set(20, 0, 24.5); });
  await a.evaluate(() => { const g = window.__game; g.player.pos.set(20, 0, 20); g.cam.yaw = 0; g.cam.dist = 7; });
  await sleep(5000);
  await a.screenshot({ path: join(outDir, "pvp-a-sees-b-off.png") });
  await b.evaluate(() => document.querySelector("#setPvp").click());
  await sleep(2500);
  await a.screenshot({ path: join(outDir, "pvp-a-sees-b-on.png") });
  await b.screenshot({ path: join(outDir, "pvp-b-view.png") });
} finally {
  console.log(JSON.stringify(report), "errors:", errors.length ? errors : "none");
  await browser.close(); server.kill();
}
