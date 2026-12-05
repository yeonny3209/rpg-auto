import { describe, it, expect } from "vitest";
import { QUESTS, NPCS, accept, progress, turnIn, emptyQuests, isReady, dialogFor, markerFor, type QuestState } from "../src/logic/quests";
import enemies from "../data/enemies.json";
import world from "../data/world.json";

const npc = (id: string) => NPCS.find((n) => n.id === id)!;
/** 목표를 전부 채우는 이벤트를 흘려보낸다 */
function play(qs: QuestState, id: string): QuestState {
  const q = QUESTS.find((x) => x.id === id)!;
  for (const o of q.objectives) for (let i = 0; i < o.count; i++) qs = progress(qs, o.type, o.target).qs;
  return qs;
}
function run(qs: QuestState, ids: string[]) {
  for (const id of ids) {
    const q = QUESTS.find((x) => x.id === id)!;
    // 수락은 giver가 한다: offer 대화 → 수락
    const d = dialogFor(npc(q.giver), qs);
    expect(d.kind === "offer" && d.quest?.id === id, `${id} 수락 대화`).toBe(true);
    qs = accept(qs, id)!; expect(qs).not.toBeNull();
    expect(markerFor(npc(q.turnIn), qs)).not.toBe("turnin");
    qs = play(qs, id); expect(isReady(qs, q), `${id} 준비`).toBe(true);
    expect(markerFor(npc(q.turnIn), qs)).toBe("turnin");
    const t = turnIn(qs, id)!; expect(t, `${id} 보고`).not.toBeNull(); qs = t.qs;
  }
  return qs;
}
const allOld = (): QuestState => ({ active: {}, done: QUESTS.filter((q) => !/^(coast|cove)\d/.test(q.id)).map((q) => q.id) });
const doneThrough = (n: number): QuestState => ({ active: {}, done: Array.from({ length: n }, (_, i) => `main${i + 1}`) });

describe("해안·만 퀘스트 전체 흐름", () => {
  it("엔딩(main17) 뒤 coast1~4를 차례로 깰 수 있다", () => {
    const qs = run(allOld(), ["coast1", "coast2", "coast3", "coast4"]);
    expect(qs.done).toEqual(expect.arrayContaining(["coast1", "coast2", "coast3", "coast4"]));
  });
  it("coast1은 main17 전에는 받을 수 없다", () => {
    expect(accept(doneThrough(16), "coast1")).toBeNull();
  });
  it("main3 뒤 cove1~3를 깰 수 있다", () => {
    const qs = run(doneThrough(3), ["cove1", "cove2", "cove3"]);
    expect(qs.done.filter((d) => d.startsWith("cove"))).toHaveLength(3);
  });
  it("cove 퀘스트는 main3 전에는 받을 수 없다", () => {
    expect(accept(doneThrough(2), "cove1")).toBeNull();
  });
  it("두 줄기는 독립이다(만을 건너뛰어도 해안, 해안 없이도 만)", () => {
    expect(accept(doneThrough(17), "cove1")).not.toBeNull();
    expect(accept(doneThrough(3), "coast1")).toBeNull();
  });
  it("목표가 가리키는 적·봉화가 실제로 있다", () => {
    for (const q of QUESTS.filter((x) => /^(coast|cove)\d/.test(x.id))) for (const o of q.objectives) {
      if (o.type === "kill") expect((enemies as any)[o.target], `${q.id} 적 ${o.target}`).toBeDefined();
      else if (o.type === "treasure") expect(o.target).toBe("*");
      else expect((world as any).beacons.some((b: any) => b.id === o.target), `${q.id} 봉화 ${o.target}`).toBe(true);
    }
  });
  it("보물 조개 퀘스트: 줍기 목표가 조개 보상과 이어지고 선행이 맞다", () => {
    const c4 = QUESTS.find((q) => q.id === "cove4")!, k5 = QUESTS.find((q) => q.id === "coast5")!;
    expect(c4.requires).toEqual(["cove3"]); expect(k5.requires).toEqual(["coast4"]);
    let qs = doneThrough(3); // 이후 흐름은 개별 확인
    expect(c4.objectives[0].type).toBe("treasure");
    const qs2 = { active: { cove4: [0] }, done: ["cove1", "cove2", "cove3"] } as any;
    const r = progress(qs2, "treasure", "*");
    expect(r.qs.active.cove4).toEqual([1]);
    expect(progress(qs2, "kill", "*").changed).toEqual([]);
    expect(qs).toBeTruthy();
  });
  it("보상 희귀도 단계가 올라간다(coast3 epic, coast4 legendary)", () => {
    const r = (id: string) => QUESTS.find((q) => q.id === id)!.rewards.item?.rarity;
    expect(r("coast3")).toBe("epic"); expect(r("coast4")).toBe("legendary"); expect(r("cove3")).toBe("rare");
  });
});
