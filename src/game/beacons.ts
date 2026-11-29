import * as THREE from "three";
import wdata from "../../data/world.json";
import type { Circle } from "../logic/collision";

export interface BeaconDef { id: string; name: string; x: number; z: number; litAtStart: boolean; major?: boolean }
export interface Beacon {
  def: BeaconDef;
  lit: boolean;
  flame: THREE.Mesh;
  light: THREE.PointLight;
  flameMat: THREE.MeshStandardMaterial;
  pos: THREE.Vector3;
  igniteT: number; // 점화 연출 시간
}

export function buildBeacons(scene: THREE.Scene, stoneMat: THREE.Material, obstacles: Circle[]): Beacon[] {
  return (wdata.beacons as BeaconDef[]).map((def) => {
    const s = def.major ? 1 : 0.75;
    const g = new THREE.Group();
    // 돌 계단 받침 2단 + 룬 고리
    for (const [rt, rb, h, y] of [[1.35, 1.5, 0.28, 0.14], [1.0, 1.25, 0.4, 0.48]] as const) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(rt * s, rb * s, h * s, 8), stoneMat);
      st.position.y = y * s; st.castShadow = st.receiveShadow = true; g.add(st);
    }
    const rune = new THREE.Mesh(new THREE.TorusGeometry(0.78 * s, 0.025 * s, 4, 24), new THREE.MeshStandardMaterial({ color: "#7a4a2a", emissive: "#ff7a1a", emissiveIntensity: 0.35 }));
    rune.rotation.x = Math.PI / 2; rune.position.y = 0.7 * s; g.add(rune);
    // 금 간 기둥 4개: 높이·기울기를 다르게, 위에 머릿돌
    for (let i = 0; i < 4; i++) {
      const th = (i / 4) * Math.PI * 2 + Math.PI / 4, h = (1.35 + (i % 3) * 0.25) * s;
      const pil = new THREE.Group();
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.26 * s, h, 0.26 * s), stoneMat); sh.position.y = h / 2; sh.castShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.38 * s, 0.14 * s, 0.38 * s), stoneMat); cap.position.y = h + 0.05 * s; cap.castShadow = true;
      const chip = new THREE.Mesh(new THREE.BoxGeometry(0.1 * s, 0.3 * s, 0.1 * s), stoneMat); chip.position.set(0.1 * s, h * 0.6, 0.12 * s); chip.rotation.z = 0.4;
      pil.add(sh, cap, chip);
      pil.position.set(Math.cos(th) * 1.05 * s, 0.62 * s, Math.sin(th) * 1.05 * s);
      pil.rotation.set((i % 2 ? 1 : -1) * 0.05, th, (i % 3 - 1) * 0.04);
      g.add(pil);
    }
    // 불 그릇(선반 + 테두리) — 기둥 사이에 걸린다
    const bowlPts = [new THREE.Vector2(0.01, 0), new THREE.Vector2(0.38 * s, 0.05 * s), new THREE.Vector2(0.55 * s, 0.28 * s), new THREE.Vector2(0.58 * s, 0.34 * s)];
    const bowl = new THREE.Mesh(new THREE.LatheGeometry(bowlPts, 10), new THREE.MeshStandardMaterial({ color: "#2e2a28", roughness: 0.8, flatShading: true }));
    bowl.position.y = 1.0 * s; bowl.castShadow = true; g.add(bowl);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s, 0.2 * s, 0.4 * s, 6), stoneMat); stem.position.y = 0.88 * s; g.add(stem);
    // 무너진 잔해
    for (let i = 0; i < 6; i++) {
      const a = i * 1.1 + 0.4, r = (1.55 + (i % 2) * 0.4) * s;
      const rub = new THREE.Mesh(new THREE.DodecahedronGeometry((0.12 + (i % 3) * 0.06) * s, 0), stoneMat);
      rub.position.set(Math.cos(a) * r, 0.08 * s, Math.sin(a) * r); rub.rotation.set(i, i * 2, 0); rub.castShadow = true; g.add(rub);
    }
    const flameMat = new THREE.MeshStandardMaterial({ color: "#3a3f48", emissive: "#000000", emissiveIntensity: 0 });
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.4 * s, 0), flameMat);
    flame.position.y = 1.62 * s;
    for (const [x, z, k] of [[0.22, 0.05, 0.55], [-0.18, -0.1, 0.45], [0.02, 0.2, 0.4]] as const) { const t = new THREE.Mesh(new THREE.OctahedronGeometry(0.4 * s * k, 0), flameMat); t.position.set(x * s, -0.15 * s * k, z * s); t.scale.set(1, 1.5, 1); flame.add(t); }
    g.add(flame);
    const light = new THREE.PointLight("#ff9a3c", 0, wdata.beacon.lightRadius, 1.6);
    light.position.y = 2.2 * s;
    g.add(light);
    g.position.set(def.x, 0, def.z);
    scene.add(g);
    obstacles.push({ x: def.x, z: def.z, r: 1.25 * s });
    const b: Beacon = { def, lit: false, flame, light, flameMat, pos: new THREE.Vector3(def.x, 0, def.z), igniteT: 0 };
    setLit(b, def.litAtStart, false);
    return b;
  });
}

export function setLit(b: Beacon, lit: boolean, animate = true) {
  b.lit = lit;
  b.igniteT = lit && animate ? 1.2 : 0;
  if (lit) {
    b.flameMat.color.set("#ffb347");
    b.flameMat.emissive.set("#ff8a2a");
    b.flameMat.emissiveIntensity = 2.5;
  } else {
    b.flameMat.color.set("#3a3f48");
    b.flameMat.emissive.set("#000000");
    b.flameMat.emissiveIntensity = 0;
    b.light.intensity = 0;
  }
}

export function updateBeacons(bs: Beacon[], t: number, dt: number) {
  for (const b of bs) {
    const baseY = b.def.major ? 1.6 : 1.2;
    if (!b.lit) {
      b.flame.rotation.y = 0;
      b.flame.position.y = baseY;
      continue;
    }
    b.igniteT = Math.max(0, b.igniteT - dt);
    const burst = b.igniteT > 0 ? 1 + b.igniteT * 2 : 1;
    b.flame.rotation.y = t * 1.2;
    b.flame.position.y = baseY + Math.sin(t * 2 + b.pos.x) * 0.08;
    b.flame.scale.setScalar(burst);
    b.light.intensity = (38 + Math.sin(t * 7 + b.pos.z) * 3 + Math.sin(t * 13) * 2) * (b.def.major ? 1 : 0.7) * burst;
  }
}
