import { mergeStatic } from "./mergeStatic";
import * as THREE from "three";
import type { Circle } from "../logic/collision";
import { heightAt } from "../logic/terrain";
import { regionById, pointInRegion } from "../logic/regions";
import { mulberry32 } from "./world";

/** 가라앉은 숲 전용 장식: 발광 버섯 군락, 늪 웅덩이, 통로 입구 관문(기둥 2개 + 들보 + 등불). 숲은 어둡고 습한 느낌. */
export function buildForestDecor(scene: THREE.Scene, obstacles: Circle[], avoid: (x: number, z: number) => boolean) {
  const forest = regionById("sunkenForest");
  const rng = mulberry32(77);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  // 발광 버섯: 줄기 + 갓(발광)을 군락으로 모아 심는다
  const N = 260;
  const stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.07, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: "#c9d6c0", roughness: 1 }), N);
  const cap = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#6fe3b4", emissive: "#2fbf8a", emissiveIntensity: 1.4, roughness: 0.6 }), N);
  let n = 0;
  for (let c = 0; c < 36 && n < N; c++) {
    const ctr = pointInRegion(forest, rng, 6, 4);
    if (avoid(ctr.x, ctr.z)) continue;
    const cnt = 4 + Math.floor(rng() * 5);
    for (let j = 0; j < cnt && n < N; j++) {
      const x = ctr.x + (rng() - 0.5) * 3.2, z = ctr.z + (rng() - 0.5) * 3.2, y = heightAt(x, z), k = 0.5 + rng() * 0.9;
      stem.setMatrixAt(n, m.compose(p.set(x, y, z), q.identity(), s.set(1, 0.35 * k, 1)));
      cap.setMatrixAt(n, m.compose(p.set(x, y + 0.35 * k, z), q.setFromAxisAngle(up, rng() * 6), s.set(k, k * 0.8, k)));
      n++;
    }
  }
  stem.count = cap.count = n;
  scene.add(stem, cap);
  // 점박이 갓 무늬: 갓 위에 작은 흰 점 하나씩
  const spot = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 5, 4), new THREE.MeshStandardMaterial({ color: "#eafff4", emissive: "#9fffd8", emissiveIntensity: 0.8 }), N);
  for (let i = 0; i < n; i++) {
    cap.getMatrixAt(i, m); m.decompose(p, q, s);
    spot.setMatrixAt(i, m.compose(p.clone().add(new THREE.Vector3(0.07 * s.x, 0.17 * s.y, 0.06 * s.z)), q, new THREE.Vector3(1, 1, 1)));
  }
  spot.count = n;
  scene.add(spot);

  // 늪 웅덩이 + 수련잎 + 갈대: 웅덩이 위치를 모아 두고 주변에 같이 심는다
  const pud = new THREE.MeshStandardMaterial({ color: "#0e2a2a", emissive: "#0b3d3a", emissiveIntensity: 0.6, roughness: 0.2, metalness: 0.2 });
  const padMat = new THREE.MeshStandardMaterial({ color: "#2f6a45", roughness: 1, side: THREE.DoubleSide });
  const reedGeo = new THREE.CylinderGeometry(0.015, 0.035, 1, 4).translate(0, 0.5, 0);
  const reeds = new THREE.InstancedMesh(reedGeo, new THREE.MeshStandardMaterial({ color: "#6a7a48", roughness: 1 }), 600);
  const reedTop = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 0.28, 5).translate(0, 0.14, 0), new THREE.MeshStandardMaterial({ color: "#4a3626", roughness: 1 }), 600);
  let rn = 0;
  for (let i = 0; i < 18; i++) {
    const pt = pointInRegion(forest, rng, 8, 5);
    if (avoid(pt.x, pt.z)) continue;
    const r = 1.6 + rng() * 2.4, sz = 0.7 + rng() * 0.5;
    const d = new THREE.Mesh(new THREE.CircleGeometry(r, 14), pud);
    d.rotation.x = -Math.PI / 2;
    d.scale.set(1, sz, 1);
    d.position.set(pt.x, heightAt(pt.x, pt.z) + 0.04, pt.z);
    scene.add(d);
    // 수련잎: 한 칸 벌어진 작은 원판
    for (let j = 0; j < 4 + Math.floor(rng() * 4); j++) {
      const a2 = rng() * 6.28, rr = rng() * r * 0.7;
      const pad = new THREE.Mesh(new THREE.CircleGeometry(0.25 + rng() * 0.2, 8, 0, Math.PI * 1.8), padMat);
      pad.rotation.x = -Math.PI / 2; pad.rotation.z = rng() * 6;
      pad.position.set(pt.x + Math.cos(a2) * rr, heightAt(pt.x, pt.z) + 0.06, pt.z + Math.sin(a2) * rr * sz);
      scene.add(pad);
    }
    // 가장자리 갈대
    for (let j = 0; j < 16 && rn < 600; j++) {
      const a2 = rng() * 6.28, x = pt.x + Math.cos(a2) * (r + 0.2 + rng() * 0.5), z = pt.z + Math.sin(a2) * (r * sz + 0.2 + rng() * 0.5), y = heightAt(x, z);
      const h = 0.9 + rng() * 0.9;
      const lean = q.setFromEuler(new THREE.Euler((rng() - 0.5) * 0.3, 0, (rng() - 0.5) * 0.3));
      reeds.setMatrixAt(rn, m.compose(p.set(x, y, z), lean, s.set(1, h, 1)));
      const tp = new THREE.Vector3(0, h * 0.82, 0).applyQuaternion(lean);
      reedTop.setMatrixAt(rn, m.compose(p.set(x + tp.x, y + tp.y, z + tp.z), lean, s.set(1, 1, 1)));
      rn++;
    }
  }
  reeds.count = reedTop.count = rn;
  scene.add(reeds, reedTop);

  // 쓰러진 통나무: 속이 빈 꺾인 끝 + 가지 그루터기 + 이끼 + 충돌
  const logMat = new THREE.MeshStandardMaterial({ color: "#4a3a2c", roughness: 1, flatShading: true });
  const innerMat = new THREE.MeshStandardMaterial({ color: "#8a6a48", roughness: 1, flatShading: true });
  const mossMat = new THREE.MeshStandardMaterial({ color: "#3e6b3a", roughness: 1, flatShading: true });
  let logs = 0;
  for (let i = 0; i < 40 && logs < 16; i++) {
    const pt = pointInRegion(forest, rng, 8, 5);
    if (avoid(pt.x, pt.z)) continue;
    const len = 3 + rng() * 3, rad = 0.3 + rng() * 0.22, yaw = rng() * 6.28;
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.85, rad, len, 7), logMat); trunk.rotation.z = Math.PI / 2; trunk.castShadow = true; g.add(trunk);
    const cut = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.8, rad * 0.8, 0.05, 7), innerMat); cut.rotation.z = Math.PI / 2; cut.position.x = len / 2 + 0.01; g.add(cut);
    const moss = new THREE.Mesh(new THREE.SphereGeometry(rad * 1.05, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2), mossMat);
    moss.scale.set(len * 0.28 / rad, 0.35, 0.9); moss.position.set(-len * 0.15, rad * 0.62, 0); g.add(moss);
    for (let j = 0; j < 2; j++) {
      const stub = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.18, rad * 0.3, rad * 1.4, 5), logMat);
      stub.position.set((j ? -0.28 : 0.2) * len, rad * 0.9, (j ? 1 : -1) * rad * 0.5); stub.rotation.x = (j ? 1 : -1) * 0.6; g.add(stub);
    }
    g.position.set(pt.x, heightAt(pt.x, pt.z) + rad * 0.8, pt.z); g.rotation.y = yaw;
    scene.add(g); mergeStatic(g);
    for (let k = -1; k <= 1; k++) obstacles.push({ x: pt.x + Math.cos(yaw) * k * len * 0.35, z: pt.z - Math.sin(yaw) * k * len * 0.35, r: rad + 0.15 });
    logs++;
  }

  // 고사리: 한 포기당 잎 7장을 부채꼴로 휘어 펼친다
  const frond = new THREE.InstancedMesh(new THREE.ConeGeometry(0.1, 1, 4).translate(0, 0.5, 0).scale(1, 1, 0.25), new THREE.MeshStandardMaterial({ color: "#3f7a4c", roughness: 1, flatShading: true }), 7 * 160);
  let fn = 0;
  for (let i = 0; i < 160; i++) {
    const pt = pointInRegion(forest, rng, 4, 3);
    if (avoid(pt.x, pt.z)) continue;
    const y = heightAt(pt.x, pt.z), k = 0.7 + rng() * 0.7;
    for (let j = 0; j < 7; j++) {
      const a2 = (j / 7) * 6.28 + rng() * 0.3;
      const qq = new THREE.Quaternion().setFromAxisAngle(up, -a2).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -1.0 - rng() * 0.3));
      frond.setMatrixAt(fn++, m.compose(p.set(pt.x, y, pt.z), qq, s.set(1, 0.9 * k, 1)));
    }
  }
  frond.count = fn;
  scene.add(frond);

  const { gateX: gx, gateHalf: hw } = buildGate(scene, obstacles, forest.x - forest.r + 2, 9.5, { wood: "#6a5240", glow: "#2a1c10" });
  return { gateX: gx, gateHalf: hw, mushrooms: n };
}

/** 통로가 지역에 닿는 곳의 관문(기둥 2개 + 들보 + 등불). 지역마다 색만 바꿔 쓴다. */
export function buildGate(scene: THREE.Scene, obstacles: Circle[], gx: number, hw: number, pal: { wood: string; glow: string }) {
  const wood = new THREE.MeshStandardMaterial({ color: pal.wood, emissive: pal.glow, emissiveIntensity: 0.6, roughness: 1, flatShading: true });
  const lampMat = new THREE.MeshStandardMaterial({ color: "#ffd38a", emissive: "#ff9a3c", emissiveIntensity: 2.2 });
  const g = new THREE.Group();
  for (const side of [-1, 1]) {
    const y = heightAt(gx, side * hw);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 9, 6), wood);
    post.position.set(gx, y + 4.5, side * hw); post.castShadow = true; g.add(post);
    const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), lampMat);
    lamp.position.set(gx - 0.9, y + 7, side * hw); g.add(lamp);
    const l = new THREE.PointLight("#ff9a3c", 14, 14, 2); l.position.copy(lamp.position); g.add(l);
    obstacles.push({ x: gx, z: side * hw, r: 0.55 });
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, hw * 2 + 1.4), wood);
  beam.position.set(gx, heightAt(gx, 0) + 9, 0); beam.castShadow = true; g.add(beam);
  scene.add(g); mergeStatic(g);
  return { gateX: gx, gateHalf: hw };
}
