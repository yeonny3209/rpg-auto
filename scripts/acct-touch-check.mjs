// 사용법: npm run build && node scripts/acct-touch-check.mjs <출력폴더>
// 폰 가로(667x375, 터치)에서 계정 창이 화면 안에 들어오고 입력칸 16px 이상, 버튼 44px 이상인지 확인한다.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
const out = process.argv[2] || "acct-touch"; mkdirSync(out, { recursive: true });
function findChrome() { const root = "/opt/pw-browsers"; if (!existsSync(root)) return undefined; for (const d of readdirSync(root).filter((n) => n.startsWith("chromium-")).sort().reverse()) { const p = join(root, d, "chrome-linux64", "chrome"); if (existsSync(p)) return p; } }
const port = 4178;
const server = spawn("npx", ["vite", "preview", "--port", String(port), "--strictPort"], { stdio: "ignore", detached: true });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: findChrome(), args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let bad = false;
try {
  for (const [w, h, tag] of [[667, 375, "landscape"], [390, 844, "portrait"]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.goto(`http://localhost:${port}/?demo&touch`);
    await page.waitForTimeout(3500);
    await page.evaluate(() => { const b = document.getElementById("acct"); if (b) { b.style.display = "block"; b.click(); const m = document.getElementById("acctModal"); if (!m.classList.contains("open")) b.click(); } });
    await page.waitForTimeout(2500);
    const r = await page.evaluate(() => {
      const box = document.querySelector("#acctModal .am-box"); if (!box) return null;
      const b = box.getBoundingClientRect(), fs = parseFloat(getComputedStyle(box.querySelector("input")).fontSize);
      const bh = Math.min(...[...box.querySelectorAll("button")].map((x) => x.getBoundingClientRect().height));
      return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, vw: innerWidth, vh: innerHeight, scrollable: box.scrollHeight > box.clientHeight, fs, bh };
    });
    console.log(tag, JSON.stringify(r));
    await page.screenshot({ path: join(out, `acct-${tag}.png`) });
    if (!r || r.left < 0 || r.right > r.vw || r.fs < 16 || r.bh < 44 || (r.bottom > r.vh + 1 && !r.scrollable)) bad = true;
    await ctx.close();
  }
} finally { await browser.close(); try { process.kill(-server.pid); } catch {} }
console.log(bad ? "문제 있음" : "OK");
