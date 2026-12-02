import { mergeStatic } from "./mergeStatic";
import * as THREE from "three";
import type { Circle } from "../logic/collision";
import { heightAt } from "../logic/terrain";
import { regionById, pointInRegion } from "../logic/regions";
import { mulberry32 } from "./world";
import { buildGate } from "./forestDecor";

/** 유리 사막 전용 장식: 솟은 유리 결정, 모래 둔덕, 하얗게 바랜 갈비뼈, 통로 관문. */
export function buildDesertDecor(scene: THREE.Scene, obstacles: Circle[], avoid: (x: number, z: number) => boolean) {
  const desert = regionById("glassDesert");
  const rng = mulberry32(131);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  // 유리 결정: 육각 기둥 + 뾰족한 끝을 가진 군집(주결정 1 + 곁가지 3~4), 일부는 충돌 있음
  const glassMat = new THREE.MeshStandardMaterial({ color: "#8fe3ee", emissive: "#2aa6b8", emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.8, flatShading: true });
  const CN = 46, MAXC = CN * 5;
  const prism = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.5, 0.7, 6).translate(0, 0.35, 0), glassMat, MAXC);
  const tip = new THREE.InstancedMesh(new THREE.ConeGeometry(0.42, 0.55, 6).translate(0, 0.275, 0), glassMat, MAXC);
  let n = 0, cn = 0;
  const axis = new THREE.Vector3();
  for (let tries = 0; cn < CN && tries < CN * 20; tries++) {
    const pt = pointInRegion(desert, rng, 6, 4);
    if (avoid(pt.x, pt.z)) continue;
    const count = 4 + Math.floor(rng() * 2);
    for (let j = 0; j < count; j++) {
      const main = j === 0;
      const ox = main ? 0 : (rng() - 0.5) * 2.2, oz = main ? 0 : (rng() - 0.5) * 2.2;
      const x = pt.x + ox, z = pt.z + oz, y = heightAt(x, z) - 0.1;
      const h = main ? 2.2 + rng() * 2.6 : 0.8 + rng() * 1.5, k = main ? 0.9 + rng() * 0.5 : 0.45 + rng() * 0.4;
      const tilt = main ? (rng() - 0.5) * 0.2 : 0.25 + rng() * 0.35;
      const dir = main ? rng() * 6.28 : Math.atan2(oz, ox);
      const qq = new THREE.Quaternion().setFromAxisAngle(axis.set(Math.sin(dir), 0, -Math.cos(dir)), tilt);
      const body = h * 0.72, tipH = h * 0.5;
      prism.setMatrixAt(n, m.compose(p.set(x, y, z), qq, s.set(k, body / 0.7, k)));
      const top = new THREE.Vector3(0, body, 0).applyQuaternion(qq);
      tip.setMatrixAt(n, m.compose(p.set(x + top.x, y + top.y, z + top.z), qq, s.set(k, tipH / 0.55, k)));
      n++;
    }
    obstacles.push({ x: pt.x, z: pt.z, r: 0.7 });
    cn++;
  }
  prism.count = n; tip.count = n;
  scene.add(prism, tip);

  // 깨진 유리판: 반쯤 묻힌 납작한 육각판
  const slab = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 0.12, 6), new THREE.MeshStandardMaterial({ color: "#6fb9c4", emissive: "#1d7384", emissiveIntensity: 0.5, roughness: 0.2, flatShading: true, transparent: true, opacity: 0.85 }), 90);
  let sn = 0;
  for (let tries = 0; sn < 90 && tries < 900; tries++) {
    const pt = pointInRegion(desert, rng, 4, 3);
    if (avoid(pt.x, pt.z)) continue;
    const r = 0.5 + rng() * 1.3;
    const qq = new THREE.Quaternion().setFromEuler(new THREE.Euler((rng() - 0.5) * 0.25, rng() * 6, (rng() - 0.5) * 0.25));
    slab.setMatrixAt(sn, m.compose(p.set(pt.x, heightAt(pt.x, pt.z) + 0.02, pt.z), qq, s.set(r, 1, r)));
    sn++;
  }
  slab.count = sn;
  scene.add(slab);

  // 모래 둔덕: 납작한 반구
  const dune = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#b39c70", roughness: 1, flatShading: true }), 60);
  let dn = 0;
  for (let tries = 0; dn < 60 && tries < 600; tries++) {
    const pt = pointInRegion(desert, rng, 10, 4);
    if (avoid(pt.x, pt.z)) continue;
    const r = 2 + rng() * 3.5;
    dune.setMatrixAt(dn, m.compose(p.set(pt.x, heightAt(pt.x, pt.z) - 0.1, pt.z), q.setFromAxisAngle(up, rng() * 6), s.set(r, r * 0.22, r * (0.7 + rng() * 0.6))));
    dn++;
  }
  dune.count = dn;
  scene.add(dune);

  // 거대 짐승 유골: 척추(마디) + 아치형 갈비뼈 + 두개골. 갈비뼈는 토러스 반쪽을 세운 것
  const boneMat = new THREE.MeshStandardMaterial({ color: "#d9d2bd", roughness: 1, flatShading: true });
  const ribGeo = new THREE.TorusGeometry(1, 0.075, 5, 12, Math.PI * 0.92);
  const MAXR = 8 * 9;
  const ribs = new THREE.InstancedMesh(ribGeo, boneMat, MAXR);
  const verts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.28, 0.4), boneMat, 8 * 14);
  let bn = 0, vn = 0, skulls = 0;
  for (let c = 0; c < 8; c++) {
    const ctr = pointInRegion(desert, rng, 12, 6);
    if (avoid(ctr.x, ctr.z)) continue;
    const yaw = rng() * 6, cx = Math.cos(yaw), cz = -Math.sin(yaw);
    const len = 12;
    for (let j = 0; j < len && vn < verts.count; j++) {
      const off = (j - len / 2) * 0.62, x = ctr.x + cx * off, z = ctr.z + cz * off;
      verts.setMatrixAt(vn++, m.compose(p.set(x, heightAt(x, z) + 0.18, z), q.setFromAxisAngle(up, yaw), s.set(1, 1, 1)));
    }
    for (let j = 1; j < 9 && bn < MAXR; j++) {
      const off = (j - 4.5) * 0.7, x = ctr.x + cx * off, z = ctr.z + cz * off;
      const r = 1.5 - Math.abs(j - 4.5) * 0.18;
      const qq = new THREE.Quaternion().setFromAxisAngle(up, yaw).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2));
      // 토러스는 XY 평면 반원: Y축 회전으로 척추와 직각이 되게 세우고 좌우 두 쪽 모두 만든다
      for (const sd of [1, -1]) {
        if (bn >= MAXR) break;
        const flip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), sd > 0 ? 0 : Math.PI);
        const lean = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0);
        const qa = new THREE.Quaternion().setFromAxisAngle(up, yaw + Math.PI / 2);
        ribs.setMatrixAt(bn++, m.compose(p.set(x, heightAt(x, z) + 0.15, z), qa.multiply(flip).multiply(lean), s.set(r * 0.62, r, r * 0.62)));
      }
      void qq;
    }
    // 두개골: 상자 머리 + 주둥이 + 눈구멍
    const hx = ctr.x + cx * (len / 2 + 0.5) * 0.62, hz = ctr.z + cz * (len / 2 + 0.5) * 0.62, hy = heightAt(hx, hz);
    const sk = new THREE.Group();
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.8), boneMat); cranium.position.y = 0.45;
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.38, 0.55), boneMat); snout.position.set(0.7, 0.32, 0);
    const horn1 = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.8, 5), boneMat); horn1.position.set(-0.1, 0.95, 0.35); horn1.rotation.z = 0.5;
    const horn2 = horn1.clone(); horn2.position.z = -0.35;
    const eyeM = new THREE.MeshBasicMaterial({ color: "#14100a" });
    const e1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.16), eyeM); e1.position.set(0.42, 0.55, 0.3);
    const e2 = e1.clone(); e2.position.z = -0.3;
    sk.add(cranium, snout, horn1, horn2, e1, e2);
    sk.position.set(hx, hy, hz); sk.rotation.y = yaw;
    scene.add(sk); mergeStatic(sk); skulls++;
  }
  ribs.count = bn; verts.count = vn;
  scene.add(ribs, verts);

  const gate = buildGate(scene, obstacles, desert.x - desert.r + 2, 9.5, { wood: "#8a7658", glow: "#2a2010" });
  return { shards: n, dunes: dn, bones: bn + vn + skulls, gateX: gate.gateX };
}
