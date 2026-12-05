import { $ } from "./core";
import * as THREE from "three";
import { cam, keys, renderer } from "./core";
import { castSkill, releaseCharge, startCharge, toggleLockOn, tryAttack, tryDodge, drinkPotion, playEmote } from "./player";
import { emoteFromKey } from "../logic/emotes";
import { interact } from "./sanctuary";
import { dialogOpen, dialogPrimary, closeDialog, openTravel } from "./dialog";
import { toggleCharPanel, toggleInvPanel, toggleCodexPanel } from "./panels";
import { settings } from "./settings";

const selecting = () => $("classSelect").classList.contains("open") || dialogOpen() || !!document.getElementById("acctModal")?.classList.contains("open") || !!document.getElementById("setModal")?.classList.contains("open");
addEventListener("keydown", (e) => {
  if ((e.target as HTMLElement | null)?.tagName === "INPUT") return; // 로그인 창에 글자를 칠 때는 게임 키를 무시
  if (dialogOpen()) {
    if (["KeyF", "Enter", "Space"].includes(e.code)) { e.preventDefault(); dialogPrimary(); }
    if (e.code === "Escape") closeDialog();
    return;
  }
  if (e.repeat || selecting()) return;
  keys.add(e.code);
  const slot = ["Digit1", "Digit2", "Digit3", "Digit4"].indexOf(e.code);
  if (slot >= 0) castSkill(slot);
  if (e.code === "KeyJ") tryAttack();
  if (e.code === "KeyK") startCharge();
  if (e.code === "Space") { e.preventDefault(); tryDodge(); }
  if (e.code === "Tab") { e.preventDefault(); toggleLockOn(); }
  if (e.code === "KeyH") drinkPotion();
  if (e.code === "KeyC") toggleCharPanel();
  if (e.code === "KeyI") toggleInvPanel();
  if (e.code === "KeyB") toggleCodexPanel();
  if (e.code === "KeyF" || e.code === "KeyR") interact();
  if (e.code === "KeyT") openTravel();
  { const em = emoteFromKey(e.code); if (em && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) playEmote(em.id); }
});
addEventListener("keyup", (e) => {
  keys.delete(e.code);
  if (e.code === "KeyK") releaseCharge();
});
export const canvas = renderer.domElement;
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
export let dragging = false;
canvas.addEventListener("mousedown", (e) => {
  if (selecting()) return;
  if (e.button === 0) tryAttack();
  if (e.button === 2) startCharge();
  if (e.button === 1) { dragging = true; e.preventDefault(); }
});
addEventListener("mouseup", (e) => {
  if (e.button === 2) releaseCharge();
  if (e.button === 1) dragging = false;
});
addEventListener("mousemove", (e) => {
  if (dragging) { cam.yaw -= e.movementX * 0.006 * settings.cameraSens; cam.target = null; }
});
canvas.addEventListener("wheel", (e) => {
  cam.dist = THREE.MathUtils.clamp(cam.dist + e.deltaY * 0.01, 9, 24);
  cam.height = cam.dist * 0.68;
});
