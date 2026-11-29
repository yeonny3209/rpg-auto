import * as THREE from "three";
import type { Circle } from "../logic/collision";
import { heightAt } from "../logic/terrain";
import { regionById } from "../logic/regions";
import { mulberry32 } from "./world";

/** 재의 균열 아레나 장식: 가장자리의 검은 암석 기둥, 바닥에 퍼진 붉은 균열선, 가운데 불씨 고리 + 불빛 하나. */
export function buildRiftDecor(scene: THREE.Scene, obstacles: Circle[]) {
  const rg = regionById("emberRift"), rng = mulberry32(77);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  // 암석 기둥(가장자리 링, 틈을 두고)
  const N = 22;
  const rock = new THREE.InstancedMesh(new THREE.ConeGeometry(0.6, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: "#1c1416", roughness: 1, emissive: "#3a0e08", emissiveIntensity: 0.6 }), N);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + rng() * 0.15, d = rg.r - 2 - rng() * 2.5, x = rg.x + Math.cos(a) * d, z = rg.z + Math.sin(a) * d, h = 3 + rng() * 5, k = 0.8 + rng() * 0.9;
    rock.setMatrixAt(i, m.compose(p.set(x, heightAt(x, z) - 0.2, z), q.identity(), s.set(k, h, k)));
    obstacles.push({ x, z, r: 0.5 * k });
  }
  scene.add(rock);
  // 균열선: 중심에서 바깥으로 뻗는 가는 발광 판
  const crackMat = new THREE.MeshBasicMaterial({ color: "#ff5a22" });
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2, len = 8 + rng() * 22, off = 4 + rng() * 10, w = 0.18 + rng() * 0.2;
    const c = new THREE.Mesh(new THREE.PlaneGeometry(w, len), crackMat);
    const cx = rg.x + Math.cos(a) * (off + len / 2), cz = rg.z + Math.sin(a) * (off + len / 2);
    c.rotation.x = -Math.PI / 2; c.rotation.z = -a + Math.PI / 2;
    c.position.set(cx, heightAt(cx, cz) + 0.06, cz);
    scene.add(c);
  }
  // 가운데 불씨 고리
  const ring = new THREE.Mesh(new THREE.RingGeometry(5.6, 6, 48), new THREE.MeshBasicMaterial({ color: "#ffb347", transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(rg.x, heightAt(rg.x, rg.z) + 0.08, rg.z);
  scene.add(ring);
  const light = new THREE.PointLight("#ff6a2a", 40, 60, 1.6);
  light.position.set(rg.x, heightAt(rg.x, rg.z) + 6, rg.z);
  scene.add(light);
}
