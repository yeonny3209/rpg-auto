import * as THREE from "three";
import type { Circle } from "../logic/collision";
import { heightAt } from "../logic/terrain";
import { regionById, pointInRegion } from "../logic/regions";
import { mulberry32 } from "./world";
import { mergeStatic } from "./mergeStatic";

/** 속삭이는 만 전용 장식: 선착장, 어부의 보트와 그물 말뚝, 조개 언덕의 큰 조개, 흐르는 유목, 해초, 고운 조개, 물웅덩이. 전부 코드 모델링. */
export function buildCoveDecor(scene: THREE.Scene, obstacles: Circle[], avoid: (x: number, z: number) => boolean) {
  const rg = regionById("whisperCove");
  const rng = mulberry32(4242);
  const plank = new THREE.MeshStandardMaterial({ color: "#8a6a46", roughness: 1, flatShading: true });
  const plankDark = new THREE.MeshStandardMaterial({ color: "#5a4430", roughness: 1, flatShading: true });
  const driftMat = new THREE.MeshStandardMaterial({ color: "#a89a86", roughness: 1, flatShading: true });
  const shellA = new THREE.MeshStandardMaterial({ color: "#efe3d0", roughness: 0.5, flatShading: true });
  const shellB = new THREE.MeshStandardMaterial({ color: "#d9a8b0", roughness: 0.5, flatShading: true });
  const kelpM = new THREE.MeshStandardMaterial({ color: "#3f7a4a", roughness: 0.9, flatShading: true });
  const poolM = new THREE.MeshStandardMaterial({ color: "#5ab0c4", emissive: "#2a6a7a", emissiveIntensity: 0.4, roughness: 0.15, transparent: true, opacity: 0.6 });
  const netM = new THREE.MeshStandardMaterial({ color: "#c9c0a0", roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.7 });

  // 선착장: 선착장 봉화(20,150) 옆으로 뻗는 널빤지 길
  const pier = new THREE.Group(), px = 30, pz = 150;
  for (let i = 0; i < 10; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.7), plank); b.position.set(px + i * 0.78, 0.55, pz + (i % 2) * 0.02); pier.add(b); }
  for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.2, 6), plankDark); post.position.set(px + i * 1.7 - 0.3, 0.2, pz + sd * 1.1); pier.add(post); }
  pier.position.y = heightAt(px, pz); pier.rotation.y = Math.PI / 2; pier.position.set(px, heightAt(px, pz), pz);
  scene.add(pier); mergeStatic(pier);

  // 어부의 뒤집힌 보트와 그물 말뚝(어부 보리 자리 12,152 근처)
  const boat = new THREE.Group(), bx = 6, bz = 158;
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.5, 3.2, 8, 1, false, 0, Math.PI), plank); hull.rotation.set(0, 0, Math.PI / 2); hull.rotation.x = Math.PI / 2; hull.position.y = 0.4; boat.add(hull);
  for (let i = 0; i < 5; i++) { const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.8), plankDark); rib.position.set(-1.2 + i * 0.6, 0.85, 0); rib.rotation.y = Math.PI / 2; boat.add(rib); }
  boat.position.set(bx, heightAt(bx, bz) - 0.1, bz); boat.rotation.y = 0.6; scene.add(boat); mergeStatic(boat);
  obstacles.push({ x: bx, z: bz, r: 1.6 });
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(), x = 16 + i * 3.2, z = 160 + i * 0.6;
    for (const sd of [-1, 1]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.4, 6), plankDark); pole.position.set(sd * 1.2, 1.2, 0); g.add(pole); }
    const net = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4, 4, 3), netM); net.position.set(0, 1.5, 0); g.add(net);
    g.position.set(x, heightAt(x, z), z); g.rotation.y = 0.3 + i * 0.2; scene.add(g); mergeStatic(g);
    obstacles.push({ x, z, r: 0.5 });
  }

  // 조개 언덕: 조개 수문장 터(-16,186)와 봉화(-26,182) 주변에 커다란 부채꼴 조개
  const fanG = new THREE.ConeGeometry(1.0, 0.25, 9, 1, false, 0, Math.PI).rotateX(Math.PI / 2).translate(0, 1.0, 0);
  const bigShells = new THREE.InstancedMesh(fanG, shellA, 12);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), po = new THREE.Vector3();
  for (let i = 0; i < 12; i++) {
    const a = i * 0.9 + 0.3, r = 7 + (i % 3) * 2.4, x = -20 + Math.cos(a) * r, z = 184 + Math.sin(a) * r;
    e.set(-0.3 + rng() * 0.2, rng() * 6, rng() * 0.2); const s = 1.4 + rng() * 1.6;
    bigShells.setMatrixAt(i, m.compose(po.set(x, heightAt(x, z) - 0.2, z), q.setFromEuler(e), sc.set(s, s, s)));
    obstacles.push({ x, z, r: 0.9 * s });
  }
  scene.add(bigShells);

  // 고운 조개, 분홍 조개, 흐르는 유목, 해초 다발, 물웅덩이
  const smallG = new THREE.SphereGeometry(0.22, 7, 5).scale(1, 0.45, 0.85);
  const smalls = new THREE.InstancedMesh(smallG, shellA, 70), pinks = new THREE.InstancedMesh(smallG, shellB, 40);
  let a1 = 0, a2 = 0;
  for (let t = 0; (a1 < 70 || a2 < 40) && t < 600; t++) {
    const pt = pointInRegion(rg, rng, 4, 3);
    if (avoid(pt.x, pt.z)) continue;
    e.set(0, rng() * 6, 0); const s = 0.7 + rng() * 0.9;
    const mat = m.compose(po.set(pt.x, heightAt(pt.x, pt.z) + 0.04, pt.z), q.setFromEuler(e), sc.set(s, 1, s));
    if (t % 2 && a2 < 40) pinks.setMatrixAt(a2++, mat); else if (a1 < 70) smalls.setMatrixAt(a1++, mat);
  }
  smalls.count = a1; pinks.count = a2; scene.add(smalls, pinks);
  const logG = new THREE.CylinderGeometry(0.16, 0.2, 2.6, 6).rotateZ(Math.PI / 2);
  const logs = new THREE.InstancedMesh(logG, driftMat, 14);
  let ln = 0;
  for (let t = 0; ln < 14 && t < 200; t++) { const pt = pointInRegion(rg, rng, 8, 4); if (avoid(pt.x, pt.z)) continue; e.set(0, rng() * 6, (rng() - 0.5) * 0.2); logs.setMatrixAt(ln++, m.compose(po.set(pt.x, heightAt(pt.x, pt.z) + 0.15, pt.z), q.setFromEuler(e), sc.set(0.8 + rng() * 0.8, 1, 1))); obstacles.push({ x: pt.x, z: pt.z, r: 0.8 }); }
  logs.count = ln; scene.add(logs);
  const kelpG = new THREE.BoxGeometry(0.1, 1, 0.04).translate(0, 0.5, 0);
  const kelp = new THREE.InstancedMesh(kelpG, kelpM, 140);
  let kn = 0;
  for (let t = 0; kn < 140 && t < 120; t++) {
    const pt = pointInRegion(rg, rng, 6, 3);
    if (avoid(pt.x, pt.z)) continue;
    for (let j = 0; j < 5 && kn < 140; j++) { const x = pt.x + (rng() - 0.5) * 1.2, z = pt.z + (rng() - 0.5) * 1.2; e.set((rng() - 0.5) * 0.4, rng() * 6, (rng() - 0.5) * 0.4); kelp.setMatrixAt(kn++, m.compose(po.set(x, heightAt(x, z), z), q.setFromEuler(e), sc.set(1, 0.8 + rng() * 1.2, 1))); }
  }
  kelp.count = kn; scene.add(kelp);
  let wn = 0;
  for (let t = 0; wn < 8 && t < 100; t++) {
    const pt = pointInRegion(rg, rng, 6, 5);
    if (avoid(pt.x, pt.z)) continue;
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.6 + rng() * 2.0, 14), poolM);
    pool.rotation.x = -Math.PI / 2; pool.position.set(pt.x, heightAt(pt.x, pt.z) + 0.04, pt.z); pool.scale.set(1, 1 + rng() * 0.5, 1); scene.add(pool); wn++;
  }
  return { smalls: a1, pinks: a2, logs: ln, kelp: kn, pools: wn };
}
