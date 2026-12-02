import { mergeStatic } from "./mergeStatic";
import * as THREE from "three";
import type { Circle } from "../logic/collision";
import { heightAt } from "../logic/terrain";
import { regionById, pointInRegion } from "../logic/regions";
import { mulberry32 } from "./world";

/** 얼어붙은 성채 전용 장식: 얼음 첨탑, 눈 둔덕, 눈 덮인 침엽수, 무너진 성벽·망루, 관문(통로 북쪽 끝). 전부 코드로 직접 모델링. */
export function buildFrostDecor(scene: THREE.Scene, obstacles: Circle[], avoid: (x: number, z: number) => boolean) {
  const rg = regionById("frozenCitadel");
  const rng = mulberry32(177);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0), axis = new THREE.Vector3();
  const iceMat = new THREE.MeshStandardMaterial({ color: "#cdeefa", emissive: "#4fa8c8", emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85, flatShading: true });
  const snowMat = new THREE.MeshStandardMaterial({ color: "#eef5fa", roughness: 1, flatShading: true });
  const stoneMat = new THREE.MeshStandardMaterial({ color: "#6d7885", roughness: 0.95, flatShading: true });
  const darkStone = new THREE.MeshStandardMaterial({ color: "#4b5560", roughness: 0.95, flatShading: true });

  // 얼음 첨탑: 가늘고 긴 사각뿔 군집(큰 것 1 + 기울어진 곁가지)
  const CN = 40, MAX = CN * 4;
  const spire = new THREE.InstancedMesh(new THREE.ConeGeometry(0.5, 1, 5).translate(0, 0.5, 0), iceMat, MAX);
  const spireBase = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.58, 0.5, 5).translate(0, 0.25, 0), iceMat, MAX);
  let n = 0, cn = 0;
  for (let t = 0; cn < CN && t < CN * 20; t++) {
    const pt = pointInRegion(rg, rng, 6, 4);
    if (avoid(pt.x, pt.z)) continue;
    const count = 3 + Math.floor(rng() * 2);
    for (let j = 0; j < count; j++) {
      const main = j === 0, ox = main ? 0 : (rng() - 0.5) * 2, oz = main ? 0 : (rng() - 0.5) * 2;
      const x = pt.x + ox, z = pt.z + oz, y = heightAt(x, z) - 0.1;
      const h = main ? 3 + rng() * 3.5 : 1 + rng() * 1.8, k = main ? 0.9 + rng() * 0.5 : 0.45 + rng() * 0.35;
      const tilt = main ? (rng() - 0.5) * 0.15 : 0.25 + rng() * 0.3, dir = main ? 0 : Math.atan2(oz, ox);
      const qq = new THREE.Quaternion().setFromAxisAngle(axis.set(Math.sin(dir), 0, -Math.cos(dir)), tilt);
      spireBase.setMatrixAt(n, m.compose(p.set(x, y, z), qq, s.set(k, h * 0.35 / 0.5, k)));
      const top = new THREE.Vector3(0, h * 0.35, 0).applyQuaternion(qq);
      spire.setMatrixAt(n, m.compose(p.set(x + top.x, y + top.y, z + top.z), qq, s.set(k, h * 0.9, k)));
      n++;
    }
    obstacles.push({ x: pt.x, z: pt.z, r: 0.7 });
    cn++;
  }
  spire.count = spireBase.count = n;
  scene.add(spire, spireBase);

  // 눈 둔덕: 납작한 반구
  const drift = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), snowMat, 70);
  let dn = 0;
  for (let t = 0; dn < 70 && t < 700; t++) {
    const pt = pointInRegion(rg, rng, 4, 3);
    if (avoid(pt.x, pt.z)) continue;
    const r = 1.4 + rng() * 2.4;
    drift.setMatrixAt(dn++, m.compose(p.set(pt.x, heightAt(pt.x, pt.z) - 0.1, pt.z), q.setFromAxisAngle(up, rng() * 6), s.set(r, 0.45 + rng() * 0.4, r * (0.6 + rng() * 0.4))));
  }
  drift.count = dn;
  scene.add(drift);

  // 눈 덮인 침엽수: 줄기 + 짙은 3단 잎 + 각 단 위에 눈 모자
  const trunkI = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.2, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: "#3a2f2a", roughness: 1 }), 80);
  const tierGeo = new THREE.ConeGeometry(1, 1.3, 7).translate(0, 0.65, 0);
  const leafMat = new THREE.MeshStandardMaterial({ color: "#274a45", roughness: 1, flatShading: true });
  const tiers = [0, 1, 2].map(() => new THREE.InstancedMesh(tierGeo, leafMat, 80));
  const caps = [0, 1, 2].map(() => new THREE.InstancedMesh(new THREE.ConeGeometry(0.72, 0.55, 7).translate(0, 0.28, 0), snowMat, 80));
  let tn = 0;
  for (let t = 0; tn < 80 && t < 800; t++) {
    const pt = pointInRegion(rg, rng, 8, 3);
    if (avoid(pt.x, pt.z)) continue;
    const y = heightAt(pt.x, pt.z), h = 2.2 + rng() * 1.8, k = 0.8 + rng() * 0.5;
    trunkI.setMatrixAt(tn, m.compose(p.set(pt.x, y, pt.z), q.identity(), s.set(1, h * 0.5, 1)));
    for (let i = 0; i < 3; i++) {
      const sc = k * (1.25 - i * 0.3), yy = y + h * 0.3 + i * h * 0.3;
      tiers[i].setMatrixAt(tn, m.compose(p.set(pt.x, yy, pt.z), q.identity(), s.set(sc, h * 0.3, sc)));
      caps[i].setMatrixAt(tn, m.compose(p.set(pt.x, yy + h * 0.3 * 0.62, pt.z), q.identity(), s.set(sc * 0.95, h * 0.3 * 0.55, sc * 0.95)));
    }
    obstacles.push({ x: pt.x, z: pt.z, r: 0.45 });
    tn++;
  }
  trunkI.count = tn; for (const a of [...tiers, ...caps]) a.count = tn;
  for (const a of [trunkI, ...tiers]) a.castShadow = true;
  scene.add(trunkI, ...tiers, ...caps);

  // 무너진 성벽 토막과 망루: 돌 벽체 + 톱니 총안 + 눈 덮개. 성채 중심 둘레에 원형 잔해로 둔다.
  const wallBox = new THREE.BoxGeometry(1, 1, 1);
  const wall = (cx: number, cz: number, len: number, hgt: number, yaw: number, broken: boolean) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(wallBox, stoneMat); body.scale.set(len, hgt, 1.3); body.position.y = hgt / 2; body.castShadow = true; g.add(body);
    const cnt = Math.floor(len / 1.4);
    for (let i = 0; i < cnt; i++) {
      if (broken && i % 3 === 1) continue;
      const mer = new THREE.Mesh(wallBox, darkStone); mer.scale.set(0.8, 0.6, 1.3); mer.position.set(-len / 2 + 0.7 + i * (len / cnt), hgt + 0.3, 0); g.add(mer);
    }
    const snow = new THREE.Mesh(wallBox, snowMat); snow.scale.set(len * 0.9, 0.18, 1.2); snow.position.y = hgt + (broken ? 0.02 : 0.62); g.add(snow);
    const y = heightAt(cx, cz);
    g.position.set(cx, y - 0.2, cz); g.rotation.y = yaw; scene.add(g); mergeStatic(g);
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    for (let i = 0; i <= Math.floor(len / 1.6); i++) { const off = -len / 2 + i * 1.6; obstacles.push({ x: cx + c * off, z: cz - sn * off, r: 0.95 }); }
  };
  const tower = (cx: number, cz: number, hgt: number) => {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, hgt, 8), stoneMat); shaft.position.y = hgt / 2; shaft.castShadow = true; g.add(shaft);
    for (let i = 0; i < 8; i++) { if (i % 3 === 0) continue; const a = (i / 8) * Math.PI * 2; const mer = new THREE.Mesh(wallBox, darkStone); mer.scale.set(0.8, 0.7, 0.8); mer.position.set(Math.cos(a) * 1.5, hgt + 0.3, Math.sin(a) * 1.5); mer.rotation.y = -a; g.add(mer); }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.2, 8), snowMat); cap.position.y = hgt + 0.02; g.add(cap);
    const slit = new THREE.Mesh(wallBox, new THREE.MeshBasicMaterial({ color: "#8fe8ff" })); slit.scale.set(0.18, 0.9, 0.1); slit.position.set(0, hgt * 0.66, 1.72); g.add(slit);
    g.position.set(cx, heightAt(cx, cz) - 0.2, cz); scene.add(g); mergeStatic(g);
    obstacles.push({ x: cx, z: cz, r: 2 });
  };
  const ring = [0.2, 1.0, 2.0, 3.0, 4.2, 5.2];
  ring.forEach((a, i) => {
    const rr = rg.r * 0.66, x = rg.x + Math.cos(a) * rr, z = rg.z + Math.sin(a) * rr;
    if (avoid(x, z)) return;
    if (i % 2 === 0) tower(x, z, 6 + (i % 3) * 1.5);
    else wall(x, z, 8 + (i % 3) * 2, 3.2 - (i % 2) * 0.6, a + Math.PI / 2, i % 3 === 0);
  });

  // 중앙 제단 바닥: 눈 덮인 원형 단 + 얼음 고리 (봉화 둘레 장식)
  const sx = 322, sz = -122;
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 0.35, 12), darkStone); dais.position.set(sx, heightAt(sx, sz) + 0.1, sz); dais.receiveShadow = true; scene.add(dais);
  const iceRing = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.09, 5, 28), iceMat); iceRing.rotation.x = Math.PI / 2; iceRing.position.set(sx, heightAt(sx, sz) + 0.4, sz); scene.add(iceRing);

  // 성채 관문(통로가 성채 지름에 닿는 곳, z축 방향): 눈 덮인 돌기둥 한 쌍 + 상인방 + 얼음 등불
  const gz = rg.z + rg.r - 6, hw = 7.5;
  const lampMat = new THREE.MeshStandardMaterial({ color: "#bff2ff", emissive: "#59c8ec", emissiveIntensity: 2.2 });
  const gate = new THREE.Group();
  for (const side of [-1, 1]) {
    const x = rg.x + side * hw, y = heightAt(x, gz);
    const post = new THREE.Mesh(new THREE.BoxGeometry(1.3, 9, 1.3), stoneMat); post.position.set(x, y + 4.5, gz); post.castShadow = true; gate.add(post);
    const top = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.2, 4), snowMat); top.position.set(x, y + 9.6, gz); top.rotation.y = Math.PI / 4; gate.add(top);
    const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), lampMat); lamp.position.set(x, y + 7, gz + 1.0); gate.add(lamp);
    const l = new THREE.PointLight("#59c8ec", 12, 14, 2); l.position.copy(lamp.position); gate.add(l);
    obstacles.push({ x, z: gz, r: 0.9 });
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 1.4, 0.9, 1.1), darkStone); lintel.position.set(rg.x, heightAt(rg.x, gz) + 8.6, gz); gate.add(lintel);
  for (let i = 0; i < 5; i++) { const ic = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.9 + (i % 2) * 0.5, 4), iceMat); ic.position.set(rg.x + (i - 2) * 2.6, heightAt(rg.x, gz) + 7.9, gz); ic.rotation.x = Math.PI; gate.add(ic); }
  scene.add(gate); mergeStatic(gate);
  return { dais: n, spires: n, towers: ring.length, trees: tn };
}
