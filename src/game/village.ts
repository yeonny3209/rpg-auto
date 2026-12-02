// 마을 소품: NPC마다 자기 자리(대장간·천막·사당·깃발·균열 틈)를 손으로 만든다. 충돌 원을 함께 등록한다.
import { mergeStatic } from "./mergeStatic";
import * as THREE from "three";
import type { Circle } from "../logic/collision";
import { heightAt } from "../logic/terrain";

type V = [number, number, number];
const std = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...o });
const glow = (color: string, k = 1.4) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k });
function M(g: THREE.BufferGeometry, m: THREE.Material, p: V, s: V = [1, 1, 1], r: V = [0, 0, 0]) { const o = new THREE.Mesh(g, m); o.position.set(...p); o.scale.set(...s); o.rotation.set(...r); o.castShadow = o.receiveShadow = true; return o; }
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cyl = (a: number, b: number, h: number, n = 8) => new THREE.CylinderGeometry(a, b, h, n);
const wood = std("#5a3d22"), plank = std("#7a5a36"), stone = std("#6b6f75"), dark = std("#2a2a30"), cloth = (c: string) => std(c, { side: THREE.DoubleSide });

function place(scene: THREE.Scene, x: number, z: number, rotY: number, g: THREE.Group) { g.position.set(x, heightAt(x, z), z); g.rotation.y = rotY; scene.add(g); mergeStatic(g); return g; }

/** 대장간: 돌 화덕(불씨 + 굴뚝) + 모루 + 풀무 + 무기 걸이 + 기둥 셋 달린 차양 */
function smithy(): THREE.Group {
  const g = new THREE.Group(), coal = glow("#ff6a1a", 1.6);
  g.add(M(box(1.5, 1.1, 1.1), stone, [0, 0.55, -0.9]));
  g.add(M(box(1.1, 0.12, 0.7), coal, [0, 1.12, -0.85]));
  g.add(M(box(0.55, 1.8, 0.55), stone, [0.35, 1.9, -1.1]));
  g.add(M(box(0.7, 0.2, 0.7), stone, [0.35, 2.85, -1.1]));
  g.add(M(box(0.8, 0.45, 0.5), std("#4a3326"), [-1.25, 0.6, -0.9])); g.add(M(new THREE.ConeGeometry(0.28, 0.5, 4), std("#3a2a20"), [-1.25, 0.6, -0.55], [1, 1, 1], [Math.PI / 2, 0, 0]));
  g.add(M(box(0.34, 0.5, 0.34), wood, [0.2, 0.25, 0.7])); g.add(M(box(0.8, 0.18, 0.3), std("#555a63", { metalness: 0.6 }), [0.2, 0.58, 0.7])); g.add(M(new THREE.ConeGeometry(0.14, 0.34, 4), std("#555a63", { metalness: 0.6 }), [0.78, 0.58, 0.7], [1, 1, 1], [0, 0, -Math.PI / 2]));
  g.add(M(cyl(0.3, 0.26, 0.4, 8), std("#3a3f48"), [-0.6, 0.2, 0.7])); // 담금질 통
  g.add(M(box(0.06, 1.2, 0.06), wood, [1.3, 0.6, 0.5])); g.add(M(box(0.06, 1.2, 0.06), wood, [1.3, 0.6, 1.1])); g.add(M(box(0.06, 0.06, 0.7), wood, [1.3, 1.15, 0.8]));
  for (let i = 0; i < 3; i++) g.add(M(box(0.04, 0.5 + i * 0.1, 0.03), std("#aab2c0", { metalness: 0.7 }), [1.3, 0.85, 0.6 + i * 0.2]));
  for (const x of [-1.5, 1.5]) g.add(M(cyl(0.07, 0.08, 2.2, 6), wood, [x, 1.1, 1.3]));
  g.add(M(box(3.3, 0.08, 1.8), cloth("#6b4a30"), [0, 2.25, 0.55], [1, 1, 1], [0.18, 0, 0]));
  return g;
}
/** 상인 천막: 줄무늬 차양 + 진열대 + 상자·통·자루 */
function stall(): THREE.Group {
  const g = new THREE.Group();
  for (const x of [-1.6, 1.6]) for (const z of [-0.8, 0.8]) g.add(M(cyl(0.06, 0.07, 2.3, 6), wood, [x, 1.15, z]));
  for (let i = 0; i < 6; i++) g.add(M(box(0.55, 0.05, 2.0), cloth(i % 2 ? "#c46a3a" : "#e8dcc0"), [-1.4 + i * 0.56, 2.35 - Math.abs(i - 2.5) * 0.04, 0], [1, 1, 1], [0.12, 0, 0]));
  g.add(M(box(3.2, 0.9, 0.8), plank, [0, 0.45, 0.25]));
  g.add(M(box(3.3, 0.08, 0.9), std("#8a6a40"), [0, 0.94, 0.25]));
  for (let i = 0; i < 4; i++) g.add(M(new THREE.SphereGeometry(0.14, 8, 6), std(["#c0392b", "#d4a22a", "#4a7a6a", "#8a5aa0"][i]), [-1.1 + i * 0.7, 1.1, 0.25]));
  g.add(M(box(0.12, 0.22, 0.12), glow("#ffcf70", 1.1), [1.35, 1.08, 0.1]));
  g.add(M(box(0.7, 0.6, 0.6), plank, [-2.2, 0.3, 0.7])); g.add(M(box(0.6, 0.5, 0.55), plank, [-2.25, 0.85, 0.7], [1, 1, 1], [0, 0.3, 0]));
  g.add(M(cyl(0.34, 0.34, 0.75, 10), wood, [2.3, 0.38, 0.6])); g.add(M(new THREE.TorusGeometry(0.34, 0.025, 4, 12), dark, [2.3, 0.5, 0.6], [1, 1, 1], [Math.PI / 2, 0, 0]));
  g.add(M(new THREE.SphereGeometry(0.3, 8, 6), std("#c9b27a"), [2.0, 0.28, 1.1], [1, 0.9, 1]));
  return g;
}
/** 사제 사당: 돌 아치 + 불 켜진 등 + 제단 + 작은 석상 */
function shrine(): THREE.Group {
  const g = new THREE.Group(), trim = std("#c9a24a", { metalness: 0.4 });
  for (const x of [-1, 1]) { g.add(M(box(0.4, 2.6, 0.4), stone, [x * 1.1, 1.3, 0])); g.add(M(box(0.55, 0.2, 0.55), stone, [x * 1.1, 0.1, 0])); }
  g.add(M(box(2.9, 0.4, 0.5), stone, [0, 2.75, 0])); g.add(M(box(3.2, 0.14, 0.7), stone, [0, 3.0, 0]));
  g.add(M(new THREE.OctahedronGeometry(0.22, 0), glow("#ffcf70", 1.8), [0, 2.1, 0.05]));
  g.add(M(cyl(0.01, 0.01, 0.6, 4), dark, [0, 2.4, 0.05]));
  g.add(M(box(1.4, 0.5, 0.8), stone, [0, 0.25, 0.9])); g.add(M(box(1.5, 0.08, 0.9), trim, [0, 0.54, 0.9]));
  g.add(M(box(0.12, 0.3, 0.12), glow("#ffb347", 1.5), [-0.4, 0.73, 0.9])); g.add(M(box(0.12, 0.3, 0.12), glow("#ffb347", 1.5), [0.4, 0.73, 0.9]));
  return g;
}
/** 경비 초소: 깃발 기둥 + 무기 걸이 + 모래주머니 */
function guardPost(): THREE.Group {
  const g = new THREE.Group();
  g.add(M(cyl(0.07, 0.09, 4, 6), wood, [0, 2, 0]));
  g.add(M(box(1.2, 0.8, 0.04), cloth("#a83a2a"), [0.65, 3.4, 0], [1, 1, 1], [0, 0, -0.03]));
  g.add(M(new THREE.ConeGeometry(0.1, 0.28, 4), std("#aab2c0", { metalness: 0.7 }), [0, 4.15, 0]));
  g.add(M(cyl(0.3, 0.4, 0.3, 8), stone, [0, 0.15, 0]));
  for (let i = 0; i < 5; i++) { const a = i * 1.25; g.add(M(new THREE.SphereGeometry(0.28, 7, 5), std("#a8956a"), [Math.cos(a) * 1.3, 0.2, Math.sin(a) * 1.3 + 0.9], [1.2, 0.7, 1])); }
  g.add(M(box(1.2, 0.08, 0.3), wood, [-1.6, 0.9, 0])); g.add(M(box(0.08, 0.9, 0.08), wood, [-2.15, 0.45, 0])); g.add(M(box(0.08, 0.9, 0.08), wood, [-1.05, 0.45, 0]));
  for (let i = 0; i < 3; i++) g.add(M(cyl(0.025, 0.025, 1.7, 5), std("#aab2c0", { metalness: 0.6 }), [-2.0 + i * 0.4, 1.0, 0.05], [1, 1, 1], [0, 0, 0.1]));
  return g;
}
/** 균열 틈: 땅이 갈라진 자리에서 불씨가 새어 나오고 검은 돌이 솟는다 */
function riftGap(): THREE.Group {
  const g = new THREE.Group(), ember = glow("#ff5a22", 1.4);
  for (let i = 0; i < 5; i++) { const a = i * 1.3, len = 1.6 + (i % 3) * 0.8; g.add(M(box(0.14, 0.03, len), ember, [Math.cos(a) * 0.5, 0.03, Math.sin(a) * 0.5], [1, 1, 1], [0, a, 0])); }
  for (let i = 0; i < 6; i++) { const a = i * 1.05, r = 1.6 + (i % 2) * 0.5; g.add(M(new THREE.ConeGeometry(0.25 + (i % 3) * 0.08, 1.2 + (i % 3) * 0.7, 5), std("#1c1416", { emissive: "#3a0e08", emissiveIntensity: 0.6 }), [Math.cos(a) * r, 0.5, Math.sin(a) * r], [1, 1, 1], [0.1 * (i % 2 ? 1 : -1), a, 0.12])); }
  g.add(M(new THREE.TorusGeometry(1.1, 0.04, 4, 20), ember, [0, 0.05, 0], [1, 1, 1], [Math.PI / 2, 0, 0]));
  return g;
}

/** 주민 집: 돌 토대 + 판자벽 + 맞배지붕(양쪽 판) + 굴뚝 + 문·불 켜진 창 + 현관 계단 + 통. 앞면이 +z */
function house(roofColor: string, litWindow = true): THREE.Group {
  const g = new THREE.Group(), roof = std(roofColor), glass = glow("#ffcf70", litWindow ? 1.3 : 0.15);
  g.add(M(box(4.4, 0.4, 3.6), stone, [0, 0.2, 0]));
  g.add(M(box(4.0, 2.2, 3.2), plank, [0, 1.5, 0]));
  for (const x of [-2, 2]) for (const z of [-1.6, 1.6]) g.add(M(box(0.22, 2.3, 0.22), wood, [x, 1.5, z]));
  for (const z of [-1.6, 1.6]) g.add(M(box(4.2, 0.18, 0.22), wood, [0, 2.55, z]));
  for (const sgn of [-1, 1]) g.add(M(box(4.7, 0.16, 2.2), roof, [0, 3.3, sgn * 0.95], [1, 1, 1], [sgn * 0.55, 0, 0]));
  g.add(M(box(4.8, 0.14, 0.2), wood, [0, 3.85, 0]));
  g.add(M(box(0.6, 1.6, 0.6), stone, [1.2, 3.7, -0.6])); g.add(M(box(0.75, 0.14, 0.75), stone, [1.2, 4.55, -0.6]));
  g.add(M(box(0.9, 1.7, 0.08), std("#3a2616"), [-0.7, 1.25, 1.62])); g.add(M(new THREE.SphereGeometry(0.06, 6, 5), std("#c9a24a", { metalness: 0.5 }), [-0.45, 1.2, 1.68]));
  g.add(M(box(1.2, 0.18, 0.7), stone, [-0.7, 0.4, 2.0]));
  g.add(M(box(0.8, 0.7, 0.06), glass, [1.0, 1.6, 1.62])); g.add(M(box(0.95, 0.07, 0.1), wood, [1.0, 1.98, 1.64])); g.add(M(box(0.95, 0.07, 0.1), wood, [1.0, 1.22, 1.64]));
  g.add(M(box(0.07, 0.8, 0.1), wood, [1.0, 1.6, 1.64]));
  g.add(M(cyl(0.3, 0.26, 0.55, 8), wood, [1.8, 0.28, 2.0]));
  return g;
}
/** 우물: 돌 테두리 + 기둥 둘 + 작은 지붕 + 도르래 + 두레박 */
function well(): THREE.Group {
  const g = new THREE.Group();
  g.add(M(cyl(0.95, 1.05, 0.7, 10), stone, [0, 0.35, 0])); g.add(M(cyl(0.7, 0.7, 0.05, 10), std("#1a2a3a", { roughness: 0.2 }), [0, 0.66, 0]));
  for (const x of [-0.85, 0.85]) g.add(M(box(0.12, 1.9, 0.12), wood, [x, 1.5, 0]));
  g.add(M(box(2.1, 0.08, 1.4), std("#6b4a30"), [-0.0, 2.55, -0.25], [1, 1, 1], [-0.35, 0, 0])); g.add(M(box(2.1, 0.08, 1.4), std("#6b4a30"), [0, 2.55, 0.25], [1, 1, 1], [0.35, 0, 0]));
  g.add(M(cyl(0.09, 0.09, 1.8, 6), wood, [0, 2.0, 0], [1, 1, 1], [0, 0, Math.PI / 2]));
  g.add(M(cyl(0.2, 0.17, 0.26, 8), wood, [0.3, 1.1, 0])); g.add(M(cyl(0.01, 0.01, 0.8, 4), dark, [0.3, 1.5, 0]));
  return g;
}
/** 등불 기둥: 마을 길을 따라 선다 */
function lampPost(): THREE.Group {
  const g = new THREE.Group();
  g.add(M(cyl(0.07, 0.1, 2.6, 6), wood, [0, 1.3, 0])); g.add(M(box(0.5, 0.06, 0.06), wood, [0.2, 2.5, 0]));
  g.add(M(box(0.2, 0.28, 0.2), glow("#ffb347", 1.7), [0.42, 2.3, 0])); g.add(M(new THREE.ConeGeometry(0.17, 0.14, 4), dark, [0.42, 2.5, 0]));
  return g;
}
/** 마을 간판: "마지막 등불" 쪽으로 향하는 이정표 */
function signpost(): THREE.Group {
  const g = new THREE.Group();
  g.add(M(box(0.12, 2.0, 0.12), wood, [0, 1, 0]));
  g.add(M(box(1.1, 0.34, 0.06), plank, [0.4, 1.75, 0.04], [1, 1, 1], [0, 0, 0.05])); g.add(M(new THREE.ConeGeometry(0.17, 0.3, 3), plank, [1.05, 1.75, 0.04], [1, 1, 1], [0, 0, -Math.PI / 2]));
  g.add(M(box(0.9, 0.3, 0.06), plank, [-0.35, 1.25, -0.04], [1, 1, 1], [0, 0, -0.06]));
  return g;
}
/** 마을 입구 문: 기둥 둘 + 들보 + 늘어진 등불 둘. 사이로 4m 폭 길이 난다 */
const gateLamps: { m: THREE.Mesh; ph: number }[] = [];
/** 관문 등불을 불꽃처럼 일렁이게 한다 (main.ts에서 매 프레임 호출) */
export function updateVillageLamps(t: number) {
  for (const l of gateLamps) { const k = 1.6 + Math.sin(t * 7 + l.ph) * 0.35 + Math.sin(t * 13.1 + l.ph * 2) * 0.2; (l.m.material as THREE.MeshStandardMaterial).emissiveIntensity = k; l.m.scale.y = 1 + (k - 1.6) * 0.15; }
}
function gateArch(): THREE.Group {
  const g = new THREE.Group(), iron = std("#3a3a42", { metalness: 0.5, roughness: 0.5 }), moss = std("#4a6a3a"), banner = cloth("#8a2b1e");
  for (const x of [-2.4, 2.4]) {
    g.add(M(box(0.34, 3.4, 0.34), wood, [x, 1.7, 0]));
    g.add(M(box(0.8, 0.35, 0.8), stone, [x, 0.17, 0])); g.add(M(box(0.6, 0.2, 0.6), stone, [x, 0.45, 0]));       // 두 단 주춧돌
    g.add(M(new THREE.SphereGeometry(0.22, 6, 5), moss, [x + 0.28, 0.2, 0.3], [1.5, 0.5, 1.2]));                    // 이끼
    g.add(M(new THREE.ConeGeometry(0.3, 0.35, 4), dark, [x, 3.55, 0]));
    for (const y of [0.9, 2.4]) g.add(M(box(0.4, 0.06, 0.4), iron, [x, y, 0]));                                  // 쇠띠
    g.add(M(box(0.12, 0.7, 0.12), wood, [x * 0.82, 2.9, 0], [1, 1, 1], [0, 0, -x * 0.5]));                      // 가새(대각 버팀)
  }
  g.add(M(box(5.6, 0.3, 0.3), wood, [0, 3.25, 0])); g.add(M(box(4.6, 0.16, 0.2), plank, [0, 2.85, 0]));
  for (const x of [-1, 1]) g.add(M(box(0.35, 0.34, 0.34), wood, [x * 2.85, 3.25, 0], [1, 1, 1], [0, 0, x * 0.2]));  // 보 끝 장식
  g.add(M(box(1.5, 0.5, 0.06), plank, [0, 2.3, 0.12])); g.add(M(box(1.6, 0.06, 0.08), iron, [0, 2.57, 0.12])); g.add(M(box(1.6, 0.06, 0.08), iron, [0, 2.03, 0.12])); // 간판
  for (const x of [-0.6, 0.6]) g.add(M(cyl(0.012, 0.012, 0.3, 4), dark, [x, 2.72, 0.12]));
  for (const x of [-0.45, 0, 0.45]) g.add(M(new THREE.SphereGeometry(0.09, 6, 5), std("#d9822b"), [x, 2.3, 0.17]));  // 간판의 잔불 세 점
  for (const x of [-1.9, 1.9]) { g.add(M(box(0.5, 1.1, 0.04), banner, [x, 2.4, 0.2], [1, 1, 1], [0, 0, 0])); g.add(M(new THREE.ConeGeometry(0.25, 0.25, 3), banner, [x, 1.72, 0.2], [1, 1, 1], [Math.PI, 0, 0])); } // 깃발
  for (const x of [-1.4, 1.4]) {
    g.add(M(cyl(0.012, 0.012, 0.5, 4), dark, [x, 2.95, 0]));
    const lamp = M(box(0.22, 0.3, 0.22), glow("#ffb347", 1.8), [x, 2.55, 0]); lamp.userData.noMerge = true; g.add(lamp); gateLamps.push({ m: lamp, ph: x * 3 });
    g.add(M(new THREE.ConeGeometry(0.2, 0.14, 4), iron, [x, 2.79, 0])); g.add(M(box(0.26, 0.04, 0.26), iron, [x, 2.38, 0]));
  }
  return g;
}
/** 짐수레: 바퀴 둘 + 짐칸 + 자루 */
function cart(): THREE.Group {
  const g = new THREE.Group();
  g.add(M(box(2.0, 0.12, 1.2), plank, [0, 0.75, 0]));
  for (const z of [-0.6, 0.6]) g.add(M(box(2.0, 0.4, 0.08), wood, [0, 0.98, z]));
  g.add(M(box(0.08, 0.4, 1.2), wood, [-1.0, 0.98, 0]));
  for (const z of [-0.7, 0.7]) g.add(M(new THREE.TorusGeometry(0.42, 0.06, 5, 12), wood, [0, 0.45, z]));
  g.add(M(cyl(0.05, 0.05, 1.5, 5), wood, [0, 0.45, 0], [1, 1, 1], [Math.PI / 2, 0, 0]));
  g.add(M(box(1.4, 0.06, 0.07), wood, [1.65, 0.7, 0.35], [1, 1, 1], [0, 0.08, 0])); g.add(M(box(1.4, 0.06, 0.07), wood, [1.65, 0.7, -0.35], [1, 1, 1], [0, -0.08, 0]));
  for (let i = 0; i < 3; i++) g.add(M(new THREE.SphereGeometry(0.3, 7, 5), std(i % 2 ? "#a8956a" : "#c9b27a"), [-0.4 + i * 0.5, 1.1, (i - 1) * 0.15], [1, 0.9, 1]));
  return g;
}
/** 울타리 한 줄: 길이 len(m), 기둥 간격 1.2, 가로대 둘. +x 방향으로 뻗는다 */
function fence(len: number, post = wood): THREE.Group {
  const g = new THREE.Group(), n = Math.max(1, Math.round(len / 1.2)), step = len / n;
  for (let i = 0; i <= n; i++) g.add(M(box(0.12, 1.0, 0.12), post, [i * step, 0.5, 0]));
  for (const y of [0.4, 0.78]) g.add(M(box(len, 0.08, 0.06), plank, [len / 2, y, 0]));
  return g;
}
/** 텃밭: 울타리 + 이랑 세 줄(양배추·호박·파) + 허수아비 */
function garden(): THREE.Group {
  const g = new THREE.Group(), soil = std("#3a2a1c"), leaf = std("#4f7a3a"), leaf2 = std("#6a9a45"), pump = std("#d9822b", { roughness: 0.6 });
  for (const z of [-1.9, 1.9]) { const f = fence(4.8); f.position.set(-2.4, 0, z); g.add(f); }
  for (const x of [-2.4, 2.4]) { const f = fence(3.8); f.position.set(x, 0, -1.9); f.rotation.y = -Math.PI / 2; g.add(f); }
  for (let row = 0; row < 3; row++) {
    const z = -1.1 + row * 1.1;
    g.add(M(box(4.2, 0.2, 0.55), soil, [0, 0.1, z]));
    for (let i = 0; i < 6; i++) {
      const x = -1.9 + i * 0.76;
      if (row === 0) { g.add(M(new THREE.SphereGeometry(0.2, 8, 6), leaf2, [x, 0.34, z], [1, 0.85, 1])); g.add(M(new THREE.SphereGeometry(0.13, 7, 5), leaf, [x, 0.5, z])); }
      else if (row === 1) { g.add(M(new THREE.SphereGeometry(0.22, 8, 6), pump, [x, 0.3, z], [1.1, 0.8, 1.1])); g.add(M(cyl(0.025, 0.03, 0.12, 5), leaf, [x, 0.5, z])); }
      else for (let k = 0; k < 3; k++) g.add(M(new THREE.ConeGeometry(0.035, 0.55, 4), leaf2, [x + (k - 1) * 0.07, 0.45, z + (k - 1) * 0.04], [1, 1, 1], [0, 0, (k - 1) * 0.25]));
    }
  }
  const sc = new THREE.Group(), cloth = std("#6a5a3a");
  sc.add(M(cyl(0.04, 0.05, 1.7, 5), wood, [0, 0.85, 0])); sc.add(M(cyl(0.035, 0.035, 1.3, 5), wood, [0, 1.35, 0], [1, 1, 1], [0, 0, Math.PI / 2]));
  sc.add(M(box(0.36, 0.5, 0.2), cloth, [0, 1.2, 0])); sc.add(M(new THREE.SphereGeometry(0.17, 9, 7), std("#c9a96a"), [0, 1.75, 0]));
  sc.add(M(cyl(0.3, 0.3, 0.04, 10), std("#3a2a20"), [0, 1.9, 0])); sc.add(M(cyl(0.14, 0.17, 0.2, 8), std("#3a2a20"), [0, 2.0, 0]));
  for (const x of [-0.12, 0.12]) sc.add(M(new THREE.SphereGeometry(0.025, 5, 4), dark, [x, 1.78, 0.15]));
  sc.position.set(2.6, 0, -0.1); g.add(sc);
  return g;
}
/** 건초 더미 + 나무 상자 무더기 */
function haystack(): THREE.Group {
  const g = new THREE.Group(), hay = std("#c9a95a", { roughness: 1 });
  g.add(M(cyl(0.55, 0.55, 0.9, 10), hay, [0, 0.45, 0], [1, 1, 1], [0, 0, Math.PI / 2])); g.add(M(cyl(0.55, 0.55, 0.9, 10), hay, [0.9, 0.45, 0.2], [1, 1, 1], [0, 0.4, Math.PI / 2]));
  g.add(M(cyl(0.5, 0.5, 0.8, 10), hay, [0.4, 1.1, 0.1], [1, 1, 1], [0, 0.2, Math.PI / 2]));
  g.add(M(box(0.7, 0.6, 0.7), plank, [-1.2, 0.3, 0.1])); g.add(M(box(0.6, 0.55, 0.6), wood, [-1.3, 0.88, 0.1], [1, 1, 1], [0, 0.3, 0])); g.add(M(box(0.55, 0.5, 0.55), plank, [-0.55, 0.25, 0.8], [1, 1, 1], [0, -0.2, 0]));
  return g;
}

/** 마을 바닥: 광장(포석 원 + 안쪽 고리)과 집·가게로 이어지는 디딤돌 길. 장애물 위에는 깔지 않는다. */
function paving(scene: THREE.Scene, obstacles: { x: number; z: number; r: number }[]) {
  let seed = 20261201;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const slab = [std("#6f7279"), std("#7a7d84"), std("#62656c")], mossy = std("#55694a");
  const g = new THREE.Group();
  const free = (x: number, z: number, pad = 0.5) => !obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + pad);
  // 광장: 비콘 둘레 포석 — 고리 두 겹, 칸마다 높이·색을 조금씩 다르게
  for (const [r, n, size] of [[2.6, 12, 0.95], [3.6, 17, 1.0], [4.6, 22, 1.05]] as [number, number, number][])
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.05, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!free(x, z, 0.2)) continue;
      const m = M(box(size * (0.85 + rnd() * 0.2), 0.07, size * (0.8 + rnd() * 0.25)), rnd() < 0.12 ? mossy : slab[Math.floor(rnd() * 3)], [x, heightAt(x, z) + 0.035, z], [1, 1, 1], [0, -a + rnd() * 0.2, 0]);
      m.receiveShadow = true; g.add(m);
    }
  // 길: 광장 가장자리 → 각 건물 앞. 디딤돌 간격 0.95m, 좌우로 조금 흔들린다
  const targets: [number, number][] = [[-10.2, 1.0], [10.2, 1.5], [-6.6, -8.3], [7.2, -8.0], [5.5, 6.0], [-4.5, 5.6], [0, -7.2], [9, -3.3], [-9, -4]];
  for (const [tx, tz] of targets) {
    const len = Math.hypot(tx, tz), ux = tx / len, uz = tz / len, px = -uz, pz = ux;
    for (let d = 5.4; d < len - 0.8; d += 0.95) {
      const off = (rnd() - 0.5) * 0.35, x = ux * d + px * off, z = uz * d + pz * off;
      if (!free(x, z, 0.4)) continue;
      const m = M(box(0.6 + rnd() * 0.3, 0.06, 0.55 + rnd() * 0.3), rnd() < 0.15 ? mossy : slab[Math.floor(rnd() * 3)], [x, heightAt(x, z) + 0.03, z], [1, 1, 1], [0, Math.atan2(ux, uz) + (rnd() - 0.5) * 0.7, 0]);
      m.receiveShadow = true; g.add(m);
    }
  }
  scene.add(g);
  mergeStatic(g);
}

export function buildVillage(scene: THREE.Scene, obstacles: Circle[]) {
  const put = (g: THREE.Group, x: number, z: number, ry: number, circles: [number, number, number][]) => { place(scene, x, z, ry, g); for (const [dx, dz, r] of circles) obstacles.push({ x: x + dx, z: z + dz, r }); };
  put(smithy(), -5.5, 6.5, Math.PI, [[0, 0.9, 1.0], [-1.2, 0.9, 0.6]]);
  put(stall(), 0, -9, 0, [[0, 0.2, 1.8]]);
  put(shrine(), 6.5, 7.5, Math.PI, [[-1.1, 0, 0.4], [1.1, 0, 0.4]]);
  put(guardPost(), 10.5, -4, -Math.PI / 2, [[0, 0, 0.5]]);
  put(riftGap(), -10.5, -4.5, 0, []);
  // 주민 집 넷(앞면이 마을 한복판을 본다), 우물, 등불 기둥, 이정표, 수레 — 이야기용 풍경, NPC 자리는 비워 둔다
  const toward = (x: number, z: number) => Math.atan2(-x, -z);
  const hc = (r = 1.9): [number, number, number][] => [[-1.3, 0, r * 0.75], [0, 0, r * 0.75], [1.3, 0, r * 0.75]];
  put(house("#7a3a2a"), -13.5, 1, Math.PI / 2, hc());
  put(house("#5a4a6a", false), 13.5, 1.5, -Math.PI / 2, hc());
  put(house("#6a5a30"), -8.5, -11, toward(-8.5, -11), hc());
  put(house("#7a3a2a"), 9, -10.5, toward(9, -10.5), hc());
  put(well(), 3.2, -0.8, 0, [[0, 0, 1.0]]);
  for (const [x, z] of [[-2.5, 5], [2.5, 5], [-3, -3.5], [3.5, -4.5]] as [number, number][]) put(lampPost(), x, z, 0, [[0, 0, 0.15]]);
  put(signpost(), -3, 9, 0.4, [[0, 0, 0.2]]);
  put(gateArch(), 0, 17, 0, [[-2.4, 0, 0.35], [2.4, 0, 0.35]]);
  put(cart(), -13, 9, 0.9, [[0, 0, 1.0]]);
  put(haystack(), -10.2, 11.5, 0.5, [[0.4, 0.2, 1.0], [-1.2, 0.1, 0.5]]);
  put(garden(), 16.5, -4.2, 0, [[-2.4, -1.9, 0.45], [2.4, -1.9, 0.45], [-2.4, 1.9, 0.45], [2.4, 1.9, 0.45], [0, -1.9, 0.45], [0, 1.9, 0.45], [-2.4, 0, 0.45], [2.4, 0, 0.45]]);
  put(fence(5.5), -17, -2.5, -Math.PI / 2, [[0, 0, 0.4], [0, 2.7, 0.4], [0, 5.4, 0.4]]);
  paving(scene, obstacles);
}
