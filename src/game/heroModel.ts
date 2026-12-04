// 주인공(과 협동 플레이어) 모델: 코드로 직접 빚은 사람 모양. 직업 셋(선봉·추적자·점화술사)의 외형을 한 몸에 얹고 look(id)로 고른다.
// 기준 비율(발=0, 엉덩이 피벗 0.84, 어깨 피벗 1.5, 머리 1.8)은 카메라·판정과 맞물려 있으니 바꾸지 않는다.
import { mergeStatic } from "./mergeStatic";
import * as THREE from "three";

type V = [number, number, number];
export interface Limbs { legL: THREE.Group; legR: THREE.Group; armL: THREE.Group; armR: THREE.Group }
export interface Hero { root: THREE.Group; sword: THREE.Group; cloth: THREE.MeshStandardMaterial; limbs: Limbs; /** 추적자가 왼손에 든 단검(왼팔 좌표계). 궤적 이펙트가 쓴다 */ offBlade: THREE.Object3D; look: (id: string | null) => void; /** 장착 무기 희귀도(0 일반~4 전설)에 따라 칼날이 빛난다 */ grade: (tier: number, color: string) => void; /** 무기 종류(녹슨 장검·잔불 칼날)에 따라 칼날 길이·색이 다르다 */ shape: (baseId: string) => void; tick: (t: number, speed: number) => void }

const mat = (color: string, o: { r?: number; m?: number; e?: string; ei?: number } = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.8, metalness: o.m ?? 0, emissive: o.e ?? "#000000", emissiveIntensity: o.ei ?? 0 });
function S<G extends THREE.BufferGeometry>(geo: G, m: THREE.Material, p: V = [0, 0, 0], s: V = [1, 1, 1], r: V = [0, 0, 0]) {
  const o = new THREE.Mesh(geo, m); o.position.set(...p); o.scale.set(...s); o.rotation.set(...r); o.castShadow = true; return o;
}
const sph = (r: number, w = 12, h = 9) => new THREE.SphereGeometry(r, w, h);
const cyl = (a: number, b: number, h: number, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cone = (r: number, h: number, n = 8) => new THREE.ConeGeometry(r, h, n);
const tor = (r: number, t: number, n = 14, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 6, n, arc);
/** 반지름 프로필(아래→위)을 회전시켜 만든 몸통 곡면 */
const lathe = (pts: [number, number][], seg = 14) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const group = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...o); return g; };

/** 팔·다리 한 쌍의 마디: 위/아래 마디 + 관절 + 끝(손/장화). 피벗은 어깨/엉덩이. */
function limb(len: [number, number], r: number, m: THREE.Material, end: THREE.Material, kind: "boot" | "hand", trim: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.add(S(cyl(r, r * 0.85, len[0], 9), m, [0, -len[0] / 2, 0]), S(sph(r * 0.86, 9, 7), m, [0, -len[0], 0]), S(cyl(r * 0.85, r * 0.7, len[1], 9), m, [0, -len[0] - len[1] / 2, 0]));
  const y = -len[0] - len[1];
  if (kind === "boot") {
    g.add(S(cyl(r * 0.95, r * 1.05, 0.14, 9), trim, [0, y + 0.1, 0])); // 장화 목
    g.add(S(box(r * 2.2, r * 1.4, r * 3.7), end, [0, y - r * 0.2 + 0.0, r * 0.75]));
    g.add(S(sph(r * 1.05, 8, 6), end, [0, y - r * 0.15, r * 1.9], [1, 0.7, 1])); // 앞코
    g.add(S(box(r * 2.3, r * 0.35, r * 4.0), mat("#241a14", { r: 1 }), [0, y - r * 0.85, r * 0.75])); // 밑창
  } else {
    g.add(S(sph(r * 0.98, 9, 7), end, [0, y - 0.02, 0]));
    g.add(S(cyl(r * 1.05, r * 0.95, 0.07, 9), trim, [0, y + 0.07, 0])); // 소맷부리/장갑 끝단
  }
  return g;
}

export function makeHero(): Hero {
  const root = new THREE.Group();
  const cloth = mat("#4f6a94", { r: 0.85, e: "#1c2230", ei: 0.35 });
  const clothDark = mat("#34455f", { r: 0.9 });
  const skin = mat("#e0b998", { r: 0.65, e: "#5a3a24", ei: 0.28 });
  const skinShade = mat("#c99a78", { r: 0.7 });
  const leather = mat("#5a4030", { r: 0.9, e: "#2a1a10", ei: 0.4 });
  const leatherLight = mat("#82603f", { r: 0.85, e: "#3a2616", ei: 0.45 });
  const pants = mat("#2e3340", { r: 0.9 });
  const hairM = mat("#2a1d18", { r: 0.6 });
  const hairHi = mat("#46302a", { r: 0.5 });
  const steel = mat("#b4bccb", { m: 0.4, r: 0.45, e: "#5a6578", ei: 0.4 });
  const steelDark = mat("#78818f", { m: 0.35, r: 0.5, e: "#3c4452", ei: 0.4 });
  const accent = mat("#ffb347", { e: "#ff7a1a", ei: 0.9, r: 0.5 });
  const accentSoft = mat("#d98a3a", { r: 0.5, m: 0.4 });
  const tails: THREE.Object3D[] = [];
  const add = <T extends THREE.Object3D>(o: T) => { root.add(o); return o; };

  // ---- 몸통: 허리가 잘록한 곡면 + 옷깃 + 치마폭 ----
  add(S(lathe([[0.24, 0.74], [0.255, 0.8], [0.225, 0.95], [0.25, 1.15], [0.31, 1.34], [0.3, 1.46], [0.2, 1.53], [0.1, 1.56]]), cloth, [0, 0, 0], [1.12, 1, 0.78]));
  add(S(lathe([[0.27, 0.62], [0.3, 0.7], [0.26, 0.86]]), clothDark, [0, 0, 0], [1.12, 1, 0.9])); // 튜닉 밑단 그늘
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; add(S(box(0.15, 0.3, 0.02), i % 2 ? cloth : clothDark, [Math.sin(a) * 0.3, 0.7, Math.cos(a) * 0.26], [1, 1, 1], [0.12 * Math.cos(a), a, -0.12 * Math.sin(a)])); } // 튜닉 자락
  add(S(cyl(0.09, 0.105, 0.14, 10), skin, [0, 1.6, 0]));             // 목
  add(S(tor(0.145, 0.05, 14), clothDark, [0, 1.56, 0], [1, 1, 0.85], [Math.PI / 2, 0, 0])); // 옷깃
  add(S(cyl(0.285, 0.29, 0.1, 12), leather, [0, 0.9, 0], [1.1, 1, 0.78]));                  // 허리띠
  add(S(box(0.12, 0.1, 0.04), accentSoft, [0, 0.9, 0.235]));
  add(S(box(0.07, 0.065, 0.045), accent, [0, 0.9, 0.24]));
  add(S(box(0.15, 0.17, 0.1), leatherLight, [0.27, 0.84, 0.12], [1, 1, 1], [0, 0.4, 0]));  // 허리 주머니
  add(S(box(0.16, 0.05, 0.11), leather, [0.27, 0.93, 0.12], [1, 1, 1], [0, 0.4, 0]));
  add(S(cyl(0.255, 0.275, 0.2, 10), pants, [0, 0.78, 0], [1.1, 1, 0.85]));                  // 엉덩이
  const scarf = add(S(tor(0.17, 0.06, 14), accent, [0, 1.56, 0], [1.1, 1, 0.9], [Math.PI / 2, 0, 0]));
  tails.push(add(S(box(0.09, 0.42, 0.035), accent, [0.1, 1.36, -0.24], [1, 1, 1], [0.25, 0, 0.12])));    // 목도리 꼬리
  tails.push(add(S(box(0.07, 0.3, 0.03), accentSoft, [0.2, 1.38, -0.22], [1, 1, 1], [0.3, 0, -0.1])));
  add(S(sph(0.07, 10, 8), accent, [0, 1.3, 0.2], [1, 1, 0.7]));                              // 가슴의 불씨 펜던트
  add(S(tor(0.09, 0.012, 12), accentSoft, [0, 1.3, 0.19]));
  for (const x of [-1, 1]) add(S(sph(0.14, 10, 8), leather, [x * 0.38, 1.54, 0], [1, 0.62, 1.05])); // 어깨 덧댐

  // ---- 망토: 세 폭으로 늘어져 안감이 보인다 ----
  const capeM = cloth;
  const caped: THREE.Object3D[] = [];
  for (const [x, w, rz, ry] of [[-0.2, 0.2, 0.05, 0.12], [0, 0.22, 0, 0], [0.2, 0.2, -0.05, -0.12]] as const) {
    caped.push(S(box(w, 0.98, 0.035), capeM, [x, 1.0, -0.27 - Math.abs(x) * 0.1], [1, 1, 1], [0.08, ry, rz]));
    caped.push(S(box(w * 0.92, 0.94, 0.02), clothDark, [x, 0.99, -0.25 - Math.abs(x) * 0.1], [1, 1, 1], [0.08, ry, rz]));
  }
  caped.push(S(box(0.7, 0.07, 0.06), capeM, [0, 1.48, -0.24], [1, 1, 1], [0.2, 0, 0]));
  for (const o of caped) add(o);

  const eyes: THREE.Object3D[] = [];
  // ---- 머리: 이마·턱·코·귀·눈(흰자·눈동자·하이라이트)·눈썹·입 ----
  add(S(sph(0.22, 18, 13), skin, [0, 1.8, 0], [0.92, 1.04, 0.96]));
  add(S(sph(0.17, 14, 10), skin, [0, 1.71, 0.05], [0.95, 0.9, 0.95]));            // 턱선
  add(S(cone(0.03, 0.09, 6), skinShade, [0, 1.77, 0.215], [1, 1, 1], [Math.PI / 2 + 0.2, 0, 0])); // 코
  for (const x of [-1, 1]) {
    add(S(sph(0.04, 8, 6), skinShade, [x * 0.2, 1.78, -0.01], [0.5, 1, 0.8]));    // 귀
    eyes.push(add(S(sph(0.036, 10, 8), mat("#f4f0e6", { r: 0.4 }), [x * 0.075, 1.81, 0.19], [1, 0.82, 0.55])));
    eyes.push(add(S(sph(0.021, 8, 6), mat("#2a1a10", { r: 0.3 }), [x * 0.077, 1.81, 0.207])));
    add(S(sph(0.007, 5, 4), mat("#ffffff", { e: "#ffffff", ei: 1 }), [x * 0.082 - 0.006, 1.818, 0.218]));
    add(S(box(0.075, 0.016, 0.02), hairM, [x * 0.078, 1.868, 0.19], [1, 1, 1], [0, 0, -x * 0.14]));  // 눈썹
    add(S(sph(0.03, 8, 6), mat("#e8a58a", { r: 0.8 }), [x * 0.12, 1.74, 0.17], [1, 0.6, 0.4]));       // 볼 홍조
  }
  add(S(box(0.07, 0.012, 0.015), mat("#8a4a40", { r: 0.7 }), [0, 1.71, 0.205]));                       // 입

  // ---- 머리카락(맨머리 때): 머리통 덮개 + 뒷머리 + 옆머리 + 앞머리 + 묶음 ----
  const hairParts: THREE.Object3D[] = [];
  const H = <T extends THREE.Object3D>(o: T) => { hairParts.push(o); add(o); return o; };
  H(S(sph(0.235, 16, 11), hairM, [0, 1.835, -0.02], [0.96, 1, 1.02]));
  H(S(sph(0.2, 12, 9), hairM, [0, 1.76, -0.1], [1, 1.15, 0.9]));
  for (const x of [-1, 1]) {
    H(S(cone(0.05, 0.3, 6), hairM, [x * 0.2, 1.73, 0.04], [1, 1, 1], [0, 0, x * 0.1]));
    H(S(cone(0.045, 0.24, 6), hairHi, [x * 0.1, 1.97, 0.14], [1, 1, 0.8], [-0.9, 0, x * 0.5]));
  }
  H(S(cone(0.055, 0.26, 6), hairHi, [0, 1.99, 0.16], [1, 1, 0.8], [-1.0, 0, 0]));
  H(S(cone(0.05, 0.2, 6), hairM, [-0.05, 1.98, 0.14], [1, 1, 0.8], [-0.95, 0, 0.5]));
  H(S(cone(0.07, 0.42, 6), hairM, [0.04, 1.62, -0.24], [1, 1, 0.9], [0.5, 0, 0.1]));                    // 묶은 뒷머리
  H(S(sph(0.05, 8, 6), accent, [0.02, 1.8, -0.22]));                                                    // 머리끈

  // ---- 팔다리 ----
  const legL = limb([0.42, 0.4], 0.1, pants, leather, "boot", leatherLight), legR = limb([0.42, 0.4], 0.1, pants, leather, "boot", leatherLight);
  legL.position.set(-0.14, 0.84, 0); legR.position.set(0.14, 0.84, 0);
  for (const l of [legL, legR]) l.add(S(sph(0.085, 8, 6), leatherLight, [0, -0.42, 0.06], [1, 0.8, 0.8])); // 무릎 보호대
  add(legL); add(legR);
  const armL = limb([0.32, 0.3], 0.075, cloth, skin, "hand", leather), armR = limb([0.32, 0.3], 0.075, cloth, skin, "hand", leather);
  armL.position.set(-0.43, 1.5, 0); armR.position.set(0.43, 1.5, 0);
  for (const a of [armL, armR]) a.add(S(cyl(0.083, 0.078, 0.2, 9), leather, [0, -0.5, 0]));              // 팔 보호대
  add(armL); add(armR);

  // ---- 검(점화술사는 지팡이로 대체) ----
  const bladeM = mat("#e6eaf1", { m: 0.5, r: 0.3 });
  const sword = new THREE.Group();
  const bladeP: THREE.Object3D[] = [
    S(box(0.085, 0.045, 0.95), bladeM, [0, 0, 0.72]),
    S(box(0.03, 0.05, 0.8), mat("#8c94a6", { m: 0.8, r: 0.3 }), [0, 0.004, 0.7]),                        // 피 홈
    S(cone(0.046, 0.2, 4), bladeM, [0, 0, 1.3], [1, 1, 0.55], [Math.PI / 2, 0, 0]),
    ...[0.52, 0.78, 1.04].map((z) => S(box(0.012, 0.052, 0.06), accent, [0, 0.003, z])),               // 불씨 문양
  ];
  const guardP: THREE.Object3D[] = [S(box(0.34, 0.055, 0.07), accentSoft, [0, 0, 0.18]), S(sph(0.04, 8, 6), accent, [-0.17, 0, 0.18]), S(sph(0.04, 8, 6), accent, [0.17, 0, 0.18]), S(box(0.08, 0.07, 0.05), accent, [0, 0, 0.2])];
  const gripP: THREE.Object3D[] = [S(cyl(0.03, 0.03, 0.2, 8), leather, [0, 0, 0.05], [1, 1, 1], [Math.PI / 2, 0, 0]), ...[0, 0.05, 0.1].map((z) => S(tor(0.032, 0.008, 8), leatherLight, [0, 0, z - 0.0], [1, 1, 1], [0, Math.PI / 2, 0])), S(sph(0.05, 8, 6), accent, [0, 0, -0.07])];
  const gradeM = mat("#ffffff", { e: "#ffffff", ei: 0.6 });
  const gem = S(sph(0.05, 8, 6), gradeM, [0, 0, -0.07]); gem.visible = false; // 자루 끝 보석(고급 이상)
  const runes = [0.62, 0.9].map((z) => S(box(0.014, 0.056, 0.05), gradeM, [0, 0.004, z])); runes.forEach((o) => (o.visible = false)); // 룬(희귀 이상)
  const swordParts = [...bladeP, ...guardP, ...gripP, gem, ...runes];
  sword.add(...swordParts);
  sword.position.set(0.45, 1.0, 0.1);
  root.add(sword);

  // ---- 직업별 외형 ----
  const looks: Record<string, THREE.Object3D[]> = { vanguard: [], tracker: [], igniter: [] };
  const L = <T extends THREE.Object3D>(id: string, o: T, parent: THREE.Object3D = root) => { o.traverse((c) => { if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).castShadow = true; }); parent.add(o); looks[id].push(o); return o; };

  // 선봉: 투구(볏·면갑·뺨가리개)·흉갑(불씨 문양)·치마갑·겹 어깨갑·정강이/팔뚝 보호구·큰 방패
  const red = mat("#b8322a", { r: 0.7 });
  L("vanguard", S(lathe([[0.0, 0.0], [0.245, 0.02], [0.262, 0.1], [0.225, 0.2], [0.12, 0.27], [0, 0.3]], 16), steel, [0, 1.74, 0], [1, 1, 1.03]));
  L("vanguard", S(tor(0.255, 0.022, 16), accentSoft, [0, 1.82, 0], [1, 1, 1.03], [Math.PI / 2, 0, 0]));
  L("vanguard", S(box(0.17, 0.045, 0.03), mat("#14161c", { r: 0.5 }), [0, 1.79, 0.255]));                          // 눈틈
  L("vanguard", S(box(0.04, 0.2, 0.04), steel, [0, 1.76, 0.255]));                                                // 코가리개
  for (const x of [-1, 1]) L("vanguard", S(box(0.04, 0.2, 0.15), steel, [x * 0.235, 1.73, 0.06], [1, 1, 1], [0, -x * 0.25, 0]));
  for (let i = 0; i < 6; i++) L("vanguard", S(sph(0.07 - i * 0.004, 8, 6), red, [0, 2.08 + (i < 3 ? i : 5 - i) * 0.015, 0.19 - i * 0.1], [0.55, 1.1, 1.3]));  // 붉은 깃털 볏
  L("vanguard", S(tor(0.12, 0.04, 12), steel, [0, 1.6, 0], [1.05, 1, 0.9], [Math.PI / 2, 0, 0]));                 // 목갑옷
  L("vanguard", S(lathe([[0.27, 1.0], [0.3, 1.1], [0.335, 1.3], [0.31, 1.46], [0.2, 1.52]]), steel, [0, 0, 0.012], [1.14, 1, 0.84]));
  L("vanguard", S(box(0.1, 0.16, 0.03), accent, [0, 1.3, 0.27], [1, 1, 1], [0, 0, Math.PI / 4]));                  // 가슴 문양
  L("vanguard", S(box(0.02, 0.4, 0.03), steelDark, [0, 1.25, 0.265]));
  for (let i = 0; i < 7; i++) { const a = -Math.PI * 0.62 + (i / 6) * Math.PI * 1.24; L("vanguard", S(box(0.12, 0.28, 0.025), i % 2 ? steel : steelDark, [Math.sin(a) * 0.32, 0.72, Math.cos(a) * 0.28], [1, 1, 1], [0.22 * Math.cos(a), a, -0.22 * Math.sin(a)])); } // 치마갑
  L("vanguard", S(cyl(0.29, 0.3, 0.07, 12), steelDark, [0, 0.94, 0], [1.1, 1, 0.8]));
  for (const x of [-1, 1]) {
    L("vanguard", S(new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), steel, [x * 0.4, 1.58, 0], [1, 1, 1.05], [0, 0, x * 0.2]));
    L("vanguard", S(new THREE.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), steelDark, [x * 0.43, 1.5, 0], [1, 1, 1.05], [0, 0, x * 0.3]));
    L("vanguard", S(tor(0.19, 0.016, 12), accentSoft, [x * 0.4, 1.58, 0], [1, 1, 1.05], [Math.PI / 2, 0, x * 0.2]));
  }
  for (const a of [armL, armR]) L("vanguard", S(cyl(0.09, 0.085, 0.22, 9), steel, [0, -0.53, 0]), a);
  for (const l of [legL, legR]) { L("vanguard", S(cyl(0.105, 0.09, 0.3, 9), steel, [0, -0.6, 0]), l); L("vanguard", S(sph(0.095, 8, 6), steel, [0, -0.42, 0.07], [1, 0.8, 0.8]), l); }
  const shield = new THREE.Group();
  shield.add(S(cyl(0.36, 0.36, 0.05, 16), steel, [0, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]), S(tor(0.36, 0.035, 18), steelDark, [0, 0, 0], [1, 1, 1], [0, Math.PI / 2, 0]),
    S(sph(0.1, 10, 8), accent, [-0.05, 0, 0], [0.6, 1, 1]), S(box(0.03, 0.5, 0.05), accentSoft, [-0.035, 0, 0]), S(box(0.03, 0.05, 0.5), accentSoft, [-0.035, 0, 0]));
  shield.position.set(-0.12, -0.5, 0.06); L("vanguard", shield, armL);

  // 추적자: 드리운 두건·복면·어깨 망토·가죽 조끼·교차 띠·화살통(깃털)·단검 둘·허벅지 칼집
  L("tracker", S(cone(0.29, 0.55, 12), cloth, [0, 2.0, -0.05], [1, 1, 1], [-0.18, 0, 0]));
  L("tracker", S(new THREE.SphereGeometry(0.255, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.68), cloth, [0, 1.8, -0.03], [1, 1.05, 1.04]));
  L("tracker", S(tor(0.2, 0.05, 14, Math.PI * 1.2), clothDark, [0, 1.8, 0.0], [1, 1.05, 1.05], [0.0, -Math.PI * 0.1 + Math.PI * 0.4, 0]));
  L("tracker", S(box(0.34, 0.15, 0.06), clothDark, [0, 1.69, 0.17], [1, 1, 1], [0.1, 0, 0]));                       // 복면
  L("tracker", S(cone(0.16, 0.34, 9), cloth, [0, 1.46, 0.0], [1.7, 1, 1.4], [Math.PI, 0, 0]));                      // 어깨 망토
  L("tracker", S(lathe([[0.26, 1.0], [0.3, 1.15], [0.325, 1.32], [0.3, 1.46], [0.2, 1.5]]), leatherLight, [0, 0, 0.01], [1.14, 1, 0.82]));
  for (const s of [1, -1]) L("tracker", S(box(0.07, 0.95, 0.03), leatherLight, [0, 1.25, 0.245], [1, 1, 1], [0, 0, s * 0.62]));
  L("tracker", S(box(0.07, 0.07, 0.04), accentSoft, [0, 1.27, 0.26]));
  for (const y of [1.05, 1.19]) L("tracker", S(box(0.1, 0.045, 0.03), accentSoft, [-0.11, y, 0.265]));
  const quiver = new THREE.Group();
  quiver.add(S(cyl(0.095, 0.075, 0.62, 10), leather), S(tor(0.092, 0.015, 10), accentSoft, [0, 0.25, 0], [1, 1, 1], [Math.PI / 2, 0, 0]));
  for (let i = 0; i < 5; i++) { const a = i * 1.3; quiver.add(S(cyl(0.007, 0.007, 0.3, 4), steelDark, [Math.cos(a) * 0.04, 0.42, Math.sin(a) * 0.04]), S(box(0.03, 0.1, 0.012), i % 2 ? accent : red, [Math.cos(a) * 0.04, 0.58, Math.sin(a) * 0.04], [1, 1, 1], [0, a, 0])); }
  quiver.position.set(0.1, 1.33, -0.35); quiver.rotation.z = 0.32; L("tracker", quiver);
  const dag = (len: number) => group(S(box(0.05, 0.03, len), bladeM, [0, 0, len / 2 + 0.1]), S(cone(0.03, 0.1, 4), bladeM, [0, 0, len + 0.15], [1, 0.6, 1], [Math.PI / 2, 0, 0]), S(box(0.12, 0.03, 0.04), accentSoft, [0, 0, 0.1]), S(cyl(0.022, 0.022, 0.14, 6), leather, [0, 0, 0.02], [1, 1, 1], [Math.PI / 2, 0, 0]));
  const dagL = dag(0.5); dagL.position.set(0, -0.62, 0.05); dagL.rotation.x = 0.5; L("tracker", dagL, armL);
  const dagR = dag(0.58); L("tracker", dagR, sword); // 오른손 단검: 검 그룹에 달려 공격 모션을 따라 움직인다
  const dagH = dag(0.34); dagH.position.set(-0.28, 0.74, 0.1); dagH.rotation.set(-1.1, 0, 0.15); L("tracker", dagH);
  L("tracker", S(box(0.17, 0.2, 0.13), leatherLight, [-0.28, 0.84, 0.1]));
  for (const x of [-1, 1]) L("tracker", S(cyl(0.09, 0.08, 0.22, 9), leather, [0, -0.53, 0]), x < 0 ? armL : armR);
  for (const l of [legL, legR]) L("tracker", S(cyl(0.108, 0.095, 0.26, 9), leatherLight, [0, -0.62, 0]), l);

  // 점화술사: 챙 넓은 모자(버클·별)·길게 끌리는 로브(불씨 단)·넓은 소매·끈 달린 부적·지팡이(고리·가지·구슬)·떠도는 불씨
  const hat = new THREE.Group();
  hat.add(S(cyl(0.44, 0.46, 0.035, 18), cloth), S(tor(0.45, 0.02, 18), accentSoft, [0, 0.02, 0], [1, 1, 1], [Math.PI / 2, 0, 0]),
    S(cone(0.24, 0.7, 12), cloth, [0.02, 0.37, -0.02], [1, 1, 1], [-0.14, 0, 0.12]), S(cone(0.1, 0.3, 8), cloth, [0.1, 0.78, -0.12], [1, 1, 1], [-0.5, 0, 0.5]),
    S(tor(0.235, 0.032, 14), clothDark, [0, 0.075, 0], [1, 1, 1], [Math.PI / 2, 0, 0]), S(box(0.09, 0.08, 0.03), accent, [0, 0.075, 0.235]),
    S(new THREE.OctahedronGeometry(0.05, 0), accent, [0.13, 0.62, 0.0]));
  hat.position.set(0, 1.97, 0); hat.rotation.x = -0.03; L("igniter", hat);
  L("igniter", S(lathe([[0.55, 0.0], [0.5, 0.2], [0.4, 0.55], [0.3, 0.85], [0.26, 0.95]], 16), cloth, [0, 0.0, 0], [1.05, 1, 0.95]));
  L("igniter", S(tor(0.54, 0.03, 18), accent, [0, 0.03, 0], [1.05, 1, 0.95], [Math.PI / 2, 0, 0]));
  L("igniter", S(tor(0.47, 0.02, 18), accentSoft, [0, 0.13, 0], [1.05, 1, 0.95], [Math.PI / 2, 0, 0]));
  L("igniter", S(cyl(0.3, 0.3, 0.1, 12), accentSoft, [0, 0.92, 0], [1.1, 1, 0.8]));                                  // 허리 띠
  L("igniter", S(box(0.1, 0.5, 0.03), accentSoft, [0.05, 0.62, 0.3], [1, 1, 1], [0.08, 0, 0.04]));                  // 앞자락 띠
  L("igniter", S(lathe([[0.2, 1.46], [0.26, 1.52], [0.2, 1.58], [0.12, 1.6]]), cloth, [0, 0, 0], [1.6, 1, 1.3]));     // 어깨 망토 깃
  for (const x of [-1, 1]) {
    L("igniter", S(cone(0.13, 0.5, 8), cloth, [x * 0.45, 1.0, 0.02], [1, 1, 1], [Math.PI, 0, x * 0.1]));          // 넓은 소매
    L("igniter", S(tor(0.12, 0.018, 10), accent, [x * 0.45, 0.73, 0.02], [1, 1, 1], [Math.PI / 2, 0, 0]));
  }
  for (let i = 0; i < 3; i++) { const x = -0.2 + i * 0.2; L("igniter", S(cyl(0.004, 0.004, 0.22, 3), steelDark, [x, 0.8, 0.3])); L("igniter", S(box(0.045, 0.06, 0.012), accent, [x, 0.65, 0.3], [1, 1, 1], [0, 0, (i - 1) * 0.15])); }
  const staff = new THREE.Group();
  staff.add(S(cyl(0.028, 0.034, 1.55, 7), leather, [0, 0, 0.65], [1, 1, 1], [Math.PI / 2, 0, 0]));
  for (const z of [0.15, 0.5]) staff.add(S(tor(0.036, 0.009, 8), accentSoft, [0, 0, z], [1, 1, 1], [0, 0, 0]));
  { const orb = S(sph(0.12, 12, 9), accent, [0, 0, 1.47]); orb.scale.z = 0.74; staff.add(orb); staff.add(S(tor(0.15, 0.012, 14), accentSoft, [0, 0, 1.42], [1, 1, 0.74], [0, 0, 0])); }
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; staff.add(S(cone(0.026, 0.24, 5), leather, [Math.cos(a) * 0.1, Math.sin(a) * 0.1, 1.33], [1, 1, 0.74], [Math.PI / 2 - Math.cos(a) * 0.55, Math.sin(a) * 0.4, 0])); }
  L("igniter", staff, sword);
  for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.3; L("igniter", S(sph(0.035, 6, 5), accent, [Math.cos(a) * 0.55, 1.5 + (i % 2) * 0.35, Math.sin(a) * 0.55])); } // 어깨 곁에 떠도는 불씨

  const capeBase = caped.map((o) => o.rotation.x), tailBase = tails.map((o) => o.rotation.x);
  /** 숨쉬기·눈 깜빡임·망토/목도리 나부낌(걸을수록 크게). 매 프레임 불러도 가볍다. */
  const tick = (t: number, speed: number) => {
    const blink = (t % 4.2) < 0.13 ? 0.1 : 1;
    for (const e of eyes) e.scale.y = e.userData.sy ??= e.scale.y, e.scale.y = (e.userData.sy as number) * blink;
    const sway = Math.sin(t * 2.2) * 0.03 + speed * (0.12 + Math.sin(t * 9) * 0.05);
    caped.forEach((o, i) => { o.rotation.x = capeBase[i] + sway; });
    tails.forEach((o, i) => { o.rotation.x = tailBase[i] + sway * 1.8 + Math.sin(t * 3 + i) * 0.04; });
  };
  let curTier = 0, curId: string | null = null;
  const gradeVisible = (o: THREE.Object3D) => o === gem ? curTier >= 1 : (runes as THREE.Object3D[]).includes(o) ? curTier >= 2 : true;
  const bladeOrig = bladeP.map((o) => ({ o, z: o.position.z, sx: o.scale.x, sz: o.scale.z }));
  let curBase = "";
  const SHAPES: Record<string, { len: number; wid: number; color: string; ember: number }> = {
    rustySword: { len: 0.88, wid: 1.15, color: "#9d8f80", ember: 0 },   // 짧고 두툼하고 녹슨 칼날
    emberBlade: { len: 1.1, wid: 0.9, color: "#f2d6b4", ember: 0.22 },   // 길고 얇고 잔불 빛이 도는 칼날
  };
  const shape = (baseId: string) => {
    curBase = baseId;
    const sh = SHAPES[baseId] ?? { len: 1, wid: 1, color: "#e6eaf1", ember: 0 };
    for (const b of bladeOrig) { b.o.position.z = b.z * sh.len; b.o.scale.x = b.sx * sh.wid; b.o.scale.z = b.sz * sh.len; }
    bladeM.color.set(sh.color);
    grade(curTier, curColor);
  };
  let curColor = "#ffffff";
  const grade = (tier: number, color: string) => {
    curColor = color;
    const t = Math.max(0, Math.min(4, Math.round(tier))); curTier = t;
    const emb = SHAPES[curBase]?.ember ?? 0;
    bladeM.emissive.set(t > 0 ? color : emb > 0 ? "#ff7a2a" : "#000000"); bladeM.emissiveIntensity = t > 0 ? [0, 0.18, 0.3, 0.5, 0.85][t] : emb;
    for (const o of [gem, ...runes]) o.visible = gradeVisible(o) && curId !== "igniter" && curId !== "tracker";
    gradeM.color.set(color); gradeM.emissive.set(color);
    gem.scale.setScalar(0.8 + t * 0.18);
  };
  const look = (id: string | null) => {
    curId = id;
    clothDark.color.copy(cloth.color).multiplyScalar(0.65);
    for (const k of Object.keys(looks)) for (const o of looks[k]) o.visible = k === id;
    for (const o of swordParts) o.visible = id !== "igniter" && id !== "tracker" && gradeVisible(o);
    const hairOn = id === null || id === "igniter";
    for (const o of hairParts) o.visible = hairOn;
    scarf.visible = id !== "vanguard";
    for (const o of caped) o.visible = id !== "igniter";
  };
  // 정적인 몸통 부품(허리띠·치마·목·머리·귀·볼 등)만 재질별로 합친다. 움직이거나(팔다리·망토·꼬리·눈·검) 켜고 끄는(직업별·머리카락·목도리) 부품은 그대로 둔다.
  const keep: THREE.Object3D[] = [...looks.vanguard, ...looks.tracker, ...looks.igniter, ...swordParts, ...hairParts, ...caped, ...eyes, ...tails, scarf, sword, legL, legR, armL, armR];
  for (const o of keep) o.userData.noMerge = true;
  mergeStatic(root, new Set([cloth, clothDark]));
  look(null);
  return { root, sword, cloth, limbs: { legL, legR, armL, armR }, offBlade: dagL, look, grade, shape, tick };
}
