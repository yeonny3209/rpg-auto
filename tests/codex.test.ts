import { describe, it, expect } from "vitest";
import { CODEX, codexTier, nextTierAt, codexDamageMul, codexProgress } from "../src/logic/codex";
import enemies from "../data/enemies.json";

describe("몬스터 도감", () => {
  it("모든 적이 도감에 있다", () => { expect(CODEX.length).toBe(Object.keys(enemies).length); });
  it("일반 몬스터 단계: 1/10/50", () => {
    expect([0, 1, 9, 10, 49, 50, 500].map((k) => codexTier(false, k))).toEqual([0, 1, 1, 2, 2, 3, 3]);
  });
  it("보스는 더 적게: 1/3/10", () => {
    expect([0, 1, 2, 3, 9, 10].map((k) => codexTier(true, k))).toEqual([0, 1, 1, 2, 2, 3]);
  });
  it("다음 단계까지 필요한 수", () => {
    expect(nextTierAt(false, 0)).toBe(1); expect(nextTierAt(false, 12)).toBe(50); expect(nextTierAt(false, 50)).toBeNull();
    expect(nextTierAt(true, 3)).toBe(10);
  });
  it("3단계에서만 피해 +5%, 모르는 적은 1", () => {
    expect(codexDamageMul("ashCrawler", { ashCrawler: 49 })).toBe(1);
    expect(codexDamageMul("ashCrawler", { ashCrawler: 50 })).toBeCloseTo(1.05);
    expect(codexDamageMul("ashLord", { ashLord: 10 })).toBeCloseTo(1.05);
    expect(codexDamageMul("nope", { nope: 999 })).toBe(1);
  });
  it("진행도 집계", () => {
    expect(codexProgress({})).toEqual({ seen: 0, total: CODEX.length, done: 0 });
    expect(codexProgress({ ashCrawler: 50, ashSpitter: 1 })).toEqual({ seen: 2, total: CODEX.length, done: 1 });
  });
});

import { codexGroups } from "../src/logic/codex";
describe("도감 지역 묶음", () => {
  it("모든 적이 한 번씩만 나오고 첫 묶음은 잿빛 초원", () => {
    const g = codexGroups(), ids = g.flatMap((x) => x.entries.map((e) => e.id));
    expect(new Set(ids).size).toBe(ids.length); expect(ids.length).toBe(CODEX.length);
    expect(g[0].name).toBe("잿빛 초원"); expect(g.length).toBeGreaterThanOrEqual(4);
  });
});

import { codexRegionBonus, regionComplete } from "../src/logic/codex";
describe("지역 도감 보너스", () => {
  it("한 지역을 모두 3단계로 채우면 골드·경험치 +2%", () => {
    expect(codexRegionBonus({})).toMatchObject({ goldPct: 0, expPct: 0, regions: 0 });
    const g = codexGroups()[0], k: Record<string, number> = {};
    g.entries.forEach((c) => (k[c.id] = c.boss ? 10 : 50));
    expect(regionComplete(g, k)).toBe(true);
    expect(codexRegionBonus(k)).toMatchObject({ goldPct: 2, expPct: 2, regions: 1 });
    k[g.entries[0].id] = 49; expect(codexRegionBonus(k).regions).toBe(0);
  });
  it("보스·그 밖 묶음은 지역 보너스에 안 센다", () => {
    const all: Record<string, number> = {}; CODEX.forEach((c) => (all[c.id] = c.boss ? 10 : 50));
    const b = codexRegionBonus(all);
    expect(b.regions).toBe(b.total); expect(b.goldPct).toBe(b.total * 2);
  });
});
