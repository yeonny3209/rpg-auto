// 마을 주민(대사 없는 풍경용): 집 앞·텃밭 곁에 서서 숨 쉬고 두리번거린다. 상호작용·퀘스트 표식 없음.
import * as THREE from "three";
import { makeNpcMesh } from "./actors";
import { heightAt } from "../logic/terrain";
import { player, scene, world } from "./core";

interface Spot { id: "farmer" | "villager"; color: string; x: number; z: number; face: number }
/** 위치는 마을 집·텃밭·수레 배치(village.ts)와 맞춘다. face는 처음 바라보는 방향(라디안) */
export const VILLAGERS: Spot[] = [
  { id: "farmer", color: "#7a6a4a", x: 13.2, z: -4.2, face: 1.4 },
  { id: "villager", color: "#6a4a5a", x: -11.6, z: 3.4, face: -1.3 },
  { id: "villager", color: "#4a5a6a", x: 9.6, z: -8.1, face: 0.5 },
];
interface Resident { root: THREE.Group; x: number; z: number; arms: THREE.Object3D[]; ph: number; face: number }
const residents: Resident[] = VILLAGERS.map((s, i) => {
  const root = makeNpcMesh(s.color, "", s.id);
  root.position.set(s.x, heightAt(s.x, s.z), s.z);
  root.rotation.y = s.face;
  scene.add(root);
  world.obstacles.push({ x: s.x, z: s.z, r: 0.7 });
  const arms: THREE.Object3D[] = [];
  root.traverse((o) => { if (o.userData.idleArm) arms.push(o); });
  return { root, x: s.x, z: s.z, arms, ph: i * 2.1 + 0.7, face: s.face };
});

export function updateVillagers(_dt: number, t: number) {
  for (const r of residents) {
    const br = Math.sin(t * 1.6 + r.ph);
    r.root.scale.y = 1 + br * 0.008;
    for (const a of r.arms) a.rotation.x = 0.12 + Math.sin(t * 1.0 + r.ph + a.userData.idleArm) * 0.06;
    const near = player.pos.distanceToSquared(r.root.position) < 6 * 6 && !player.dead;
    // 가까이 오면 이쪽을 보고, 멀면 처음 방향 주변을 천천히 두리번
    const want = near ? Math.atan2(player.pos.x - r.x, player.pos.z - r.z) : r.face + Math.sin(t * 0.33 + r.ph) * 0.5;
    let d = want - r.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    r.root.rotation.y += d * Math.min(1, _dt * (near ? 2.5 : 0.8));
  }
}
