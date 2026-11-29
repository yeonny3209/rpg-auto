// 마을 NPC: 모형 배치, 머리 위 퀘스트 표식, 가까이 서면 플레이어를 바라본다.
import * as THREE from "three";
import { makeNpcMesh } from "./actors";
import { heightAt } from "../logic/terrain";
import { player, scene, world } from "./core";
import { NPCS, markerFor, type NpcDef } from "../logic/quests";

export interface Npc { idle?: { arms: THREE.Object3D[] }; def: NpcDef; root: THREE.Group; marker: THREE.Mesh; markerMat: THREE.MeshStandardMaterial; pos: THREE.Vector3 }
export const NPC_RANGE = 2.8;

export const npcs: Npc[] = NPCS.map((def) => {
  const root = makeNpcMesh(def.color, def.style, def.id);
  const gy = heightAt(def.x, def.z);
  root.position.set(def.x, gy, def.z);
  root.rotation.y = Math.atan2(-def.x, 2 - def.z); // 처음엔 마을 광장 쪽을 본다
  const markerMat = new THREE.MeshStandardMaterial({ color: "#ffd23c", emissive: "#ffb000", emissiveIntensity: 1.6 });
  const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), markerMat);
  marker.scale.set(0.8, 1.4, 0.8);
  marker.visible = false;
  scene.add(root, marker);
  world.obstacles.push({ x: def.x, z: def.z, r: 0.75 });
  return { def, root, marker, markerMat, pos: new THREE.Vector3(def.x, gy, def.z) };
});

export function nearNpc(range = NPC_RANGE): Npc | null {
  let best: Npc | null = null, bd = range;
  for (const n of npcs) {
    const d = n.pos.distanceTo(player.pos);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

export function updateNpcs(dt: number, t: number) {
  for (const n of npcs) {
    const kind = markerFor(n.def, player.quests);
    n.marker.visible = kind !== null;
    if (kind) {
      const c = kind === "turnin" ? "#7dff9a" : "#ffd23c";
      n.markerMat.color.set(c);
      n.markerMat.emissive.set(kind === "turnin" ? "#22cc55" : "#ffb000");
      n.marker.position.set(n.pos.x, n.pos.y + 2.75 + Math.sin(t * 3 + n.pos.x) * 0.12, n.pos.z);
      n.marker.rotation.y += dt * 2;
    }
    // 숨쉬기: 가슴이 아주 조금 오르내리고 몸이 살짝 흔들린다(NPC마다 박자가 다르다)
    const br = Math.sin(t * 1.8 + n.pos.x * 1.7);
    n.root.scale.y = 1 + br * 0.008;
    n.root.scale.x = n.root.scale.z = 1 - br * 0.004;
    // 아이들 모션: 체중 이동(몸 기울기), 팔 흔들림, 고개 끄덕임/두리번 — 박자는 NPC마다 다르다
    if (!n.idle) { const arms: THREE.Object3D[] = []; n.root.traverse((o) => { if (o.userData.idleArm) arms.push(o); }); n.idle = { arms }; }
    const ph = n.pos.x * 1.3 + n.pos.z;
    n.root.rotation.z = Math.sin(t * 0.8 + ph) * 0.012;
    for (const a of n.idle.arms) a.rotation.x = 0.12 + Math.sin(t * 1.1 + ph + a.userData.idleArm) * 0.07;
    if (player.pos.distanceToSquared(n.pos) >= 7 * 7 || player.dead) n.root.rotation.y += Math.cos(t * 0.37 + ph * 2) * 0.09 * dt; // 멀리 있을 땐 천천히 두리번
    // 가까워지면 플레이어 쪽으로 천천히 몸을 돌린다
    const to = player.pos.clone().sub(n.pos).setY(0);
    if (to.lengthSq() < 7 * 7 && !player.dead) {
      const want = Math.atan2(to.x, to.z);
      let diff = want - n.root.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      n.root.rotation.y += diff * Math.min(1, dt * 4);
    }
  }
}
