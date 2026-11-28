// 사용법: npm run build && node scripts/touch-check.mjs <출력폴더>
// 태블릿 크기(1024x768, 터치)로 ?demo&touch 를 열어 조이스틱·버튼·카메라 드래그가 동작하는지 확인한다.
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
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`http://localhost:${port}/?demo&touch`);
  await page.waitForTimeout(3500);
  await page.evaluate(() => { const c = document.getElementById("classSelect"); if (c?.classList.contains("open")) document.querySelector("#classSelect [data-cls], #classSelect .card, #classSelect button")?.click(); });
  await page.waitForTimeout(1200);
  const info = await page.evaluate(() => ({ touchClass: document.body.classList.contains("touch"), stick: !!document.getElementById("tStick"), atk: !!document.getElementById("tAtk") }));
  const box = await page.locator("#tStick").boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const before = await page.evaluate(() => ({ x: window.__game.player.pos.x, z: window.__game.player.pos.z }));
  // CDP 터치로 조이스틱을 위로 밀고 있는다
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: cx, y: cy, id: 1 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: cx, y: cy - 50, id: 1 }] });
  await page.waitForTimeout(1500);
  const held = await page.evaluate(() => ({ x: window.__game.player.pos.x, z: window.__game.player.pos.z }));
  await page.screenshot({ path: join(outDir, "touch-ui.png") });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(300);
  // 공격 버튼: 누르면 플레이어가 공격 상태로(쿨다운/스태미나 변화)
  const st0 = await page.evaluate(() => window.__game.player.stamina.value);
  const ab = await page.locator("#tDodge").boundingBox();
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: ab.x + ab.width / 2, y: ab.y + ab.height / 2, id: 2 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(150);
  const st1 = await page.evaluate(() => window.__game.player.stamina.value);
  const moved = Math.hypot(held.x - before.x, held.z - before.z);
  console.log("touch:", JSON.stringify({ info, moved: +moved.toFixed(2), dodgeSpent: +(st0 - st1).toFixed(1) }));
  console.log("console errors:", errors.length ? errors.slice(0, 5) : "none");
} finally {
  await browser.close();
  try { process.kill(-server.pid); } catch { /* 이미 종료 */ }
}
