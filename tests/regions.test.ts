import { describe, it, expect } from "vitest";
import { REGIONS, BRIDGE, regionById, BRIDGES, walkable, clampWalkable, regionAt, pointInRegion, weightsFor } from "../src/logic/regions";
import enemies from "../data/enemies.json";
import world from "../data/world.json";
const mulberry32 = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

describe("regions", () => {
  it("지역 중심은 이동 가능, 통로 중간도 가능, 사이 공터 밖은 불가", () => {
    for (const r of REGIONS) expect(walkable(r.x, r.z)).toBe(true);
    const a = regionById(BRIDGE.from), b = regionById(BRIDGE.to);
    expect(walkable((a.x + b.x) / 2, 0)).toBe(true);
    expect(walkable((a.x + b.x) / 2, BRIDGE.halfWidth + 5)).toBe(false);
  });
  it("clampWalkable은 항상 이동 가능한 점을 돌려준다", () => {
    const rng = mulberry32(5);
    for (let i = 0; i < 300; i++) {
      const p = clampWalkable((rng() - 0.3) * 500, (rng() - 0.5) * 300);
      expect(walkable(p.x, p.z)).toBe(true);
    }
    expect(clampWalkable(0, 0)).toEqual({ x: 0, z: 0 });
  });
  it("지역 판정", () => {
    expect(regionAt(0, 0).id).toBe("ashenPlains");
    expect(regionAt(170, 10).id).toBe("sunkenForest");
    expect(regionAt(110, 0).id).toBe("sunkenForest"); // 통로는 더 가까운 지역 쪽
  });
  it("지역 안 무작위 점은 그 지역 안에 있다", () => {
    const rng = mulberry32(9);
    for (const r of REGIONS) for (let i = 0; i < 100; i++) {
      const p = pointInRegion(r, rng);
      expect(Math.hypot(p.x - r.x, p.z - r.z)).toBeLessThanOrEqual(r.r);
    }
  });
  it("지역 적 목록은 모두 실제 적이고 보스가 아니며 가중치가 양수", () => {
    for (const r of REGIONS) {
      for (const id of r.enemies) {
        const e = (enemies as any)[id];
        expect(e, id).toBeTruthy();
        expect(e.ai).not.toBe("boss");
      }
      const w = weightsFor(r.id, enemies as any);
      expect(Object.values(w).every((v) => v > 0)).toBe(true);
    }
  });
  it("두 번째 지역 적은 첫 지역보다 강하다", () => {
    const lv = (r: string) => Math.min(...regionById(r).enemies.map((id) => (enemies as any)[id].level));
    expect(lv("sunkenForest")).toBeGreaterThan(Math.max(...regionById("ashenPlains").enemies.map((id) => (enemies as any)[id].level)));
  });
  it("모든 봉화는 이동 가능한 곳에 있다", () => {
    for (const b of world.beacons) expect(walkable(b.x, b.z), b.id).toBe(true);
  });
});

describe("권장 레벨 위험도", () => {
  it("권장보다 낮을수록 위험", async () => {
    const { regionById, dangerOf } = await import("../src/logic/regions");
    const f = regionById("sunkenForest");
    expect(dangerOf(f, 7)).toBe("safe"); expect(dangerOf(f, 12)).toBe("safe");
    expect(dangerOf(f, 6)).toBe("risky"); expect(dangerOf(f, 5)).toBe("risky");
    expect(dangerOf(f, 4)).toBe("deadly"); expect(dangerOf(f, 1)).toBe("deadly");
    expect(dangerOf(regionById("ashenPlains"), 1)).toBe("safe");
  });
});

describe("지역 3 유리 사막", () => {
  it("숲과 사막을 잇는 통로가 있고 양쪽이 이어진다", async () => {
    const { BRIDGES } = await import("../src/logic/regions");
    expect(BRIDGES).toHaveLength(6);
    const f = regionById("sunkenForest"), d = regionById("glassDesert");
    expect(walkable((f.x + d.x) / 2, 0)).toBe(true);
    expect(walkable((f.x + d.x) / 2, 7.5)).toBe(true);
    expect(walkable((f.x + d.x) / 2, 8.5 + 12)).toBe(false);
    expect(regionAt(d.x, d.z).id).toBe("glassDesert");
  });
  it("서버 좌표 한계(±400) 안에 들어온다", () => {
    for (const r of REGIONS) expect(Math.abs(r.x) + r.r).toBeLessThanOrEqual(400);
  });
  it("적 풀·보스·봉화가 데이터로 존재한다", async () => {
    const d = regionById("glassDesert");
    for (const id of d.enemies) expect((enemies as Record<string, unknown>)[id]).toBeDefined();
    const bosses = (await import("../data/bosses.json")).default as Record<string, { home: { x: number; z: number } }>;
    expect(walkable(bosses.glassColossus.home.x, bosses.glassColossus.home.z)).toBe(true);
    expect(regionAt(bosses.glassColossus.home.x, bosses.glassColossus.home.z).id).toBe("glassDesert");
    for (const id of ["desertGate", "glassShrine"]) { const b = world.beacons.find((x) => x.id === id)!; expect(walkable(b.x, b.z)).toBe(true); }
  });
  it("사막 적이 숲 적보다 강하다(레벨·체력)", () => {
    const E = enemies as Record<string, { level: number; hp: number }>;
    const maxForest = Math.max(...regionById("sunkenForest").enemies.map((i) => E[i].level));
    for (const id of regionById("glassDesert").enemies) expect(E[id].level).toBeGreaterThan(maxForest);
  });
});

describe("지역 특성", () => {
  it("사막만 스태미나 회복이 느리다", async () => {
    const { staminaRegenMul } = await import("../src/logic/regions");
    expect(staminaRegenMul(regionById("glassDesert"))).toBeCloseTo(0.7);
    expect(staminaRegenMul(regionById("sunkenForest"))).toBe(1);
    expect(staminaRegenMul(regionById("ashenPlains"))).toBe(1);
    expect(staminaRegenMul(undefined)).toBe(1);
  });
});

describe("지역 4 얼어붙은 성채", () => {
  it("사막 북쪽 통로로 이어지고 서버 좌표 한계(±400) 안에 있다", async () => {
    const { BRIDGES, moveSpeedMul } = await import("../src/logic/regions");
    const d = regionById("glassDesert"), c = regionById("frozenCitadel");
    expect(BRIDGES.some((b) => b.from === "glassDesert" && b.to === "frozenCitadel")).toBe(true);
    expect(walkable((d.x + c.x) / 2, (d.z + c.z) / 2)).toBe(true);
    expect(walkable((d.x + c.x) / 2 + 8.5 + 12, (d.z + c.z) / 2)).toBe(false);
    expect(Math.abs(c.x) + c.r).toBeLessThanOrEqual(400);
    expect(Math.abs(c.z) + c.r).toBeLessThanOrEqual(400);
    expect(moveSpeedMul(c)).toBeLessThan(1);
    expect(moveSpeedMul(regionById("ashenPlains"))).toBe(1);
  });
  it("성채 봉화는 이동 가능하고 성채 적은 사막 적보다 강하다", () => {
    const lv = (r: string) => Math.min(...regionById(r).enemies.map((id) => (enemies as any)[id].level));
    expect(lv("frozenCitadel")).toBeGreaterThan(Math.max(...regionById("glassDesert").enemies.map((id) => (enemies as any)[id].level)));
    expect(regionAt(320, -84).id).toBe("frozenCitadel");
  });
});

describe("지역 5 재의 심연", () => {
  it("성채 북쪽 통로로 이어지고 서버 좌표 한계 안에 있다", async () => {
    const { BRIDGES } = await import("../src/logic/regions");
    const c = regionById("frozenCitadel"), a = regionById("ashAbyss");
    expect(BRIDGES.some((b) => b.from === "frozenCitadel" && b.to === "ashAbyss")).toBe(true);
    expect(walkable((c.x + a.x) / 2, (c.z + a.z) / 2)).toBe(true);
    expect(Math.abs(a.x) + a.r).toBeLessThanOrEqual(400);
    expect(Math.abs(a.z) + a.r).toBeLessThanOrEqual(400);
    expect(regionAt(320, -229).id).not.toBe("frozenCitadel");
    expect(regionAt(322, -272).id).toBe("ashAbyss");
  });
  it("심연 적은 성채 적보다 강하고 스태미나 회복 페널티가 있다", () => {
    const lv = (r: string) => Math.min(...regionById(r).enemies.map((id) => (enemies as any)[id].level));
    expect(lv("ashAbyss")).toBeGreaterThan(Math.max(...regionById("frozenCitadel").enemies.map((id) => (enemies as any)[id].level)));
    expect(regionById("ashAbyss").trait?.staminaRegen).toBeLessThan(1);
  });
});

describe("지역 6 잠긴 해안", () => {
  it("재의 심연 서쪽에 통로로 이어진다", () => {
    const a = regionById("ashAbyss"), c = regionById("drownedCoast");
    expect(c.x).toBeLessThan(a.x);
    expect(BRIDGES.some((b) => b.from === "ashAbyss" && b.to === "drownedCoast")).toBe(true);
    expect(regionAt(c.x, c.z).id).toBe("drownedCoast");
  });
  it("적은 심연보다 강하고 재료·봉화가 모두 정의돼 있다", async () => {
    const enemiesM = (await import("../data/enemies.json")).default as any;
    const mats = (await import("../data/materials.json")).default as any;
    const world = (await import("../data/world.json")).default as any;
    const c = regionById("drownedCoast"), a = regionById("ashAbyss");
    const lv = (r: any) => Math.min(...r.enemies.map((id: string) => enemiesM[id].level));
    expect(lv(c)).toBeGreaterThan(Math.max(...a.enemies.map((id: string) => enemiesM[id].level)));
    expect(c.recommendedLevel).toBeGreaterThan(a.recommendedLevel);
    for (const id of c.enemies) for (const m of Object.keys(enemiesM[id].matDrops ?? {})) expect(mats[m], m).toBeTruthy();
    const inside = world.beacons.filter((b: any) => Math.hypot(b.x - c.x, b.z - c.z) < c.r + 10);
    expect(inside.length).toBeGreaterThanOrEqual(3);
  });
  it("소금 선장: 해안 안에 거점, 재료·소개 문구가 있다", async () => {
    const { bossCfg } = await import("../src/logic/boss");
    const rg = regionById("drownedCoast"), h = bossCfg("brineCaptain" as any).home;
    expect(Math.hypot(h.x - rg.x, h.z - rg.z)).toBeLessThan(rg.r - 10);
    const E: any = (await import("../data/enemies.json")).default, M: any = (await import("../data/materials.json")).default;
    for (const k of Object.keys(E.brineCaptain.matDrops)) expect(M[k], k).toBeDefined();
    expect(E.brineCaptain.level).toBeGreaterThan(E.ashLord.level);
    const I: any = (await import("../data/bossIntro.json")).default;
    expect(I[E.brineCaptain.name]).toBeDefined();
  });
  it("해안 장 퀘스트: 엔딩 뒤에 이어지고, 등대지기가 해안 안에 있다", async () => {
    const { QUESTS, NPCS } = await import("../src/logic/quests");
    const ids = ["coast1", "coast2", "coast3", "coast4"];
    expect(ids.map((id) => QUESTS.find((q) => q.id === id)?.requires[0])).toEqual(["main17", "coast1", "coast2", "coast3"]);
    const rg = regionById("drownedCoast"), k: any = (NPCS as any[]).find((n) => n.id === "keeper");
    expect(Math.hypot(k.x - rg.x, k.z - rg.z)).toBeLessThan(rg.r);
    const last = QUESTS.find((q) => q.id === "coast4")!;
    expect(last.objectives[0].target).toBe("brineCaptain");
    const exps = ids.map((id) => QUESTS.find((q) => q.id === id)!.rewards.exp as number);
    expect([...exps].sort((a: number, b: number) => a - b)).toEqual(exps);
  });
  it("해안 재료는 제작에 쓰인다", async () => {
    const R: any[] = (await import("../data/recipes.json")).default as any;
    const used = new Set(R.flatMap((r) => Object.keys(r.needs)));
    for (const m of ["saltCrystal", "wreckTimber", "deepPearl"]) expect(used.has(m), m).toBe(true);
  });
  it("속삭이는 만: 초원 북쪽, 초반 레벨, 적·봉화·퀘스트가 지역 안에서 이어진다", async () => {
    const rg = regionById("whisperCove"), plains = regionById("ashenPlains");
    expect(rg.z).toBeGreaterThan(plains.z + plains.r);
    expect(rg.recommendedLevel).toBeLessThan(8);
    const E: any = (await import("../data/enemies.json")).default, W: any = (await import("../data/world.json")).default;
    for (const id of rg.enemies) { expect(E[id].level).toBeGreaterThanOrEqual(3); expect(E[id].level).toBeLessThanOrEqual(7); }
    for (const b of ["coveLanding", "shellHill"]) { const bc = W.beacons.find((x: any) => x.id === b); expect(Math.hypot(bc.x - rg.x, bc.z - rg.z)).toBeLessThan(rg.r - 8); }
    const { bossCfg } = await import("../src/logic/boss");
    const h = bossCfg("shellWarden" as any).home;
    expect(Math.hypot(h.x - rg.x, h.z - rg.z)).toBeLessThan(rg.r - 8);
    expect(E.shellWarden.hp).toBeLessThan(E.boarKing.hp);
    const { QUESTS, NPCS } = await import("../src/logic/quests");
    const f: any = (NPCS as any[]).find((n) => n.id === "fisher");
    expect(Math.hypot(f.x - rg.x, f.z - rg.z)).toBeLessThan(rg.r);
    expect(["cove1", "cove2", "cove3"].map((id) => QUESTS.find((q) => q.id === id)?.requires[0])).toEqual(["main3", "cove1", "cove2"]);
  });
});
