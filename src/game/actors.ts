import { hasModel, buildModel } from "./models";
import { hasNpcModel, buildNpc } from "./npcModels";
import * as THREE from "three";

function P<T extends THREE.Object3D>(o: T, pos: [number, number, number], rot?: [number, number, number]): T { o.position.set(...pos); if (rot) o.rotation.set(...rot); return o; }
function Pa<T extends THREE.Object3D>(o: T, p: { position: THREE.Vector3; rotation?: THREE.Euler }): T { o.position.copy(p.position); if (p.rotation) o.rotation.copy(p.rotation); return o; }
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
export function makePlayerMesh(): { root: THREE.Group; sword: THREE.Group; cloth: THREE.MeshStandardMaterial; limbs: Limbs; look: (id: string | null) => void } {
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

  // ---- 직업별 외형: 직업마다 장비·복장이 다르다. look(id)가 해당 직업의 부품만 보이게 한다. ----
  const steel = new THREE.MeshStandardMaterial({ color: "#aab2c0", metalness: 0.75, roughness: 0.35 });
  const looks: Record<string, THREE.Object3D[]> = { vanguard: [], tracker: [], igniter: [] };
  const L = (id: string, o: THREE.Object3D, parent: THREE.Object3D = root) => { o.traverse((c) => { if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).castShadow = true; }); parent.add(o); looks[id].push(o); return o; };
  // 선봉: 철 투구(눈가리개 틈)·흉갑·큰 어깨갑·팔의 둥근 방패
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.255, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), steel); helm.position.set(0, 1.82, 0); L("vanguard", helm);
  L("vanguard", Pa(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.05), steel), { position: new THREE.Vector3(0, 1.78, 0.24) }));
  L("vanguard", P(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.18, 0.4), new THREE.MeshStandardMaterial({ color: "#c0392b" })), [0, 2.1, -0.02]));
  L("vanguard", Pa(new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.46, 0.08), steel), { position: new THREE.Vector3(0, 1.36, 0.2) }));
  for (const x of [-1, 1]) L("vanguard", Pa(new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55), steel), { position: new THREE.Vector3(x * 0.4, 1.6, 0) }));
  const shield = new THREE.Group();
  const sd = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 12), steel); sd.rotation.z = Math.PI / 2; shield.add(sd);
  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), accent); boss.position.x = -0.05; shield.add(boss);
  shield.position.set(-0.1, -0.5, 0.05); L("vanguard", shield, armL);
  // 추적자: 두건·가슴 가죽띠·등의 화살통·왼손 단검·허리 주머니
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.5, 10), cloth); hood.position.set(0, 2.02, -0.04); hood.rotation.x = -0.15; L("tracker", hood);
  L("tracker", Pa(new THREE.Mesh(new THREE.SphereGeometry(0.245, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.62), cloth), { position: new THREE.Vector3(0, 1.8, -0.03) }));
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.05), leather); strap.position.set(0, 1.28, 0.2); strap.rotation.z = 0.7; L("tracker", strap);
  const quiver = new THREE.Group();
  quiver.add(Pa(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.6, 8), leather), { position: new THREE.Vector3(0, 0, 0) }));
  for (let i = 0; i < 4; i++) quiver.add(Pa(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.015), accent), { position: new THREE.Vector3((i - 1.5) * 0.04, 0.4, 0) }));
  quiver.position.set(0.12, 1.35, -0.34); quiver.rotation.z = 0.3; L("tracker", quiver);
  const dag = new THREE.Group();
  dag.add(Pa(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.42), bladeM), { position: new THREE.Vector3(0, 0, 0.3) }));
  dag.add(Pa(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 6), leather), { position: new THREE.Vector3(0, 0, 0), rotation: new THREE.Euler(Math.PI / 2, 0, 0) }));
  dag.position.set(0, -0.62, 0.05); dag.rotation.x = 0.5; L("tracker", dag, armL);
  L("tracker", Pa(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.12), leather), { position: new THREE.Vector3(-0.27, 0.82, 0.1) }));
  // 점화술사: 챙 있는 뾰족 모자·불씨 구슬이 달린 지팡이(칼 대신)·긴 소매 자락·어깨 위 떠도는 불씨
  const hat = new THREE.Group();
  hat.add(Pa(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.04, 14), cloth), { position: new THREE.Vector3(0, 0, 0) }));
  hat.add(Pa(new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.62, 10), cloth), { position: new THREE.Vector3(0, 0.33, 0), rotation: new THREE.Euler(-0.12, 0, 0.1) }));
  hat.add(Pa(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 4, 14), accent), { position: new THREE.Vector3(0, 0.07, 0), rotation: new THREE.Euler(Math.PI / 2, 0, 0) }));
  hat.position.set(0, 1.96, 0); L("igniter", hat);
  for (const x of [-1, 1]) L("igniter", Pa(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 6), cloth), { position: new THREE.Vector3(x * 0.42, 1.0, 0.02), rotation: new THREE.Euler(Math.PI, 0, 0) }));
  L("igniter", Pa(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 0.7, 10), cloth), { position: new THREE.Vector3(0, 0.62, 0) }));
  const staff = new THREE.Group();
  staff.add(Pa(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.5, 6), leather), { position: new THREE.Vector3(0, 0, 0.65), rotation: new THREE.Euler(Math.PI / 2, 0, 0) }));
  { const orb = Pa(new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), accent), { position: new THREE.Vector3(0, 0, 1.45) }); orb.scale.z = 0.74; staff.add(orb); } // 점화술사는 sword.scale.z=1.35라 구슬이 눌리지 않게 보정
  for (let i = 0; i < 3; i++) { const a = i * 2.1; staff.add(Pa(new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.2, 4), leather), { position: new THREE.Vector3(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 1.33), rotation: new THREE.Euler(Math.PI / 2 - Math.cos(a) * 0.5, 0, 0) })); }
  L("igniter", staff, sword);
  const swordParts = [blade, tipM, guard, grip, pommel];
  const look = (id: string | null) => {
    for (const k of Object.keys(looks)) for (const o of looks[k]) o.visible = k === id;
    for (const o of swordParts) o.visible = id !== "igniter";
    hair.visible = id !== "tracker" && id !== "vanguard" && id !== "igniter" ? true : id === "igniter";
    fringe.visible = id === null || id === "igniter";
    scarf.visible = id !== "vanguard";
  };
  look(null);
  return { root, sword, cloth, limbs: { legL, legR, armL, armR }, look };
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
