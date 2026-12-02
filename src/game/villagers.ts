// 마을 주민(대사 없는 풍경용): 집 앞·텃밭 곁에 서서 숨 쉬고 두리번거린다. 상호작용·퀘스트 표식 없음.
import * as THREE from "three";
import { makeNpcMesh } from "./actors";
import { startPatrol, stepPatrol, type PatrolState, type Pt } from "../logic/patrol";
import { startChatter, stepChatter, type ChatterState } from "../logic/chatter";
import chatterCfg from "../../data/villagers.json";
import { heightAt } from "../logic/terrain";
import { floater, player, scene, world } from "./core";

interface Spot { id: "farmer" | "villager"; color: string; x: number; z: number; face: number; route?: Pt[] }
/** 위치는 마을 집·텃밭·수레 배치(village.ts)와 맞춘다. face는 처음 바라보는 방향(라디안) */
export const VILLAGERS: Spot[] = [
  { id: "farmer", color: "#7a6a4a", x: 13.2, z: -4.2, face: 1.4 },
  { id: "villager", color: "#6a4a5a", x: -11.6, z: 3.4, face: -1.3, route: [{ x: -11.6, z: 3.4 }, { x: -8, z: 0.2 }, { x: -0.5, z: 0.2 }] },
  { id: "villager", color: "#4a5a6a", x: 9.6, z: -8.1, face: 0.5, route: [{ x: 9.6, z: -8.1 }, { x: 6, z: -7 }, { x: 4.2, z: -6.2 }] },
];
interface Resident { id: Spot["id"]; chat: ChatterState; route?: Pt[]; pat?: PatrolState; ob: { x: number; z: number; r: number }; root: THREE.Group; x: number; z: number; arms: THREE.Object3D[]; legs: THREE.Object3D[]; swing: number; ph: number; face: number }
const residents: Resident[] = VILLAGERS.map((s, i) => {
  const root = makeNpcMesh(s.color, "", s.id);
  root.position.set(s.x, heightAt(s.x, s.z), s.z);
  root.rotation.y = s.face;
  scene.add(root);
  const ob = { x: s.x, z: s.z, r: 0.7 };
  world.obstacles.push(ob);
  const arms: THREE.Object3D[] = [];
  root.traverse((o) => { if (o.userData.idleArm) arms.push(o); });
  const legs: THREE.Object3D[] = [];
  root.traverse((o) => { if (o.userData.walkLeg) legs.push(o); });
  return { legs, swing: 0, id: s.id, chat: startChatter(4 + i * 5), route: s.route, pat: s.route ? startPatrol(s.route, 2 + i * 3) : undefined, ob, root, x: s.x, z: s.z, arms, ph: i * 2.1 + 0.7, face: s.face };
});

export function updateVillagers(_dt: number, t: number) {
  for (const r of residents) {
    if (r.route && r.pat) {
      const near0 = player.pos.distanceToSquared(r.root.position) < 3 * 3 && !player.dead;
      // 플레이어가 바로 곁에 있으면 걸음을 멈추고 이쪽을 본다
      r.pat = near0 ? { ...r.pat, moving: false } : stepPatrol(r.pat, r.route, 0.9, 4, _dt);
      r.x = r.pat.x; r.z = r.pat.z; r.ob.x = r.x; r.ob.z = r.z;
      r.root.position.set(r.x, heightAt(r.x, r.z) + (r.pat.moving ? Math.abs(Math.sin(t * 7 + r.ph)) * 0.05 : 0), r.z);
      r.root.rotation.z = r.pat.moving ? Math.sin(t * 7 + r.ph) * 0.05 : r.root.rotation.z * 0.9; // 걸을 때 좌우로 살짝 흔들림
      if (r.pat.moving) { let dy = r.pat.yaw - r.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); r.root.rotation.y += dy * Math.min(1, _dt * 6); r.face = r.pat.yaw; }
    }
    const said = stepChatter(r.chat, chatterCfg, r.id, player.dead ? 99 : Math.hypot(player.pos.x - r.x, player.pos.z - r.z), _dt);
    r.chat = said.state;
    if (said.line) floater(r.root.position.clone().setY(r.root.position.y + 2.6), said.line, "say");
    const br = Math.sin(t * 1.6 + r.ph);
    r.root.scale.y = 1 + br * 0.008;
    // 걸음: 다리는 엉덩이에서, 팔은 반대 위상으로 앞뒤 흔들림. 멈추면 부드럽게 0으로
    r.swing += ((r.pat?.moving ? 1 : 0) - r.swing) * Math.min(1, _dt * 8);
    const ws = Math.sin(t * 7 + r.ph) * 0.55 * r.swing;
    for (const l of r.legs) l.rotation.x = ws * l.userData.walkLeg;
    for (const a of r.arms) a.rotation.x = 0.12 + Math.sin(t * 1.0 + r.ph + a.userData.idleArm) * 0.06 * (1 - r.swing) - ws * a.userData.idleArm * 0.8;
    const near = player.pos.distanceToSquared(r.root.position) < 6 * 6 && !player.dead;
    // 가까이 오면 이쪽을 보고, 멀면 처음 방향 주변을 천천히 두리번
    if (r.pat?.moving) continue;
    const want = near ? Math.atan2(player.pos.x - r.x, player.pos.z - r.z) : r.face + Math.sin(t * 0.33 + r.ph) * 0.5;
    let d = want - r.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    r.root.rotation.y += d * Math.min(1, _dt * (near ? 2.5 : 0.8));
  }
}

export const residentPos = () => residents.map((r) => [+r.x.toFixed(1), +r.z.toFixed(1), !!r.pat?.moving]);
