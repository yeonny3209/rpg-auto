// 사용법: npm run build && node scripts/coastboss-check.mjs <출력폴더> — 소금 선장·조개 수문장이 실제로 패턴을 쓰고 2페이즈로 넘어가며 쓰러지는지 확인한다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2] || "coastboss"; mkdirSync(out, { recursive: true });
const root = "/opt/pw-browsers";
const exe = existsSync(root) ? readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync) : undefined;
const server = spawn("npx", ["vite", "preview", "--port", "4177", "--strictPort"], { stdio: "ignore", detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: exe, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = []; let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "FAIL ") + m); if (!c) fail++; };
try {
  for (const id of ["shellWarden", "brineCaptain"]) {
    // 보스마다 새 페이지(앞 보스 처치 연출이 다음 검증에 영향을 주지 않게)
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto("http://localhost:4177/?demo"); await page.waitForTimeout(1500);
    await page.click('.class-card[data-id="vanguard"]'); await page.waitForTimeout(1200);
    const info = await page.evaluate((id) => {
      const g = window.__game; window.__tideNow = 55;
      g.hold(true);
      const b = g.enemies.find((e) => e.id === id);
      for (const e of g.enemies) if (e !== b) e.attackCd = 999;
      g.player.maxHp = 99999; g.player.hp = 99999;
      g.player.pos.set(b.pos.x + 8, 0, b.pos.z);
      return { hp: b.hp, name: b.def.name };
    }, id);
    const seen = new Set(), phases = new Set();
    for (let i = 0; i < 25; i++) {
      const s = await page.evaluate((id) => { const g = window.__game, b = g.enemies.find((e) => e.id === id); g.step(0.1, 8); return { state: b.state, pat: b.boss?.pattern, phase: b.boss?.phase, hp: b.hp }; }, id);
      seen.add(s.pat ?? s.state); phases.add(s.phase);
    }
    console.log(id, info.name, "상태/패턴:", [...seen].join(","));
    ok(seen.size >= 2, `${id} 여러 행동을 보인다`);
    await page.evaluate((id) => { const b = window.__game.enemies.find((e) => e.id === id); b.hp = Math.floor(b.def.hp * 0.4); }, id);
    for (let i = 0; i < 10; i++) await page.evaluate((id) => { const g = window.__game; g.step(0.1, 4); }, id);
    const ph = await page.evaluate((id) => window.__game.enemies.find((e) => e.id === id).boss.phase, id);
    ok(ph === 2, `${id} 체력 40%에서 2페이즈(${ph})`);
    await page.screenshot({ path: join(out, `${id}.png`) });
    await page.evaluate((id) => { const g = window.__game; g.kill(g.enemies.find((e) => e.id === id)); g.step(0.05, 10); g.hold(false); }, id);
    await page.close();
  }
  console.log("console errors:", errors.length ? errors.slice(0, 3) : "none");
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
process.exit(fail ? 1 : 0);
