import { describe, it, expect } from "vitest";
import { titleIndex, titleAtIndex, TITLES, emptyTitles, recordKill, recordRegion, recordTreasure, evaluate, progressOf, setActive, sanitizeTitles, displayName, titleDef } from "../src/logic/titles";
import enemies from "../data/enemies.json";
import regions from "../data/regions.json";
import { QUESTS } from "../src/logic/quests";

describe("칭호", () => {
  it("데이터: id 중복 없음, 조건 대상(적·지역·퀘스트)이 실제로 있다", () => {
    expect(new Set(TITLES.map((t) => t.id)).size).toBe(TITLES.length);
    for (const t of TITLES) {
      const c = t.cond as any;
      if (c.type === "kill") { expect((enemies as any)[c.target], t.id).toBeDefined(); expect(c.count).toBeGreaterThan(0); }
      if (c.type === "region") expect(regions.regions.some((r) => r.id === c.target), t.id).toBe(true);
      if (c.type === "quest") expect(QUESTS.some((q) => q.id === c.target), t.id).toBe(true);
      if (c.type === "treasure") expect(c.count).toBeGreaterThan(0);
      expect(t.name.length).toBeGreaterThan(1); expect(t.desc.length).toBeGreaterThan(3);
    }
  });
  it("처치 누적: 조건 수만큼 잡아야 해금", () => {
    let s = emptyTitles();
    for (let i = 0; i < 49; i++) s = recordKill(s, "tideCrawler");
    expect(evaluate(s, []).fresh).not.toContain("crabHunter");
    s = recordKill(s, "tideCrawler");
    const r = evaluate(s, []);
    expect(r.fresh).toContain("crabHunter"); expect(r.state.unlocked).toContain("crabHunter");
    expect(progressOf(titleDef("crabHunter")!, s, [])).toEqual([50, 50]);
  });
  it("보스 한 번, 지역 방문, 퀘스트 완료, 보물 줍기", () => {
    let s = recordKill(emptyTitles(), "brineCaptain");
    s = recordRegion(recordRegion(s, "whisperCove"), "whisperCove");
    expect(s.regions).toEqual(["whisperCove"]);
    s = recordTreasure(s, 10);
    const r = evaluate(s, ["cove3", "main17"]);
    for (const id of ["captainSlayer", "coveGuest", "shellCollector", "fisherFriend", "keeper"]) expect(r.fresh, id).toContain(id);
    expect(r.fresh).not.toContain("pearlHunter");
  });
  it("이미 해금한 칭호는 다시 알리지 않는다", () => {
    const first = evaluate(recordRegion(emptyTitles(), "drownedCoast"), []);
    expect(first.fresh).toEqual(["coastGuest"]);
    expect(evaluate(first.state, []).fresh).toEqual([]);
  });
  it("칭호 선택: 얻은 것만 고를 수 있고 null로 해제", () => {
    let s = evaluate(recordRegion(emptyTitles(), "drownedCoast"), []).state;
    expect(setActive(s, "crabHunter").active).toBeNull();
    s = setActive(s, "coastGuest"); expect(displayName(s)).toBe("물에 잠긴 땅의 방문자");
    expect(displayName(setActive(s, null))).toBeNull();
  });
  it("저장 정리: 깨진 값·없는 칭호 제거, 선택은 해금된 것만", () => {
    expect(sanitizeTitles(null)).toEqual(emptyTitles());
    const s = sanitizeTitles({ kills: { a: 3, b: -1, c: "x" }, regions: ["r", 5, "r"], treasures: 7.9, unlocked: ["keeper", "nope", "keeper"], active: "coveGuest" });
    expect(s).toEqual({ kills: { a: 3 }, regions: ["r"], treasures: 7, unlocked: ["keeper"], active: null, riftBest: 0, riftThemes: [], floodKills: 0 });
    expect(sanitizeTitles({ unlocked: ["keeper"], active: "keeper" }).active).toBe("keeper");
  });
  it("협동 번호: 왕복되고 범위 밖은 없음", () => {
    expect(titleIndex(null)).toBe(-1);
    for (const t of TITLES) expect(titleAtIndex(titleIndex(t.id))!.id).toBe(t.id);
    expect(titleAtIndex(-1)).toBeUndefined(); expect(titleAtIndex(99)).toBeUndefined(); expect(titleAtIndex(1.5)).toBeUndefined();
    expect(TITLES.length).toBeLessThan(100);
  });
});

import { activePerk, perkText, TITLES as ALL_TITLES } from "../src/logic/titles";
describe("칭호 효과", () => {
  const base = { ...emptyTitles(), unlocked: ["keeper", "frostBreaker"] };
  it("장착하지 않았거나 해금 안 한 칭호는 효과 없음", () => {
    expect(activePerk(base)).toEqual({ goldPct: 0, expPct: 0, maxHpPct: 0, movePct: 0 });
    expect(activePerk({ ...base, active: "riftMaster" }).expPct).toBe(0);
  });
  it("장착한 칭호의 효과가 나온다", () => {
    expect(activePerk({ ...base, active: "keeper" }).maxHpPct).toBe(3);
    expect(activePerk({ ...base, active: "frostBreaker" }).expPct).toBe(3);
  });
  it("모든 칭호에 효과가 있고 1~5% 안(고르는 맛만)", () => {
    for (const t of ALL_TITLES) {
      const e = Object.entries(t.perk ?? {});
      expect(e.length, t.id).toBe(1);
      expect(e[0][1], t.id).toBeGreaterThanOrEqual(1);
      expect(e[0][1], t.id).toBeLessThanOrEqual(5);
    }
    expect(perkText({ goldPct: 3 })).toBe("골드 +3%");
  });
});

describe("도감 칭호", () => {
  it("15종을 만나면 야외 기록가, 6종을 완성하면 도감의 주인", async () => {
    const { evaluate, emptyTitles } = await import("../src/logic/titles");
    const { CODEX } = await import("../src/logic/codex");
    const seen: Record<string, number> = {}; CODEX.slice(0, 14).forEach((c) => (seen[c.id] = 1));
    let r = evaluate({ ...emptyTitles(), kills: seen }, []);
    expect(r.fresh).not.toContain("fieldNotes");
    seen[CODEX[14].id] = 1;
    r = evaluate({ ...emptyTitles(), kills: seen }, []);
    expect(r.fresh).toContain("fieldNotes");
    const done: Record<string, number> = {}; CODEX.slice(0, 6).forEach((c) => (done[c.id] = c.boss ? 10 : 50));
    r = evaluate({ ...emptyTitles(), kills: done }, []);
    expect(r.fresh).toContain("bestiaryMaster");
  });
});
