// 사용법: npm run build && node scripts/combat-hud-check.mjs <출력폴더> — 폰 화면에서 보스 바·균열 바·토스트·상호작용 안내가 화면 안에 들어가는지 확인한다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2] || "chud"; mkdirSync(out, { recursive: true });
const root = "/opt/pw-browsers";
const exe = readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync);
const server = spawn("npx", ["vite", "preview", "--port", "4180", "--strictPort"], { stdio: "ignore", detached: true });
await new Promise((r) => setTimeout(r, 2500));
const b = await chromium.launch({ executablePath: exe, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let fail = 0; const errors = [];
const ok = (c, m) => { console.log((c ? "OK  " : "FAIL ") + m); if (!c) fail++; };
try {
  for (const [n, w, h] of [["portrait", 390, 844], ["landscape", 844, 390]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }); const pg = await c.newPage();
    pg.on("pageerror", (e) => errors.push(String(e)));
    await pg.goto("http://localhost:4180/?demo&touch"); await pg.waitForTimeout(3000);
    await pg.evaluate(() => document.querySelector("#classSelect .class-card")?.click()); await pg.waitForTimeout(2000);
    await pg.evaluate(() => { setInterval(() => {
      const $ = (id) => document.getElementById(id);
      $("bossBar").style.display = "block"; $("bossName").textContent = "서리 성주 · 겨울의 문지기"; $("bossFill").style.width = "70%"; $("bossPoise").style.width = "40%";
      let r = $("riftBar"); if (!r) { r = document.createElement("div"); r.id = "riftBar"; $("toast").parentElement.appendChild(r); } r.style.display = "flex"; r.innerHTML = "<span id=\"riftTxt\">주간 재의 균열 3단계 · 방 2/4 · 남은 적 12 · 남은 02:41 · 열기 2</span><button id=\"riftQuit\">포기</button>";
      $("toast").textContent = "도감 완성: 재 토하는 것 (피해 +5%)"; $("toast").classList.add("show");
      $("prompt").style.display = "block"; $("prompt").textContent = "[E] 상인과 이야기하기";
      $("questLog").style.display = "block"; $("questLog").innerHTML = '<div class="qh">의뢰</div><div class="q"><div class="qn">재의 길목</div><div class="qo">· 재먹이 0/6</div></div>';
    }, 16); });
    await pg.waitForTimeout(400);
    const rects = await pg.evaluate(() => Object.fromEntries(["bossBar", "riftBar", "toast", "prompt", "questLog"].map((id) => { const r = (document.getElementById(id) || document.body).getBoundingClientRect(); return [id, { l: r.left, r: r.right, t: r.top, b: r.bottom }]; })));
    for (const [id, r] of Object.entries(rects)) ok(r.l >= -1 && r.r <= w + 1, `${n} #${id} 가로가 화면 안 (${Math.round(r.l)}~${Math.round(r.r)} / ${w})`);
    const ov = (a, c2) => a.l < c2.r && c2.l < a.r && a.t < c2.b && c2.t < a.b;
    for (const [a, c2] of [["bossBar", "riftBar"], ["riftBar", "questLog"], ["bossBar", "questLog"]]) ok(!ov(rects[a], rects[c2]), `${n} #${a}와 #${c2} 안 겹침`);
    await pg.screenshot({ path: join(out, `${n}.png`) }); await c.close();
  }
  console.log("console errors:", errors.length ? errors.slice(0, 3) : "none"); if (errors.length) fail++;
} finally { await b.close(); try { process.kill(-server.pid); } catch {} }
process.exitCode = fail ? 1 : 0;
