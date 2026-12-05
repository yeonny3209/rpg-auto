// 사용법: npm run build && node scripts/modal-fit-check.mjs <출력폴더>
// 가로로 눕힌 폰 크기(844x390)에서 설정 창이 화면 안에 들어가고 스크롤되는지 확인한다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";

const outDir = process.argv[2] || "touch-shots";
mkdirSync(outDir, { recursive: true });
function findChrome() {
  const root = "/opt/pw-browsers";
  if (!existsSync(root)) return undefined;
  for (const d of readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse()) {
    const p = join(root, d, "chrome-linux64", "chrome");
    if (existsSync(p)) return p;
  }
}
const port = 4174;
const server = spawn("npx", ["vite", "preview", "--port", String(port), "--strictPort"], { stdio: "ignore", detached: true });
await new Promise((r) => setTimeout(r, 2500));
const errors = [];
const browser = await chromium.launch({ executablePath: findChrome(), args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`http://localhost:${port}/?demo&touch`);
  await page.waitForTimeout(3500);
  let fail0 = 0;
  { const m = await page.evaluate(() => { const e = document.getElementById("classSelect"); const cards = e.querySelector(".cards").getBoundingClientRect(); const h = e.querySelector("h1").getBoundingClientRect(); const t = document.getElementById("touchUi"); return { open: e.classList.contains("open"), vw: innerWidth, right: cards.right, left: cards.left, h1top: h.top, scroll: e.scrollHeight > e.clientHeight, ov: getComputedStyle(e).overflowY, touchHidden: !t || getComputedStyle(t).display === "none" }; });
    console.log("classSelect", JSON.stringify(m));
    const good = m.open && m.left >= 0 && m.right <= m.vw && m.h1top >= 0 && (!m.scroll || m.ov !== "visible") && m.touchHidden;
    console.log((good ? "OK  " : "FAIL ") + "직업 선택 화면이 가로 폰에서 가로로 안 넘치고 제목이 보이며, 터치 버튼이 가리지 않음"); if (!good) fail0 = 1; }
  await page.evaluate(() => { const c = document.getElementById("classSelect"); if (c?.classList.contains("open")) document.querySelector("#classSelect [data-cls], #classSelect .card, #classSelect button")?.click(); });
  await page.waitForTimeout(1200);
  const info = await page.evaluate(() => ({ touchClass: document.body.classList.contains("touch"), stick: !!document.getElementById("tStick"), atk: !!document.getElementById("tAtk") }));
  const box = await page.locator("#tStick").boundingBox();
  let fail = 0; const ok = (c, m) => { console.log((c ? "OK  " : "FAIL ") + m); if (!c) fail = 1; };
  await page.waitForTimeout(500);
  await page.evaluate(() => document.getElementById("setBtn").click());
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => { const b = document.querySelector("#setModal .am-box"); const rc = b.getBoundingClientRect(); return { top: rc.top, bottom: rc.bottom, vh: window.innerHeight, scrollable: b.scrollHeight > b.clientHeight }; });
  ok(r.top >= 0 && r.bottom <= r.vh + 1, `설정 창이 화면 안에 들어감 (${Math.round(r.top)}~${Math.round(r.bottom)} / ${r.vh})`);
  ok(r.scrollable, "내용이 길면 창 안에서 스크롤됨");
  await page.evaluate(() => { const b = document.querySelector("#setModal .am-box"); b.scrollTop = b.scrollHeight; });
  const last = await page.evaluate(() => { const rc = document.getElementById("setReset").getBoundingClientRect(); return { b: rc.bottom, vh: window.innerHeight }; });
  ok(last.b <= last.vh + 1, `맨 아래 '기본값' 버튼에 닿을 수 있음 (${Math.round(last.b)} / ${last.vh})`);
  await page.screenshot({ path: join(outDir, "settings-landscape.png") });
  await page.evaluate(() => document.getElementById("setModal").classList.remove("open"));
  for (const [key, id] of [["KeyC", "charPanel"], ["KeyI", "invPanel"]]) {
    await page.keyboard.press(key); await page.waitForTimeout(400);
    const m = await page.evaluate((id) => { const e = document.getElementById(id); const rc = e.getBoundingClientRect(); return { open: e.classList.contains("open"), top: rc.top, bottom: rc.bottom, vh: window.innerHeight, sc: e.scrollHeight > e.clientHeight, ov: getComputedStyle(e).overflowY }; }, id);
    console.log(id, JSON.stringify(m));
    ok(m.open && m.top >= -1 && (m.bottom <= m.vh + 1 || (m.sc && m.ov !== "visible")), `${id}가 낮은 화면에서 안 잘리거나 스크롤됨`);
    await page.screenshot({ path: join(outDir, id + "-landscape.png") });
    await page.keyboard.press(key); await page.waitForTimeout(200);
  }
  console.log("console errors:", errors.length ? errors.slice(0, 3) : "none");
  process.exitCode = fail || fail0;
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
