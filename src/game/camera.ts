import * as THREE from "three";
import { cam, camForward, camera, fx, keys, player, world } from "./core";

const BASE_FOV = 55;
let lead = 0; // 공격 중 시선이 향한 쪽으로 앞서가는 정도(0~1)
const _face = new THREE.Vector3();

export function updateCamera(dt: number) {
  if (keys.has("KeyQ")) { cam.yaw += dt * 2.2; cam.target = null; }
  if (keys.has("KeyE")) { cam.yaw -= dt * 2.2; cam.target = null; }
  if (cam.target) {
    if (cam.target.state === "dead" || cam.target.pos.distanceTo(player.pos) > 22) cam.target = null;
    else {
      const to = cam.target.pos.clone().sub(player.pos);
      const want = Math.atan2(to.x, to.z);
      let diff = want - cam.yaw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      cam.yaw += diff * Math.min(1, dt * 4);
    }
  }
  const f = camForward();
  // 전투 연출: 공격하는 동안 카메라가 향한 방향으로 앞서가고, 타격 순간엔 앞으로 밀려 들어오며 시야각이 확 열렸다 돌아온다
  lead += ((player.attackT > 0 ? 1 : 0) - lead) * Math.min(1, dt * 5);
  _face.set(Math.sin(player.facing), 0, Math.cos(player.facing));
  const want = player.pos.clone().addScaledVector(f, -cam.dist * 0.74).setY(player.pos.y + cam.height);
  want.addScaledVector(_face, lead * 0.6).addScaledVector(f, fx.push);
  camera.position.lerp(want, Math.min(1, dt * 6));
  camera.lookAt(player.pos.x + _face.x * lead * 1.0, player.pos.y + 1, player.pos.z + _face.z * lead * 1.0);
  if (fx.roll) camera.rotateZ(fx.roll);
  const fov = BASE_FOV + fx.fov;
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  fx.applyShake(camera);
}

// ---------- 카메라 가림 처리: 카메라와 플레이어 사이 물체를 반투명하게 ----------
export const raycaster = new THREE.Raycaster();
export const fadedMat = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
export const ghostMat = new THREE.MeshStandardMaterial({ color: "#6b6f75", transparent: true, opacity: 0.25, depthWrite: false });
export function updateOcclusion() {
  const target = player.pos.clone().setY(player.pos.y + (1));
  const dir = target.clone().sub(camera.position);
  const dist = dir.length();
  raycaster.set(camera.position, dir.normalize());
  raycaster.far = dist - 0.5;
  // 몸통 근처도 가리면 안 되므로 좌우로 살짝 벌린 광선 3개
  const hits = new Set<THREE.Mesh>();
  const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(0.5);
  for (const off of [0, 1, -1]) {
    raycaster.set(camera.position, target.clone().addScaledVector(side, off).sub(camera.position).normalize());
    for (const h of raycaster.intersectObjects(world.occluders, false)) hits.add(h.object as THREE.Mesh);
  }
  for (const [m, orig] of fadedMat) if (!hits.has(m)) { m.material = orig; fadedMat.delete(m); }
  for (const m of hits) if (!fadedMat.has(m)) { fadedMat.set(m, m.material); m.material = ghostMat; }
}
