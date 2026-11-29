import { describe, it, expect } from "vitest";
import ending from "../data/ending.json";
import quests from "../data/quests.json";
import { NG } from "../src/logic/ng";

describe("엔딩", () => {
  it("엔딩 문구가 있고 새 회차 해금은 마지막 메인 퀘스트와 같다", () => {
    expect(ending.lines.length).toBeGreaterThanOrEqual(3);
    for (const l of ending.lines) expect(l.length).toBeGreaterThan(5);
    const main = (quests as any).quests.filter((q: any) => /^main\d+$/.test(q.id)).map((q: any) => q.id);
    expect(NG.unlockQuest).toBe(main[main.length - 1]);
  });
});
