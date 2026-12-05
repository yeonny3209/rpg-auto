// 터치 조작(M7-3): 태블릿·폰용 가상 조이스틱 + 버튼. 터치 기기이거나 ?touch가 있을 때만 켜진다.
import { cam, keys, $, toast } from "./core";
import { castSkill, drinkPotion, releaseCharge, startCharge, tryAttack, tryDodge, playEmote } from "./player";
import { interact } from "./sanctuary";
import { dialogOpen, openTravel } from "./dialog";
import { toggleCharPanel, toggleInvPanel, toggleCodexPanel } from "./panels";
import { canvas } from "./input";
import { clampStick, stickKeys, wantsTouchUi, type MoveKey } from "../logic/touch";
import { EMOTES } from "../logic/emotes";

if (wantsTouchUi(matchMedia("(pointer: coarse)").matches, location.search)) {
  document.body.classList.add("touch");
  const R = 56; // 조이스틱 반경(px)
  const root = document.createElement("div");
  root.id = "touchUi";
  root.innerHTML = `
    <div id="tStick"><div id="tKnob"></div></div>
    <div id="tBtns">
      <button id="tHeavy" data-k="heavy">강공격</button>
      <button id="tDodge" data-k="dodge">구르기</button>
      <button id="tAtk" data-k="atk">공격</button>
      <button id="tPot" data-k="pot">물약</button>
      <button id="tAct" data-k="act">상호작용</button>
    </div>
    <div id="tMenu"><button data-k="inv">가방</button><button data-k="char">능력</button><button data-k="travel">이동</button><button data-k="codex">도감</button><button data-k="emote">이모트</button></div>`;
  document.body.appendChild(root);

  const stick = root.querySelector<HTMLElement>("#tStick")!, knob = root.querySelector<HTMLElement>("#tKnob")!;
  let stickId = -1, held: MoveKey[] = [];
  const setKeys = (next: MoveKey[]) => {
    for (const k of held) if (!next.includes(k)) keys.delete(k);
    for (const k of next) keys.add(k);
    held = next;
  };
  const moveStick = (e: PointerEvent) => {
    const b = stick.getBoundingClientRect();
    const dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2);
    const c = clampStick(dx, dy, R);
    knob.style.transform = `translate(${c.x}px, ${c.y}px)`;
    setKeys(dialogOpen() ? [] : stickKeys(dx, dy, R));
  };
  stick.addEventListener("pointerdown", (e) => { stickId = e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e); e.preventDefault(); });
  stick.addEventListener("pointermove", (e) => { if (e.pointerId === stickId) moveStick(e); });
  const endStick = (e: PointerEvent) => { if (e.pointerId !== stickId) return; stickId = -1; knob.style.transform = ""; setKeys([]); };
  stick.addEventListener("pointerup", endStick); stick.addEventListener("pointercancel", endStick);

  let emoteIdx = 0; // 이모트 버튼: 누를 때마다 다음 동작
  // 버튼: 누르는 즉시 동작(강공격은 누르고 있는 동안 모으기)
  root.querySelectorAll<HTMLButtonElement>("button[data-k]").forEach((b) => {
    const k = b.dataset.k!;
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault(); b.classList.add("down");
      if (dialogOpen() && k !== "act") return;
      if (k === "atk") tryAttack(); else if (k === "dodge") tryDodge(); else if (k === "heavy") startCharge();
      else if (k === "pot") drinkPotion(); else if (k === "act") interact();
      else if (k === "inv") toggleInvPanel(); else if (k === "char") toggleCharPanel(); else if (k === "travel") openTravel(); else if (k === "codex") toggleCodexPanel();
      else if (k === "emote") { const em = EMOTES[emoteIdx++ % EMOTES.length]; playEmote(em.id); toast(em.name); }
    });
    const up = () => { b.classList.remove("down"); if (k === "heavy") releaseCharge(); };
    b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up); b.addEventListener("pointerleave", up);
  });

  // 스킬바: 터치로 바로 시전
  $("skillbar").addEventListener("pointerdown", (e) => {
    const el = (e.target as HTMLElement).closest(".skill");
    if (!el || dialogOpen()) return;
    const i = [...$("skillbar").querySelectorAll(".skill")].indexOf(el);
    if (i >= 0) { e.preventDefault(); castSkill(i); }
  });

  // 화면을 끌어서 카메라 회전(조이스틱·버튼 밖의 터치), 두 손가락 핀치로 줌
  let camId = -1, lastX = 0;
  const fingers = new Map<number, { x: number; y: number }>();
  let pinch = 0;
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size >= 2) { const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); camId = -1; return; }
    camId = e.pointerId; lastX = e.clientX;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size >= 2) {
      const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0) { cam.dist = Math.min(24, Math.max(9, cam.dist - (d - pinch) * 0.05)); cam.height = cam.dist * 0.68; }
      pinch = d; return;
    }
    if (e.pointerId !== camId) return;
    cam.yaw -= (e.clientX - lastX) * 0.008; cam.target = null; lastX = e.clientX;
  });
  const endCam = (e: PointerEvent) => { fingers.delete(e.pointerId); pinch = 0; if (e.pointerId === camId) camId = -1; };
  canvas.addEventListener("pointerup", endCam); canvas.addEventListener("pointercancel", endCam);
}
