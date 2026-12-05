import * as THREE from "three";
import { heightAt } from "../logic/terrain";
import { regionAt, regionById } from "../logic/regions";
import { bagAdd, MATS } from "../logic/bag";
import { tideAt, TIDE, treasureSpots, treasureReward, treasureKey, fmtLeft, waterRise, tideRegion, type TideState } from "../logic/tide";
import { $, floater, player, scene, toast } from "./core";
import { sfx } from "./sfx";
import { minimapDots } from "./hud";
import { titleTreasure, reportQuest } from "./questflow";

/** 밀물/썰물: 해안 두 지역의 물 면이 오르내리고, 썰물에는 드러난 보물 조개를 줍는다. 시각은 UTC 초라 협동 접속자 모두 같다. */
export const nowSec = () => (window as any).__tideNow ?? Date.now() / 1000; // 검증용으로 시각을 덮어쓸 수 있다
export const tideNow = (): TideState => tideAt(nowSec());

const waterMat = new THREE.MeshStandardMaterial({ color: "#2f8fa8", emissive: "#12586a", emissiveIntensity: 0.5, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.4, depthWrite: false });
const waters = new Map<string, THREE.Mesh>();
for (const id of TIDE.regions) {
  const rg = regionById(id), m = new THREE.Mesh(new THREE.CircleGeometry(rg.r - 2, 40), waterMat);
  m.rotation.x = -Math.PI / 2; m.position.set(rg.x, 0, rg.z); m.renderOrder = 2; scene.add(m); waters.set(id, m);
}

interface Chest { key: string; region: string; i: number; mesh: THREE.Group }
const chests: Chest[] = [];
const collected = new Set<string>();
let shownCycle = -1, shownPhase = "";
const chestGeo = new THREE.SphereGeometry(0.34, 8, 6).scale(1, 0.55, 0.85), glowGeo = new THREE.OctahedronGeometry(0.16, 0);
const chestMat = new THREE.MeshStandardMaterial({ color: "#efe3d0", roughness: 0.4 }), gemMat = new THREE.MeshStandardMaterial({ color: "#ffe28a", emissive: "#ffb830", emissiveIntensity: 2 });

function clearChests() { for (const c of chests) scene.remove(c.mesh); chests.length = 0; }
function spawnChests(cycle: number) {
  clearChests();
  for (const id of TIDE.regions) for (const s of treasureSpots(cycle, id)) {
    const key = treasureKey(cycle, id, s.i);
    if (collected.has(key)) continue;
    const g = new THREE.Group();
    g.add(new THREE.Mesh(chestGeo, chestMat));
    const gem = new THREE.Mesh(glowGeo, gemMat); gem.position.y = 0.55; g.add(gem);
    g.position.set(s.x, heightAt(s.x, s.z) + 0.2, s.z); scene.add(g);
    chests.push({ key, region: id, i: s.i, mesh: g });
  }
}

export function updateTide(t: number) {
  const st = tideNow(), rg = regionAt(player.pos.x, player.pos.z);
  for (const [id, m] of waters) { const r = regionById(id); m.position.y = Math.min(heightAt(r.x, r.z), 0) - 0.2 + waterRise(st.level); }
  // 썰물이 시작되면(또는 주기가 바뀌면) 보물을 새로 깐다. 밀물에는 물에 잠겨 사라진다.
  if (st.phase === "ebb") { if (shownCycle !== st.cycle || shownPhase !== "ebb") { spawnChests(st.cycle); shownCycle = st.cycle; } }
  else if (shownPhase !== "flood") clearChests();
  if (shownPhase && shownPhase !== st.phase && tideRegion(rg.id)) { sfx.tideTurn(st.phase === "flood"); toast(st.phase === "flood" ? "밀물이 들어온다…" : "물이 빠진다. 보물이 드러난다"); }
  shownPhase = st.phase;
  for (const c of chests) { c.mesh.rotation.y = t * 0.8; c.mesh.children[1].position.y = 0.55 + Math.sin(t * 3 + c.i) * 0.06; }
  for (let i = chests.length - 1; i >= 0; i--) {
    const c = chests[i], dx = c.mesh.position.x - player.pos.x, dz = c.mesh.position.z - player.pos.z;
    if (dx * dx + dz * dz > TIDE.treasurePickR ** 2) continue;
    const r = treasureReward(c.region, Math.random);
    player.gold += r.gold;
    let txt = `◆ +${r.gold}`;
    if (r.mat) { const res = bagAdd(player.bag, r.mat as any, 1); player.bag = res.bag; if (res.added) txt += `  ${(MATS as any)[r.mat].name} ×1`; }
    floater(c.mesh.position.clone().setY(c.mesh.position.y + 1.4), txt, "exp"); sfx.pickup();
    titleTreasure(); reportQuest("treasure", "*");
    collected.add(c.key); scene.remove(c.mesh); chests.splice(i, 1);
  }
  const tag = $("tideTag");
  if (!(TIDE.regions as string[]).includes(rg.id)) { tag.style.opacity = "0"; return; }
  const left = chests.filter((c) => c.region === rg.id).length;
  tag.style.opacity = "1";
  tag.textContent = st.phase === "ebb" ? `썰물 · 보물 조개 ${left}개 · 남은 ${fmtLeft(st.left)}` : `밀물 · 이동 -${Math.round((1 - TIDE.floodMove) * 100)}% · 물가 적 +${Math.round((TIDE.floodAtk - 1) * 100)}% · 남은 ${fmtLeft(st.left)}`;
  tag.dataset.phase = st.phase;
}
export const tideCollectedCount = () => collected.size;
export const tideChests = () => chests.map((c) => ({ x: c.mesh.position.x, z: c.mesh.position.z, region: c.region }));

minimapDots.push(() => chests.map((c) => ({ x: c.mesh.position.x, z: c.mesh.position.z, r: 3, color: "#7fe8ff" })));
