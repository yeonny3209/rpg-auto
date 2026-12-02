import { describe, it, expect } from "vitest";
import { lodVisible, CULL_DIST, FOG_FAR } from "../src/logic/lod";

describe("거리 LOD", () => {
  it("안개가 완전히 덮는 거리보다 멀리까지는 그린다", () => { expect(CULL_DIST).toBeGreaterThan(FOG_FAR); expect(lodVisible(FOG_FAR, true)).toBe(true); });
  it("멀면 끄고 가까우면 켠다", () => { expect(lodVisible(500, true)).toBe(false); expect(lodVisible(5, false)).toBe(true); });
  it("경계에서 깜빡이지 않는다(히스테리시스)", () => {
    const d = CULL_DIST - 3;
    expect(lodVisible(d, true)).toBe(true);
    expect(lodVisible(d, false)).toBe(false);
  });
});
