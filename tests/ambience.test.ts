import { describe, it, expect } from "vitest";
import { ambienceFor, stepAmbience, AMB_FADE } from "../src/logic/ambience";
import regions from "../data/regions.json";
import amb from "../data/ambience.json";

describe("지역 배경음", () => {
  it("모든 지역에 배경음이 정의돼 있고 값이 정상 범위", () => {
    for (const r of regions.regions) {
      const p = (amb.regions as Record<string, any>)[r.id];
      expect(p, r.id).toBeDefined();
      expect(p.cutoff).toBeGreaterThan(100); expect(p.cutoff).toBeLessThan(5000);
      expect(p.gain).toBeGreaterThan(0); expect(p.gain).toBeLessThanOrEqual(0.1);
      expect(p.depth).toBeGreaterThanOrEqual(0); expect(p.depth).toBeLessThanOrEqual(1);
      expect(p.tide).toBeGreaterThanOrEqual(0); expect(p.tide).toBeLessThanOrEqual(1);
    }
  });
  it("모르는 지역은 기본값", () => { expect(ambienceFor("nowhere").cutoff).toBe(amb.default.cutoff); });
  it("해안은 밀물일수록 파도 소리가 커지고, 조수 영향 없는 곳은 그대로", () => {
    const low = ambienceFor("drownedCoast", 0).gain, high = ambienceFor("drownedCoast", 1).gain;
    expect(high).toBeGreaterThan(low);
    expect(high).toBeCloseTo(0.07, 5);
    expect(ambienceFor("ashenPlains", 0).gain).toBe(ambienceFor("ashenPlains", 1).gain);
    expect(ambienceFor("drownedCoast", 5).gain).toBe(high); // 수위 범위 밖은 잘라냄
  });
  it("지역이 바뀌면 부드럽게 목표로 수렴(한 번에 안 튐)", () => {
    const a = ambienceFor("ashenPlains"), b = ambienceFor("drownedCoast", 1);
    let cur = a;
    cur = stepAmbience(cur, b, 0.016);
    expect(cur.gain).toBeGreaterThan(a.gain); expect(cur.gain).toBeLessThan(b.gain);
    for (let i = 0; i < 600; i++) cur = stepAmbience(cur, b, 0.016);
    expect(cur.gain).toBeCloseTo(b.gain, 3); expect(cur.cutoff).toBeCloseTo(b.cutoff, 0);
    expect(AMB_FADE).toBeGreaterThan(0);
  });
});
