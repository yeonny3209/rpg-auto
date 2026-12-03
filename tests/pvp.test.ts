import { describe, it, expect } from "vitest";
import { pvpDamage, inStrike, PVP } from "../src/logic/pvp";

describe("PvP 피해", () => {
  it("방어가 높을수록 줄고 PvP 배율이 곱해진다", () => {
    expect(pvpDamage(100, 0, 1000)).toBe(Math.round(100 * PVP.dmgMul));
    expect(pvpDamage(100, 100, 1000)).toBeLessThan(pvpDamage(100, 0, 1000));
  });
  it("한 방 상한은 최대 체력 비율", () => {
    expect(pvpDamage(100000, 0, 200)).toBe(Math.floor(200 * PVP.perHitCap));
  });
  it("항상 1 이상, 잘못된 값은 0", () => {
    expect(pvpDamage(1, 500, 100)).toBe(1);
    expect(pvpDamage(NaN, 0, 100)).toBe(0);
    expect(pvpDamage(-5, 0, 100)).toBe(0);
  });
  it("최대 체력 대비 몇 방에 쓰러지는지가 너무 짧거나 길지 않다(보통 공격 기준 4~25방)", () => {
    const maxHp = 160, hit = pvpDamage(30, 10, maxHp); // 보통 공격 한 방 원피해 약 30
    const shots = Math.ceil(maxHp / hit);
    expect(shots).toBeGreaterThanOrEqual(4);
    expect(shots).toBeLessThanOrEqual(25);
  });
});
describe("PvP 판정 범위", () => {
  it("정면 부채꼴 안은 맞고 뒤는 안 맞는다", () => {
    expect(inStrike(0, 2, 0, 1, 2.5, 90)).toBe(true);
    expect(inStrike(0, -2, 0, 1, 2.5, 90)).toBe(false);
  });
  it("사거리 밖은 안 맞고 360도는 방향 무관", () => {
    expect(inStrike(0, 5, 0, 1, 2.5, 90)).toBe(false);
    expect(inStrike(0, -2, 0, 1, 2.5, 360)).toBe(true);
  });
});
