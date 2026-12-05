// 사용법: npm run build && node scripts/ambience-check.mjs <출력폴더> — 지역 배경음(절차적 노이즈)이 지역·조수에 따라 바뀌는지 확인한다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2] || "title"; mkdirSync(out, { recursive: true });
const root = "/opt/pw-browsers";
const exe = existsSync(root) ? readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse().map((d) => join(root, d, "chrome-linux64", "chrome")).find(existsSync) : undefined;
const server = spawn("npx", ["vite", "preview", "--port", "4178", "--strictPort"], { stdio: "ignore", detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: exe, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = []; let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "FAIL ") + m); if (!c) fail++; };
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto("http://localhost:4178/?demo"); await page.waitForTimeout(1500);
  await page.click('.class-card[data-id="vanguard"]', { force: true });
  await page.waitForTimeout(800);
  await page.mouse.click(640, 360); await page.keyboard.press("KeyJ"); // 효과음이 나야 오디오 컨텍스트가 생긴다
  await page.waitForTimeout(1500);
  const at = async (x, z, tide) => {
    await page.evaluate(([x, z, tide]) => { window.__tideNow = tide; window.__game.player.pos.set(x, 0, z); }, [x, z, tide]);
    await page.waitForTimeout(6000);
    return page.evaluate(() => window.__game.ambient());
  };
  const plains = await at(0, 0, 0);
  ok(plains && plains.gain > 0.02, `재의 평원 배경음 켜짐 ${JSON.stringify(plains && { c: Math.round(plains.cutoff), g: +plains.gain.toFixed(3) })}`);
  const ebb = await at(170, -300, 55);
  const flood = await at(170, -300, 235);
  ok(ebb && flood && flood.gain > ebb.gain, `해안: 밀물 파도 소리가 썰물보다 큼 (${ebb && ebb.gain.toFixed(3)} → ${flood && flood.gain.toFixed(3)})`);
  ok(flood.cutoff > plains.cutoff, `지역이 바뀌면 필터도 바뀜 (${Math.round(plains.cutoff)} → ${Math.round(flood.cutoff)})`);
  // 썰물→밀물로 바뀌는 순간 알림
  await page.evaluate(() => { window.__tideNow = 55; }); await page.waitForTimeout(800);
  await page.evaluate(() => { window.__tideNow = 235; }); await page.waitForTimeout(500);
  const tt = await page.evaluate(() => document.getElementById("toast").textContent);
  await page.screenshot({ path: join(out, "tide-turn.png") });
  ok(tt.includes("밀물이 들어온다"), `밀물 전환 알림: "${tt}"`);
  // 설정의 배경음 슬라이더 0 → 완전히 꺼짐
  await page.evaluate(() => { const el = document.getElementById("setAmb"); el.value = "0"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.waitForTimeout(300);
  await page.click("#setBtn"); await page.waitForTimeout(400);
  await page.screenshot({ path: join(out, "settings-ambient.png") });
  const off = await page.evaluate(() => window.__game.ambient());
  ok(off.vol === 0, `배경음 슬라이더 0 → 배율 ${off.vol}`);
  console.log("console errors:", errors.length ? errors.slice(0, 3) : "none");
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
process.exit(fail ? 1 : 0);
