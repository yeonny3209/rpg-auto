import ending from "../../data/ending.json";
import { player } from "./core";

/** 엔딩 화면: 마지막 메인 퀘스트 보고 직후 한 번 띄우는 전체 화면 오버레이. 문구는 data/ending.json. */
export function showEnding() {
  if (document.getElementById("ending")) return;
  const el = document.createElement("div");
  el.id = "ending";
  el.style.cssText = "position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:40px;background:radial-gradient(ellipse at 50% 60%,#3a1b12 0%,#120a0c 70%);color:#f1e3cf;text-align:center;opacity:0;transition:opacity 1.6s ease;font-family:inherit";
  const lines = ending.lines.map((l, i) => `<p style="margin:0;max-width:640px;line-height:1.75;font-size:17px;opacity:0;transition:opacity 1.4s ease ${1.2 + i * 1.3}s" data-l>${l}</p>`).join("");
  el.innerHTML = `<h1 style="margin:0 0 6px;font-size:34px;letter-spacing:.35em;color:#ffb04a;text-shadow:0 0 18px #ff7a2a">${ending.title}</h1>${lines}<p style="margin:8px 0 0;font-size:13px;opacity:0;color:#c9b79e;transition:opacity 1.4s ease ${1.2 + ending.lines.length * 1.3}s" data-l>Lv ${player.lv.level}${player.ng ? ` · ${player.ng}회차` : ""} · ${ending.outro}</p><button id="endingClose" style="margin-top:16px;padding:10px 28px;font-size:15px;background:#3b2216;color:#ffd9a0;border:1px solid #a8542e;border-radius:6px;cursor:pointer;opacity:0;transition:opacity 1.4s ease ${2 + ending.lines.length * 1.3}s" data-l>계속하기</button>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => requestAnimationFrame(() => { el.style.opacity = "1"; el.querySelectorAll<HTMLElement>("[data-l]").forEach((n) => (n.style.opacity = "1")); }));
  el.querySelector("#endingClose")!.addEventListener("click", () => { el.style.opacity = "0"; setTimeout(() => el.remove(), 1600); });
}
