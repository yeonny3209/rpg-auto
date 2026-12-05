import { describe, it, expect } from "vitest";
import enemies from "../data/enemies.json";
import { generateRift, scaleStats, riftReward, recordClear, weekId, weeklyPlan, weeklyReward, heatMods, HEATS, sanitizeRecord, emptyRecord, parseRecord, RIFT, clampTier } from "../src/logic/rift";

describe("rift generator", () => {
  it("같은 시드·단계면 같은 결과, 방 5개 + 마지막은 정예", () => {
    const a = generateRift(7, 3), b = generateRift(7, 3);
    expect(a).toEqual(b);
    expect(a.rooms).toHaveLength(RIFT.rooms);
    expect(a.rooms[4].elite).toBe(true);
    expect(a.rooms.slice(0, 4).every((r) => !r.elite)).toBe(true);
  });
  it("모든 적 id가 실제 데이터에 있고 보스가 있다", () => {
    for (let s = 1; s < 60; s++) for (const t of [1, 12, 40, 100]) {
      const p = generateRift(s, t);
      for (const r of p.rooms) { expect(r.enemies.length).toBeGreaterThan(0); for (const id of r.enemies) expect(enemies).toHaveProperty(id); }
      expect((enemies as Record<string, { ai: string }>)[p.boss].ai).toBe("boss");
    }
  });
  it("낮은 단계는 초원 테마만", () => {
    for (let s = 1; s < 40; s++) expect(generateRift(s, 5).theme).toBe("plains");
    const themes = new Set(Array.from({ length: 80 }, (_, s) => generateRift(s, 50).theme));
    expect(themes.size).toBe(4);
    const deep = new Set(Array.from({ length: 120 }, (_, s) => generateRift(s, 60).theme));
    expect(deep.size).toBe(5);
    expect(deep.has("abyss")).toBe(true);
    expect(deep.has("coast")).toBe(false);
    const top = new Set(Array.from({ length: 200 }, (_, s) => generateRift(s, 80).theme));
    expect(top.size).toBe(6);
    expect(top.has("coast")).toBe(true);
  });
});
describe("rift scaling & rewards", () => {
  const base = { hp: 100, atk: 10, level: 5, exp: 20, gold: [4, 8] };
  it("단계가 오를수록 단조 증가", () => {
    let p = scaleStats(base, 1);
    for (let t = 2; t <= 100; t++) { const n = scaleStats(base, t); expect(n.hp).toBeGreaterThan(p.hp); expect(n.atk).toBeGreaterThanOrEqual(p.atk); expect(n.level).toBeGreaterThanOrEqual(p.level); p = n; }
    expect(scaleStats(base, 100).hp).toBeGreaterThan(base.hp * 15);
  });
  it("정예는 더 강하다", () => { expect(scaleStats(base, 5, 1.8).hp).toBeGreaterThan(scaleStats(base, 5).hp); });
  it("보상: 단계 비례, 빠를수록 많고, 죽으면 줄지만 40% 아래로는 안 간다", () => {
    expect(riftReward(10, 300, 0).gold).toBeGreaterThan(riftReward(5, 300, 0).gold);
    expect(riftReward(5, 100, 0).gold).toBeGreaterThan(riftReward(5, 2000, 0).gold);
    expect(riftReward(5, 300, 2).gold).toBeLessThan(riftReward(5, 300, 0).gold);
    expect(riftReward(5, 300, 99).gold).toBe(Math.round(riftReward(5, 300, 0).gold * 0.4));
    expect(riftReward(5, 300, 0).book).toBe(1); expect(riftReward(6, 300, 0).book).toBe(0);
  });
});
describe("rift record", () => {
  it("클리어하면 다음 단계 해금, 최단 기록만 갱신", () => {
    let r = recordClear(emptyRecord(), 1, 300);
    expect(r.unlocked).toBe(2); expect(r.best).toBe(1);
    r = recordClear(r, 1, 400); expect(r.bestTime["1"]).toBe(300);
    r = recordClear(r, 1, 200); expect(r.bestTime["1"]).toBe(200); expect(r.clears).toBe(3);
    r = recordClear(r, 100, 900); expect(r.unlocked).toBe(100);
  });
  it("망가진 저장값 정리", () => {
    expect(sanitizeRecord(null)).toEqual(emptyRecord());
    expect(parseRecord("{bad")).toEqual(emptyRecord());
    const s = sanitizeRecord({ best: 500, unlocked: -3, bestTime: { "3": 50, "999": 1, x: 2, "4": -1 }, clears: 2.7 });
    expect(s.best).toBe(100); expect(s.unlocked).toBe(100); expect(s.bestTime).toEqual({ "3": 50 }); expect(s.clears).toBe(2);
    expect(clampTier(NaN)).toBe(1);
  });
});
describe("rift heat", () => {
  const base = { hp: 100, atk: 10, level: 5, exp: 20, gold: [4, 8] };
  it("열기 효과가 능력치·수·보상에 반영", () => {
    expect(scaleStats(base, 5, 1, ["ironSkin"]).hp).toBe(Math.round(scaleStats(base, 5).hp * 1.5));
    expect(scaleStats(base, 5, 1, ["venom"]).atk).toBeGreaterThan(scaleStats(base, 5).atk);
    const plain = generateRift(3, 4), horde = generateRift(3, 4, ["horde"]);
    expect(horde.rooms[0].enemies.length).toBeGreaterThan(plain.rooms[0].enemies.length);
    expect(horde.rooms[4].enemies.length).toBe(plain.rooms[4].enemies.length);
    expect(riftReward(5, 300, 0, ["venom", "rush"]).gold).toBe(Math.round(riftReward(5, 300, 0).gold * 1.7));
  });
  it("중복·모르는 id는 무시, 제한 시간은 가장 짧은 값", () => {
    expect(heatMods(["venom", "venom", "nope"]).atkMul).toBeCloseTo(1.4);
    expect(heatMods([]).timeLimit).toBe(Infinity);
    expect(heatMods(["rush"]).timeLimit).toBe(360);
    expect(HEATS.length).toBeGreaterThanOrEqual(4);
  });
});
describe("weekly rift", () => {
  const mon = Date.parse("2026-11-29T15:00:00Z"); // 일요일 24:00 KST = 월요일 00:00 KST
  it("월요일 00시(KST)에 주가 바뀐다", () => {
    expect(weekId(mon)).toBe(weekId(mon - 1) + 1);
    expect(weekId(mon + 6 * 24 * 3600 * 1000)).toBe(weekId(mon));
    expect(weekId(mon + 7 * 24 * 3600 * 1000 - 1)).toBe(weekId(mon));
  });
  it("같은 주는 같은 계획, 단계 6~30·열기 2개(중복 없음)", () => {
    for (let w = 2900; w < 3100; w++) {
      const a = weeklyPlan(w); expect(a).toEqual(weeklyPlan(w));
      expect(a.tier).toBeGreaterThanOrEqual(6); expect(a.tier).toBeLessThanOrEqual(30);
      expect(new Set(a.heats).size).toBe(2);
    }
    expect(new Set(Array.from({ length: 50 }, (_, i) => weeklyPlan(2900 + i).tier)).size).toBeGreaterThan(5);
  });
  it("주간 보상은 일반 보상보다 크고 기록 주 번호가 저장·정리된다", () => {
    const p = weeklyPlan(3000);
    expect(weeklyReward(p.tier, 300, p.heats).gold).toBeGreaterThan(riftReward(p.tier, 300, 0, p.heats).gold * 2);
    expect(emptyRecord().weekly).toBe(-1);
    expect(sanitizeRecord({ weekly: 2987.9 }).weekly).toBe(2987);
  });
});

import { riftLoot } from "../src/logic/rift";
import { MATS } from "../src/logic/bag";
import { evaluate, emptyTitles, recordRift, sanitizeTitles, TITLES } from "../src/logic/titles";
describe("조수 균열 보상·균열 칭호", () => {
  it("테마마다 전용 재료를 주고 단계에 비례(조수 = 소금 결정·진주)", () => {
    expect(riftLoot("plains", 50)).toEqual({ ashLump: 12 });
    expect(riftLoot("forest", 20).mireSap).toBe(5);
    expect(riftLoot("nope", 5)).toEqual({});
    expect(riftLoot("coast", 1).saltCrystal).toBe(3);
    expect(riftLoot("coast", 1).deepPearl).toBeUndefined();
    expect(riftLoot("coast", 100).saltCrystal).toBe(15);
    expect(riftLoot("coast", 100).deepPearl).toBe(3);
    expect(riftLoot("coast", 100, 2).saltCrystal).toBe(30);
    expect(riftLoot("coast", 70).saltCrystal).toBeGreaterThan(riftLoot("coast", 70 - 30).saltCrystal ?? 0);
  });
  it("보상 재료 id는 실제 재료이고 한 번에 상한(99)을 넘지 않는다", () => {
    for (const t of RIFT.themes as { loot?: { id: string }[] }[]) for (const l of t.loot ?? []) expect(MATS).toHaveProperty(l.id);
    for (const v of Object.values(riftLoot("coast", 100, 2))) expect(v).toBeLessThanOrEqual(99);
  });
  it("균열 칭호: 10단계·50단계·조수 테마", () => {
    let s = recordRift(emptyTitles(), 5, "plains");
    expect(evaluate(s, []).fresh).toEqual([]);
    s = recordRift(s, 10, "plains");
    expect(evaluate(s, []).fresh).toContain("riftWalker");
    s = recordRift(s, 80, "coast");
    const f = evaluate(s, []).fresh;
    expect(f).toContain("tideRift"); expect(f).toContain("riftMaster");
  });
  it("옛 저장(riftBest 없음)도 안전, 칭호 순서는 뒤에만 추가", () => {
    const o = sanitizeTitles({ kills: {}, regions: [], treasures: 2, unlocked: ["keeper"], active: "keeper" });
    expect(o.riftBest).toBe(0); expect(o.floodKills).toBe(0); expect(o.riftThemes).toEqual([]);
    expect(TITLES[12].id).toBe("pearlHunter"); expect(TITLES.length).toBe(26);
  });
});

import { recordFloodKill } from "../src/logic/titles";
describe("밀물 칭호", () => {
  it("밀물 처치 40마리에 해금", () => {
    let s = emptyTitles();
    for (let i = 0; i < 39; i++) s = recordFloodKill(s);
    expect(evaluate(s, []).fresh).not.toContain("floodHunter");
    s = recordFloodKill(s);
    expect(evaluate(s, []).fresh).toContain("floodHunter");
  });
});

describe("칭호 수집 칭호", () => {
  it("12개·20개를 모으면 해금(방금 얻은 것까지 센다)", () => {
    const ids = TITLES.filter((t) => t.cond.type !== "titles").map((t) => t.id);
    let s = { ...emptyTitles(), unlocked: ids.slice(0, 11) };
    expect(evaluate(s, []).fresh).not.toContain("collector");
    s = { ...emptyTitles(), unlocked: ids.slice(0, 12) };
    expect(evaluate(s, []).fresh).toContain("collector");
    s = { ...emptyTitles(), unlocked: ids.slice(0, 19) };
    const r = evaluate(s, []);
    expect(r.fresh).toContain("collector"); expect(r.fresh).toContain("titleMaster"); // 19 + 수집가 = 20 → 한 번에 연쇄 해금
    expect(evaluate(r.state, []).fresh).toEqual([]);
  });
});
