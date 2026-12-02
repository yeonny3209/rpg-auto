import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const sig = (m: THREE.MeshStandardMaterial) =>
  [m.type, m.color.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.roughness, m.metalness, m.transparent, m.opacity, m.flatShading, m.side, m.vertexColors].join("|");

const isAnimated = (o: THREE.Object3D) => !!(o.userData.noMerge || o.userData.walkLeg || o.userData.idleArm || o.userData.step);
/** root 아래(root 제외) 조상 중 움직이는 묶음(다리·팔·noMerge)이 있으면 true — 그 안의 메시는 합치지 않는다 */
function animated(m: THREE.Object3D, root: THREE.Object3D) { for (let o: THREE.Object3D | null = m; o && o !== root; o = o.parent) if (isAnimated(o)) return true; return false; }

/** root 아래의 정적 메시를 (같은 재질 서명끼리) 한 덩어리로 합쳐 draw call을 줄인다. userData.noMerge 메시와 애니메이션 대상은 그대로 둔다.
 *  반환: 합치기 전/후 메시 수. 겉모습(위치·색·그림자)은 같다. */
export function mergeStatic(root: THREE.Object3D, identity: Set<THREE.Material> = new Set()): { before: number; after: number } {
  root.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; cast: boolean; recv: boolean }>();
  const used: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.userData.noMerge || animated(m, root) || Array.isArray(m.material) || !(m.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) return;
    let g = m.geometry.clone(); if (g.index) g = g.toNonIndexed();
    for (const n of Object.keys(g.attributes)) if (n !== "position" && n !== "normal" && n !== "uv") g.deleteAttribute(n);
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    const key = (identity.has(m.material as THREE.Material) ? (m.material as THREE.Material).uuid : sig(m.material as THREE.MeshStandardMaterial)) + `|${m.castShadow}|${m.receiveShadow}`;
    let b = buckets.get(key); if (!b) buckets.set(key, (b = { mat: m.material as THREE.Material, geos: [], cast: m.castShadow, recv: m.receiveShadow }));
    b.geos.push(g); used.push(m);
  });
  for (const m of used) m.parent?.remove(m);
  for (const b of buckets.values()) {
    const geo = mergeGeometries(b.geos, false); if (!geo) continue;
    const mesh = new THREE.Mesh(geo, b.mat); mesh.castShadow = b.cast; mesh.receiveShadow = b.recv;
    root.add(mesh);
  }
  return { before: used.length, after: buckets.size };
}
