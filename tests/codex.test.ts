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
