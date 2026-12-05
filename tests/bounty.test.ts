import { describe, it, expect } from "vitest";
import { makeOffers, accept, abandon, reportKill, progressOf, turnIn, sanitizeBounty, emptyBounty, BOUNTY } from "../src/logic/bounty";
import enemies from "../data/enemies.json";

describe("의뢰 제안", () => {
  it("같은 시드·레벨이면 같은 목록, 서로 다른 템플릿 3개", () => {
    const a = makeOffers(5, 4), b = makeOffers(5, 4);
    expect(a).toEqual(b);
    expect(a.length).toBe(BOUNTY.offers);
    expect(new Set(a.map((o) => o.tpl)).size).toBe(a.length);
    expect(makeOffers(6, 4)).not.toEqual(a);
  });
  it("레벨이 높을수록 목표와 보상이 크다", () => {
    const lo = makeOffers(7, 26), hi = makeOffers(7, 29); // 같은 템플릿 풀(서리 성주 토벌 해금 이상, 해안 의뢰 해금 미만)에서 비교
    for (let i = 0; i < lo.length; i++) { expect(hi[i].tpl).toBe(lo[i].tpl); if (!lo[i].tpl.startsWith("boss")) { expect(hi[i].goal).toBeGreaterThan(lo[i].goal); expect(hi[i].gold).toBeGreaterThan(lo[i].gold); } else expect(hi[i].gold).toBeGreaterThanOrEqual(lo[i].gold); }
  });
  it("처치 대상은 실제 적이고 보상은 양수, 비급은 가끔만", () => {
    let books = 0;
    for (let seed = 1; seed <= 60; seed++) for (const o of makeOffers(seed, 6)) {
      if (o.type === "kill" && o.target !== "*") expect((enemies as any)[o.target]).toBeTruthy();
      expect(o.gold).toBeGreaterThan(0); expect(o.exp).toBeGreaterThan(0); expect(o.goal).toBeGreaterThan(0);
      books += o.skillBook;
    }
    expect(books).toBeGreaterThan(10); expect(books).toBeLessThan(80);
  });
});

describe("진행", () => {
  const kill = (id: string) => makeOffers(1, 3).concat(makeOffers(2, 3), makeOffers(3, 3)).find((o) => o.type === "kill" && o.target === id)!;
  it("하나만 수락할 수 있다", () => {
    const o = makeOffers(1, 3);
    const s = accept(emptyBounty(), o[0]);
    expect(accept(s, o[1])).toBe(s);
  });
  it("일반 처치는 보스를 세지 않고, 특정 처치는 일치하는 적만 센다", () => {
    const any = makeOffers(1, 3).concat(makeOffers(2, 3), makeOffers(3, 3), makeOffers(4, 3)).find((o) => o.target === "*")!;
    let s = accept(emptyBounty(), any);
    s = reportKill(s, "boarKing"); expect(s.active!.progress).toBe(0);
    s = reportKill(s, "ashCrawler"); expect(s.active!.progress).toBe(1);
    const spec = kill("ashCrawler");
    if (spec) { let t = accept(emptyBounty(), spec); t = reportKill(t, "ashSpitter"); expect(t.active!.progress).toBe(0); t = reportKill(t, "ashCrawler"); expect(t.active!.progress).toBe(1); }
  });
  it("목표를 채우면 보고 가능, 보상과 함께 새 목록(시드+1)·완료 횟수 증가", () => {
    const o = { ...makeOffers(1, 3)[0], type: "kill" as const, target: "ashCrawler", goal: 2, tpl: "huntCrawler" };
    let s = accept(emptyBounty(), o);
    expect(turnIn(s, {}).ok).toBe(false);
    s = reportKill(reportKill(s, "ashCrawler"), "ashCrawler");
    s = reportKill(s, "ashCrawler"); // 목표 초과는 세지 않음
    expect(progressOf(s, {})).toEqual({ cur: 2, goal: 2, ready: true });
    const r = turnIn(s, {});
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.state).toEqual({ seed: 2, active: null, done: 1 }); expect(r.gold).toBe(o.gold); }
  });
  it("납품 의뢰: 재료가 모자라면 불가, 충분하면 재료를 정확히 차감", () => {
    const o = { ...makeOffers(1, 3)[0], type: "collect" as const, target: "ashLump", goal: 5, tpl: "gatherLump" };
    const s = accept(emptyBounty(), o);
    expect(turnIn(s, { ashLump: 4 }).ok).toBe(false);
    expect(progressOf(s, { ashLump: 99 })!.cur).toBe(5);
    const r = turnIn(s, { ashLump: 7 });
    expect(r.ok && r.bag.ashLump).toBe(2);
  });
  it("포기하면 진행도는 사라지고 새 목록", () => {
    const s = abandon(accept(emptyBounty(), makeOffers(1, 3)[0]));
    expect(s.active).toBeNull(); expect(s.seed).toBe(2);
    expect(abandon(s)).toBe(s);
  });
});

describe("저장 정리", () => {
  it("잘못된 값은 기본값으로, 유효한 진행은 유지", () => {
    expect(sanitizeBounty(null)).toEqual(emptyBounty());
    expect(sanitizeBounty({ seed: -3, done: "x", active: { tpl: "nope" } })).toEqual(emptyBounty());
    const o = makeOffers(3, 5)[0];
    const s = sanitizeBounty({ seed: 3, done: 2, active: { ...o, progress: 999 } });
    expect(s.active!.progress).toBe(o.goal);
    expect(s.seed).toBe(3); expect(s.done).toBe(2);
    expect(sanitizeBounty({ seed: 3, active: { ...o, type: "collect", target: "junk" } }).active).toBeNull();
  });
});

describe("숲 의뢰 (minLevel)", () => {
  it("낮은 레벨에는 숲 의뢰가 나오지 않는다", async () => {
    const { makeOffers } = await import("../src/logic/bounty");
    for (let seed = 1; seed < 60; seed++) for (const o of makeOffers(seed, 3)) expect(["huntLeech", "huntSpore", "huntBrute", "gatherSap", "huntScuttler", "huntShard", "gatherShard", "huntHound", "huntArcher", "gatherFrost", "huntRevenant", "huntSeer", "gatherAbyss"]).not.toContain(o.tpl);
  });
  it("레벨 8이면 숲 의뢰가 나올 수 있다", async () => {
    const { makeOffers } = await import("../src/logic/bounty");
    const seen = new Set<string>();
    for (let seed = 1; seed < 80; seed++) for (const o of makeOffers(seed, 8)) seen.add(o.tpl);
    expect(seen.has("gatherSap") || seen.has("huntLeech")).toBe(true);
  });
});

describe("의뢰 템플릿 전수 점검 + 보스 토벌", () => {
  it("모든 처치 의뢰의 대상은 실제 적이고, 납품 의뢰의 대상은 실제 재료다", async () => {
    const enemies = (await import("../data/enemies.json")).default as Record<string, { ai: string }>;
    const { MATS } = await import("../src/logic/bag");
    for (const t of BOUNTY.templates) {
      if (t.type === "kill") expect(t.target === "*" || enemies[t.target]).toBeTruthy();
      else expect((MATS as Record<string, unknown>)[t.target]).toBeTruthy();
    }
  });
  it("지역마다 돌진형 일반 적 의뢰가 있다(사막·성채·심연)", () => {
    const ids = BOUNTY.templates.map((t) => t.id);
    for (const id of ["huntRusher", "huntKnight", "huntWarden", "huntWraith"]) expect(ids).toContain(id);
  });
  it("보스 토벌 의뢰: 목표는 항상 1이고, 보스가 나오는 레벨 근처부터만 제안된다", async () => {
    const enemies = (await import("../data/enemies.json")).default as Record<string, { ai: string; level?: number; lv?: number }>;
    const bosses = BOUNTY.templates.filter((t) => enemies[t.target]?.ai === "boss");
    expect(bosses).toHaveLength(7);
    for (const t of bosses) {
      const bl = (enemies[t.target] as any).level ?? (enemies[t.target] as any).lv ?? 0;
      expect((t as any).minLevel).toBeGreaterThanOrEqual(bl - 1);
      expect((t as any).minLevel).toBeLessThanOrEqual(bl + 1);
      for (let seed = 1; seed < 30; seed++) for (const o of makeOffers(seed, (t as any).minLevel)) if (o.tpl === t.id) expect(o.goal).toBe(1);
      if ((t as any).maxLevel) for (let seed = 1; seed < 40; seed++) for (const o of makeOffers(seed, (t as any).maxLevel + 1)) expect(o.tpl).not.toBe(t.id);
      for (let seed = 1; seed < 40; seed++) for (const o of makeOffers(seed, (t as any).minLevel - 1)) expect(o.tpl).not.toBe(t.id);
    }
  });
  it("보스 토벌 완료: 보스 처치로만 진행되고 보상이 지급된다", () => {
    let o: any;
    for (let seed = 1; seed < 400 && !o; seed++) o = makeOffers(seed, 33).find((x) => x.tpl === "bossAsh");
    expect(o).toBeTruthy();
    let s = accept(emptyBounty(), o);
    s = reportKill(s, "abyssWarden");
    expect(s.active!.progress).toBe(0);
    s = reportKill(s, "ashLord");
    expect(progressOf(s, {} as any)!.ready).toBe(true);
    expect(o.exp).toBeGreaterThan(3000);
  });
  it("보스 토벌 보상: 레벨 보정을 넣어도 보스를 한 번 잡을 때 경험치의 0.6~1.2배", async () => {
    const enemies = (await import("../data/enemies.json")).default as Record<string, { exp: number; ai: string }>;
    for (const t of BOUNTY.templates) if (enemies[t.target]?.ai === "boss") {
      const eff = t.expPer * (1 + BOUNTY.goldLevelMul * ((t as any).minLevel + 2));
      const r = eff / enemies[t.target].exp;
      expect(r).toBeGreaterThan(0.6);
      expect(r).toBeLessThan(1.2);
    }
  });
  it("보스 토벌 보상은 레벨이 올라도 해금 레벨+6 이후엔 늘지 않는다", () => {
    const find = (lv: number) => { for (let seed = 1; seed < 800; seed++) { const o = makeOffers(seed, lv).find((x) => x.tpl === "bossBoar"); if (o) return o; } };
    const a = find(13), b = find(40);
    expect(a && b).toBeTruthy();
    expect(b!.exp).toBe(a!.exp); expect(b!.gold).toBe(a!.gold);
  });
});

describe("속삭이는 만·해안 의뢰", () => {
  it("만 의뢰는 만 레벨대(4~14)에서만, 해안 의뢰는 30레벨부터", () => {
    const seen = (lv: number) => { const s = new Set<string>(); for (let seed = 1; seed < 200; seed++) for (const o of makeOffers(seed, lv)) s.add(o.tpl); return s; };
    expect(seen(3).has("huntSnapper")).toBe(false);
    expect(seen(4).has("huntSnapper")).toBe(true);
    expect(seen(6).has("bossShell")).toBe(true);
    expect(seen(15).has("huntSnapper")).toBe(false);
    expect(seen(29).has("huntTide")).toBe(false);
    expect(seen(30).has("huntTide")).toBe(true);
    expect(seen(32).has("huntWreck")).toBe(true);
  });
  it("모든 처치·납품 대상이 실제 적/재료", async () => {
    const en = (await import("../data/enemies.json")).default as Record<string, unknown>;
    const mats = (await import("../data/materials.json")).default as Record<string, unknown>;
    for (const t of BOUNTY.templates) { if (t.type === "kill" && t.target !== "*") expect(en[t.target], t.id).toBeTruthy(); if (t.type === "collect") expect(mats[t.target], t.id).toBeTruthy(); }
  });
});
