// 마을 NPC 5명의 손모델. 몸 색(color)은 data/npcs.json 값을 쓰고, 복장·소품은 id별로 따로 만든다. 앞쪽은 +z.
import { mergeStatic } from "./mergeStatic";
import * as THREE from "three";

const std = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
const glow = (color: string, k = 1.3) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.5 });
type V = [number, number, number];
function M(g: THREE.BufferGeometry, m: THREE.Material, p: V, s: V = [1, 1, 1], r: V = [0, 0, 0]) { const o = new THREE.Mesh(g, m); o.position.set(...p); o.scale.set(...s); o.rotation.set(...r); o.castShadow = true; return o; }
const cyl = (a: number, b: number, h: number, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
const sph = (r: number) => new THREE.SphereGeometry(r, 12, 9);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cone = (r: number, h: number) => new THREE.ConeGeometry(r, h, 7);

interface Base { g: THREE.Group; cloth: THREE.Material; skin: THREE.Material; pants: THREE.Material; boots: THREE.Material }
/** 공통 몸: 다리·몸통·팔·머리. scale로 체격을 바꾼다. 얼굴(코·귀·눈·눈썹·입)·목·허리띠·장화 밑창까지 손으로 빚는다. */
function body(color: string, o: { w?: number; h?: number; skin?: string; pants?: string; sleeves?: boolean } = {}): Base {
  const g = new THREE.Group(), w = o.w ?? 1, h = o.h ?? 1;
  const cloth = std(color, { emissive: "#1c2230", emissiveIntensity: 0.3 }), skin = std(o.skin ?? "#d9b38c", { roughness: 0.7, emissive: "#5a3a24", emissiveIntensity: 0.25 });
  const pants = std(o.pants ?? "#3a3a44", { emissive: "#14141a", emissiveIntensity: 0.3 }), boots = std("#4a3426", { emissive: "#2a1a10", emissiveIntensity: 0.35 });
  const dark = std("#1a1410"), sole = std("#241a14", { roughness: 1 });
  const hipY = 0.86 * h, shY = 1.52 * h;
  for (const x of [-1, 1]) {
    // 다리: 엉덩이 축에서 앞뒤로 흔들 수 있게 한 묶음으로 만든다
    const leg = new THREE.Group(); leg.position.set(x * 0.15 * w, hipY, 0); leg.userData.walkLeg = x; g.add(leg);
    const L = (m: THREE.Mesh, dx = 0) => { m.position.x -= x * 0.15 * w; m.position.y -= hipY; void dx; leg.add(m); };
    L(M(cyl(0.11 * w, 0.09 * w, 0.8 * h, 9), pants, [x * 0.15 * w, 0.42 * h, 0]));
    L(M(sph(0.1 * w), pants, [x * 0.15 * w, 0.46 * h, 0.04], [1, 0.8, 0.8]));                             // 무릎
    L(M(cyl(0.115 * w, 0.125 * w, 0.2, 9), boots, [x * 0.15 * w, 0.17, 0]));                               // 장화 목
    L(M(box(0.2 * w, 0.13, 0.34), boots, [x * 0.15 * w, 0.07, 0.05]));
    L(M(sph(0.1 * w), boots, [x * 0.15 * w, 0.07, 0.2], [1, 0.7, 1]));                                     // 앞코
    L(M(box(0.21 * w, 0.03, 0.4), sole, [x * 0.15 * w, 0.015, 0.06]));                                     // 밑창
    // 팔: 어깨 축 묶음(소매·소맷부리·손)
    const arm = new THREE.Group(); arm.position.set(x * 0.4 * w, shY, 0); arm.userData.idleArm = x; g.add(arm);
    const A = (m: THREE.Mesh) => { m.position.x -= x * 0.4 * w; m.position.y -= shY; arm.add(m); };
    A(M(cyl(0.085 * w, 0.07 * w, 0.68 * h, 9), o.sleeves === false ? skin : cloth, [x * 0.42 * w, 1.2 * h, 0.04], [1, 1, 1], [0, 0, -x * 0.12]));
    A(M(cyl(0.078 * w, 0.082 * w, 0.06, 9), std("#6b4c35"), [x * 0.465 * w, 0.88 * h, 0.1], [1, 1, 1], [0, 0, -x * 0.12])); // 소맷부리
    A(M(sph(0.085 * w), skin, [x * 0.47 * w, 0.82 * h, 0.12]));
    g.add(M(sph(0.1 * w), o.sleeves === false ? skin : cloth, [x * 0.4 * w, 1.52 * h, 0]));                // 어깨
  }
  g.add(M(cyl(0.3 * w, 0.26 * w, 0.78 * h, 12), cloth, [0, 1.2 * h, 0]));
  g.add(M(cyl(0.285 * w, 0.29 * w, 0.09, 12), std("#4a3426"), [0, 0.88 * h, 0]));                          // 허리띠
  g.add(M(box(0.1 * w, 0.09, 0.03), std("#d98a3a", { metalness: 0.4 }), [0, 0.88 * h, 0.29 * w]));        // 버클
  g.add(M(box(0.64 * w, 0.28 * h, 0.36 * w), cloth, [0, 1.48 * h, 0]));
  g.add(M(cyl(0.09, 0.1, 0.14, 9), skin, [0, 1.65 * h, 0]));                                              // 목
  g.add(M(sph(0.22), skin, [0, 1.84 * h, 0], [0.94, 1.05, 0.98]));
  g.add(M(sph(0.16), skin, [0, 1.76 * h, 0.05], [0.95, 0.9, 0.95]));                                       // 턱선
  g.add(M(cone(0.03, 0.09), skin, [0, 1.82 * h, 0.215], [1, 1, 1], [Math.PI / 2 + 0.2, 0, 0]));            // 코
  for (const x of [-1, 1]) {
    g.add(M(sph(0.04), skin, [x * 0.2, 1.83 * h, -0.01], [0.5, 1, 0.8]));                                  // 귀
    g.add(M(sph(0.034), std("#f4f0e6"), [x * 0.075, 1.86 * h, 0.19], [1, 0.82, 0.55]));                    // 눈 흰자
    g.add(M(sph(0.022), dark, [x * 0.077, 1.86 * h, 0.205]));                                              // 눈동자
    g.add(M(box(0.07, 0.016, 0.02), dark, [x * 0.078, 1.915 * h, 0.19], [1, 1, 1], [0, 0, -x * 0.14]));    // 눈썹
  }
  g.add(M(box(0.07, 0.012, 0.015), std("#8a4a40"), [0, 1.76 * h, 0.205]));                                 // 입
  return { g, cloth, skin, pants, boots };
}

const N: Record<string, (color: string) => THREE.Group> = {
  priest(color) { // 사제: 긴 흰 로브 + 두건 + 목걸이의 불빛 + 등불 지팡이
    const b = body(color, { sleeves: true }), g = b.g, trim = std("#c9a24a", { metalness: 0.4, roughness: 0.5 });
    g.add(M(cyl(0.36, 0.62, 0.95), b.cloth, [0, 0.5, 0]));
    g.add(M(cyl(0.64, 0.64, 0.05), trim, [0, 0.04, 0]));
    g.add(M(new THREE.ConeGeometry(0.31, 0.5, 10), b.cloth, [0, 2.12, -0.02]));
    g.add(M(sph(0.27), b.cloth, [0, 1.86, -0.04], [1, 1, 1]));
    g.add(M(sph(0.2), b.skin, [0, 1.84, 0.06]));
    for (const x of [-1, 1]) g.add(M(sph(0.027), std("#1a1410"), [x * 0.07, 1.86, 0.25]));
    g.add(M(new THREE.TorusGeometry(0.24, 0.025, 6, 14, Math.PI), trim, [0, 1.55, 0.05], [1, 1, 1], [0.5, 0, Math.PI]));
    g.add(M(cyl(0.37, 0.4, 0.07, 14), trim, [0, 0.9, 0], [1, 1, 1]));                                          // 금 허리띠
    g.add(M(box(0.14, 0.7, 0.03), trim, [0, 0.58, 0.4], [1, 1, 1], [0.12, 0, 0]));                              // 앞자락 금 띠
    for (const x of [-1, 1]) { g.add(M(cyl(0.12, 0.2, 0.55, 8), b.cloth, [x * 0.5, 0.92, 0.05], [1, 1, 1], [0, 0, -x * 0.06])); g.add(M(new THREE.TorusGeometry(0.17, 0.02, 6, 12), trim, [x * 0.52, 0.64, 0.05], [1, 1, 1], [Math.PI / 2, 0, 0])); } // 늘어진 소매
    g.add(M(sph(0.07), glow("#ffb347", 1.8), [0, 1.34, 0.26]));
    g.add(M(cyl(0.025, 0.025, 2.1, 6), std("#5a3d22"), [0.55, 1.05, 0.25]));
    g.add(M(box(0.16, 0.2, 0.16), glow("#ffcf70", 1.5), [0.55, 2.2, 0.25]));
    g.add(M(new THREE.ConeGeometry(0.12, 0.12, 4), trim, [0.55, 2.36, 0.25]));
    return g;
  },
  smith(color) { // 대장장이: 떡 벌어진 체격 + 맨팔 + 가죽 앞치마 + 고글 + 수염 + 망치
    const b = body(color, { w: 1.2, h: 0.95, sleeves: false, pants: "#3b2f2a" }), g = b.g, leather = std("#4a3326"), steel = std("#8f98a6", { metalness: 0.7, roughness: 0.4 });
    g.add(M(box(0.62, 0.95, 0.1), leather, [0, 1.05, 0.34]));
    g.add(M(box(0.08, 0.5, 0.06), leather, [-0.2, 1.6, 0.3], [1, 1, 1], [0, 0, 0.3])); g.add(M(box(0.08, 0.5, 0.06), leather, [0.2, 1.6, 0.3], [1, 1, 1], [0, 0, -0.3]));
    g.add(M(box(0.3, 0.2, 0.08), std("#2a211b"), [0, 1.1, 0.4]));
    g.add(M(new THREE.SphereGeometry(0.235, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.4), std("#2a1d18"), [0, 1.86, -0.02]));
    g.add(M(box(0.3, 0.22, 0.12), std("#3a2a20"), [0, 1.7, 0.18], [1, 1, 1], [0.2, 0, 0]));
    g.add(M(new THREE.TorusGeometry(0.2, 0.035, 6, 14), std("#555a63"), [0, 1.98, 0.02], [1, 1, 1], [Math.PI / 2 - 0.2, 0, 0]));
    for (const x of [-1, 1]) g.add(M(cyl(0.05, 0.05, 0.06), steel, [x * 0.09, 2.0, 0.17], [1, 1, 1], [Math.PI / 2, 0, 0]));
    g.add(M(cyl(0.035, 0.04, 0.95, 6), std("#5a3d22"), [0.62, 0.98, 0.3], [1, 1, 1], [0.9, 0, 0]));
    g.add(M(box(0.34, 0.2, 0.2), steel, [0.62, 1.5, 0.62], [1, 1, 1], [0.9, 0, 0]));
    g.add(M(box(0.36, 0.06, 0.22), std("#555a63", { metalness: 0.6 }), [0.62, 1.5, 0.62], [1, 1, 1], [0.9, 0, 0]));   // 망치 머리 띠
    const hair = std("#3a2a20");
    for (const [x, y, z, r] of [[0, 1.66, 0.2, 0.1], [-0.08, 1.62, 0.2, 0.08], [0.08, 1.62, 0.2, 0.08], [0, 1.56, 0.18, 0.07]] as const) g.add(M(sph(r), hair, [x, y, z], [1, 1.2, 0.8])); // 수염 덩어리
    g.add(M(cone(0.09, 0.2), hair, [0, 1.48, 0.17], [1, 1, 0.8], [Math.PI, 0, 0]));
    for (const x of [-1, 1]) {
      g.add(M(sph(0.12), b.skin, [x * 0.5, 1.45, 0.04], [1, 1.3, 1]));                                               // 불끈 이두근
      g.add(M(cyl(0.1, 0.09, 0.2, 8), leather, [x * 0.5, 1.0, 0.1]));                                                // 가죽 팔목 보호대
      g.add(M(sph(0.045), std("#241a14"), [x * 0.42, 1.7, 0.22]));                                                   // 그을음 얼룩
    }
    g.add(M(box(0.5, 0.06, 0.04), std("#8f98a6", { metalness: 0.6 }), [0, 1.3, 0.4]));                                // 앞치마 쇠 단추 띠
    return g;
  },
  merchant(color) { // 상인: 챙 넓은 모자 + 두툼한 배낭(침낭·등불) + 목도리 + 동전주머니
    const b = body(color), g = b.g, brown = std("#6b4f35"), rope = std("#c9b27a");
    g.add(M(cyl(0.5, 0.5, 0.05, 14), std("#3a2f2a"), [0, 2.0, 0]));
    g.add(M(cyl(0.25, 0.3, 0.28, 12), std("#3a2f2a"), [0, 2.17, 0]));
    g.add(M(cyl(0.305, 0.305, 0.06, 12), std("#c46a3a"), [0, 2.07, 0]));
    g.add(M(new THREE.TorusGeometry(0.22, 0.07, 6, 14), std("#c46a3a"), [0, 1.62, 0.0], [1, 1, 1], [Math.PI / 2, 0, 0]));
    g.add(M(box(0.62, 0.8, 0.38), brown, [0, 1.15, -0.45]));
    g.add(M(cyl(0.14, 0.14, 0.72, 8), std("#a8845a"), [0, 1.7, -0.48], [1, 1, 1], [0, 0, Math.PI / 2]));
    g.add(M(box(0.64, 0.05, 0.4), rope, [0, 1.3, -0.45]));
    g.add(M(box(0.2, 0.26, 0.12), brown, [0.35, 0.82, -0.5]));
    g.add(M(cyl(0.07, 0.07, 0.14, 8), glow("#ffcf70", 1.2), [-0.4, 0.95, -0.5]));
    g.add(M(sph(0.1), brown, [-0.3, 0.88, 0.3]));
    g.add(M(box(0.62, 0.05, 0.05), rope, [0, 1.25, 0.3]));
    g.add(M(box(0.1, 0.38, 0.03), std("#c46a3a"), [0.14, 1.4, 0.22], [1, 1, 1], [-0.1, 0, 0.1]));                          // 목도리 꼬리
    g.add(M(cyl(0.012, 0.012, 0.3, 4), std("#c9a24a", { metalness: 0.5 }), [-0.22, 0.9, 0.3], [1, 1, 1], [0, 0, 0.5]));    // 주머니 줄
    for (let i = 0; i < 3; i++) g.add(M(cyl(0.035, 0.035, 0.012, 8), std("#e0b44a", { metalness: 0.6 }), [0.3, 0.76 + i * 0.015, 0.3 + i * 0.01], [1, 1, 1], [Math.PI / 2, 0, 0])); // 동전
    return g;
  },
  captain(color) { // 경비대장: 깃 달린 투구 + 가슴 갑옷 + 망토 + 창 + 방패
    const b = body(color, { w: 1.1, pants: "#2e2e38" }), g = b.g, steel = std("#aab2c0", { metalness: 0.75, roughness: 0.35 }), plume = std("#c0392b");
    g.add(M(box(0.7, 0.55, 0.44), steel, [0, 1.42, 0.02]));
    g.add(M(box(0.56, 0.16, 0.4), std("#4a3a2a"), [0, 0.98, 0]));
    for (const x of [-1, 1]) { g.add(M(sph(0.17), steel, [x * 0.42, 1.62, 0], [1, 0.7, 1])); g.add(M(box(0.17, 0.4, 0.2), steel, [x * 0.16, 0.5, 0.18])); }
    g.add(M(new THREE.SphereGeometry(0.26, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.62), steel, [0, 1.87, 0]));
    g.add(M(box(0.06, 0.2, 0.06), steel, [0, 1.8, 0.24]));
    g.add(M(box(0.05, 0.2, 0.5), plume, [0, 2.2, -0.05], [1, 1, 1], [-0.4, 0, 0]));
    g.add(M(box(0.62, 1.1, 0.04), std(color, { roughness: 0.9 }), [0, 1.05, -0.3], [1, 1, 1], [0.06, 0, 0]));
    g.add(M(cyl(0.03, 0.03, 2.6, 6), std("#5a3d22"), [-0.58, 1.3, 0.2]));
    g.add(M(new THREE.ConeGeometry(0.06, 0.32, 4), steel, [-0.58, 2.75, 0.2]));
    g.add(M(box(0.22, 0.34, 0.02), plume, [-0.58, 2.35, 0.2], [1, 1, 1], [0, 0, 0]));
    g.add(M(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 8), steel, [0.55, 1.15, -0.2], [1, 1, 1], [0, Math.PI / 2, 0]));
    g.add(M(sph(0.07), std("#c9a24a", { metalness: 0.5 }), [0.6, 1.15, -0.2]));
    const gold = std("#c9a24a", { metalness: 0.5 });
    g.add(M(new THREE.TorusGeometry(0.15, 0.04, 6, 12), steel, [0, 1.6, 0.04], [1.1, 1, 1], [Math.PI / 2, 0, 0]));       // 목갑옷
    g.add(M(box(0.3, 0.6, 0.03), std(color, { roughness: 0.9 }), [0, 0.7, 0.3]));                                         // 앞 덧옷 자락
    g.add(M(box(0.34, 0.04, 0.035), gold, [0, 0.42, 0.3]));
    g.add(M(box(0.1, 0.18, 0.02), gold, [0, 1.42, 0.245], [1, 1, 1], [0, 0, Math.PI / 4]));                                // 가슴 문장
    for (const x of [-1, 1]) { g.add(M(box(0.05, 0.26, 0.2), steel, [x * 0.24, 1.78, 0.1], [1, 1, 1], [0, -x * 0.3, 0])); g.add(M(cyl(0.085, 0.08, 0.3, 8), steel, [x * 0.47, 1.05, 0.1])); }  // 뺨가리개·팔 보호대
    g.add(M(new THREE.TorusGeometry(0.262, 0.02, 6, 16), gold, [0, 1.8, 0], [1, 1, 1], [Math.PI / 2, 0, 0]));              // 투구 테
    return g;
  },
  farmer(color) { // 농부(대사 없는 주민): 밀짚모자 + 멜빵 + 괭이
    const b = body(color, { skin: "#c99a6a", pants: "#4a3a2a" }), g = b.g, straw = std("#d9bf6a", { roughness: 1 });
    g.add(M(cyl(0.46, 0.46, 0.04, 14), straw, [0, 2.0, 0])); g.add(M(cyl(0.2, 0.26, 0.2, 12), straw, [0, 2.1, 0]));
    g.add(M(cyl(0.205, 0.205, 0.05, 12), std("#8a3a2a"), [0, 2.04, 0]));
    for (const x of [-1, 1]) g.add(M(box(0.07, 0.8, 0.05), std("#5a4a30"), [x * 0.16, 1.25, 0.31], [1, 1, 1], [0, 0, x * 0.08]));
    g.add(M(box(0.34, 0.2, 0.06), std("#5a4a30"), [0, 0.95, 0.31]));
    g.add(M(cyl(0.03, 0.035, 1.9, 6), std("#5a3d22"), [0.58, 1.0, 0.2], [1, 1, 1], [0.12, 0, 0.1]));
    g.add(M(box(0.3, 0.1, 0.05), std("#8f98a6", { metalness: 0.6 }), [0.66, 1.95, 0.3]));
    return g;
  },
  villager(color) { // 주민(대사 없음): 머리 수건 + 숄 + 빵 바구니
    const b = body(color, { w: 0.92, sleeves: true }), g = b.g, shawl = std("#8a5a3a"), cloth = std("#d9cbb0");
    g.add(M(cyl(0.34, 0.5, 0.85), b.cloth, [0, 0.55, 0]));
    g.add(M(new THREE.SphereGeometry(0.245, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.55), cloth, [0, 1.87, -0.02]));
    g.add(M(new THREE.TorusGeometry(0.3, 0.06, 6, 12, Math.PI * 1.2), shawl, [0, 1.52, 0.02], [1, 1, 1], [Math.PI / 2, 0, 0.5]));
    g.add(M(new THREE.CylinderGeometry(0.22, 0.17, 0.2, 10), std("#8a6a40"), [-0.5, 0.78, 0.3]));
    g.add(M(new THREE.TorusGeometry(0.2, 0.025, 5, 12, Math.PI), std("#8a6a40"), [-0.5, 0.92, 0.3], [1, 1, 1], [0, Math.PI / 2, 0]));
    for (const dx of [-0.07, 0.07]) g.add(M(new THREE.SphereGeometry(0.1, 7, 5), std("#c9944a"), [-0.5 + dx, 0.9, 0.3], [1, 0.7, 1.4]));
    return g;
  },
  riftkeeper(color) { // 균열지기: 해진 보라 망토 + 깊은 두건 속 빛나는 눈 + 수정 지팡이 + 떠도는 불씨
    const b = body(color, { skin: "#b79a8a" }), g = b.g, ember = glow("#ff7a2a", 1.8);
    g.add(M(cyl(0.34, 0.7, 1.15), b.cloth, [0, 0.55, 0]));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.add(M(new THREE.ConeGeometry(0.1, 0.35 + (i % 3) * 0.12, 4), b.cloth, [Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.62], [1, 1, 1], [Math.PI, 0, 0])); }
    g.add(M(new THREE.ConeGeometry(0.36, 0.7, 10), b.cloth, [0, 2.1, -0.03]));
    g.add(M(sph(0.28), b.cloth, [0, 1.86, -0.05]));
    g.add(M(sph(0.2), std("#1a1218"), [0, 1.84, 0.07]));
    for (const x of [-1, 1]) g.add(M(sph(0.035), ember, [x * 0.075, 1.86, 0.24]));
    g.add(M(cyl(0.025, 0.03, 2.2, 6), std("#3a2a30"), [0.6, 1.1, 0.25]));
    g.add(M(new THREE.OctahedronGeometry(0.15, 0), glow("#ff5a2a", 1.5), [0.6, 2.35, 0.25], [0.8, 1.5, 0.8]));
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.add(M(sph(0.045), ember, [Math.cos(a) * 0.85, 1.4 + Math.sin(i * 2.3) * 0.5, Math.sin(a) * 0.85])); }
    return g;
  },
};

export const hasNpcModel = (id: string) => id in N;
export function buildNpc(id: string, color: string): THREE.Group { const g = N[id](color); mergeStatic(g); return g; } // 팔·다리 묶음만 따로 움직이고 나머지는 재질별로 합친다
