import { describe, expect, it } from "vitest";
import { clampStick, stickKeys, wantsTouchUi } from "../src/logic/touch";

describe("가상 조이스틱", () => {
  it("데드존 안은 정지", () => {
    expect(stickKeys(3, -2, 60)).toEqual([]);
    expect(stickKeys(0, 0, 60)).toEqual([]);
    expect(stickKeys(50, 0, 0)).toEqual([]);
  });
  it("위=W, 오른쪽=D, 아래=S, 왼쪽=A", () => {
    expect(stickKeys(0, -50, 60)).toEqual(["KeyW"]);
    expect(stickKeys(50, 0, 60)).toEqual(["KeyD"]);
    expect(stickKeys(0, 50, 60)).toEqual(["KeyS"]);
    expect(stickKeys(-50, 0, 60)).toEqual(["KeyA"]);
  });
  it("대각선은 키 두 개", () => {
    expect(stickKeys(40, -40, 60).sort()).toEqual(["KeyD", "KeyW"]);
    expect(stickKeys(-40, 40, 60).sort()).toEqual(["KeyA", "KeyS"]);
  });
  it("반경 밖으로 밀어도 같은 방향, 그리기 위치는 반경 안", () => {
    expect(stickKeys(0, -500, 60)).toEqual(["KeyW"]);
    const c = clampStick(300, 400, 50);
    expect(Math.hypot(c.x, c.y)).toBeCloseTo(50);
    expect(clampStick(10, 5, 50)).toEqual({ x: 10, y: 5 });
  });
  it("터치 UI 판별", () => {
    expect(wantsTouchUi(true, "")).toBe(true);
    expect(wantsTouchUi(false, "")).toBe(false);
    expect(wantsTouchUi(false, "?touch")).toBe(true);
    expect(wantsTouchUi(true, "?notouch")).toBe(false);
  });
});

describe("터치용 튜토리얼 문구", () => {
  it("모든 단계에 터치 문구가 있고 키보드 키 이름이 없다", async () => {
    const t = (await import("../data/tutorial.json")).default as { steps: { id: string; touchText?: string }[] };
    for (const s of t.steps) {
      expect(s.touchText, s.id).toBeTruthy();
      expect(s.touchText).not.toMatch(/WASD|Space|좌클릭|우클릭|\bF\b|\bJ\b|\bK\b/);
    }
  });
});
