// 사용법: npm run build && node scripts/codex-check.mjs <출력폴더> — 몬스터 도감 창(B)과 3단계 피해 +5%를 확인한다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2] || "codex"; mkdirSync(out, { recursive: true });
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
  await page.waitForTimeout(1200);
  await page.evaluate(() => { const g = window.__game; const e = g.spawn("ashCrawler", 5, 140); g.kill(e); });
  await page.waitForTimeout(2300);
  { const t = await page.evaluate(() => document.getElementById("toast").textContent); ok(/B 키로 몬스터 도감/.test(t), `첫 처치 안내 토스트: ${t}`); }
  await page.keyboard.press("KeyB"); await page.waitForTimeout(300);
  let m = await page.evaluate(() => ({ open: document.getElementById("codexPanel").classList.contains("open"), cards: document.querySelectorAll("#codexPanel .cx").length, heads: document.querySelectorAll("#codexPanel .cx-h").length, seen: document.querySelector("#codexPanel .cx-n")?.textContent }));
  ok(m.open && m.cards === 29 && m.heads >= 3, `B로 도감이 열리고 몬스터 29종이 보임 (${m.cards}, ${m.seen})`);
  await page.keyboard.press("KeyB");
  // 처치 수를 심어서 단계별 표시 확인
  await page.evaluate(() => { const g = window.__game; g.player.titles = { ...g.player.titles, kills: { ...g.player.titles.kills, ashCrawler: 50, ashSpitter: 12, ashCharger: 1, cinderWarden: 3 } }; });
  await page.keyboard.press("KeyB"); await page.waitForTimeout(300);
  m = await page.evaluate(() => [...document.querySelectorAll("#codexPanel .cx")].slice(0, 5).map((e) => e.className + "|" + e.textContent.slice(0, 60)));
  console.log(m.join("\n"));
  ok(m[0].startsWith("cx t3") && m[1].startsWith("cx t2") && m[2].startsWith("cx t1") && m[3].startsWith("cx t3") === false, "처치 50/12/1마리 → 3/2/1단계로 표시");
  await page.screenshot({ path: join(out, "codex.png") });
  // 열어 둔 채로 처치하면 바로 갱신
  const before = await page.evaluate(() => document.querySelectorAll("#codexPanel .cx.t1, #codexPanel .cx.t2, #codexPanel .cx.t3").length);
  await page.evaluate(() => { const g = window.__game; const e = g.spawn("ashSpitter", 5, 140); g.kill(e); });
  await page.waitForTimeout(300);
  const t2 = await page.evaluate(() => [...document.querySelectorAll("#codexPanel .cx")].find((e) => e.textContent.includes("재 토하는 것")).textContent);
  ok(t2.includes("처치 13"), `열어 둔 도감이 처치 직후 갱신됨 (${t2.slice(-25)})`);
  ok(t2.includes("드롭 "), "2단계에서 드롭 확률도 보임");
  await page.keyboard.press("KeyB");
  // 피해 +5%: 처치 수 49 vs 50
  const dmg = async (kills) => page.evaluate((k) => { const g = window.__game; g.player.titles = { ...g.player.titles, kills: { ...g.player.titles.kills, ashCrawler: k } }; const e = g.spawn("ashCrawler", 5, 140); e.hp = 100000; g.hit(e, 100, false, false, false); const d = 100000 - e.hp; e.hp = 0; return d; }, kills);
  const a = await dmg(49), b = await dmg(50);
  ok(a === 100 && b === 105, `처치 49 → 피해 ${a}, 처치 50 → 피해 ${b} (+5%)`);
  // 지역 완성 보너스: 첫 지역(잿빛 초원)의 몬스터를 전부 50마리로 채운다
  await page.evaluate(() => { const g = window.__game; const k = { ...g.player.titles.kills }; for (const e of document.querySelectorAll("#codexPanel .cx-h")) {} g.player.titles = { ...g.player.titles, kills: Object.fromEntries(Object.keys(k).concat(["ashCrawler", "ashSpitter", "ashCharger"]).map((id) => [id, 50])) }; });
  await page.keyboard.press("KeyB"); await page.waitForTimeout(300);
  const bonus = await page.evaluate(() => document.querySelector("#codexPanel .cx-bonus")?.textContent);
  ok(/지역 완성 [1-9]\/\d+ · 골드 \+[2-9]/.test(bonus || ""), `지역 완성 보너스 표시: ${bonus}`);
  await page.screenshot({ path: join(out, "codex-bonus.png") });
  // 지역 완성 순간 토스트
  await page.keyboard.press("KeyB");
  await page.evaluate(() => { const g = window.__game; g.player.titles = { ...g.player.titles, kills: { ashSpitter: 50, ashCharger: 50, ashCrawler: 49 } }; const e = g.spawn("ashCrawler", 5, 140); g.kill(e); });
  await page.waitForTimeout(2300);
  const seen2 = await page.evaluate(() => window.__toasts?.join("|") ?? "");
  const t3 = await page.evaluate(() => document.getElementById("toast").textContent);
  ok(/지역 도감 완성/.test(t3), `지역 완성 토스트: ${t3}`);
  console.log("console errors:", errors.length ? errors.slice(0, 3) : "none");
  if (errors.length) fail++;
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
process.exitCode = fail ? 1 : 0;
