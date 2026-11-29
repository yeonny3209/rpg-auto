import { hasModel, buildModel } from "./models";
import { hasNpcModel, buildNpc } from "./npcModels";
import * as THREE from "three";

export interface Limbs { legL: THREE.Group; legR: THREE.Group; armL: THREE.Group; armR: THREE.Group }
/** 다리·팔 한 쌍: 어깨/엉덩이 기준 피벗 그룹 안에 위·아래 마디와 끝(손·장화)을 넣는다 */
function limb(len: [number, number], r: number, mat: THREE.Material, endMat: THREE.Material, end: "boot" | "hand"): THREE.Group {
  const g = new THREE.Group();
  const up = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, len[0], 8), mat); up.position.y = -len[0] / 2;
  const knee = new THREE.Mesh(new THREE.SphereGeometry(r * 0.85, 8, 6), mat); knee.position.y = -len[0];
  const low = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r * 0.7, len[1], 8), mat); low.position.y = -len[0] - len[1] / 2;
  const tip = end === "boot" ? new THREE.Mesh(new THREE.BoxGeometry(r * 2.3, r * 1.5, r * 3.6), endMat) : new THREE.Mesh(new THREE.SphereGeometry(r * 0.95, 8, 6), endMat);
  tip.position.set(0, -len[0] - len[1] - (end === "boot" ? -r * 0.2 : 0), end === "boot" ? r * 0.7 : 0);
  g.add(up, knee, low, tip);
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true; });
  return g;
}

/** 플레이어: 머리카락·망토·허리띠·장화가 있는 사람 모양. cloth(옷 색)는 직업 색으로 바뀐다. */
export function makePlayerMesh(): { root: THREE.Group; sword: THREE.Group; cloth: THREE.MeshStandardMaterial; limbs: Limbs } {
  const root = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: "#4f6a94", roughness: 0.8 });
  const skin = new THREE.MeshStandardMaterial({ color: "#d9b38c", roughness: 0.7 });
  const leather = new THREE.MeshStandardMaterial({ color: "#4a3426", roughness: 0.9 });
  const pants = new THREE.MeshStandardMaterial({ color: "#2e3340", roughness: 0.9 });
  const hairM = new THREE.MeshStandardMaterial({ color: "#2a1d18", roughness: 0.9 });
  const accent = new THREE.MeshStandardMaterial({ color: "#ffb347", emissive: "#ff7a1a", emissiveIntensity: 0.8 });
  const add = (o: THREE.Object3D) => { root.add(o); return o; };

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.72, 8), cloth); torso.position.y = 1.18; add(torso);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.3, 0.36), cloth); chest.position.y = 1.42; add(chest);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.09, 8), leather); belt.position.y = 0.88; add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.04), accent); buckle.position.set(0, 0.88, 0.25); add(buckle);
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.27, 0.22, 8), pants); hips.position.y = 0.76; add(hips);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.065, 6, 14), accent); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.58; add(scarf);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.04), accent); tail.position.set(0.1, 1.38, -0.22); tail.rotation.set(0.25, 0, 0.1); add(tail);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), skin); head.position.y = 1.8; add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.235, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM); hair.position.set(0, 1.83, -0.015); hair.rotation.x = -0.25; add(hair);
  const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.1), hairM); fringe.position.set(0, 1.9, 0.15); add(fringe);
  for (const x of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), new THREE.MeshBasicMaterial({ color: "#1a1410" })); eye.position.set(x * 0.08, 1.8, 0.205); add(eye); }
  const cape = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.95, 0.05), cloth); cape.position.set(0, 1.0, -0.26); cape.rotation.x = 0.07; add(cape);
  for (const x of [-1, 1]) { const pad = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), leather); pad.position.set(x * 0.38, 1.54, 0); pad.scale.set(1, 0.7, 1); add(pad); }
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), accent); core.position.set(0, 1.3, 0.2); add(core);

  const legL = limb([0.42, 0.4], 0.1, pants, leather, "boot"), legR = limb([0.42, 0.4], 0.1, pants, leather, "boot");
  legL.position.set(-0.14, 0.84, 0); legR.position.set(0.14, 0.84, 0); add(legL); add(legR);
  const armL = limb([0.32, 0.3], 0.075, cloth, skin, "hand"), armR = limb([0.32, 0.3], 0.075, cloth, skin, "hand");
  armL.position.set(-0.42, 1.5, 0); armR.position.set(0.42, 1.5, 0); add(armL); add(armR);

  const sword = new THREE.Group();
  const bladeM = new THREE.MeshStandardMaterial({ color: "#d8dde6", metalness: 0.8, roughness: 0.3 });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 1.0), bladeM); blade.position.z = 0.7;
  const tipM = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 4), bladeM); tipM.position.z = 1.28; tipM.rotation.x = Math.PI / 2; tipM.scale.set(1, 1, 0.6);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.07), accent); guard.position.z = 0.17;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 6), leather); grip.rotation.x = Math.PI / 2; grip.position.z = 0.05;
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), accent); pommel.position.z = -0.06;
  sword.add(blade, tipM, guard, grip, pommel);
  sword.position.set(0.45, 1.0, 0.1);
  for (const o of [blade, guard, grip]) o.castShadow = true;
  root.add(sword);
  return { root, sword, cloth, limbs: { legL, legR, armL, armR } };
}

export function makeEnemyMesh(color: string, eyeColor: string, size: number, ai = "melee", id = "") {
  if (hasModel(id)) { const m = buildModel(id, color, eyeColor, size); const root = new THREE.Group(); root.add(m.body); return { root, body: m.body as unknown as THREE.Mesh, eyeMat: m.eyeMat, mat: m.mat }; }
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true });
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), mat);
  body.position.y = size * 0.8;
  body.scale.set(1.2, 0.8, 1.3);
  body.castShadow = true;
  const eyeMat = new THREE.MeshStandardMaterial({ color: eyeColor, emissive: eyeColor, emissiveIntensity: 2 });
  const eyes: THREE.Mesh[] = [];
  for (const x of [-0.22, 0.22]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.08 * (size / 0.7), 6, 4), eyeMat);
    e.position.set(x * (size / 0.7), size * 0.95, size * 1.05);
    eyes.push(e);
    root.add(e);
  }
  // 등의 재 가시
  for (let i = 0; i < 5; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.35, 4), mat);
    spike.position.set((i - 2) * 0.15, size * 1.35, -0.1 + Math.abs(i - 2) * -0.05);
    spike.rotation.x = -0.4;
    root.add(spike);
  }
  if (ai === "charger") {
    const hornMat = new THREE.MeshStandardMaterial({ color: "#d8c7a8", roughness: 0.6 });
    for (const x of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.12 * size, 0.7 * size, 6), hornMat);
      horn.position.set(x * 0.35 * size, size * 1.05, size * 0.9);
      horn.rotation.set(1.1, 0, -x * 0.5);
      horn.castShadow = true;
      root.add(horn);
    }
  }
  if (ai === "ranged") {
    const sacMat = new THREE.MeshStandardMaterial({ color: eyeColor, emissive: eyeColor, emissiveIntensity: 0.6, transparent: true, opacity: 0.85 });
    const sac = new THREE.Mesh(new THREE.SphereGeometry(size * 0.55, 10, 8), sacMat);
    sac.position.set(0, size * 1.3, -size * 0.4);
    root.add(sac);
  }
  root.add(body);
  return { root, body, eyeMat, mat };
}

/** 마을 NPC 모형: 몸 색 + 복장 스타일(hood 사제 / apron 대장장이 / cap 상인) */
export function makeNpcMesh(color: string, style: string, id = ""): THREE.Group {
  if (hasNpcModel(id)) { const root = buildNpc(id, color); return root; }
  const root = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
  const skin = new THREE.MeshStandardMaterial({ color: "#d9b38c", roughness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: "#3a2f2a", roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 0.85, 4, 10), cloth);
  body.position.y = 0.88;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), skin);
  head.position.y = 1.62;
  root.add(body, head);
  if (style === "hood") {
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.6, 10), cloth);
    hood.position.y = 1.9;
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 0.5, 10), cloth);
    robe.position.y = 0.3;
    root.add(hood, robe);
  } else if (style === "apron") {
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.8, 0.12), dark);
    apron.position.set(0, 0.85, 0.38);
    const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.7), dark);
    hammer.position.set(0.5, 1.0, 0.2);
    const head2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.22), new THREE.MeshStandardMaterial({ color: "#8f98a6", metalness: 0.7, roughness: 0.4 }));
    head2.position.set(0.5, 1.0, 0.55);
    root.add(apron, hammer, head2);
  } else {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 12), dark);
    brim.position.y = 1.8;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.25, 12), dark);
    top.position.y = 1.95;
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.35), new THREE.MeshStandardMaterial({ color: "#6b4f35", roughness: 0.9 }));
    pack.position.set(0, 0.95, -0.45);
    root.add(brim, top, pack);
  }
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true; });
  return root;
}
