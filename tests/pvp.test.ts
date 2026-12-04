import { describe, it, expect } from "vitest";
import { pvpDamage, inStrike, PVP } from "../src/logic/pvp";
import { derive } from "../src/logic/stats";
import { CLASS_IDS, classDef, classGear, classStartAttrs } from "../src/logic/classes";
import { MOTION_DEFS, classMotion } from "../src/logic/attackMotion";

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

/** 보통 공격 3타를 이어 칠 때의 초당 PvP 피해(방어·치명타 기댓값 포함, 속성 포인트 없음, 맞는 쪽 방어를 받음) */
function pvpDps(att: string, def: string, level: number) {
  const a = derive(level, classStartAttrs(att as never), classGear(att as never)), d = derive(level, classStartAttrs(def as never), classGear(def as never));
  const ids = classMotion(att as never).combo, tempo = 1 / classDef(att as never).attack.cooldownMul;
  let dmg = 0, time = 0;
  for (const id of ids) {
    const m = MOTION_DEFS[id];
    const expected = a.atk * (m.dmg ?? 1) * (1 + a.critChance * 0.5);
    dmg += pvpDamage(expected, d.def, d.maxHp);
    time += (m.windup + m.strike + m.recover * 0.5) / tempo;
  }
  return { dps: dmg / time, ttk: d.maxHp / (dmg / time) };
}
describe("PvP 밸런스(속성 포인트 없는 같은 레벨끼리)", () => {
  for (const level of [1, 10, 30]) {
    it(`Lv${level}: 모든 직업 조합에서 보통 공격만으로 쓰러뜨리는 데 걸리는 시간이 너무 짧거나 길지 않다`, () => {
      for (const a of CLASS_IDS) for (const b of CLASS_IDS) {
        const { ttk } = pvpDps(a, b, level);
        expect(ttk, `${a} -> ${b}`).toBeGreaterThan(6);
        expect(ttk, `${a} -> ${b}`).toBeLessThan(45);
      }
    });
    it(`Lv${level}: 직업별 PvP 초당 피해 격차가 2배 이내`, () => {
      const dps = CLASS_IDS.map((c) => pvpDps(c, "vanguard", level).dps);
      expect(Math.max(...dps) / Math.min(...dps)).toBeLessThan(2);
    });
  }
});

describe("PvP 부활 보호", () => {
  it("부활 보호 시간은 양수이고 리스폰 대기보다 짧지 않게 의미 있는 값", () => {
    expect(PVP.spawnProtectSec).toBeGreaterThan(0.5);
    expect(PVP.spawnProtectSec).toBeLessThanOrEqual(5);
  });
});
