import * as THREE from "three";
import type { Circle } from "../logic/collision";
import { heightAt } from "../logic/terrain";
import { regionById, pointInRegion } from "../logic/regions";
import { mulberry32 } from "./world";
import { mergeStatic } from "./mergeStatic";

let roomMat: THREE.MeshStandardMaterial | null = null, lampLight: THREE.PointLight | null = null, beam: THREE.Group | null = null;
let lamp = 0;
/** 등대 불: litNow가 참이면 0→1로 서서히 켜지고 빛줄기가 돈다 */
export function updateLighthouse(litNow: boolean, t: number, dt: number) {
  if (!roomMat || !lampLight || !beam) return;
  lamp = Math.max(0, Math.min(1, lamp + (litNow ? dt / 2.5 : -dt / 2.5)));
  roomMat.emissiveIntensity = 0.05 + lamp * 2.6;
  lampLight.intensity = lamp * (22 + Math.sin(t * 5) * 2);
  beam.visible = lamp > 0.01; beam.rotation.y = t * 0.9;
  ((beam.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.16 * lamp;
}
export const lighthouseLamp = () => lamp;

/** 잠긴 해안 전용 장식: 난파선 선체, 등대, 산호·조개, 소금 결정, 밧줄 말뚝, 물웅덩이, 관문. 전부 코드 모델링. */
export function buildCoastDecor(scene: THREE.Scene, obstacles: Circle[], avoid: (x: number, z: number) => boolean) {
  const rg = regionById("drownedCoast");
  const rng = mulberry32(6161);
  const wood = new THREE.MeshStandardMaterial({ color: "#4a3b2c", roughness: 1, flatShading: true });
  const woodDark = new THREE.MeshStandardMaterial({ color: "#2f261e", roughness: 1, flatShading: true });
  const sail = new THREE.MeshStandardMaterial({ color: "#8a8a7c", roughness: 1, side: THREE.DoubleSide, flatShading: true });
  const coral = [new THREE.MeshStandardMaterial({ color: "#d96b7a", roughness: 0.8, flatShading: true }), new THREE.MeshStandardMaterial({ color: "#e7a05a", roughness: 0.8, flatShading: true }), new THREE.MeshStandardMaterial({ color: "#8a6bd9", roughness: 0.8, flatShading: true })];
  const shellMat = new THREE.MeshStandardMaterial({ color: "#e9dcc8", roughness: 0.6, flatShading: true });
  const saltMat = new THREE.MeshStandardMaterial({ color: "#bfe8f0", emissive: "#6fc8e0", emissiveIntensity: 0.6, roughness: 0.3, flatShading: true, transparent: true, opacity: 0.9 });
  const poolMat = new THREE.MeshStandardMaterial({ color: "#2a7f94", emissive: "#12606f", emissiveIntensity: 0.5, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.62 });
  const stone = new THREE.MeshStandardMaterial({ color: "#5b6a70", roughness: 0.95, flatShading: true });
  const lampMat = new THREE.MeshStandardMaterial({ color: "#9fe8ff", emissive: "#9fe8ff", emissiveIntensity: 2.6 });
  const stripeRed = new THREE.MeshStandardMaterial({ color: "#8a2f2a", roughness: 0.9, flatShading: true });
  const stripeWhite = new THREE.MeshStandardMaterial({ color: "#c9cfd0", roughness: 0.9, flatShading: true });

  // 난파선 선체: 기울어진 반쪽 배 + 늑재 + 부러진 돛대와 찢어진 돛
  const hulls: [number, number][] = [];
  for (let t = 0; hulls.length < 4 && t < 200; t++) {
    const pt = pointInRegion(rg, rng, 16, 10);
    if (avoid(pt.x, pt.z) || hulls.some((h) => Math.hypot(h[0] - pt.x, h[1] - pt.z) < 22)) continue;
    hulls.push([pt.x, pt.z]);
    const g = new THREE.Group(), L = 9 + rng() * 5, W = 3 + rng();
    const base = new THREE.Mesh(new THREE.BoxGeometry(W, 1.2, L), wood); base.position.y = 0.9; base.castShadow = true; g.add(base);
    for (const sd of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.2 - (sd > 0 ? 0.9 : 0), L * 0.9), wood); side.position.set(sd * (W / 2), 1.8, 0); side.rotation.z = sd * 0.18; g.add(side);
      for (let i = 0; i < 5; i++) { const rib = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.6, 0.2), woodDark); rib.position.set(sd * (W / 2 - 0.1), 2.0, -L * 0.4 + i * (L * 0.2)); rib.rotation.z = sd * 0.35; g.add(rib); }
    }
    const bow = new THREE.Mesh(new THREE.ConeGeometry(W * 0.5, 3.0, 4), wood); bow.rotation.x = Math.PI / 2; bow.position.set(0, 1.3, L / 2 + 1.2); g.add(bow);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 7, 6), woodDark); mast.position.set(0.2, 4.2, -L * 0.1); mast.rotation.z = 0.15 + rng() * 0.2; g.add(mast);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.4, 3, 3), sail); cloth.position.set(1.2, 5.0, -L * 0.1); cloth.rotation.y = 0.4; g.add(cloth);
    g.position.set(pt.x, heightAt(pt.x, pt.z) - 0.3, pt.z); g.rotation.set(0.1 * (rng() - 0.5), rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
    scene.add(g); mergeStatic(g);
    for (let k = -1; k <= 1; k++) obstacles.push({ x: pt.x + Math.sin(g.rotation.y) * k * L * 0.3, z: pt.z + Math.cos(g.rotation.y) * k * L * 0.3, r: 1.7 });
  }

  // 등대: 붉은·흰 줄무늬 탑, 꺼진 등실(푸른 불이 희미하게), 무너진 난간. 등대 아래 봉화 옆(132,-292)
  const lx = 140, lz = -300, ly = heightAt(lx, lz);
  const tower = new THREE.Group();
  for (let i = 0; i < 6; i++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(2.1 - i * 0.22, 2.3 - i * 0.22, 2.4, 10), i % 2 ? stripeWhite : stripeRed); seg.position.y = 1.2 + i * 2.4; seg.castShadow = true; tower.add(seg); }
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.6, 10), stripeRed); cap.position.y = 17.0; tower.add(cap);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.07, 5, 18), stone); rail.rotation.x = Math.PI / 2; rail.position.y = 14.3; tower.add(rail);
  tower.position.set(lx, ly - 0.2, lz); scene.add(tower); mergeStatic(tower);
  obstacles.push({ x: lx, z: lz, r: 2.6 });
  // 등실: 봉화(등대 아래)를 밝히기 전엔 꺼져 있고, 밝히면 불이 켜지며 빛줄기가 돈다(updateLighthouse)
  roomMat = new THREE.MeshStandardMaterial({ color: "#26343a", emissive: "#9fe8ff", emissiveIntensity: 0.05, roughness: 0.4 });
  const room = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 1.8, 10), roomMat); room.position.set(lx, ly + 15.1, lz); scene.add(room);
  lampLight = new THREE.PointLight("#7fd8f0", 0, 40, 2); lampLight.position.set(lx, ly + 15.3, lz); scene.add(lampLight);
  beam = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({ color: "#aef0ff", transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(4.2, 34, 14, 1, true), beamMat); cone.rotation.z = Math.PI / 2; cone.position.x = 17; beam.add(cone);
  const cone2 = cone.clone(); cone2.position.x = -17; cone2.rotation.z = -Math.PI / 2; beam.add(cone2);
  beam.position.set(lx, ly + 15.2, lz); beam.visible = false; scene.add(beam);

  // 산호·조개·소금 결정
  const coralG = new THREE.ConeGeometry(0.16, 1, 5).translate(0, 0.5, 0);
  const CN = 60, coralMesh = coral.map((mt) => new THREE.InstancedMesh(coralG, mt, CN * 4));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), po = new THREE.Vector3();
  const cnt = [0, 0, 0];
  for (let c = 0, t = 0; c < CN && t < CN * 10; t++) {
    const pt = pointInRegion(rg, rng, 8, 4);
    if (avoid(pt.x, pt.z) || Math.hypot(pt.x - lx, pt.z - lz) < 5) continue;
    const k = c % 3;
    for (let j = 0; j < 4; j++) {
      const x = pt.x + (rng() - 0.5) * 1.6, z = pt.z + (rng() - 0.5) * 1.6;
      e.set((rng() - 0.5) * 0.5, rng() * 6, (rng() - 0.5) * 0.5);
      coralMesh[k].setMatrixAt(cnt[k]++, m.compose(po.set(x, heightAt(x, z) - 0.05, z), q.setFromEuler(e), sc.set(1, 0.7 + rng() * 1.3, 1)));
    }
    c++;
  }
  coralMesh.forEach((cm, i) => { cm.count = cnt[i]; cm.instanceMatrix.needsUpdate = true; scene.add(cm); });
  const shellG = new THREE.SphereGeometry(0.28, 7, 5).scale(1, 0.4, 0.85);
  const shells = new THREE.InstancedMesh(shellG, shellMat, 50);
  let sn = 0;
  for (let t = 0; sn < 50 && t < 300; t++) { const pt = pointInRegion(rg, rng, 6, 3); if (avoid(pt.x, pt.z)) continue; e.set(0, rng() * 6, 0); shells.setMatrixAt(sn++, m.compose(po.set(pt.x, heightAt(pt.x, pt.z) + 0.05, pt.z), q.setFromEuler(e), sc.set(0.7 + rng() * 0.8, 1, 0.7 + rng() * 0.8))); }
  shells.count = sn; scene.add(shells);
  const saltG = new THREE.OctahedronGeometry(0.5, 0).scale(0.6, 1.8, 0.6);
  const salts = new THREE.InstancedMesh(saltG, saltMat, 30);
  let tn = 0;
  for (let t = 0; tn < 30 && t < 300; t++) {
    const pt = pointInRegion(rg, rng, 10, 5);
    if (avoid(pt.x, pt.z)) continue;
    for (let j = 0; j < 3 && tn < 30; j++) { const x = pt.x + (rng() - 0.5) * 1.4, z = pt.z + (rng() - 0.5) * 1.4; e.set((rng() - 0.5) * 0.5, rng() * 6, (rng() - 0.5) * 0.5); salts.setMatrixAt(tn++, m.compose(po.set(x, heightAt(x, z) + 0.5, z), q.setFromEuler(e), sc.setScalar(0.8 + rng() * 1.4))); }
    obstacles.push({ x: pt.x, z: pt.z, r: 0.7 });
  }
  salts.count = tn; scene.add(salts);

  // 밧줄 말뚝과 물웅덩이
  const pile = new THREE.CylinderGeometry(0.14, 0.18, 2.2, 6).translate(0, 1.1, 0);
  const piles = new THREE.InstancedMesh(pile, woodDark, 24);
  let pn = 0;
  for (let t = 0; pn < 24 && t < 200; t++) { const pt = pointInRegion(rg, rng, 10, 5); if (avoid(pt.x, pt.z)) continue; e.set((rng() - 0.5) * 0.3, 0, (rng() - 0.5) * 0.3); piles.setMatrixAt(pn++, m.compose(po.set(pt.x, heightAt(pt.x, pt.z) - 0.1, pt.z), q.setFromEuler(e), sc.set(1, 0.7 + rng() * 0.7, 1))); obstacles.push({ x: pt.x, z: pt.z, r: 0.3 }); }
  piles.count = pn; scene.add(piles);
  let wn = 0;
  for (let t = 0; wn < 14 && t < 200; t++) {
    const pt = pointInRegion(rg, rng, 8, 6);
    if (avoid(pt.x, pt.z)) continue;
    const pool = new THREE.Mesh(new THREE.CircleGeometry(2.2 + rng() * 2.6, 14), poolMat);
    pool.rotation.x = -Math.PI / 2; pool.position.set(pt.x, heightAt(pt.x, pt.z) + 0.04, pt.z); pool.scale.set(1, 1 + rng() * 0.6, 1); pool.rotation.z = rng() * 6; scene.add(pool); wn++;
  }

  // 관문(동쪽 심연 방향 끝, x축): 닻 모양 기둥 한 쌍 + 푸른 등불
  const gx = rg.x + rg.r - 6, hw = 7.5, gate = new THREE.Group();
  for (const sd of [-1, 1]) {
    const z = rg.z + sd * hw, y = heightAt(gx, z);
    const post = new THREE.Mesh(new THREE.BoxGeometry(1.3, 9, 1.3), wood); post.position.set(gx, y + 4.5, z); post.castShadow = true; gate.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 2.6), woodDark); arm.position.set(gx, y + 8.0, z - sd * 1.0); gate.add(arm);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), lampMat); lamp.position.set(gx, y + 7.2, z - sd * 2.2); gate.add(lamp);
    const l = new THREE.PointLight("#7fd8f0", 10, 16, 2); l.position.set(gx, y + 7.2, z - sd * 2.2); gate.add(l);
    obstacles.push({ x: gx, z, r: 1 });
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, hw * 2 + 1.6), wood); lintel.position.set(gx, heightAt(gx, rg.z) + 8.6, rg.z); gate.add(lintel);
  scene.add(gate); mergeStatic(gate);
  return { hulls: hulls.length, corals: cnt.reduce((a, b) => a + b, 0), shells: sn, salts: tn, piles: pn, pools: wn };
}
