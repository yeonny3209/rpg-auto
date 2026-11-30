// 사용법: npm run build && node scripts/nova-check.mjs <출력폴더> — 재의 군주의 노바 패턴(전조 고리·전방위 탄)을 찍는다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2] || "nova";
mkdirSync(out, { recursive: true });
const root = "/opt/pw-browsers";
const exe = existsSync(root) ? readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync) : undefined;
const server = spawn("npx", ["vite", "preview", "--port", "4175", "--strictPort"], { stdio: "ignore", detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: exe, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto("http://localhost:4175/");
  await page.waitForTimeout(1500);
  await page.click('.class-card[data-id="vanguard"]');
  await page.waitForTimeout(800);
  const id = process.argv[3] || "ashLord", PAT = process.argv[4] || "nova";
  const info = await page.evaluate(async (id) => {
    const g = window.__game; const b = g.enemies.find((e) => e.id === id);
    g.player.hp = 99999; g.player.maxHp = 99999;
    g.player.pos.set(b.pos.x, 0, b.pos.z - 16); g.cam.dist = 24; g.cam.height = 16; g.cam.yaw = 0;
    return { x: b.pos.x, z: b.pos.z };
  }, id);
  console.log(id, JSON.stringify(info));
  // 노바가 나올 때까지: 패턴 선택을 가로채지 않고, 직전 패턴을 비워 가며 기다린다
  if (PAT === "pools") { // 장판: 전조 시작 뒤 0.7초에 찍는다(경고 디스크가 번지는 중)
    for (let i = 0; i < 500; i++) {
      const n = await page.evaluate(() => { const g = window.__game; g.player.hp = 99999; return g.pools.length; });
      if (n >= 3) { await page.waitForTimeout(250); await page.screenshot({ path: join(out, "pools.png") }); console.log("pools shot", n); break; }
      await page.waitForTimeout(80);
    }
    process.exit(0);
  }
  let shotWind = false, shotFire = false;
  for (let i = 0; i < 400 && !(shotWind && shotFire); i++) {
    const s = await page.evaluate((id) => { const g = window.__game, b = g.enemies.find((e) => e.id === id); g.player.hp = 99999; return { st: b.state, pat: b.boss.pattern, n: g.projectiles?.length ?? -1 }; }, id);
    if (!shotWind && s.st === "windup" && s.pat === "nova") { await page.screenshot({ path: join(out, "nova-windup.png") }); shotWind = true; }
    if (shotWind && !shotFire && s.n >= 8) { await page.screenshot({ path: join(out, "nova-fire.png") }); shotFire = true; }
    await page.waitForTimeout(80);
  }
  console.log({ shotWind, shotFire });
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
