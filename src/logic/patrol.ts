// 주민 순찰 경로: 지점을 왕복하며(핑퐁) 각 지점에서 잠시 멈춘다. 렌더링과 무관한 순수 함수.
export interface Pt { x: number; z: number }
export interface PatrolState { x: number; z: number; yaw: number; idx: number; dir: 1 | -1; wait: number; moving: boolean }

export function startPatrol(route: Pt[], wait = 0): PatrolState {
  return { x: route[0].x, z: route[0].z, yaw: 0, idx: 0, dir: 1, wait, moving: false };
}

/** dt초 진행. 목표 지점에 닿으면 pause초 멈춘 뒤 다음(끝에서 되돌아감) 지점으로 향한다. */
export function stepPatrol(s: PatrolState, route: Pt[], speed: number, pause: number, dt: number): PatrolState {
  if (route.length < 2) return { ...s, moving: false };
  let { x, z, yaw, idx, dir, wait } = s;
  let moving = false;
  if (wait > 0) {
    wait = Math.max(0, wait - dt);
  } else {
    let next = idx + dir;
    if (next < 0 || next >= route.length) { dir = (dir * -1) as 1 | -1; next = idx + dir; }
    const t = route[next], dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz), step = speed * dt;
    if (d <= step) { x = t.x; z = t.z; idx = next; wait = pause; }
    else { x += (dx / d) * step; z += (dz / d) * step; yaw = Math.atan2(dx, dz); moving = true; }
  }
  return { x, z, yaw, idx, dir, wait, moving };
}
