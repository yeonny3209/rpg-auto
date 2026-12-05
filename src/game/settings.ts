// 설정 창(M7-1): 음량·카메라 감도·그래픽 품질. localStorage에 기기별로 저장(세이브와 별개).
import * as THREE from "three";
import { camera, renderer, scene, SAVE_KEY, saveGame, saveGuard, toast } from "./core";
import prog from "../../data/progression.json";
import { ITEM_CFG } from "../logic/items";
import { encodeSave, decodeSave } from "../logic/saveCode";
import { setMasterVolume, setAmbientVolume } from "./sfx";
import { newPvpRecord, kdText } from "../logic/pvpRecord";
import { DEFAULT_SETTINGS, SENS_RANGE, parseSettings, renderProfile, type Quality, type Settings } from "../logic/settings";

const KEY = "emberlands.settings";
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = (v: string) => { try { localStorage.setItem(KEY, v); } catch { /* 무시 */ } };

export const settings: Settings = parseSettings(read());

export function applySettings() {
  setMasterVolume(settings.volume);
  setAmbientVolume(settings.ambient);
  const p = renderProfile(settings.quality, devicePixelRatio);
  renderer.setPixelRatio(p.pixelRatio);
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = p.shadows;
  renderer.shadowMap.type = p.softShadows ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  camera.updateProjectionMatrix();
  // 그림자 설정이 바뀌면 재질을 다시 컴파일해야 반영된다
  scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined; if (m) for (const x of Array.isArray(m) ? m : [m]) x.needsUpdate = true; });
}

const QUALITY_LABEL: Record<Quality, string> = { low: "낮음 (그림자 끔)", medium: "보통", high: "높음" };

const btn = document.createElement("button");
btn.id = "setBtn"; btn.textContent = "⚙ 설정"; btn.title = "설정 (O)";
document.body.appendChild(btn);

/** 이번 접속의 PvP 전적(저장 안 함). 설정 창을 열 때 표시 */
export const pvpBoard = { rec: newPvpRecord() };
const modal = document.createElement("div");
modal.id = "setModal";
modal.innerHTML = `<div class="am-box">
  <h2>설정</h2>
  <label class="set-row">음량 <span id="setVolV"></span><input id="setVol" type="range" min="0" max="100" step="5"></label>
  <label class="set-row">배경음(바람·파도) <span id="setAmbV"></span><input id="setAmb" type="range" min="0" max="100" step="5"></label>
  <label class="set-row">카메라 감도 <span id="setSensV"></span><input id="setSens" type="range" min="${SENS_RANGE.min * 100}" max="${SENS_RANGE.max * 100}" step="10"></label>
  <label class="set-row">그래픽 품질<select id="setQual">${(["low", "medium", "high"] as Quality[]).map((q) => `<option value="${q}">${QUALITY_LABEL[q]}</option>`).join("")}</select></label>
  <label class="set-row">PvP (접속자끼리 공격)<input id="setPvp" type="checkbox"></label>
  <p class="am-sub" id="setRec"></p>
  <div class="am-row"><button id="setCopy">세이브 코드 복사</button></div>
  <textarea id="setCode" rows="2" placeholder="다른 기기의 세이브 코드를 여기에 붙여넣기" style="width:100%;box-sizing:border-box;margin:6px 0 4px;background:#14110c;color:#e8d9b0;border:1px solid #5a5040;border-radius:5px;padding:6px;font-size:11px"></textarea>
  <div class="am-row"><button id="setLoadCode">코드로 불러오기</button></div>
  <p class="am-sub" id="setCodeMsg"></p>
  <p class="am-sub">PvP를 끄면 나도 다른 사람을 못 때리고 맞지도 않아. 끊기면 품질을 낮춰 봐. 설정은 이 기기에만 저장돼.</p>
  <div class="am-row"><button id="setReset">기본값</button><button id="setClose">닫기</button></div>
</div>`;
document.body.appendChild(modal);

const $m = <T extends HTMLElement>(id: string) => modal.querySelector<T>("#" + id)!;
function sync() {
  $m<HTMLInputElement>("setVol").value = String(Math.round(settings.volume * 100));
  $m("setVolV").textContent = `${Math.round(settings.volume * 100)}%`;
  $m<HTMLInputElement>("setAmb").value = String(Math.round(settings.ambient * 100));
  $m("setAmbV").textContent = `${Math.round(settings.ambient * 100)}%`;
  $m<HTMLInputElement>("setSens").value = String(Math.round(settings.cameraSens * 100));
  $m("setSensV").textContent = `${settings.cameraSens.toFixed(1)}배`;
  $m<HTMLSelectElement>("setQual").value = settings.quality;
  $m<HTMLInputElement>("setPvp").checked = settings.pvp;
  $m("setRec").textContent = `이번 접속 PvP 전적: ${kdText(pvpBoard.rec)}`;
}
function commit() { write(JSON.stringify(settings)); applySettings(); sync(); }

$m<HTMLInputElement>("setVol").addEventListener("input", (e) => { settings.volume = +(e.target as HTMLInputElement).value / 100; commit(); });
$m<HTMLInputElement>("setAmb").addEventListener("input", (e) => { settings.ambient = +(e.target as HTMLInputElement).value / 100; commit(); });
$m<HTMLInputElement>("setSens").addEventListener("input", (e) => { settings.cameraSens = +(e.target as HTMLInputElement).value / 100; commit(); });
$m<HTMLSelectElement>("setQual").addEventListener("change", (e) => { settings.quality = (e.target as HTMLSelectElement).value as Quality; commit(); });
$m<HTMLInputElement>("setPvp").addEventListener("change", (e) => { settings.pvp = (e.target as HTMLInputElement).checked; commit(); });
$m("setCopy").addEventListener("click", async () => {
  saveGame();
  let raw: string | null = null; try { raw = localStorage.getItem(SAVE_KEY); } catch { /* 무시 */ }
  if (!raw) { $m("setCodeMsg").textContent = "저장된 게임이 없어."; return; }
  const code = encodeSave(raw), ta = $m<HTMLTextAreaElement>("setCode");
  ta.value = code;
  try { await navigator.clipboard.writeText(code); $m("setCodeMsg").textContent = "세이브 코드를 복사했어. 메모장 같은 데 보관해 둬."; }
  catch { ta.select(); $m("setCodeMsg").textContent = "복사가 막혀서 위 칸에 띄웠어. 전체 선택해서 직접 복사해."; }
});
let loadArm = false;
$m("setLoadCode").addEventListener("click", () => {
  const r = decodeSave($m<HTMLTextAreaElement>("setCode").value, prog.maxLevel, ITEM_CFG.inventorySize);
  if (!r.ok) { loadArm = false; $m("setLoadCode").textContent = "코드로 불러오기"; $m("setCodeMsg").textContent = r.error; return; }
  if (!loadArm) { loadArm = true; $m("setLoadCode").textContent = `정말 덮어쓸까? (Lv ${r.level}) 한 번 더`; $m("setCodeMsg").textContent = "지금 진행 중인 저장은 사라져."; return; }
  saveGuard.locked = true;
  try { localStorage.setItem(SAVE_KEY, r.raw); } catch { saveGuard.locked = false; $m("setCodeMsg").textContent = "저장 공간에 쓸 수 없어."; return; }
  toast("세이브를 불러왔어. 다시 시작할게"); setTimeout(() => location.reload(), 600);
});
$m("setReset").addEventListener("click", () => { Object.assign(settings, DEFAULT_SETTINGS); commit(); });
export function toggleSettings(open?: boolean) { modal.classList.toggle("open", open ?? !modal.classList.contains("open")); if (modal.classList.contains("open")) sync(); }
$m("setClose").addEventListener("click", () => toggleSettings(false));
modal.addEventListener("mousedown", (e) => { if (e.target === modal) toggleSettings(false); });
btn.addEventListener("click", () => toggleSettings());
addEventListener("keydown", (e) => {
  if ((e.target as HTMLElement | null)?.tagName === "INPUT" || (e.target as HTMLElement | null)?.tagName === "SELECT") return;
  if (e.code === "KeyO") toggleSettings();
  else if (e.code === "Escape" && modal.classList.contains("open")) toggleSettings(false);
});
addEventListener("resize", () => applySettings());

applySettings();
