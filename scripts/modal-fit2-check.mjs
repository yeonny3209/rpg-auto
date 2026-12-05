// 사용법: npm run build && node scripts/modal-fit2-check.mjs <출력폴더>
// 가로 폰(844x390)·세로 폰(390x844)에서 대화창(상인·대장장이·게시판·균열지기)·가방·캐릭터·설정 창이 화면 안에 들어가는지 확인한다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const outDir = process.argv[2] || "fit2-shots";
mkdirSync(outDir, { recursive: true });
function findChrome() {
  const root = "/opt/pw-browsers"; if (!existsSync(root)) return undefined;
  for (const d of readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse()) { const p = join(root, d, "chrome-linux64", "chrome"); if (existsSync(p)) return p; }
}
const port = 4175;
const server = spawn("npx", ["vite", "preview", "--port", String(port), "--strictPort"], { stdio: "ignore", detached: true });
await new Promise((r) => setTimeout(r, 2500));
const errors = []; let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "FAIL ") + m); if (!c) fail = 1; };
const browser = await chromium.launch({ executablePath: findChrome(), args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const rectOf = (sel) => { const e = document.querySelector(sel); const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, vw: innerWidth, vh: innerHeight, sc: e.scrollHeight > e.clientHeight + 1, ov: getComputedStyle(e).overflowY }; };
function fits(m) { return m.l >= -1 && m.r <= m.vw + 1 && m.t >= -1 && (m.b <= m.vh + 1 || (m.sc && m.ov !== "visible")); }
try {
  for (const [name, w, h] of [["landscape", 844, 390], ["portrait", 390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto(`http://localhost:${port}/?demo&touch`);
    await page.waitForTimeout(3500);
    await page.evaluate(() => document.querySelector("#classSelect [data-cls], #classSelect .card, #classSelect button")?.click());
    await page.waitForTimeout(1200);
    for (const npc of ["merchant", "smith", "captain", "riftkeeper"]) {
      await page.evaluate((n) => window.__game.talk(n), npc); await page.waitForTimeout(300);
      for (const act of [null, "trade", "craft", "board", "rift"]) {
        if (act) { const cov = await page.evaluate((a) => { const b = document.querySelector(`#dialog [data-act="${a}"]`); if (!b) return null; b.scrollIntoView({ block: "nearest" }); const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); const covered = !(e && (e === b || b.contains(e))); b.click(); return covered ? (e?.id || e?.tagName) : ""; }, act); if (cov === null) continue; ok(cov === "", `${name} ${npc}/${act} 버튼이 터치 버튼에 안 가려짐${cov ? " (가린 것: " + cov + ")" : ""}`); await page.waitForTimeout(250); }
        const m = await page.evaluate(rectOf, "#dialog");
        ok(fits(m), `${name} ${npc}${act ? "/" + act : ""} 대화창 (${Math.round(m.l)}~${Math.round(m.r)} x ${Math.round(m.t)}~${Math.round(m.b)} / ${m.vw}x${m.vh})`);
        if (act === "trade" || act === "rift" || (npc === "merchant" && !act)) await page.screenshot({ path: join(outDir, `${name}-${npc}-${act || "main"}.png`) });
      }
      await page.evaluate(() => window.__game.closeDialog());
    }
    for (const [key, id] of [["KeyC", "#charPanel"], ["KeyI", "#invPanel"], ["KeyB", "#codexPanel"]]) {
      await page.keyboard.press(key); await page.waitForTimeout(300);
      const m = await page.evaluate(rectOf, id); ok(fits(m), `${name} ${id} (${Math.round(m.l)}~${Math.round(m.r)} x ${Math.round(m.t)}~${Math.round(m.b)} / ${m.vw}x${m.vh})`);
      await page.screenshot({ path: join(outDir, `${name}-${id.slice(1)}.png`) });
      await page.keyboard.press(key); await page.waitForTimeout(150);
    }
    await page.evaluate(() => document.getElementById("setBtn").click()); await page.waitForTimeout(300);
    { const m = await page.evaluate(rectOf, "#setModal .am-box"); ok(fits(m), `${name} 설정 창 (${Math.round(m.l)}~${Math.round(m.r)} x ${Math.round(m.t)}~${Math.round(m.b)})`); }
    await ctx.close();
  }
  console.log("console errors:", errors.length ? errors.slice(0, 3) : "none");
  process.exitCode = fail;
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
