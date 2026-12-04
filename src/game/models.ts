// 적 13종의 손으로 짠 모델. 단위 크기(몸 반지름 ≈ 1)로 만들고 size를 곱한다. 앞쪽은 +z.
// 반환한 body 그룹의 scale.y가 웅크림/눌림 연출에 쓰이므로 모든 부품은 body 안에 넣는다(발이 땅에 닿는 y=0 기준).
import { mergeStatic } from "./mergeStatic";
import * as THREE from "three";

type V = [number, number, number];
const std = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...o });
const glow = (color: string, k = 1.4) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.5 });
function M(g: THREE.BufferGeometry, m: THREE.Material, p: V, s: V = [1, 1, 1], r: V = [0, 0, 0]) {
  const o = new THREE.Mesh(g, m); o.position.set(...p); o.scale.set(...s); o.rotation.set(...r); o.castShadow = true; return o;
}
const ico = (r: number, d = 0) => new THREE.IcosahedronGeometry(r, d);
const cone = (r: number, h: number, n = 5) => new THREE.ConeGeometry(r, h, n);
const cyl = (rt: number, rb: number, h: number, n = 6) => new THREE.CylinderGeometry(rt, rb, h, n);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const oct = (r: number) => new THREE.OctahedronGeometry(r, 0);

/** 걸음 연출 표시: 이동 중 이 부품이 ph(±1)에 따라 앞뒤로 흔들린다 */
const S = <T extends THREE.Object3D>(o: T, ph: number): T => { o.userData.step = ph; return o; };
/** 팔 묶음: 어깨 위치를 축으로 하는 그룹에 부품을 담아, 걸을 때 다리와 엇갈려 흔들리게 한다 */
function arm(g: THREE.Group, shoulder: V, parts: THREE.Mesh[], ph: number) {
  const a = new THREE.Group(); a.position.set(...shoulder); a.userData.step = ph;
  for (const m of parts) { m.position.x -= shoulder[0]; m.position.y -= shoulder[1]; m.position.z -= shoulder[2]; a.add(m); }
  g.add(a);
}
/** 두 마디 다리: 몸에서 바깥·아래로 꺾여 발끝이 땅에 닿는다 */
function leg(g: THREE.Group, m: THREE.Material, x: number, z: number, h: number, t = 0.07, out = 0.35) {
  const sd = Math.sign(x) || 1;
  const ph = sd * (z >= 0 ? 1 : -1);
  g.add(S(M(cyl(t, t * 0.8, h * 0.6), m, [x + sd * out * 0.5, h * 0.78, z], [1, 1, 1], [0, 0, -sd * 0.7]), ph));
  g.add(S(M(cyl(t * 0.8, t * 0.4, h * 0.7), m, [x + sd * out, h * 0.35, z], [1, 1, 1], [0, 0, sd * 0.12]), ph));
}
function eyesAt(g: THREE.Group, em: THREE.Material, pts: [number, number, number, number?][]) { for (const [x, y, z, r] of pts) g.add(M(new THREE.SphereGeometry(r ?? 0.07, 8, 6), em, [x, y, z])); }

type Built = { body: THREE.Group; inner: THREE.Group };
type Builder = (mat: THREE.MeshStandardMaterial, em: THREE.MeshStandardMaterial, accent: string) => THREE.Group;

const B: Record<string, Builder> = {
  // ---------- 잿빛 초원 ----------
  ashCrawler(mat, em) { // 여섯 다리로 기는 재 벌레: 낮은 마디 몸통 + 큰 턱 + 등의 재 분출구
    const g = new THREE.Group(), plate = std("#2a2430");
    g.add(M(ico(0.8, 1), mat, [0, 0.55, 0.15], [1.05, 0.55, 1.25]));
    g.add(M(ico(0.62, 0), mat, [0, 0.6, -0.85], [1, 0.6, 1.1]));
    for (let i = 0; i < 3; i++) g.add(M(box(1.3 - i * 0.1, 0.1, 0.22), plate, [0, 0.92 - i * 0.04, 0.5 - i * 0.55], [1, 1, 1], [0.12 * (i - 1), 0, 0]));
    g.add(M(ico(0.5, 0), mat, [0, 0.55, 1.05], [0.95, 0.75, 0.9]));
    for (const x of [-1, 1]) { g.add(M(cone(0.1, 0.65, 5), plate, [x * 0.3, 0.38, 1.5], [1, 1, 1], [1.45, 0, x * 0.5])); }
    for (const z of [0.7, 0.1, -0.5]) for (const x of [-0.7, 0.7]) leg(g, plate, x, z, 0.6, 0.06, 0.5);
    for (let i = 0; i < 4; i++) g.add(M(cone(0.07, 0.3, 4), mat, [(i - 1.5) * 0.18, 1.0, -0.4 - (i % 2) * 0.3], [1, 1, 1], [-0.3, 0, 0]));
    eyesAt(g, em, [[-0.2, 0.75, 1.42, 0.07], [0.2, 0.75, 1.42, 0.07], [0, 0.88, 1.38, 0.05]]);
    return g;
  },
  ashSpitter(mat, em) { // 두꺼비꼴: 부푼 목주머니(발광) + 넓은 입 + 짧은 다리
    const g = new THREE.Group(), sac = glow("#9cff6c", 0.7);
    g.add(M(ico(0.85, 1), mat, [0, 0.75, 0], [1.1, 0.85, 1.05]));
    g.add(M(ico(0.55, 0), mat, [0, 0.95, 0.75], [1.05, 0.8, 0.9]));
    g.add(M(new THREE.SphereGeometry(0.5, 10, 8), Object.assign(sac.clone(), { transparent: true, opacity: 0.85 }), [0, 0.55, 0.85], [1, 0.9, 1]));
    g.add(M(box(0.8, 0.07, 0.3), std("#1f2a1d"), [0, 0.72, 1.18]));
    for (const x of [-1, 1]) { g.add(M(ico(0.3, 0), mat, [x * 0.75, 0.3, 0.45], [0.8, 0.9, 1.2])); g.add(M(ico(0.38, 0), mat, [x * 0.85, 0.34, -0.5], [0.8, 0.9, 1.3])); }
    for (let i = 0; i < 5; i++) g.add(M(cone(0.08, 0.4, 4), mat, [(i - 2) * 0.22, 1.5 - Math.abs(i - 2) * 0.12, -0.2], [1, 1, 1], [-0.25, 0, (i - 2) * 0.15]));
    for (const x of [-1, 1]) g.add(M(new THREE.SphereGeometry(0.17, 8, 6), mat, [x * 0.38, 1.4, 0.85]));
    eyesAt(g, em, [[-0.38, 1.42, 1.0, 0.09], [0.38, 1.42, 1.0, 0.09]]);
    return g;
  },
  ashCharger(mat, em) { // 재뿔 돌진자: 어깨가 솟은 멧돼지 + 큰 뿔
    const g = new THREE.Group(), horn = std("#d8c7a8", { roughness: 0.6 }), dark = std("#2a1c16");
    g.add(M(ico(0.85, 1), mat, [0, 0.85, -0.1], [0.9, 0.85, 1.35]));
    g.add(M(ico(0.55, 0), mat, [0, 1.15, 0.45], [1.05, 0.9, 0.95]));
    g.add(M(ico(0.5, 0), mat, [0, 0.95, 1.1], [0.8, 0.75, 1]));
    g.add(M(cyl(0.22, 0.3, 0.3, 6), dark, [0, 0.82, 1.62], [1, 1, 1], [Math.PI / 2, 0, 0]));
    for (const x of [-1, 1]) {
      g.add(M(cone(0.14, 0.95, 6), horn, [x * 0.5, 1.3, 1.1], [1, 1, 1], [0.9, 0, -x * 0.55]));
      g.add(M(cone(0.06, 0.32, 5), horn, [x * 0.2, 0.7, 1.55], [1, 1, 1], [-1.2, 0, -x * 0.5]));
      g.add(S(M(cyl(0.14, 0.11, 0.8, 6), mat, [x * 0.45, 0.4, 0.7]), x)); g.add(S(M(cyl(0.14, 0.11, 0.8, 6), mat, [x * 0.45, 0.4, -0.7]), -x));
    }
    for (let i = 0; i < 4; i++) g.add(M(cone(0.09, 0.4, 4), dark, [0, 1.65 - i * 0.12, 0.35 - i * 0.4], [1, 1, 1], [-0.2, 0, 0]));
    g.add(M(cone(0.07, 0.5, 4), mat, [0, 0.9, -1.35], [1, 1, 1], [-1.0, 0, 0]));
    eyesAt(g, em, [[-0.28, 1.12, 1.35, 0.07], [0.28, 1.12, 1.35, 0.07]]);
    return g;
  },
  boarKing(mat, em) { // 재뿔 멧돼지왕: 갑판 어깨 + 불씨 갈기 + 뿔 왕관 + 큰 엄니
    const g = B.ashCharger(mat, em, ""), horn = std("#e6d6b4", { roughness: 0.5 }), plate = std("#2f2420"), ember = glow("#ff5a2a", 1.2);
    for (let i = 0; i < 5; i++) g.add(M(box(1.2 - i * 0.12, 0.12, 0.5), plate, [0, 1.62 - i * 0.04, 0.8 - i * 0.45], [1, 1, 1], [0, 0, 0]));
    for (let i = 0; i < 7; i++) g.add(M(cone(0.1, 0.55 + (i % 3) * 0.12, 4), ember, [(i - 3) * 0.17, 1.85, 0.5 - Math.abs(i - 3) * 0.12], [1, 1, 1], [-0.4, 0, (i - 3) * 0.12]));
    for (const x of [-1, 1]) { g.add(M(cone(0.12, 0.7, 6), horn, [x * 0.38, 1.7, 1.0], [1, 1, 1], [0.3, 0, -x * 0.35])); g.add(M(cone(0.1, 0.9, 5), horn, [x * 0.32, 0.55, 1.75], [1, 1, 1], [-0.5, 0, x * 0.15])); }
    for (const z of [-0.9, 0.2, 1.0]) g.add(M(box(0.06, 0.08, 0.5), ember, [0.62, 1.05, z], [1, 1, 1], [0, 0, 0.5])); // 몸의 불씨 균열
    g.add(M(box(0.6, 0.5, 0.5), plate, [0, 1.3, 0.2], [1, 1, 1], [0.3, 0, 0]));
    return g;
  },
  cinderWarden(mat, em) { // 재티 파수꾼: 갑옷 골렘 + 가슴의 불씨 + 방패 팔
    const g = new THREE.Group(), stone = std("#34383f"), ember = glow("#ffb347", 1.6);
    for (const x of [-1, 1]) { g.add(M(box(0.5, 1.0, 0.55), mat, [x * 0.4, 0.5, 0], [1, 1, 1])); g.add(M(box(0.62, 0.2, 0.75), stone, [x * 0.4, 0.1, 0.08])); }
    g.add(M(box(1.4, 1.1, 0.9), mat, [0, 1.55, 0]));
    g.add(M(box(0.7, 0.55, 0.12), ember, [0, 1.55, 0.5]));
    g.add(M(box(1.0, 0.25, 0.7), stone, [0, 2.2, 0]));
    for (const x of [-1, 1]) {
      arm(g, [x * 0.95, 2.1, 0], [M(ico(0.42, 0), stone, [x * 0.95, 2.1, 0], [1, 0.8, 1]), M(box(0.42, 1.2, 0.42), mat, [x * 1.1, 1.3, 0.1]), M(box(0.6, 0.55, 0.6), stone, [x * 1.1, 0.55, 0.15])], -x);
    }
    g.add(M(box(0.6, 0.55, 0.6), mat, [0, 2.6, 0]));
    g.add(M(box(0.62, 0.1, 0.1), em, [0, 2.62, 0.32]));
    g.add(M(cone(0.12, 0.5, 4), stone, [0, 3.0, -0.05]));
    for (const x of [-1, 1]) g.add(M(cone(0.1, 0.4, 4), stone, [x * 0.95, 2.5, 0], [1, 1, 1], [0, 0, -x * 0.3]));
    return g;
  },
  // ---------- 가라앉은 숲 ----------
  mireLeech(mat, em) { // 늪거머리: 마디진 긴 몸 + 빨판 입
    const g = new THREE.Group(), ring = std("#1c261d"), mouth = glow("#d6ff6c", 0.5);
    for (let i = 0; i < 6; i++) { const t = 1 - i * 0.12; g.add(M(ico(0.55 * t, 0), i % 2 ? mat : ring, [Math.sin(i * 0.9) * 0.12, 0.5 * t + 0.1, 0.9 - i * 0.55], [1.1, 0.8, 1.15])); }
    g.add(M(cyl(0.34, 0.45, 0.25, 8), ring, [0, 0.62, 1.2], [1, 1, 1], [Math.PI / 2, 0, 0]));
    g.add(M(cyl(0.22, 0.22, 0.1, 8), mouth, [0, 0.62, 1.34], [1, 1, 1], [Math.PI / 2, 0, 0]));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(M(cone(0.03, 0.14, 3), std("#e8e8c8"), [Math.cos(a) * 0.2, 0.62 + Math.sin(a) * 0.2, 1.3], [1, 1, 1], [Math.PI / 2, 0, 0])); }
    g.add(M(box(0.05, 0.5, 0.8), mat, [0, 0.5, -2.2], [1, 1, 1], [0.15, 0, 0]));
    eyesAt(g, em, [[-0.22, 0.88, 1.05, 0.05], [0.22, 0.88, 1.05, 0.05]]);
    return g;
  },
  sporeCaster(mat, em) { // 포자 던지는 것: 버섯 몸 + 점박이 갓 + 빛나는 포자
    const g = new THREE.Group(), cap = std("#5a3d6e"), spot = glow("#ff8cf0", 0.9), gill = std("#2a2034");
    g.add(M(cyl(0.38, 0.55, 1.3, 8), mat, [0, 0.65, 0]));
    g.add(M(new THREE.SphereGeometry(1.15, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), cap, [0, 1.25, 0], [1, 0.8, 1]));
    g.add(M(cyl(1.0, 0.45, 0.14, 12), gill, [0, 1.22, 0]));
    for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.35 + (i % 3) * 0.25; g.add(M(new THREE.SphereGeometry(0.09 + (i % 2) * 0.04, 6, 5), spot, [Math.cos(a) * r, 1.95 - r * 0.45, Math.sin(a) * r])); }
    for (const x of [-1, 1]) g.add(M(cyl(0.07, 0.05, 0.7, 5), mat, [x * 0.55, 0.65, 0.2], [1, 1, 1], [0.5, 0, -x * 0.6]));
    for (let i = 0; i < 4; i++) g.add(M(cone(0.12, 0.3, 5), mat, [Math.cos(i * 1.6) * 0.5, 0.12, Math.sin(i * 1.6) * 0.5], [1, 1, 1], [0, 0, 0.3]));
    eyesAt(g, em, [[-0.18, 0.95, 0.38, 0.09], [0.18, 0.95, 0.38, 0.09]]);
    return g;
  },
  bogBrute(mat, em) { // 늪 몰이꾼: 구부정한 거구 + 땅에 끌리는 긴 팔 + 통나무 몽둥이 + 이끼
    const g = new THREE.Group(), moss = std("#4a6a3a"), wood = std("#4a3320");
    g.add(M(ico(0.9, 1), mat, [0, 1.15, -0.1], [1.15, 1.15, 1]));
    g.add(M(ico(0.5, 0), mat, [0, 1.45, 0.75], [1, 0.9, 1]));
    for (const x of [-1, 1]) {
      g.add(S(M(cyl(0.2, 0.28, 0.9, 6), mat, [x * 0.4, 0.45, 0]), x)); g.add(M(box(0.38, 0.14, 0.55), moss, [x * 0.4, 0.07, 0.1]));
      arm(g, [x * 0.8, 1.5, 0.1], [M(cyl(0.17, 0.12, 1.3, 6), mat, [x * 1.0, 0.95, 0.35], [1, 1, 1], [0.5, 0, -x * 0.2]), M(ico(0.3, 0), mat, [x * 1.05, 0.38, 0.75])], -x);
      g.add(M(cone(0.09, 0.4, 5), std("#d8cdb0"), [x * 0.28, 1.2, 1.1], [1, 1, 1], [-1.0, 0, 0]));
    }
    g.add(M(cyl(0.16, 0.22, 1.7, 6), wood, [1.15, 1.0, 1.0], [1, 1, 1], [0.9, 0, -0.2]));
    g.add(M(cyl(0.3, 0.2, 0.5, 6), wood, [1.45, 1.65, 1.55], [1, 1, 1], [0.9, 0, -0.2]));
    for (let i = 0; i < 5; i++) g.add(M(ico(0.2 + (i % 2) * 0.08, 0), moss, [(i - 2) * 0.32, 1.95 - Math.abs(i - 2) * 0.12, -0.25 - (i % 2) * 0.15], [1, 0.55, 1]));
    eyesAt(g, em, [[-0.2, 1.55, 1.15, 0.07], [0.2, 1.55, 1.15, 0.07]]);
    return g;
  },
  mireMother(mat, em) { // 늪의 어미: 부푼 몸 + 촉수 + 빛나는 알주머니 + 갈대 왕관
    const g = new THREE.Group(), egg = glow("#c8ff4a", 0.9), reed = std("#6b8a3a");
    g.add(M(ico(1.0, 1), mat, [0, 1.0, 0], [1.25, 1.0, 1.2]));
    g.add(M(ico(0.6, 0), mat, [0, 1.6, 0.85], [1.1, 0.9, 1]));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; for (let k = 0; k < 3; k++) { const r = 1.0 + k * 0.45; g.add(M(ico(0.2 - k * 0.04, 0), mat, [Math.cos(a) * r, 0.3 - k * 0.04, Math.sin(a) * r * 0.9])); } }
    for (let i = 0; i < 6; i++) { const a = i * 1.1; g.add(M(new THREE.SphereGeometry(0.22, 8, 6), Object.assign(egg.clone(), { transparent: true, opacity: 0.85 }), [Math.cos(a) * 0.95, 1.3 + (i % 2) * 0.35, -0.5 - Math.abs(Math.sin(a)) * 0.35])); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI - Math.PI / 2; g.add(M(cone(0.06, 1.0 + (i % 3) * 0.3, 4), reed, [Math.sin(a) * 0.8, 2.1, -0.1 + Math.cos(a) * 0.15], [1, 1, 1], [0, 0, -Math.sin(a) * 0.5])); }
    g.add(M(box(0.9, 0.08, 0.3), std("#16200f"), [0, 1.42, 1.38]));
    eyesAt(g, em, [[-0.3, 1.75, 1.35, 0.11], [0.3, 1.75, 1.35, 0.11], [0, 1.95, 1.2, 0.08]]);
    return g;
  },
  // ---------- 유리 사막 ----------
  glassScuttler(mat, em) { // 유리 전갈: 마디 몸 + 집게 + 유리 침 꼬리
    const g = new THREE.Group(), gl = std("#9fe8f2", { roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.85 }), shell = std("#6a5a3a");
    g.add(M(ico(0.75, 1), mat, [0, 0.5, 0.25], [1.1, 0.5, 1.2]));
    for (let i = 0; i < 3; i++) g.add(M(box(1.1 - i * 0.12, 0.12, 0.3), shell, [0, 0.82, 0.55 - i * 0.45]));
    for (let i = 0; i < 5; i++) { const t = i / 4; g.add(M(ico(0.28 - t * 0.08, 0), mat, [0, 0.55 + Math.sin(t * 1.9) * 0.9, -0.95 - Math.cos(t * 1.9) * 0.1 - t * 0.2 + 0.2])); }
    g.add(M(cone(0.12, 0.5, 4), gl, [0, 1.62, -0.7], [1, 1, 1], [2.3, 0, 0]));
    for (const x of [-1, 1]) {
      g.add(M(cyl(0.08, 0.1, 0.75, 5), mat, [x * 0.6, 0.45, 1.05], [1, 1, 1], [1.2, 0, -x * 0.5]));
      g.add(M(box(0.38, 0.14, 0.55), mat, [x * 0.8, 0.45, 1.5], [1, 1, 1], [0, x * 0.3, 0]));
      g.add(M(cone(0.1, 0.4, 4), gl, [x * 0.9, 0.45, 1.85], [1, 1, 1], [Math.PI / 2, 0, 0]));
    }
    for (const z of [0.5, 0, -0.5]) for (const x of [-0.8, 0.8]) leg(g, shell, x, z, 0.55, 0.05, 0.5);
    for (let i = 0; i < 3; i++) g.add(M(oct(0.13), gl, [(i - 1) * 0.3, 0.95, 0.2 - i * 0.1], [0.7, 1.6, 0.7]));
    eyesAt(g, em, [[-0.18, 0.72, 0.95, 0.06], [0.18, 0.72, 0.95, 0.06]]);
    return g;
  },
  shardSpitter(mat, em) { // 파편 사수: 공중에 뜬 수정 핵 + 도는 파편 고리 + 발광 눈
    const g = new THREE.Group(), gl = std("#a8f0ff", { roughness: 0.2, transparent: true, opacity: 0.88 });
    g.add(M(oct(0.75), mat, [0, 1.15, 0], [0.9, 1.5, 0.9]));
    g.add(M(new THREE.SphereGeometry(0.3, 10, 8), em, [0, 1.15, 0.35]));
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, r = 1.15; g.add(M(oct(0.17), gl, [Math.cos(a) * r, 1.1 + Math.sin(i * 2) * 0.28, Math.sin(a) * r], [0.6, 1.8, 0.6], [Math.sin(a) * 0.4, a, 0.3])); }
    for (let i = 0; i < 4; i++) g.add(M(cone(0.14, 0.7, 4), gl, [(i - 1.5) * 0.2, 0.35, 0], [1, 1, 1], [Math.PI, 0, (i - 1.5) * 0.15]));
    g.add(M(new THREE.CircleGeometry(0.7, 12), new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.25 }), [0, 0.03, 0], [1, 1, 1], [-Math.PI / 2, 0, 0]));
    return g;
  },
  duneRusher(mat, em) { // 모래 폭주자: 도마뱀꼴 + 등 지느러미 + 투구 같은 머리
    const g = new THREE.Group(), fin = std("#c9a55a"), spike = std("#e8dcc0");
    g.add(M(ico(0.8, 1), mat, [0, 0.8, -0.15], [0.8, 0.75, 1.7]));
    g.add(M(ico(0.5, 0), mat, [0, 0.95, 1.15], [0.85, 0.8, 1.15]));
    g.add(M(cone(0.4, 0.9, 5), mat, [0, 0.85, 1.9], [1, 1, 1], [Math.PI / 2, 0, 0]));
    for (let i = 0; i < 6; i++) g.add(M(box(0.06, 0.75 - Math.abs(i - 2) * 0.1, 0.4), fin, [0, 1.35 - Math.abs(i - 2) * 0.05, 0.9 - i * 0.4], [1, 1, 1], [0.15, 0, 0]));
    for (const x of [-1, 1]) { for (const z of [0.7, -0.8]) { g.add(S(M(cyl(0.16, 0.12, 0.9, 5), mat, [x * 0.5, 0.45, z], [1, 1, 1], [0, 0, x * 0.2]), x * Math.sign(z))); g.add(M(box(0.3, 0.1, 0.45), fin, [x * 0.58, 0.05, z + 0.1])); }
      g.add(M(cone(0.08, 0.55, 5), spike, [x * 0.28, 1.3, 1.45], [1, 1, 1], [0.9, 0, -x * 0.3])); }
    g.add(M(cone(0.15, 1.1, 5), mat, [0, 0.7, -1.7], [1, 1, 1], [-1.4, 0, 0]));
    eyesAt(g, em, [[-0.3, 1.05, 1.35, 0.08], [0.3, 1.05, 1.35, 0.08]]);
    return g;
  },
  glassColossus(mat, em) { // 유리 거상: 수정 몸통 + 기둥 다리 + 거대한 수정 팔 + 떠도는 파편
    const g = new THREE.Group(), gl = std("#bfe9f2", { roughness: 0.15, metalness: 0.15, transparent: true, opacity: 0.88 }), core = glow("#ffffff", 1.8);
    for (const x of [-1, 1]) { g.add(S(M(cyl(0.38, 0.5, 1.5, 6), mat, [x * 0.55, 0.75, 0]), x)); g.add(M(box(0.9, 0.2, 1.1), gl, [x * 0.55, 0.1, 0.1])); }
    g.add(M(oct(1.05), mat, [0, 2.0, 0], [1.25, 1.35, 0.95]));
    g.add(M(new THREE.SphereGeometry(0.34, 10, 8), core, [0, 2.0, 0.55]));
    for (const x of [-1, 1]) {
      arm(g, [x * 1.45, 2.8, 0], [M(oct(0.5), gl, [x * 1.45, 2.8, 0], [1, 0.8, 1]), M(cyl(0.3, 0.22, 1.5, 6), mat, [x * 1.7, 1.9, 0.15], [1, 1, 1], [0, 0, -x * 0.2]), M(oct(0.5), gl, [x * 1.85, 0.95, 0.25], [1, 1.5, 1]), M(cone(0.14, 0.8, 4), gl, [x * 1.85, 0.4, 0.5], [1, 1, 1], [Math.PI, 0, 0])], -x);
    }
    g.add(M(oct(0.55), mat, [0, 3.2, 0.05], [1, 1.1, 1]));
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.add(M(cone(0.16, 1.0, 4), gl, [Math.cos(a) * 0.5, 3.75, Math.sin(a) * 0.5], [1, 1, 1], [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3])); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(M(oct(0.17), gl, [Math.cos(a) * 2.3, 2.0 + Math.sin(i * 3) * 0.7, Math.sin(a) * 2.3], [0.6, 1.8, 0.6], [0.3, a, 0.2])); }
    eyesAt(g, em, [[-0.2, 3.25, 0.5, 0.1], [0.2, 3.25, 0.5, 0.1]]);
    return g;
  },
  // ---------- 얼어붙은 성채 ----------
  rimeHound(mat, em) { // 서리 사냥개: 마른 사냥개 몸 + 길쭉한 주둥이 + 등의 얼음 가시 + 고드름 꼬리
    const g = new THREE.Group(), ice = std("#cfeefa", { roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.9 }), fang = std("#f2fbff");
    g.add(M(ico(0.5, 1), mat, [0, 0.82, -0.15], [0.78, 0.82, 1.45])); // 몸통
    g.add(M(ico(0.42, 1), mat, [0, 0.95, 0.42], [0.95, 0.95, 0.9])); // 가슴
    g.add(M(ico(0.3, 1), mat, [0, 1.05, 0.95], [0.9, 0.85, 1])); // 머리
    g.add(M(cyl(0.12, 0.17, 0.5, 6), mat, [0, 0.95, 1.32], [1, 1, 1], [Math.PI / 2, 0, 0])); // 주둥이
    g.add(M(cone(0.025, 0.12, 4), fang, [-0.07, 0.84, 1.52], [1, 1, 1], [Math.PI, 0, 0])); g.add(M(cone(0.025, 0.12, 4), fang, [0.07, 0.84, 1.52], [1, 1, 1], [Math.PI, 0, 0]));
    for (const x of [-1, 1]) {
      g.add(M(cone(0.1, 0.34, 4), mat, [x * 0.16, 1.4, 0.82], [1, 1, 1], [-0.25, 0, -x * 0.25])); // 귀
      leg(g, mat, x * 0.2, 0.62, 0.9, 0.09, 0.12); leg(g, mat, x * 0.22, -0.55, 0.9, 0.1, 0.12);
    }
    for (let i = 0; i < 6; i++) g.add(M(cone(0.07 + (i % 2) * 0.02, 0.38 + (i % 3) * 0.1, 4), ice, [0, 1.25 - i * 0.04, 0.7 - i * 0.28], [1, 1, 1], [-0.2, 0, 0])); // 등 가시
    for (let i = 0; i < 3; i++) g.add(M(cone(0.05, 0.4 - i * 0.08, 4), ice, [0, 0.9 - i * 0.12, -0.78 - i * 0.2], [1, 1, 1], [-1.35 - i * 0.2, 0, 0])); // 꼬리
    eyesAt(g, em, [[-0.12, 1.12, 1.2, 0.05], [0.12, 1.12, 1.2, 0.05]]);
    return g;
  },
  icicleArcher(mat, em) { // 고드름 궁수: 후드 쓴 마른 형체 + 얼음 활 + 등의 고드름 화살통
    const g = new THREE.Group(), ice = std("#cfeefa", { roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.9 }), cloth = std("#30445a"), core = glow("#9fe8ff", 1.4);
    for (const x of [-1, 1]) g.add(S(M(cyl(0.09, 0.07, 0.8, 5), cloth, [x * 0.16, 0.4, 0]), x));
    g.add(M(cone(0.42, 1.0, 7), cloth, [0, 0.95, 0], [1, 1, 0.9])); // 로브
    g.add(M(cyl(0.2, 0.28, 0.6, 6), mat, [0, 1.4, 0])); // 가슴
    g.add(M(ico(0.2, 1), mat, [0, 1.85, 0.03])); // 머리
    g.add(M(cone(0.26, 0.55, 6), cloth, [0, 2.0, -0.08], [1, 1, 1], [-0.25, 0, 0])); // 후드
    for (const x of [-1, 1]) g.add(M(cone(0.08, 0.32, 4), ice, [x * 0.32, 1.7, -0.02], [1, 1, 1], [0, 0, -x * 0.9])); // 어깨 고드름
    arm(g, [-0.3, 1.55, 0.05], [M(cyl(0.065, 0.055, 0.7, 5), mat, [-0.34, 1.2, 0.3], [1, 1, 1], [-0.9, 0, 0.1])], 1); // 활 든 팔
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.035, 5, 14, Math.PI), ice);
    bow.position.set(-0.34, 1.3, 0.62); bow.rotation.set(0, 0, Math.PI / 2); bow.castShadow = true; g.add(bow); // 활
    g.add(M(cyl(0.008, 0.008, 1.0, 3), std("#ffffff"), [-0.34, 1.3, 0.62]));
    g.add(M(cone(0.04, 0.4, 4), core, [-0.34, 1.3, 0.78], [1, 1, 1], [Math.PI / 2, 0, 0])); // 시위에 건 화살
    arm(g, [0.3, 1.55, 0.05], [M(cyl(0.065, 0.055, 0.7, 5), mat, [0.34, 1.2, 0.2], [1, 1, 1], [-0.5, 0, -0.1])], -1);
    for (let i = 0; i < 5; i++) g.add(M(cone(0.045, 0.55 + (i % 2) * 0.12, 4), ice, [(i - 2) * 0.07, 1.75 + (i % 2) * 0.05, -0.3], [1, 1, 1], [-0.15, 0, (i - 2) * 0.1])); // 화살통
    eyesAt(g, em, [[-0.08, 1.87, 0.22, 0.04], [0.08, 1.87, 0.22, 0.04]]);
    return g;
  },
  frostKnight(mat, em) { // 서리 기사: 두꺼운 판금 + 뿔 투구 + 큰 방패 + 얼음 대검
    const g = new THREE.Group(), plate = std("#8aa0b8", { roughness: 0.4, metalness: 0.5 }), ice = std("#cfeefa", { roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.9 }), cape = std("#243349");
    for (const x of [-1, 1]) { g.add(S(M(box(0.42, 0.9, 0.46), mat, [x * 0.3, 0.45, 0]), x)); g.add(M(box(0.5, 0.18, 0.64), plate, [x * 0.3, 0.09, 0.08])); }
    g.add(M(box(0.95, 0.95, 0.62), mat, [0, 1.35, 0])); // 몸통
    g.add(M(box(0.8, 0.5, 0.1), plate, [0, 1.4, 0.34])); // 가슴판
    g.add(M(box(0.98, 0.14, 0.66), plate, [0, 0.9, 0])); // 허리띠
    g.add(M(box(0.8, 1.1, 0.06), cape, [0, 1.25, -0.36], [1, 1, 1], [0.12, 0, 0])); // 망토
    g.add(M(ico(0.3, 0), plate, [0, 2.05, 0], [1, 1.05, 1])); // 투구
    g.add(M(box(0.34, 0.07, 0.06), em, [0, 2.05, 0.28])); // 눈 틈
    for (const x of [-1, 1]) {
      g.add(M(cone(0.07, 0.5, 5), ice, [x * 0.28, 2.3, 0], [1, 1, 1], [0, 0, -x * 0.55])); // 뿔
      g.add(M(ico(0.3, 0), plate, [x * 0.62, 1.85, 0], [1, 0.7, 1])); // 어깨
      g.add(M(cone(0.08, 0.35, 4), ice, [x * 0.7, 2.15, 0], [1, 1, 1], [0, 0, -x * 0.5])); // 어깨 가시
    }
    arm(g, [-0.62, 1.8, 0], [M(box(0.28, 0.9, 0.3), mat, [-0.68, 1.3, 0.1]), M(box(0.2, 1.3, 0.85), plate, [-0.9, 1.25, 0.28]), M(cone(0.1, 0.3, 4), ice, [-0.9, 1.25, 0.76], [1, 1, 1], [Math.PI / 2, 0, 0])], 1); // 방패 팔
    arm(g, [0.62, 1.8, 0], [M(box(0.28, 0.9, 0.3), mat, [0.68, 1.3, 0.1]), M(box(0.12, 1.9, 0.2), ice, [0.74, 1.4, 0.7], [1, 1, 1], [0.7, 0, 0]), M(box(0.4, 0.1, 0.1), plate, [0.74, 0.85, 0.4])], -1); // 대검 팔
    return g;
  },
  frozenLord(mat, em) { // 서리 성주: 얼음 왕관 + 서리 망토 + 가슴의 푸른 핵 + 거대한 얼음 주먹 + 맴도는 얼음 조각
    const g = new THREE.Group(), ice = std("#cfeefa", { roughness: 0.15, metalness: 0.15, transparent: true, opacity: 0.9 }), cloth = std("#1f2f45"), core = glow("#9fe8ff", 2.0), plate = std("#7d97b3", { roughness: 0.4, metalness: 0.5 });
    g.add(M(cone(0.95, 1.7, 8), cloth, [0, 0.85, 0], [1, 1, 0.9])); // 로브 하의
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; g.add(M(cone(0.12, 0.55 + (i % 3) * 0.15, 4), ice, [Math.cos(a) * 0.85, 0.28, Math.sin(a) * 0.85], [1, 1, 1], [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3])); } // 얼어붙은 옷단
    g.add(M(ico(0.78, 1), mat, [0, 2.1, 0], [1.1, 1.15, 0.85])); // 몸통
    g.add(M(new THREE.SphereGeometry(0.26, 10, 8), core, [0, 2.1, 0.58])); // 푸른 핵
    g.add(M(box(1.5, 0.14, 0.9), plate, [0, 2.65, 0])); // 어깨 갑옷띠
    g.add(M(ico(0.4, 1), mat, [0, 3.1, 0.04])); // 머리
    for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3; g.add(M(cone(0.09, 0.5 + (i % 2 ? 0.25 : 0), 4), ice, [Math.sin(a) * 0.42, 3.45 + (i % 2) * 0.05, Math.cos(a) * 0.1 - 0.1], [1, 1, 1], [0, 0, -Math.sin(a) * 0.6])); } // 왕관
    g.add(M(box(0.8, 1.9, 0.08), cloth, [0, 2.0, -0.58], [1, 1, 1], [0.1, 0, 0])); // 망토
    for (let i = 0; i < 5; i++) g.add(M(cone(0.1, 0.8 - Math.abs(i - 2) * 0.12, 4), ice, [(i - 2) * 0.3, 3.0 - Math.abs(i - 2) * 0.25, -0.65], [1, 1, 1], [-0.5, 0, (i - 2) * 0.15])); // 망토 가시
    for (const x of [-1, 1]) {
      g.add(M(ico(0.5, 0), plate, [x * 1.1, 2.75, 0], [1, 0.75, 1]));
      g.add(M(cone(0.14, 0.7, 4), ice, [x * 1.25, 3.2, 0], [1, 1, 1], [0, 0, -x * 0.5]));
      arm(g, [x * 1.1, 2.7, 0], [M(cyl(0.3, 0.22, 1.5, 6), mat, [x * 1.3, 1.95, 0.2], [1, 1, 1], [0.15, 0, -x * 0.15]), M(ico(0.5, 0), ice, [x * 1.4, 1.1, 0.35], [1, 1.2, 1]), M(cone(0.14, 0.7, 4), ice, [x * 1.4, 0.55, 0.55], [1, 1, 1], [Math.PI, 0, 0])], -x);
    }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(M(cone(0.15, 0.9, 4), ice, [Math.cos(a) * 2.3, 2.2 + Math.sin(i * 2) * 0.7, Math.sin(a) * 2.3], [1, 1, 1], [0.3, a, 0.2])); } // 맴도는 얼음 조각
    eyesAt(g, em, [[-0.16, 3.13, 0.35, 0.08], [0.16, 3.13, 0.35, 0.08]]);
    return g;
  },
  // ---------- 재의 심연 ----------
  cinderRevenant(mat, em) { // 재의 망령: 낡은 갑옷 조각이 떠다니는 불탄 기사 — 다리 대신 재 꼬리, 한 손에 부러진 칼
    const g = new THREE.Group(), cloth = std("#2a1d20"), ember = glow("#ff7a3a", 1.6), plate = std("#5b4a4c", { roughness: 0.6, metalness: 0.4 });
    g.add(M(cone(0.45, 1.3, 7), cloth, [0, 0.65, 0], [1, 1, 0.9], [Math.PI, 0, 0])); // 아래로 좁아지는 넝마 하체
    for (let i = 0; i < 5; i++) g.add(M(cone(0.08, 0.5 + (i % 2) * 0.3, 4), cloth, [(i - 2) * 0.16, 0.2, ((i * 37) % 5 - 2) * 0.08], [1, 1, 1], [Math.PI, 0, (i - 2) * 0.12])); // 늘어진 넝마 가닥
    g.add(M(box(0.8, 0.9, 0.5), mat, [0, 1.5, 0])); // 몸통
    g.add(M(box(0.6, 0.18, 0.54), ember, [0, 1.3, 0.02])); // 갈라진 가슴 틈(타는 불)
    g.add(M(box(0.9, 0.2, 0.6), plate, [0, 1.95, 0])); // 어깨 판금 조각
    g.add(M(ico(0.24, 0), plate, [0, 2.25, 0.02], [1, 1.1, 1])); // 투구(해골에 가깝게)
    g.add(M(box(0.3, 0.08, 0.06), em, [0, 2.25, 0.22]));
    for (const x of [-1, 1]) g.add(M(cone(0.06, 0.4, 4), plate, [x * 0.42, 2.2, 0], [1, 1, 1], [0, 0, -x * 0.7])); // 뿔 같은 부러진 장식
    arm(g, [-0.5, 1.9, 0], [M(cyl(0.08, 0.06, 0.75, 5), mat, [-0.56, 1.45, 0.15], [1, 1, 1], [0.3, 0, 0.15]), M(ico(0.1, 0), mat, [-0.58, 1.05, 0.3])], 1);
    arm(g, [0.5, 1.9, 0], [M(cyl(0.08, 0.06, 0.75, 5), mat, [0.56, 1.45, 0.25], [1, 1, 1], [-0.5, 0, -0.15]), M(box(0.08, 1.1, 0.16), plate, [0.6, 1.4, 0.75], [1, 1, 1], [0.9, 0, 0]), M(box(0.08, 0.3, 0.16), ember, [0.6, 1.0, 1.05], [1, 1, 1], [0.9, 0, 0])], -1);
    for (let i = 0; i < 4; i++) g.add(M(cone(0.04, 0.2, 4), ember, [Math.cos(i * 1.7) * 0.5, 2.5 + (i % 2) * 0.15, Math.sin(i * 1.7) * 0.4])); // 떠다니는 불티
    eyesAt(g, em, [[-0.08, 2.27, 0.24, 0.05], [0.08, 2.27, 0.24, 0.05]]);
    return g;
  },
  ashSeer(mat, em) { // 잔불 예언자: 공중에 뜬 후드 로브 + 머리 위 불씨 고리 + 두 손 사이의 불구슬
    const g = new THREE.Group(), robe = std("#3b2430"), trim = std("#a8542e", { roughness: 0.5, metalness: 0.4 }), ember = glow("#ffb04a", 2.0);
    g.add(M(cone(0.6, 1.8, 8), robe, [0, 0.95, 0], [1, 1, 0.9])); // 로브
    g.add(M(cyl(0.62, 0.62, 0.1, 8), trim, [0, 0.12, 0], [1, 1, 0.9])); // 옷단 띠
    g.add(M(cyl(0.26, 0.36, 0.7, 6), mat, [0, 1.75, 0])); // 상체
    g.add(M(ico(0.25, 1), mat, [0, 2.25, 0.02])); // 머리
    g.add(M(cone(0.34, 0.75, 7), robe, [0, 2.38, -0.1], [1, 1, 1], [-0.3, 0, 0])); // 후드
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.03, 5, 20), ember); halo.position.set(0, 2.95, -0.05); halo.rotation.x = Math.PI / 2; g.add(halo); // 불씨 고리
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.add(M(ico(0.05, 0), ember, [Math.cos(a) * 0.42, 2.95, -0.05 + Math.sin(a) * 0.42])); }
    arm(g, [-0.3, 1.95, 0.05], [M(cyl(0.07, 0.05, 0.75, 5), robe, [-0.4, 1.6, 0.35], [1, 1, 1], [-1.0, 0, 0.2])], 1);
    arm(g, [0.3, 1.95, 0.05], [M(cyl(0.07, 0.05, 0.75, 5), robe, [0.4, 1.6, 0.35], [1, 1, 1], [-1.0, 0, -0.2])], -1);
    g.add(M(new THREE.SphereGeometry(0.2, 10, 8), ember, [0, 1.65, 0.8])); // 두 손 사이 불구슬
    for (let i = 0; i < 3; i++) g.add(M(cone(0.05, 0.3, 4), ember, [(i - 1) * 0.08, 1.95 + i * 0.03, 0.8], [1, 1, 1], [0, 0, (i - 1) * 0.3]));
    eyesAt(g, em, [[-0.09, 2.27, 0.24, 0.045], [0.09, 2.27, 0.24, 0.045]]);
    return g;
  },
  abyssWarden(mat, em) { // 심연 파수꾼: 문짝 같은 커다란 방패 + 사슬 + 타는 틈이 갈라진 거구 갑옷
    const g = new THREE.Group(), plate = std("#4a3a40", { roughness: 0.5, metalness: 0.5 }), ember = glow("#ff5a2a", 1.8), iron = std("#2b2024", { roughness: 0.8, metalness: 0.5 });
    for (const x of [-1, 1]) { g.add(S(M(box(0.55, 1.0, 0.6), mat, [x * 0.38, 0.5, 0]), x)); g.add(M(box(0.65, 0.2, 0.8), iron, [x * 0.38, 0.1, 0.1])); }
    g.add(M(box(1.3, 1.1, 0.9), mat, [0, 1.55, 0])); // 몸통
    g.add(M(box(0.5, 0.7, 0.1), ember, [0, 1.55, 0.46])); // 가슴의 타는 틈
    g.add(M(box(1.4, 0.2, 1.0), iron, [0, 1.0, 0])); // 허리
    g.add(M(box(1.0, 0.5, 0.9), plate, [0, 2.2, 0])); // 어깨 갑옷띠
    g.add(M(ico(0.38, 0), plate, [0, 2.62, 0.04], [1, 0.95, 1])); // 투구
    g.add(M(box(0.5, 0.08, 0.06), em, [0, 2.62, 0.36]));
    for (let i = 0; i < 3; i++) g.add(M(cone(0.07, 0.5, 4), plate, [(i - 1) * 0.2, 3.0, -0.04])); // 투구 볏
    for (const x of [-1, 1]) g.add(M(cone(0.22, 0.6, 5), plate, [x * 0.85, 2.45, 0], [1, 1, 1], [0, 0, -x * 0.9])); // 어깨 뿔
    arm(g, [-0.85, 2.1, 0], [M(box(0.38, 1.1, 0.4), mat, [-0.95, 1.5, 0.12]), M(box(0.3, 1.9, 1.3), plate, [-1.35, 1.5, 0.45]), M(box(0.12, 1.5, 0.4), ember, [-1.35, 1.5, 1.12]), M(cone(0.14, 0.4, 4), iron, [-1.35, 1.5, 1.2], [1, 1, 1], [Math.PI / 2, 0, 0])], 1); // 방패 팔
    arm(g, [0.85, 2.1, 0], [M(box(0.38, 1.1, 0.4), mat, [0.95, 1.5, 0.12]), M(box(0.2, 2.3, 0.3), iron, [1.0, 1.55, 0.8], [1, 1, 1], [0.8, 0, 0]), M(box(0.5, 0.14, 0.2), plate, [1.0, 0.8, 0.52])], -1); // 대검 팔
    for (let i = 0; i < 6; i++) g.add(M(cyl(0.025, 0.025, 0.5, 4), iron, [-0.5 + i * 0.2, 0.85, -0.5], [1, 1, 1], [0.3, 0, 0])); // 허리 사슬
    return g;
  },
  brineCaptain(mat, em) { // 소금 선장: 소금 낀 선장 외투, 삼각모, 닻 갈고리 한 팔, 등불 든 한 팔, 허리에 감긴 사슬과 떠다니는 물방울
    const g = new THREE.Group(), coat = std("#2c4650", { roughness: 0.8 }), brass = std("#a68a4a", { roughness: 0.4, metalness: 0.6 }), salt = glow("#bfe8f0", 1.2), iron = std("#3a3f44", { roughness: 0.5, metalness: 0.6 }), pearl = glow("#9fe8ff", 2.4);
    g.add(M(cone(1.05, 2.0, 8), coat, [0, 1.0, 0], [1, 1, 0.9]));
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; g.add(M(cone(0.14, 0.5 + (i % 3) * 0.15, 4), salt, [Math.cos(a) * 0.98, 0.18, Math.sin(a) * 0.98], [1, 1, 1], [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3])); }
    g.add(M(ico(0.9, 1), mat, [0, 2.3, 0], [1.1, 1.2, 0.9]));
    g.add(M(new THREE.SphereGeometry(0.28, 10, 8), pearl, [0, 2.3, 0.75]));
    g.add(M(new THREE.TorusGeometry(0.9, 0.06, 6, 20), brass, [0, 2.0, 0], [1, 1, 1], [Math.PI / 2, 0, 0]));
    g.add(M(box(1.9, 0.16, 1.0), coat, [0, 2.95, 0]));
    g.add(M(ico(0.45, 1), mat, [0, 3.45, 0.04]));
    g.add(M(cone(0.9, 0.35, 3), coat, [0, 3.85, 0], [1.3, 1, 0.6], [0, 0, 0])); // 삼각모
    g.add(M(box(1.5, 0.08, 0.6), coat, [0, 3.7, 0]));
    for (let i = 0; i < 7; i++) g.add(M(box(0.06, 0.4, 0.06), salt, [(i - 3) * 0.14, 3.15, 0.38], [1, 1, 1], [0, 0, 0])); // 소금 수염
    for (const x of [-1, 1]) {
      g.add(M(ico(0.5, 0), iron, [x * 1.25, 2.95, 0], [1, 0.75, 1]));
      if (x < 0) arm(g, [x * 1.2, 2.9, 0], [M(cyl(0.3, 0.24, 1.6, 6), mat, [x * 1.45, 2.0, 0.2], [1, 1, 1], [0.15, 0, -x * 0.15]), M(cyl(0.07, 0.07, 2.4, 6), iron, [x * 1.7, 0.9, 0.9], [1, 1, 1], [Math.PI / 2 - 0.2, 0, 0]), M(new THREE.TorusGeometry(0.5, 0.07, 6, 14, Math.PI * 1.3), iron, [x * 1.7, 0.5, 2.0], [1, 1, 1], [0, Math.PI / 2, 0]), M(cone(0.14, 0.5, 4), iron, [x * 1.7, 0.2, 2.1], [1, 1, 1], [Math.PI, 0, 0])], -x); // 닻 갈고리 팔
      else arm(g, [x * 1.2, 2.9, 0], [M(cyl(0.3, 0.24, 1.6, 6), mat, [x * 1.45, 2.0, 0.2], [1, 1, 1], [0.15, 0, -x * 0.15]), M(cyl(0.03, 0.03, 0.6, 5), iron, [x * 1.6, 1.4, 0.7]), M(new THREE.SphereGeometry(0.25, 10, 8), pearl, [x * 1.6, 0.95, 0.7])], -x); // 등불 팔
    }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.add(M(ico(0.12, 0), pearl, [Math.cos(a) * 2.5, 2.4 + Math.sin(i * 2.1) * 0.9, Math.sin(a) * 2.5])); }
    eyesAt(g, em, [[-0.18, 3.5, 0.38, 0.09], [0.18, 3.5, 0.38, 0.09]]);
    return g;
  },
  ashLord(mat, em) { // 재의 군주: 균열마다 불이 타는 거신 — 왕관 불길, 불의 날개, 용암 가슴, 거대한 주먹 두 개, 둘러싼 불씨
    const g = new THREE.Group(), obs = std("#2a1a1e", { roughness: 0.55, metalness: 0.4 }), lava = glow("#ff7a2a", 2.2), core = glow("#ffd070", 2.6), plate = std("#4a2e32", { roughness: 0.5, metalness: 0.5 });
    g.add(M(cone(1.0, 1.9, 8), obs, [0, 0.95, 0], [1, 1, 0.9])); // 로브 하의
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; g.add(M(cone(0.16, 0.7 + (i % 3) * 0.2, 4), lava, [Math.cos(a) * 0.95, 0.3, Math.sin(a) * 0.95], [1, 1, 1], [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3])); } // 옷단에서 솟는 불꽃
    g.add(M(ico(0.9, 1), mat, [0, 2.3, 0], [1.15, 1.2, 0.9])); // 몸통
    g.add(M(new THREE.SphereGeometry(0.34, 10, 8), core, [0, 2.3, 0.7])); // 가슴 불씨
    for (let i = 0; i < 4; i++) g.add(M(box(0.07, 0.8, 0.07), lava, [Math.cos(i * 1.57 + 0.4) * 0.5, 2.3, 0.62 + Math.sin(i) * 0.05], [1, 1, 1], [0, 0, i * 0.8 + 0.3])); // 가슴 균열 빛줄기
    g.add(M(box(1.8, 0.16, 1.0), plate, [0, 2.95, 0])); // 어깨띠
    g.add(M(ico(0.45, 1), mat, [0, 3.45, 0.04])); // 머리
    for (let i = 0; i < 7; i++) { const a = -0.95 + i * 0.32; g.add(M(cone(0.1, 0.7 + (i % 2 ? 0.35 : 0), 4), lava, [Math.sin(a) * 0.48, 3.85 + (i % 2) * 0.05, Math.cos(a) * 0.1 - 0.1], [1, 1, 1], [0, 0, -Math.sin(a) * 0.5])); } // 왕관 불길
    for (const x of [-1, 1]) { // 불의 날개: 부채꼴 판 네 장
      for (let i = 0; i < 4; i++) g.add(M(box(0.12, 1.6 - i * 0.22, 0.04), lava, [x * (0.9 + i * 0.5), 3.0 + i * 0.35, -0.7], [1, 1, 1], [0, 0, -x * (0.4 + i * 0.2)]));
      g.add(M(ico(0.55, 0), plate, [x * 1.25, 2.95, 0], [1, 0.75, 1]));
      g.add(M(cone(0.16, 0.8, 4), lava, [x * 1.4, 3.45, 0], [1, 1, 1], [0, 0, -x * 0.5]));
      arm(g, [x * 1.2, 2.9, 0], [M(cyl(0.34, 0.26, 1.7, 6), mat, [x * 1.45, 2.0, 0.2], [1, 1, 1], [0.15, 0, -x * 0.15]), M(ico(0.58, 0), obs, [x * 1.55, 1.1, 0.4], [1, 1.25, 1]), M(box(0.5, 0.1, 0.5), lava, [x * 1.55, 1.1, 0.4]), M(cone(0.16, 0.8, 4), lava, [x * 1.55, 0.5, 0.6], [1, 1, 1], [Math.PI, 0, 0])], -x);
    }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.add(M(ico(0.12, 0), core, [Math.cos(a) * 2.5, 2.4 + Math.sin(i * 2.1) * 0.9, Math.sin(a) * 2.5])); } // 둘러싼 불씨
    eyesAt(g, em, [[-0.18, 3.5, 0.38, 0.09], [0.18, 3.5, 0.38, 0.09]]);
    return g;
  },
  // ---------- 잠긴 해안 ----------
  tideCrawler(mat, em) { // 조수 게: 따개비 붙은 납작한 푸른 등딱지 + 한쪽이 큰 집게 + 여섯 다리 + 눈자루
    const g = new THREE.Group(), shell = std("#2f6a74", { roughness: 0.55 }), barn = std("#b8c2bd", { roughness: 0.9 }), claw = std("#4a8c94", { roughness: 0.5 }), glowM = glow("#9fe8ff", 1.0);
    g.add(M(ico(0.62, 1), shell, [0, 0.62, 0], [1.3, 0.55, 1.0])); // 등딱지
    g.add(M(ico(0.45, 0), mat, [0, 0.52, 0.28], [1.2, 0.5, 0.8])); // 앞 몸
    for (let i = 0; i < 6; i++) { const a = i * 1.05; g.add(M(cone(0.05 + (i % 3) * 0.015, 0.14, 5), barn, [Math.cos(a) * 0.55, 0.88 + Math.sin(i * 2) * 0.05, -0.1 + Math.sin(a) * 0.4])); } // 따개비
    g.add(M(box(0.9, 0.05, 0.1), glowM, [0, 0.86, 0.05], [1, 1, 1], [0, 0, 0.0])); // 등딱지 금(푸른 빛)
    for (const z of [-0.35, 0, 0.35]) for (const x of [-1, 1]) leg(g, mat, x * 0.5, z, 0.62, 0.05, 0.4);
    arm(g, [-0.62, 0.6, 0.4], [M(cyl(0.08, 0.06, 0.55, 5), claw, [-0.82, 0.62, 0.7], [1, 1, 1], [-1.0, 0, 0.5]), M(box(0.34, 0.2, 0.46), claw, [-0.95, 0.5, 1.05]), M(cone(0.1, 0.4, 4), claw, [-1.0, 0.5, 1.4], [1, 1, 1], [Math.PI / 2, 0, 0])], 1); // 큰 집게
    arm(g, [0.62, 0.6, 0.4], [M(cyl(0.06, 0.05, 0.4, 5), claw, [0.78, 0.6, 0.62], [1, 1, 1], [-1.0, 0, -0.4]), M(box(0.2, 0.12, 0.3), claw, [0.88, 0.5, 0.88]), M(cone(0.06, 0.26, 4), claw, [0.9, 0.5, 1.1], [1, 1, 1], [Math.PI / 2, 0, 0])], -1); // 작은 집게
    for (const x of [-1, 1]) { g.add(M(cyl(0.025, 0.025, 0.28, 4), mat, [x * 0.16, 0.95, 0.62], [1, 1, 1], [0.3, 0, 0])); }
    eyesAt(g, em, [[-0.16, 1.08, 0.7, 0.06], [0.16, 1.08, 0.7, 0.06]]);
    return g;
  },
  lanternWraith(mat, em) { // 등불 망령: 젖은 누더기 후드의 익사자가 떠 있고, 사슬에 매단 푸른 등불을 든다
    const g = new THREE.Group(), rag = std("#2f4a58"), kelp = std("#2f5a3a", { roughness: 0.9 }), lamp = glow("#9fe8ff", 3.2), iron = std("#3a4146", { metalness: 0.6, roughness: 0.5 });
    g.add(M(cone(0.55, 1.7, 8), rag, [0, 0.95, 0], [1, 1, 0.9])); // 누더기 몸
    for (let i = 0; i < 6; i++) g.add(M(cone(0.07, 0.55 + (i % 3) * 0.2, 4), rag, [Math.cos(i * 1.05) * 0.45, 0.2, Math.sin(i * 1.05) * 0.4], [1, 1, 1], [Math.PI, 0, 0.1])); // 늘어진 가닥
    for (let i = 0; i < 4; i++) g.add(M(box(0.05, 0.5, 0.02), kelp, [(i - 1.5) * 0.18, 1.35, 0.3], [1, 1, 1], [0.1, 0, (i - 1.5) * 0.15])); // 해초 가닥
    g.add(M(cyl(0.25, 0.34, 0.6, 6), mat, [0, 1.75, 0]));
    g.add(M(ico(0.24, 1), mat, [0, 2.2, 0.02]));
    g.add(M(cone(0.34, 0.7, 7), rag, [0, 2.32, -0.08], [1, 1, 1], [-0.3, 0, 0])); // 후드
    arm(g, [-0.3, 1.95, 0.05], [M(cyl(0.06, 0.05, 0.7, 5), rag, [-0.38, 1.6, 0.25], [1, 1, 1], [-0.5, 0, 0.2])], 1);
    arm(g, [0.3, 1.95, 0.05], [M(cyl(0.06, 0.05, 0.7, 5), rag, [0.45, 1.65, 0.45], [1, 1, 1], [-1.0, 0, -0.2]), M(cyl(0.012, 0.012, 0.5, 4), iron, [0.55, 1.4, 0.8]), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => M(box(0.025, 0.26, 0.025), iron, [0.55 + a * 0.1, 1.05, 0.8 + b * 0.1])), M(new THREE.SphereGeometry(0.15, 10, 8), lamp, [0.55, 1.05, 0.8]), M(cone(0.12, 0.14, 4), iron, [0.55, 1.24, 0.8])], -1); // 등불
    eyesAt(g, em, [[-0.08, 2.22, 0.25, 0.045], [0.08, 2.22, 0.25, 0.045]]);
    return g;
  },
  wreckBrute(mat, em) { // 난파 거한: 선체 널빤지와 닻을 몸에 박은 구부정한 거구 — 등에 갈비뼈 같은 선체 늑재, 한 손에 닻
    const g = new THREE.Group(), plank = std("#5a4a36", { roughness: 1 }), wet = std("#2f3a36", { roughness: 0.8 }), barn = std("#b8c2bd", { roughness: 0.9 }), iron = std("#3a4146", { metalness: 0.7, roughness: 0.5 }), glowM = glow("#7af0d0", 1.4);
    for (const x of [-1, 1]) { g.add(S(M(box(0.55, 1.0, 0.6), mat, [x * 0.38, 0.5, 0]), x)); g.add(M(box(0.65, 0.2, 0.8), wet, [x * 0.38, 0.1, 0.1])); }
    g.add(M(box(1.3, 1.1, 0.8), mat, [0, 1.55, 0], [1, 1, 1], [0.2, 0, 0])); // 구부정한 몸통
    for (let i = 0; i < 5; i++) g.add(M(box(1.15 - Math.abs(i - 2) * 0.12, 0.09, 0.07), plank, [0, 1.15 + i * 0.22, 0.42], [1, 1, 1], [0, 0, (i - 2) * 0.04])); // 가슴에 박힌 널빤지
    for (let i = 0; i < 4; i++) g.add(M(box(0.08, 1.3, 0.1), plank, [(i - 1.5) * 0.32, 1.95, -0.52], [1, 1, 1], [-0.45, 0, (i - 1.5) * 0.12])); // 등의 선체 늑재
    g.add(M(box(1.5, 0.18, 0.9), iron, [0, 2.1, 0])); // 어깨 쇠판
    g.add(M(ico(0.38, 0), wet, [0.05, 2.45, 0.3], [1, 0.9, 1])); // 머리
    g.add(M(box(0.5, 0.1, 0.12), glowM, [0.05, 2.45, 0.62]));
    for (let i = 0; i < 6; i++) { const a = i * 1.1; g.add(M(cone(0.07, 0.16, 5), barn, [Math.cos(a) * 0.55, 1.9 + (i % 2) * 0.3, 0.1 + Math.sin(a) * 0.35])); } // 따개비
    arm(g, [-0.85, 2.0, 0], [M(cyl(0.2, 0.16, 1.2, 6), mat, [-1.0, 1.4, 0.1], [1, 1, 1], [0.1, 0, 0.15]), M(ico(0.28, 0), wet, [-1.05, 0.8, 0.2])], 1);
    arm(g, [0.85, 2.0, 0], [M(cyl(0.2, 0.16, 1.2, 6), mat, [1.0, 1.45, 0.3], [1, 1, 1], [-0.7, 0, -0.1]), M(cyl(0.05, 0.05, 1.9, 5), iron, [1.1, 1.45, 0.95], [1, 1, 1], [-0.7, 0, 0]), M(box(1.0, 0.1, 0.12), iron, [1.1, 2.15, 1.4]), M(cone(0.14, 0.4, 4), iron, [0.62, 2.0, 1.4], [1, 1, 1], [0, 0, Math.PI / 2]), M(cone(0.14, 0.4, 4), iron, [1.58, 2.0, 1.4], [1, 1, 1], [0, 0, -Math.PI / 2])], -1); // 닻
    eyesAt(g, em, [[-0.12, 2.5, 0.62, 0.06], [0.2, 2.5, 0.62, 0.06]]);
    return g;
  },
  sandSnapper(mat, em) { // 모래 집게: 모래색 소라게 — 얼룩 소라 껍데기를 등에 지고 양쪽 집게를 든다
    const g = new THREE.Group(), shell = std("#d8c49a", { roughness: 0.7 }), stripe = std("#8a6a4a", { roughness: 0.8 }), claw = std("#b0743a", { roughness: 0.6 });
    g.add(M(ico(0.38, 1), mat, [0, 0.36, 0.1], [1.2, 0.6, 1.1])); // 몸
    g.add(M(ico(0.5, 1), shell, [0, 0.8, -0.2], [1, 1.05, 1.2], [0.2, 0, 0])); // 소라 껍데기
    g.add(M(ico(0.32, 0), shell, [0, 1.15, -0.42], [1, 1, 1], [0.3, 0.5, 0])); // 껍데기 꼭대기
    for (let i = 0; i < 4; i++) g.add(M(new THREE.TorusGeometry(0.46 - i * 0.04, 0.025, 5, 14), stripe, [0, 0.62 + i * 0.16, -0.2 - i * 0.05], [1, 1, 1], [Math.PI / 2 + 0.2, 0, 0])); // 껍데기 줄무늬
    for (const z of [-0.1, 0.2]) for (const x of [-1, 1]) leg(g, mat, x * 0.32, z, 0.32, 0.04, 0.3);
    arm(g, [-0.35, 0.4, 0.3], [M(cyl(0.06, 0.05, 0.4, 5), claw, [-0.5, 0.42, 0.5], [1, 1, 1], [-1.1, 0, 0.4]), M(box(0.26, 0.14, 0.34), claw, [-0.6, 0.34, 0.8]), M(cone(0.08, 0.28, 4), claw, [-0.62, 0.34, 1.05], [1, 1, 1], [Math.PI / 2, 0, 0])], 1);
    arm(g, [0.35, 0.4, 0.3], [M(cyl(0.05, 0.04, 0.34, 5), claw, [0.48, 0.42, 0.5], [1, 1, 1], [-1.1, 0, -0.4]), M(box(0.18, 0.1, 0.24), claw, [0.56, 0.34, 0.74]), M(cone(0.05, 0.2, 4), claw, [0.58, 0.34, 0.92], [1, 1, 1], [Math.PI / 2, 0, 0])], -1);
    for (const x of [-1, 1]) g.add(M(cyl(0.02, 0.02, 0.22, 4), mat, [x * 0.12, 0.62, 0.5], [1, 1, 1], [0.3, 0, 0]));
    eyesAt(g, em, [[-0.12, 0.74, 0.56, 0.05], [0.12, 0.74, 0.56, 0.05]]);
    return g;
  },
  foamEmber(mat, em) { // 거품 불씨: 거품이 뭉친 작은 물방울 정령 — 가운데 불씨가 비쳐 보인다
    const g = new THREE.Group(), foam = std("#e6f4f8", { roughness: 0.3 }), core = glow("#ff9a40", 2.2), wet = std("#7ab4c4", { roughness: 0.2 });
    g.add(M(new THREE.SphereGeometry(0.42, 12, 10), wet, [0, 0.8, 0], [1, 1.1, 1]));
    g.add(M(new THREE.SphereGeometry(0.16, 10, 8), core, [0, 0.8, 0.05]));
    for (let i = 0; i < 9; i++) { const a = i * 0.7; g.add(M(new THREE.SphereGeometry(0.1 + (i % 3) * 0.04, 8, 6), foam, [Math.cos(a) * 0.42, 0.55 + (i % 4) * 0.18, Math.sin(a) * 0.38])); } // 거품 덩이
    g.add(M(cone(0.35, 0.55, 8), wet, [0, 0.28, 0], [1, 1, 1], [Math.PI, 0, 0])); // 아래로 풀리는 물
    for (let i = 0; i < 5; i++) g.add(M(new THREE.SphereGeometry(0.05, 6, 5), foam, [Math.cos(i * 1.3) * 0.6, 0.25 + i * 0.12, Math.sin(i * 1.3) * 0.5])); // 떠오르는 방울
    eyesAt(g, em, [[-0.14, 0.95, 0.36, 0.06], [0.14, 0.95, 0.36, 0.06]]);
    return g;
  },
  kelpLurker(mat, em) { // 해초 매복자: 해초 가닥이 엉킨 덩어리 — 아래로 늘어진 줄기와 가시, 풀숲에 숨는 형태
    const g = new THREE.Group(), kelp = std("#2f5a3a", { roughness: 0.9 }), dark = std("#1e3a28", { roughness: 0.95 }), bulb = std("#8aa84a", { roughness: 0.6 });
    g.add(M(ico(0.6, 1), mat, [0, 0.85, 0], [1.1, 1.15, 1]));
    for (let i = 0; i < 10; i++) { const a = i * 0.63; g.add(M(box(0.07, 0.9 + (i % 3) * 0.25, 0.04), i % 2 ? kelp : dark, [Math.cos(a) * 0.55, 0.75, Math.sin(a) * 0.5], [1, 1, 1], [Math.sin(a) * 0.25, a, Math.cos(a) * 0.2])); } // 늘어진 줄기
    for (let i = 0; i < 6; i++) g.add(M(new THREE.SphereGeometry(0.07, 6, 5), bulb, [Math.cos(i * 1.05) * 0.5, 1.2 + (i % 2) * 0.15, Math.sin(i * 1.05) * 0.4])); // 공기주머니
    for (let i = 0; i < 4; i++) g.add(M(cone(0.07, 0.4, 4), dark, [(i - 1.5) * 0.28, 1.45, 0.1], [1, 1, 1], [-0.3, 0, (i - 1.5) * 0.2])); // 등 가시
    for (const x of [-1, 1]) arm(g, [x * 0.55, 1.0, 0.1], [M(cyl(0.09, 0.06, 0.8, 5), kelp, [x * 0.75, 0.7, 0.4], [1, 1, 1], [-0.7, 0, -x * 0.4]), M(cone(0.1, 0.35, 4), dark, [x * 0.82, 0.4, 0.8], [1, 1, 1], [Math.PI / 2, 0, 0])], x);
    eyesAt(g, em, [[-0.18, 1.1, 0.5, 0.07], [0.18, 1.1, 0.5, 0.07]]);
    return g;
  },
  shellWarden(mat, em) { // 조개 수문장: 거대한 조개껍데기를 방패처럼 등과 팔에 두른 골렘 — 가슴에 진주가 박혀 있다
    const g = new THREE.Group(), shell = std("#c9b6c0", { roughness: 0.5 }), rim = std("#8a7480", { roughness: 0.7 }), pearl = glow("#fff2d0", 1.6), stone = std("#6a6a74", { roughness: 0.9 });
    g.add(M(cone(0.75, 1.3, 8), stone, [0, 0.65, 0], [1, 1, 0.9])); // 하의
    g.add(M(ico(0.8, 1), mat, [0, 1.6, 0], [1.1, 1.1, 0.9])); // 몸통
    g.add(M(new THREE.SphereGeometry(0.2, 10, 8), pearl, [0, 1.6, 0.68])); // 가슴 진주
    g.add(M(new THREE.TorusGeometry(0.3, 0.05, 6, 16), rim, [0, 1.6, 0.66])); // 진주 테
    g.add(M(ico(0.38, 1), mat, [0, 2.55, 0.05])); // 머리
    for (let i = 0; i < 5; i++) { const a = -0.8 + i * 0.4; g.add(M(box(0.34, 0.05, 0.5), i % 2 ? shell : rim, [Math.sin(a) * 0.6, 1.9 + Math.cos(a) * 0.4, -0.6], [1, 1, 1], [-0.5, a, 0])); } // 등을 덮은 조개 껍질 부채
    g.add(M(box(1.5, 0.14, 0.9), stone, [0, 2.25, 0])); // 어깨띠
    for (const x of [-1, 1]) {
      g.add(M(ico(0.42, 0), shell, [x * 1.0, 2.2, 0], [1, 0.7, 1]));
      arm(g, [x * 1.0, 2.15, 0], [M(cyl(0.26, 0.2, 1.2, 6), mat, [x * 1.15, 1.5, 0.15], [1, 1, 1], [0.15, 0, -x * 0.12]), M(ico(0.45, 0), shell, [x * 1.2, 0.85, 0.3], [0.7, 1.25, 1.1]), M(box(0.08, 0.7, 0.5), rim, [x * 1.5, 0.85, 0.3])], -x);
    }
    eyesAt(g, em, [[-0.14, 2.6, 0.3, 0.07], [0.14, 2.6, 0.3, 0.07]]);
    return g;
  },
};

export const hasModel = (id: string) => id in B;
/** 부품이 적던 몇 종에 덧붙이는 디테일(사마귀·균열·마디 돌기 등). 기본 형태는 B에서, 잔 디테일은 여기서. */
const DETAIL: Record<string, (g: THREE.Group, mat: THREE.MeshStandardMaterial, em: THREE.MeshStandardMaterial) => void> = {
  glassColossus(g, mat) {
    const gl = std("#cfeeff", { roughness: 0.15, transparent: true, opacity: 0.85 }), core = glow("#8fe8ff", 1.3), dark = std("#2a3a4a");
    for (let i = 0; i < 8; i++) g.add(M(oct(0.18 + (i % 3) * 0.05), gl, [Math.cos(i * 0.8) * 1.2, 1.2 + (i % 4) * 0.55, Math.sin(i * 0.8) * 0.8 - 0.2], [0.6, 1.8, 0.6], [i, i * 0.5, 0.3]));
    for (let i = 0; i < 5; i++) g.add(M(box(0.04, 0.9, 0.04), core, [(i - 2) * 0.28, 2.2, 0.62], [1, 1, 1], [0, 0, (i - 2) * 0.25]));
    for (const x of [-1, 1]) { g.add(M(box(0.7, 0.18, 0.7), dark, [x * 0.7, 0.9, 0])); g.add(M(oct(0.3), gl, [x * 1.6, 3.4, 0], [0.7, 1.6, 0.7], [0, 0, -x * 0.4])); for (let k = 0; k < 3; k++) g.add(M(oct(0.12), gl, [x * 1.7, 0.4 + k * 0.5, 0.5], [0.6, 1.6, 0.6])); }
  },
  boarKing(g, mat) {
    const bone = std("#d8c7a8", { roughness: 0.6 }), ember = glow("#ff7a2a", 1.3), dark = std("#2a1c16");
    for (let i = 0; i < 8; i++) g.add(M(cone(0.1, 0.5, 4), dark, [(i % 4 - 1.5) * 0.4, 2.1 - (i % 4 === 1 || i % 4 === 2 ? 0 : 0.12), -0.4 - Math.floor(i / 4) * 0.9], [1, 1, 1], [-0.35, 0, (i % 4 - 1.5) * 0.25]));
    for (let i = 0; i < 6; i++) g.add(M(new THREE.SphereGeometry(0.05, 6, 5), ember, [(i - 2.5) * 0.28, 2.0, 0.4 - (i % 2) * 0.3]));
    for (const x of [-1, 1]) { for (let k = 0; k < 3; k++) g.add(M(cone(0.07, 0.24, 4), bone, [x * (0.7 + k * 0.1), 0.06, 0.6 - k * 0.15], [1, 1, 1], [Math.PI / 2, 0, 0])); }
  },
  mireMother(g, mat) {
    const wart = std("#2f4a3a"), moss = std("#4f7a34"), vein = glow("#b6f040", 1.1), tooth = std("#d8e0b0", { roughness: 0.6 });
    for (let i = 0; i < 14; i++) { const a = i * 2.4; g.add(M(ico(0.1 + (i % 3) * 0.04, 0), wart, [Math.cos(a) * 0.75, 1.55 + Math.sin(i * 1.7) * 0.35, -0.2 + Math.sin(a) * 0.6], [1, 0.8, 1])); } // 등 사마귀
    for (let i = 0; i < 7; i++) g.add(M(ico(0.2, 0), moss, [Math.cos(i * 0.9 + 1) * 0.9, 1.9 - (i % 2) * 0.15, -0.9 + Math.sin(i * 0.9) * 0.4], [1.4, 0.45, 1.2])); // 이끼 덩어리
    for (let i = 0; i < 6; i++) g.add(M(box(0.04, 0.7, 0.04), vein, [Math.cos(i * 1.0) * 1.15, 0.9 + (i % 2) * 0.3, Math.sin(i * 1.0) * 0.95], [1, 1, 1], [0.4, i, 0.5])); // 불룩한 혈관 빛
    for (const x of [-1, 1]) for (let k = 0; k < 4; k++) g.add(M(cone(0.045, 0.2, 4), tooth, [x * (0.1 + k * 0.17), 1.36, 1.5 - k * 0.04], [1, 1, 1], [Math.PI, 0, 0])); // 아래턱 이빨
    for (const x of [-1, 1]) for (let k = 0; k < 3; k++) g.add(M(box(0.03, 0.4, 0.2), wart, [x * 1.28, 1.35 - k * 0.1, 0.1 + k * 0.28], [1, 1, 1], [0, 0, -x * 0.2])); // 아가미 주름
  },
  frozenLord(g, mat) {
    const ice = std("#cfeefa", { roughness: 0.15, transparent: true, opacity: 0.9 }), core = glow("#9fe8ff", 1.8), steel = std("#7d97b3", { roughness: 0.4, metalness: 0.5 }), frost = glow("#6fb8e8", 0.7);
    g.add(M(new THREE.TorusGeometry(0.42, 0.04, 6, 16), core, [0, 2.1, 0.55], [1, 1, 1], [0, 0, 0]));                 // 핵을 두른 서리 고리
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.add(M(cone(0.04, 0.2, 4), ice, [Math.cos(a) * 0.42, 2.1 + Math.sin(a) * 0.42, 0.62], [1, 1, 1], [Math.sin(a) * 1.4, 0, -Math.cos(a) * 1.4])); }
    g.add(M(new THREE.TorusGeometry(0.62, 0.05, 6, 18), steel, [0, 1.68, 0], [1, 0.9, 1], [Math.PI / 2, 0, 0]));       // 허리띠
    for (let i = 0; i < 6; i++) g.add(M(cone(0.04, 0.35 + (i % 2) * 0.2, 4), ice, [(i - 2.5) * 0.22, 1.5, 0.55], [1, 1, 1], [Math.PI, 0, 0])); // 띠에 달린 고드름
    for (const x of [-1, 1]) {
      for (let k = 0; k < 3; k++) g.add(M(cone(0.05, 0.3 + k * 0.1, 4), ice, [x * (1.05 + k * 0.2), 2.4, 0.3 - k * 0.12], [1, 1, 1], [Math.PI, 0, 0])); // 어깨판 고드름
      for (let k = 0; k < 4; k++) g.add(M(cone(0.07, 0.3, 4), ice, [x * 1.4 + (k - 1.5) * 0.17, 1.12, 0.78], [1, 1, 1], [Math.PI / 2, 0, 0])); // 주먹 서리 가시
      g.add(M(box(0.08, 0.9, 0.08), frost, [x * 1.3, 1.9, 0.5], [1, 1, 1], [0.15, 0, -x * 0.15]));                        // 팔뚝 서리 줄
    }
    for (let i = 0; i < 5; i++) g.add(M(oct(0.1 + (i % 2) * 0.04), ice, [Math.cos(i * 1.26) * 1.7, 1.2 + (i % 3) * 0.6, Math.sin(i * 1.26) * 1.2], [0.6, 1.5, 0.6], [i, i, 0])); // 곁에 뜬 얼음 조각
  },
  brineCaptain(g, mat) {
    const iron = std("#3a3f44", { roughness: 0.5, metalness: 0.6 }), salt = glow("#bfe8f0", 1.0), brass = std("#a68a4a", { roughness: 0.4, metalness: 0.6 }), pearl = glow("#9fe8ff", 2.2);
    for (let i = 0; i < 12; i++) { const a = i * 0.9; g.add(M(new THREE.TorusGeometry(0.1, 0.03, 5, 8), iron, [Math.cos(a) * 0.92, 1.2 + i * 0.07, Math.sin(a) * 0.92], [1, 1, 1], [a, 1, 0])); } // 허리 사슬
    for (let i = 0; i < 4; i++) g.add(M(new THREE.SphereGeometry(0.07, 6, 5), brass, [(i - 1.5) * 0.28, 2.0, 0.72])); // 외투 단추
    for (const x of [-1, 1]) {
      for (let k = 0; k < 3; k++) g.add(M(box(0.34, 0.06, 0.06), salt, [x * 1.3, 3.05 - k * 0.0, 0.3 - k * 0.3], [1, 1, 1], [0, 0, x * 0.2])); // 어깨 소금 서리
      g.add(M(cone(0.07, 0.3, 4), salt, [x * 0.5, 2.7, 0.65], [1, 1, 1], [Math.PI / 2 - 0.3, 0, 0]));
    }
    for (let i = 0; i < 6; i++) g.add(M(box(0.05, 0.45, 0.05), salt, [Math.cos(i * 1.05) * 0.5, 1.5 + (i % 2) * 0.15, 0.88], [1, 1, 1], [0, 0, (i - 2.5) * 0.25])); // 외투 소금 줄무늬
    g.add(M(new THREE.TorusGeometry(0.3, 0.04, 6, 14), pearl, [0, 2.3, 0.62])); // 가슴 진주 테두리
    g.add(M(box(0.5, 0.05, 0.12), brass, [0, 3.68, 0.5])); // 모자 장식띠
  },
  ashLord(g, mat) {
    const lava = glow("#ff7a2a", 1.9), core = glow("#ffd070", 2.2), rim = glow("#a0481c", 0.9), spike = std("#4a2e32", { roughness: 0.5, metalness: 0.5 });
    for (const x of [-1, 1]) {
      for (let k = 0; k < 5; k++) g.add(M(box(0.5 - k * 0.04, 0.05, 0.05), lava, [x * 1.55, 1.35 - k * 0.14, 0.72 + k * 0.01], [1, 1, 1], [0, 0, (k - 2) * 0.35])); // 주먹 균열
      for (let k = 0; k < 4; k++) g.add(M(cone(0.09, 0.32, 4), spike, [x * 1.55 + (k - 1.5) * 0.2, 1.5, 0.95], [1, 1, 1], [Math.PI / 2 - 0.3, 0, 0])); // 주먹 돌기
      for (let k = 0; k < 3; k++) g.add(M(box(0.07, 0.6, 0.05), lava, [x * (1.45 + k * 0.05), 2.1 - k * 0.1, 0.5 + k * 0.08], [1, 1, 1], [0.2, 0, -x * (0.1 + k * 0.25)])); // 팔뚝 균열
      g.add(M(box(0.9, 0.05, 0.6), rim, [x * 1.25, 3.12, 0]));                                                               // 어깨 가장자리 불빛
    }
    for (let i = 0; i < 6; i++) g.add(M(box(0.06, 0.55 + (i % 3) * 0.15, 0.05), lava, [Math.cos(i * 1.05) * 0.4, 1.7 + (i % 2) * 0.15, 0.85], [1, 1, 1], [0, 0, (i - 2.5) * 0.3])); // 허리 균열
    g.add(M(new THREE.TorusGeometry(0.55, 0.05, 6, 18), rim, [0, 2.3, 0.6], [1, 1, 1], [0, 0, 0]));                           // 가슴 불씨 테두리
    g.add(M(new THREE.TorusGeometry(0.8, 0.07, 6, 18), spike, [0, 1.85, 0], [1, 0.9, 1], [Math.PI / 2, 0, 0]));              // 허리띠
    g.add(M(new THREE.SphereGeometry(0.09, 8, 6), core, [0, 1.85, 0.8]));
    // 검은 흑요석 면이 밤에 윤곽 없이 묻히지 않도록 붉은 자체광을 약하게 더한다
    g.traverse((o: any) => { const m = o.material; if (o.isMesh && m && m.metalness >= 0.4 && m.emissive && m.emissive.getHex() === 0) { m.emissive = new THREE.Color("#5a2418"); m.emissiveIntensity = 0.7; m.metalness = 0.2; } });
  },
  ashCharger(g, mat) {
    const bone = std("#d8c7a8", { roughness: 0.6 }), dark = std("#2a1c16");
    for (let i = 0; i < 6; i++) g.add(M(cone(0.09, 0.4, 4), dark, [(i % 3 - 1) * 0.35, 1.6 - (i % 3 === 1 ? 0 : 0.1), -0.2 - Math.floor(i / 3) * 0.6], [1, 1, 1], [-0.3, 0, (i % 3 - 1) * 0.3]));
    for (const x of [-1, 1]) { g.add(M(cone(0.07, 0.5, 4), bone, [x * 0.55, 0.9, 0.9], [1, 1, 1], [Math.PI / 2 - 0.3, 0, x * 0.4])); g.add(M(box(0.3, 0.06, 0.06), std("#3a2a20"), [x * 0.3, 1.45, 0.75], [1, 1, 1], [0, 0, -x * 0.3])); for (let k = 0; k < 2; k++) g.add(M(cone(0.06, 0.2, 4), bone, [x * 0.5, 0.06, 0.4 - k * 0.9], [1, 1, 1], [Math.PI / 2, 0, 0])); }
    g.add(M(ico(0.18, 0), std("#7a5a4a"), [0, 0.7, 1.25], [1.3, 0.8, 0.7]));
  },
  bogBrute(g, mat) {
    const moss = std("#4a6a3a"), bark = std("#4a3a2a");
    for (let i = 0; i < 6; i++) g.add(M(ico(0.16, 0), moss, [Math.cos(i * 1.1) * 0.9, 2.0 + (i % 2) * 0.25, Math.sin(i * 1.1) * 0.7 - 0.3], [1.2, 0.6, 1.2]));
    for (let i = 0; i < 4; i++) g.add(M(cyl(0.012, 0.01, 0.5, 3), moss, [Math.cos(i * 1.6) * 0.8, 1.4, Math.sin(i * 1.6) * 0.6], [1, 1, 1], [0, 0, 0.1]));
    for (let i = 0; i < 3; i++) g.add(M(cone(0.08, 0.28, 4), bark, [0.1 + i * 0.12, 2.3 - i * 0.15, 1.1], [1, 1, 1], [-1.2, 0, 0]));
    g.add(M(box(0.5, 0.06, 0.1), std("#1a1410"), [0, 1.9, 1.05]));
  },
  duneRusher(g, mat) {
    const scale = std("#d4b46a"), claw = std("#e8dcc0");
    for (let i = 0; i < 8; i++) g.add(M(box(0.34, 0.03, 0.18), scale, [((i % 2) - 0.5) * 0.4, 1.28 - Math.abs(i % 4 - 1.5) * 0.04, 0.6 - i * 0.26], [1, 1, 1], [0, 0, ((i % 2) - 0.5) * 0.5]));
    for (const x of [-1, 1]) for (let k = 0; k < 3; k++) { g.add(M(cone(0.04, 0.2, 4), claw, [x * (0.75 + k * 0.08), 0.06, 1.0 - k * 0.12], [1, 1, 1], [Math.PI / 2, 0, (k - 1) * 0.25])); }
    for (let i = 0; i < 3; i++) g.add(M(cone(0.1 - i * 0.02, 0.4 - i * 0.05, 4), claw, [0, 0.85 - i * 0.1, -1.25 - i * 0.35], [1, 1, 1], [-Math.PI / 2, 0, 0]));
    for (const x of [-1, 1]) g.add(M(cone(0.07, 0.3, 4), claw, [x * 0.3, 1.25, 1.5], [1, 1, 1], [-0.6, 0, x * 0.3]));
  },
  icicleArcher(g, mat) {
    const ice = std("#cfeeff", { roughness: 0.15, transparent: true, opacity: 0.85 }), cloth = std("#2f4a66");
    for (let i = 0; i < 5; i++) g.add(M(cone(0.05, 0.3 + (i % 2) * 0.1, 4), ice, [(i - 2) * 0.16, 2.35, -0.18], [1, 1, 1], [Math.PI, 0, (i - 2) * 0.1]));
    g.add(M(box(0.6, 0.06, 0.04), cloth, [0, 1.45, 0.3]));
    for (const x of [-1, 1]) { g.add(M(cone(0.08, 0.35, 4), ice, [x * 0.38, 1.75, 0], [1, 1, 1], [0, 0, -x * 0.9])); g.add(M(new THREE.SphereGeometry(0.05, 6, 5), ice, [x * 0.2, 1.1, 0.35])); }
    g.add(M(new THREE.TorusGeometry(0.18, 0.02, 5, 12), ice, [0, 2.05, -0.1], [1, 1, 1], [0.2, 0, 0]));
    g.add(M(box(0.35, 0.04, 0.04), std("#8fc8e8"), [0, 0.65, 0.3]));
  },
  frostKnight(g, mat) {
    const ice = std("#cfeeff", { roughness: 0.15 }), steel = std("#7f93a8", { metalness: 0.5 }), cloak = std("#2f4a66");
    for (let i = 0; i < 4; i++) g.add(M(box(0.22, 0.5, 0.03), cloak, [(i - 1.5) * 0.24, 1.0, -0.55], [1, 1, 1], [0.15, 0, (i - 1.5) * 0.05]));
    for (const x of [-1, 1]) { g.add(M(cone(0.1, 0.45, 4), ice, [x * 0.9, 2.2, 0], [1, 1, 1], [0, 0, -x * 0.5])); g.add(M(box(0.4, 0.14, 0.5), steel, [x * 0.38, 0.95, 0.05])); g.add(M(new THREE.SphereGeometry(0.12, 6, 5), ice, [x * 0.4, 0.7, 0.32])); }
    g.add(M(box(0.9, 0.08, 0.6), steel, [0, 1.15, 0]));
    g.add(M(box(0.12, 0.35, 0.05), ice, [0, 1.6, 0.5], [1, 1, 1], [0, 0, Math.PI / 4]));
    for (let i = 0; i < 3; i++) g.add(M(cone(0.05, 0.3, 4), ice, [(i - 1) * 0.25, 2.95, -0.1], [1, 1, 1], [-0.2, 0, (i - 1) * 0.2]));
  },
  cinderRevenant(g, mat, em) {
    const ash = std("#4a4048"), emb = glow("#ff6a2a", 1.4);
    for (let i = 0; i < 5; i++) g.add(M(box(0.16, 0.34, 0.03), ash, [Math.cos(i * 1.3) * 0.9, 1.2 + Math.sin(i * 2) * 0.35, Math.sin(i * 1.3) * 0.9], [1, 1, 1], [i, i * 0.7, 0.3]));
    for (let i = 0; i < 4; i++) g.add(M(new THREE.SphereGeometry(0.05, 6, 5), emb, [Math.cos(i * 1.9) * 0.5, 0.5 + i * 0.4, Math.sin(i * 1.9) * 0.4 + 0.1]));
    g.add(M(box(0.5, 0.04, 0.04), emb, [0, 1.5, 0.42]));
    g.add(M(cone(0.08, 0.5, 4), ash, [0, 2.6, -0.1], [1, 1, 1], [-0.3, 0, 0]));
  },
  ashSeer(g, mat) {
    const trim = glow("#ffb347", 0.9), robe = std("#3a2f4a");
    for (let i = 0; i < 6; i++) g.add(M(box(0.12, 0.5, 0.02), robe, [Math.cos(i * 1.05) * 0.55, 0.6, Math.sin(i * 1.05) * 0.55], [1, 1, 1], [0, -i * 1.05, 0]));
    g.add(M(new THREE.TorusGeometry(0.6, 0.02, 5, 20), trim, [0, 0.35, 0], [1, 1, 1], [Math.PI / 2, 0, 0]));
    for (let i = 0; i < 5; i++) g.add(M(new THREE.SphereGeometry(0.04, 6, 5), trim, [Math.cos(i * 1.26) * 0.9, 1.6 + (i % 2) * 0.4, Math.sin(i * 1.26) * 0.9]));
    for (const x of [-1, 1]) g.add(M(cone(0.14, 0.5, 6), robe, [x * 0.55, 1.1, 0.05], [1, 1, 1], [Math.PI, 0, x * 0.1]));
  },
  ashSpitter(g, mat) {
    const wart = std("#7e8a68"), tongue = glow("#ff8f6c", 0.6);
    for (let i = 0; i < 7; i++) { const a = i * 2.1; g.add(M(ico(0.07 + (i % 3) * 0.02, 0), wart, [Math.cos(a) * 0.5, 1.05 + Math.sin(i) * 0.12, -0.15 + Math.sin(a) * 0.5])); }
    for (const x of [-1, 1]) { g.add(M(box(0.3, 0.05, 0.14), std("#1f2a1d"), [x * 0.38, 1.52, 0.95], [1, 1, 1], [0, 0, -x * 0.25])); for (let k = 0; k < 3; k++) g.add(M(cone(0.045, 0.2, 4), mat, [x * (0.6 + k * 0.1), 0.06, 0.78 + k * 0.1], [1, 1, 1], [Math.PI / 2, 0, (k - 1) * 0.3])); }
    g.add(M(box(0.5, 0.06, 0.22), tongue, [0, 0.66, 1.2]));
    g.add(M(box(0.7, 0.05, 0.25), std("#2a3326"), [0, 0.62, 1.15]));
  },
  shardSpitter(g, mat, em) {
    const gl = std("#cfeeff", { roughness: 0.15, transparent: true, opacity: 0.8 }), crack = glow("#bff4ff", 1.2);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3, r = 1.7; g.add(M(oct(0.09), gl, [Math.cos(a) * r, 0.9 + Math.sin(i * 3) * 0.4, Math.sin(a) * r], [0.6, 1.5, 0.6], [a, a, 0]));}
    for (let i = 0; i < 4; i++) g.add(M(box(0.03, 0.9, 0.03), crack, [Math.cos(i * 1.57) * 0.3, 1.15, Math.sin(i * 1.57) * 0.3 + 0.1], [1, 1, 1], [0.2, i, 0.4]));
    g.add(M(new THREE.TorusGeometry(0.55, 0.03, 5, 18), crack, [0, 1.15, 0], [1, 1, 1], [Math.PI / 2 + 0.3, 0, 0.2]));
    for (const x of [-1, 1]) g.add(M(oct(0.22), mat, [x * 0.55, 1.8, 0], [0.7, 1.6, 0.7], [0, 0, -x * 0.4]));
  },
  mireLeech(g, mat) {
    const drip = glow("#d6ff6c", 0.5), ridge = std("#202c20");
    for (let i = 0; i < 5; i++) { const t = 1 - i * 0.12; g.add(M(cone(0.07, 0.28, 4), ridge, [Math.sin(i * 0.9) * 0.12, 0.5 * t + 0.62, 0.9 - i * 0.55])); }
    for (let i = 0; i < 4; i++) g.add(M(new THREE.SphereGeometry(0.045, 6, 5), drip, [(i % 2 ? 0.14 : -0.14), 0.08, 0.9 - i * 0.7 - 0.2], [1, 1.5, 1]));
    for (const x of [-1, 1]) for (let i = 0; i < 3; i++) g.add(M(cyl(0.012, 0.012, 0.28, 3), mat, [x * 0.5, 0.35, 0.6 - i * 0.7], [1, 1, 1], [0, 0, x * 1.1]));
    g.add(M(cyl(0.2, 0.28, 0.14, 8), std("#1c261d"), [0, 0.45, -2.25], [1, 1, 1], [Math.PI / 2, 0, 0]));
  },
  cinderWarden(g, mat) {
    const rivet = std("#6a707a", { metalness: 0.5 }), crack = glow("#ff7a2a", 1.5);
    for (let i = 0; i < 6; i++) g.add(M(new THREE.SphereGeometry(0.05, 6, 5), rivet, [-0.55 + (i % 3) * 0.55, 1.15 + Math.floor(i / 3) * 0.8, 0.46]));
    for (const x of [-1, 1]) { g.add(M(box(0.05, 0.6, 0.04), crack, [x * 0.4, 0.55, 0.29], [1, 1, 1], [0, 0, 0.15 * x])); g.add(M(box(0.04, 0.5, 0.04), crack, [x * 1.1, 1.4, 0.34], [1, 1, 1], [0, 0, -0.2 * x])); g.add(M(box(0.55, 0.12, 0.6), std("#34383f"), [x * 0.4, 0.98, 0.06])); }
    g.add(M(box(1.5, 0.1, 0.95), std("#34383f"), [0, 1.0, 0]));
    g.add(M(box(0.9, 0.05, 0.05), crack, [0, 1.95, 0.46], [1, 1, 1], [0, 0, 0.05]));
    g.add(M(box(0.7, 0.1, 0.35), std("#2a2e34"), [0, 2.78, 0.2], [1, 1, 1], [-0.3, 0, 0]));
  },
  sporeCaster(g, mat) {
    const spot = glow("#ff8cf0", 0.9), cap = std("#6b4a80"), puff = std("#c9b8ff", { transparent: true, opacity: 0.35, roughness: 1 });
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.5; g.add(M(cyl(0.05, 0.07, 0.3, 5), mat, [Math.cos(a) * 0.7, 1.95 - 0.4, Math.sin(a) * 0.7])); g.add(M(new THREE.SphereGeometry(0.13, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), cap, [Math.cos(a) * 0.7, 1.82, Math.sin(a) * 0.7])); }
    for (let i = 0; i < 6; i++) g.add(M(box(0.03, 0.12, 0.5), std("#3a2a4a"), [0, 1.17, 0], [1, 1, 1], [0, i * 0.52, 0]));
    for (let i = 0; i < 4; i++) g.add(M(new THREE.SphereGeometry(0.16 + (i % 2) * 0.06, 8, 6), puff, [Math.cos(i * 1.7) * 0.9, 0.35 + i * 0.12, Math.sin(i * 1.7) * 0.9]));
    g.add(M(box(0.22, 0.05, 0.05), std("#1a0f22"), [0, 0.78, 0.4]));
    g.add(M(new THREE.SphereGeometry(0.05, 6, 5), spot, [0, 1.55, 0.95]));
  },
  tideCrawler(g, mat) {
    const glowM = glow("#9fe8ff", 0.9), barn = std("#b8c2bd", { roughness: 0.9 });
    for (let i = 0; i < 5; i++) g.add(M(cone(0.04, 0.12, 5), barn, [-0.5 + i * 0.25, 0.78, -0.45 + (i % 2) * 0.1]));
    for (const x of [-1, 1]) g.add(M(new THREE.SphereGeometry(0.04, 6, 5), glowM, [x * 0.55, 0.7, 0.45]));
    g.add(M(box(0.5, 0.04, 0.04), glowM, [0, 0.9, -0.2]));
  },
  lanternWraith(g, mat) {
    const drip = glow("#9fe8ff", 0.7), kelp = std("#2f5a3a", { roughness: 0.9 });
    for (let i = 0; i < 5; i++) g.add(M(new THREE.SphereGeometry(0.03, 6, 5), drip, [Math.cos(i * 1.26) * 0.5, 0.7 + (i % 2) * 0.25, Math.sin(i * 1.26) * 0.45]));
    g.add(M(new THREE.TorusGeometry(0.5, 0.02, 5, 18), drip, [0, 0.4, 0], [1, 1, 1], [Math.PI / 2, 0, 0]));
    for (const x of [-1, 1]) g.add(M(box(0.06, 0.4, 0.02), kelp, [x * 0.3, 2.1, 0.2], [1, 1, 1], [0.1, 0, x * 0.2]));
  },
  wreckBrute(g, mat) {
    const plank = std("#5a4a36", { roughness: 1 }), rope = std("#8a7a58", { roughness: 1 });
    for (let i = 0; i < 4; i++) g.add(M(box(0.8, 0.05, 0.05), rope, [0, 1.2 + i * 0.28, 0.46], [1, 1, 1], [0, 0, (i % 2 ? 1 : -1) * 0.5]));
    for (const x of [-1, 1]) g.add(M(box(0.12, 0.7, 0.1), plank, [x * 0.5, 0.75, 0.38], [1, 1, 1], [0, 0, x * 0.1]));
    g.add(M(box(0.3, 0.12, 0.12), glow("#7af0d0", 0.8), [0, 1.0, 0.45]));
  },
  sandSnapper(g, mat) {
    const sand = std("#e8d9b0", { roughness: 0.8 }), dark = std("#6a4a2a", { roughness: 0.8 });
    for (let i = 0; i < 5; i++) g.add(M(cone(0.05, 0.14, 4), sand, [Math.cos(i * 1.2) * 0.28, 1.05 + (i % 2) * 0.1, -0.3 + Math.sin(i * 1.2) * 0.22], [1, 1, 1], [-0.2, 0, 0])); // 껍데기 돌기
    for (const x of [-1, 1]) { g.add(M(box(0.16, 0.03, 0.03), dark, [x * 0.5, 0.55, 0.15])); g.add(M(new THREE.SphereGeometry(0.04, 6, 5), dark, [x * 0.3, 0.46, 0.4])); }
  },
  foamEmber(g, mat) {
    const foam = std("#ffffff", { roughness: 0.2 }), spark = glow("#ffd090", 1.6);
    for (let i = 0; i < 4; i++) g.add(M(new THREE.SphereGeometry(0.06, 6, 5), spark, [Math.cos(i * 1.57) * 0.22, 0.7 + i * 0.1, Math.sin(i * 1.57) * 0.2]));
    for (let i = 0; i < 4; i++) g.add(M(new THREE.SphereGeometry(0.08, 6, 5), foam, [Math.cos(i * 1.57 + 0.7) * 0.5, 1.15 + (i % 2) * 0.12, Math.sin(i * 1.57 + 0.7) * 0.4]));
  },
  kelpLurker(g, mat) {
    const dark = std("#1e3a28", { roughness: 0.95 }), kelp = std("#2f5a3a", { roughness: 0.9 });
    for (let i = 0; i < 5; i++) g.add(M(box(0.05, 0.6, 0.03), i % 2 ? kelp : dark, [(i - 2) * 0.22, 0.35, 0.55], [1, 1, 1], [0.3, 0, (i - 2) * 0.15])); // 앞으로 늘어진 줄기
    for (let i = 0; i < 4; i++) g.add(M(cone(0.04, 0.2, 4), dark, [(i - 1.5) * 0.3, 0.1, 0.35], [1, 1, 1], [Math.PI, 0, 0]));
  },
  shellWarden(g, mat) {
    const rim = std("#8a7480", { roughness: 0.7 }), pearl = glow("#fff2d0", 1.4), shell = std("#c9b6c0", { roughness: 0.5 });
    for (let i = 0; i < 5; i++) g.add(M(box(0.04, 0.5, 0.06), rim, [(i - 2) * 0.22, 1.2, 0.72], [1, 1, 1], [0, 0, (i - 2) * 0.2])); // 조개결 무늬
    for (const x of [-1, 1]) { for (let k = 0; k < 3; k++) g.add(M(box(0.3 - k * 0.05, 0.04, 0.04), rim, [x * 1.2, 1.05 - k * 0.12, 0.62])); g.add(M(new THREE.SphereGeometry(0.06, 6, 5), pearl, [x * 1.0, 2.35, 0.3])); }
    for (let i = 0; i < 6; i++) g.add(M(cone(0.05, 0.3, 4), shell, [Math.cos(i * 1.05) * 0.5, 0.15, Math.sin(i * 1.05) * 0.5], [1, 1, 1], [0, 0, 0])); // 아래 조개 조각
    g.add(M(box(0.9, 0.05, 0.05), rim, [0, 2.0, 0.55]));
    g.add(M(new THREE.TorusGeometry(0.5, 0.04, 6, 16), rim, [0, 0.95, 0], [1, 1, 1], [Math.PI / 2, 0, 0]));
  },
};

export function buildModel(id: string, color: string, eyeColor: string, size: number) {
  const mat = std(new THREE.Color(color).lerp(new THREE.Color("#ffffff"), 0.18).getStyle()), eyeMat = glow(eyeColor, 2);
  const inner = B[id](mat, eyeMat, color);
  DETAIL[id]?.(inner, mat, eyeMat);
  let parts = 0; inner.traverse((o) => { if ((o as THREE.Mesh).isMesh) parts++; });
  mergeStatic(inner, new Set([mat, eyeMat])); // 움직이는 다리(step)는 두고 나머지 정적 부품은 재질별로 합쳐 draw call을 줄인다
  inner.scale.setScalar(size);
  const body = new THREE.Group(); body.add(inner); body.userData.parts = parts;
  return { body, eyeMat, mat } as { body: THREE.Group; eyeMat: THREE.MeshStandardMaterial; mat: THREE.MeshStandardMaterial } & Partial<Built>;
}
