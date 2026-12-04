import { describe, it, expect } from "vitest";
import enemies from "../data/enemies.json";
import { ngScale, clampNg, canStartNg, ngLuck, NG } from "../src/logic/ng";
import { serialize, deserialize, SAVE_VERSION } from "../src/logic/save";
import { rollRarity } from "../src/logic/items";

describe("NG+ 회차", () => {
  const base = enemies.ashCrawler as never as { hp: number; atk: number; level: number; exp: number; gold: number[] };
  it("0회차는 원본 그대로, 회차마다 단조 증가", () => {
    expect(ngScale(base, 0)).toBe(base);
    let p = ngScale(base, 1);
    for (let n = 2; n <= NG.max; n++) { const c = ngScale(base, n); expect(c.hp).toBeGreaterThan(p.hp); expect(c.atk).toBeGreaterThan(p.atk); expect(c.exp).toBeGreaterThan(p.exp); p = c; }
    expect(ngScale(base, 99).hp).toBe(ngScale(base, NG.max).hp);
  });
  it("시작 조건: 메인 마지막 퀘스트 완료 + 최대 회차 미만", () => {
    expect(canStartNg([], 0)).toBe(false);
    expect(canStartNg(["main11"], 0)).toBe(false); // 엔딩(main17) 전에는 새 회차 불가
    expect(canStartNg(["main17"], 0)).toBe(true);
    expect(canStartNg(["main17"], NG.max)).toBe(false);
    expect(clampNg(-3)).toBe(0); expect(clampNg("x")).toBe(0); expect(clampNg(2.9)).toBe(2);
  });
  it("회차가 오르면 전설 비율이 커진다", () => {
    const rate = (luck: number) => { let n = 0, s = 12345; const rng = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; for (let i = 0; i < 20000; i++) if (rollRarity(rng, luck) === "legendary") n++; return n; };
    expect(rate(ngLuck(3))).toBeGreaterThan(rate(ngLuck(0)) * 1.5);
  });
  it("저장 v9: 회차 저장·불러오기, v8은 0회차로 이주", () => {
    const d = { level: 2, exp: 0, statPoints: 0, attrs: { str: 0, agi: 0, wis: 0, vit: 0 }, gold: 0, inventory: [], equipment: {}, embers: { held: 0, banked: 0 }, litBeacons: [], respawnBeacon: "lastLight", trace: null, classId: null, quests: { active: {}, done: [] }, bag: {}, skillLv: {}, spec: null, bounty: { seed: 1, active: null, done: 0 } };
    expect(SAVE_VERSION).toBe(10);
    expect(deserialize(serialize({ ...d, ng: 3 }))!.ng).toBe(3);
    expect(deserialize(serialize({ ...d, ng: 99 }))!.ng).toBe(NG.max);
    const v8 = JSON.stringify({ ...d, version: 8, savedAt: 1 });
    const s = deserialize(v8);
    expect(s).not.toBeNull(); expect(s!.ng).toBe(0);
  });
});
