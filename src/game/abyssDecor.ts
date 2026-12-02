import { mergeStatic } from "./mergeStatic";
import * as THREE from "three";
import type { Circle } from "../logic/collision";
import { heightAt } from "../logic/terrain";
import { regionById, pointInRegion } from "../logic/regions";
import { mulberry32 } from "./world";

/** 재의 심연 전용 장식: 흑요석 첨탑, 용암 균열, 재 더미, 부서진 아치, 떠다니는 불씨, 제단 단, 관문. 전부 코드 모델링. */
export function buildAbyssDecor(scene: THREE.Scene, obstacles: Circle[], avoid: (x: number, z: number) => boolean) {
  const rg = regionById("ashAbyss");
  const rng = mulberry32(2929);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0), axis = new THREE.Vector3();
  const obsMat = new THREE.MeshStandardMaterial({ color: "#241519", roughness: 0.35, metalness: 0.5, flatShading: true });
  const lavaMat = new THREE.MeshStandardMaterial({ color: "#ff6a22", emissive: "#ff4a10", emissiveIntensity: 1.6, roughness: 0.6 });
  const ashMat = new THREE.MeshStandardMaterial({ color: "#3a2c2e", roughness: 1, flatShading: true });
  const stoneMat = new THREE.MeshStandardMaterial({ color: "#4a3a3c", roughness: 0.95, flatShading: true });

  // 흑요석 첨탑: 비대칭 육각 기둥 군집 + 뾰족 끝
  const CN = 36, MAX = CN * 5;
  const shaft = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.34, 0.5, 1, 6).translate(0, 0.5, 0), obsMat, MAX);
  const tip = new THREE.InstancedMesh(new THREE.ConeGeometry(0.34, 0.9, 6).translate(0, 0.45, 0), obsMat, MAX);
  let n = 0, cn = 0;
  for (let t = 0; cn < CN && t < CN * 20; t++) {
    const pt = pointInRegion(rg, rng, 6, 4);
    if (avoid(pt.x, pt.z)) continue;
    const count = 3 + Math.floor(rng() * 3);
    for (let j = 0; j < count; j++) {
      const main = j === 0, ox = main ? 0 : (rng() - 0.5) * 2.4, oz = main ? 0 : (rng() - 0.5) * 2.4;
      const x = pt.x + ox, z = pt.z + oz, y = heightAt(x, z) - 0.1;
      const h = main ? 3 + rng() * 4 : 1.2 + rng() * 2.2, k = main ? 1 + rng() * 0.6 : 0.5 + rng() * 0.4;
      const tilt = main ? (rng() - 0.5) * 0.25 : 0.2 + rng() * 0.4, dir = main ? rng() * 6 : Math.atan2(oz, ox);
      const qq = new THREE.Quaternion().setFromAxisAngle(axis.set(Math.sin(dir), 0, -Math.cos(dir)), tilt);
      shaft.setMatrixAt(n, m.compose(p.set(x, y, z), qq, s.set(k, h * 0.7, k)));
      const top = new THREE.Vector3(0, h * 0.7, 0).applyQuaternion(qq);
      tip.setMatrixAt(n, m.compose(p.set(x + top.x, y + top.y, z + top.z), qq, s.set(k, h * 0.4, k)));
      n++;
    }
    obstacles.push({ x: pt.x, z: pt.z, r: 0.8 });
    cn++;
  }
  shaft.count = tip.count = n;
  shaft.castShadow = true;
  scene.add(shaft, tip);

  // 용암 균열: 바닥에 붙은 가늘고 긴 발광 판 여러 장을 꺾어 이어 붙인다
  const crack = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.05, 0.14), lavaMat, 420);
  let kn = 0;
  for (let c = 0; c < 34 && kn < 400; c++) {
    const pt = pointInRegion(rg, rng, 4, 3);
    if (avoid(pt.x, pt.z)) continue;
    let x = pt.x, z = pt.z, ang = rng() * 6.28;
    const segs = 5 + Math.floor(rng() * 5);
    for (let i = 0; i < segs && kn < 420; i++) {
      const len = 1.2 + rng() * 1.6;
      const cx = x + Math.cos(ang) * len / 2, cz = z + Math.sin(ang) * len / 2;
      crack.setMatrixAt(kn++, m.compose(p.set(cx, heightAt(cx, cz) + 0.06, cz), q.setFromAxisAngle(up, -ang), s.set(len, 1, 0.8 + rng() * 1.2)));
      x += Math.cos(ang) * len; z += Math.sin(ang) * len; ang += (rng() - 0.5) * 1.1;
    }
  }
  crack.count = kn;
  scene.add(crack);

  // 재 더미: 납작한 어두운 반구
  const pile = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), ashMat, 70);
  let pn = 0;
  for (let t = 0; pn < 70 && t < 700; t++) {
    const pt = pointInRegion(rg, rng, 4, 3);
    if (avoid(pt.x, pt.z)) continue;
    const r = 1.2 + rng() * 2.2;
    pile.setMatrixAt(pn++, m.compose(p.set(pt.x, heightAt(pt.x, pt.z) - 0.1, pt.z), q.setFromAxisAngle(up, rng() * 6), s.set(r, 0.35 + rng() * 0.35, r * (0.6 + rng() * 0.4))));
  }
  pile.count = pn;
  scene.add(pile);

  // 부서진 아치: 기둥 한 쌍 + 한쪽이 떨어져 나간 상인방 조각
  const arch = (cx: number, cz: number, yaw: number) => {
    const g = new THREE.Group(), hw = 2.6;
    for (const sd of [-1, 1]) {
      const h = sd > 0 ? 5.5 : 3.8;
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.1, h, 1.1), stoneMat); col.position.set(sd * hw, h / 2, 0); col.castShadow = true; g.add(col);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 1.5), obsMat); cap.position.set(sd * hw, h + 0.1, 0); g.add(cap);
      const vein = new THREE.Mesh(new THREE.BoxGeometry(0.1, h * 0.7, 0.1), lavaMat); vein.position.set(sd * hw + 0.58, h * 0.45, 0.2); g.add(vein);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.7, 1.1), stoneMat); lintel.position.set(hw - 1.3, 5.9, 0); lintel.rotation.z = -0.12; g.add(lintel);
    const fallen = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.6, 1.0), stoneMat); fallen.position.set(-hw + 1.4, 0.3, 1.8); fallen.rotation.y = 0.6; g.add(fallen);
    g.position.set(cx, heightAt(cx, cz) - 0.2, cz); g.rotation.y = yaw; scene.add(g); mergeStatic(g);
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    obstacles.push({ x: cx + c * hw, z: cz - sn * hw, r: 0.9 }, { x: cx - c * hw, z: cz + sn * hw, r: 0.9 });
  };
  [0.4, 1.7, 2.9, 4.1, 5.3].forEach((a, i) => {
    const rr = rg.r * 0.64, x = rg.x + Math.cos(a) * rr, z = rg.z + Math.sin(a) * rr;
    if (!avoid(x, z)) arch(x, z, a + Math.PI / 2 + (i % 2) * 0.4);
  });

  // 떠다니는 불씨: 위로 솟는 작은 발광 조각(고정 배치, 장면 분위기)
  const emb = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.08, 0), new THREE.MeshBasicMaterial({ color: "#ffb04a" }), 160);
  let en = 0;
  for (let t = 0; en < 160 && t < 400; t++) {
    const pt = pointInRegion(rg, rng, 2, 2);
    emb.setMatrixAt(en++, m.compose(p.set(pt.x, heightAt(pt.x, pt.z) + 0.8 + rng() * 5, pt.z), q.setFromAxisAngle(up, rng() * 6), s.setScalar(0.5 + rng())));
  }
  emb.count = en;
  scene.add(emb);

  // 제단 단: 검붉은 원형 단 + 용암 고리 + 화로 불꽃
  const sx = 322, sz = -272;
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.0, 0.4, 10), obsMat); dais.position.set(sx, heightAt(sx, sz) + 0.12, sz); dais.receiveShadow = true; scene.add(dais);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.1, 5, 28), lavaMat); ring.rotation.x = Math.PI / 2; ring.position.set(sx, heightAt(sx, sz) + 0.45, sz); scene.add(ring);
  const light = new THREE.PointLight("#ff6a22", 10, 16, 2); light.position.set(sx, heightAt(sx, sz) + 2.5, sz); scene.add(light);

  // 관문(성채 방향 끝, z축): 용암 틈이 흐르는 흑요석 기둥 한 쌍 + 화로 등불
  const gz = rg.z + rg.r - 6, hw = 7.5;
  const gate = new THREE.Group();
  for (const sd of [-1, 1]) {
    const x = rg.x + sd * hw, y = heightAt(x, gz);
    const post = new THREE.Mesh(new THREE.BoxGeometry(1.4, 10, 1.4), obsMat); post.position.set(x, y + 5, gz); post.castShadow = true; gate.add(post);
    const vein = new THREE.Mesh(new THREE.BoxGeometry(0.12, 8, 0.12), lavaMat); vein.position.set(x + 0.72 * sd * 0, y + 4.8, gz + 0.72); gate.add(vein);
    const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.4, 0.5, 7), stoneMat); brazier.position.set(x, y + 10.25, gz); gate.add(brazier);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 6), new THREE.MeshStandardMaterial({ color: "#ffb04a", emissive: "#ff7a2a", emissiveIntensity: 2.4 })); flame.position.set(x, y + 11.2, gz); gate.add(flame);
    const l = new THREE.PointLight("#ff7a2a", 14, 16, 2); l.position.set(x, y + 11, gz); gate.add(l);
    obstacles.push({ x, z: gz, r: 1 });
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 1.6, 1, 1.2), stoneMat); lintel.position.set(rg.x, heightAt(rg.x, gz) + 9.4, gz); gate.add(lintel);
  scene.add(gate); mergeStatic(gate);
  return { spires: n, cracks: kn, piles: pn, embers: en };
}
