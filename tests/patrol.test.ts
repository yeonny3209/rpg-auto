import { describe, it, expect } from "vitest";
import { startPatrol, stepPatrol } from "../src/logic/patrol";

const route = [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 3 }];
function run(sec: number, speed = 1, pause = 1) {
  let s = startPatrol(route); const dt = 0.05;
  for (let t = 0; t < sec; t += dt) s = stepPatrol(s, route, speed, pause, dt);
  return s;
}
describe("주민 순찰", () => {
  it("경로 방향으로 움직이고 바라본다", () => {
    const s = stepPatrol(startPatrol(route), route, 1, 1, 1);
    expect(s.x).toBeCloseTo(1); expect(s.moving).toBe(true); expect(s.yaw).toBeCloseTo(Math.PI / 2);
  });
  it("도착하면 멈췄다가 간다", () => {
    const s = run(4.05); // 4m 이동 직후
    expect(s.idx).toBe(1); expect(s.wait).toBeGreaterThan(0.5);
    const s2 = run(4.5); expect(s2.moving).toBe(false);
  });
  it("끝에서 되돌아온다", () => {
    const s = run(4 + 1 + 3 + 1 + 3.2); // 끝 도착 후 되돌아 z가 줄어든다
    expect(s.dir).toBe(-1); expect(s.z).toBeLessThan(3);
  });
  it("경로가 한 점이면 제자리", () => {
    const s = stepPatrol(startPatrol([{ x: 1, z: 1 }]), [{ x: 1, z: 1 }], 1, 1, 1);
    expect(s.moving).toBe(false); expect(s.x).toBe(1);
  });
  it("지점 사이를 건너뛰지 않는다(큰 dt)", () => {
    const s = stepPatrol(startPatrol(route), route, 100, 1, 1);
    expect(s.x).toBe(4); expect(s.idx).toBe(1);
  });
});
