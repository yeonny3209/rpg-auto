import { describe, it, expect } from "vitest";
import { encodeSave, decodeSave } from "../src/logic/saveCode";
import { serialize, deserialize } from "../src/logic/save";
import { emptyTitles } from "../src/logic/titles";

const base = { level: 7, exp: 12, statPoints: 3, attrs: { str: 5, agi: 4, wis: 3, vit: 6 }, gold: 345, inventory: [], equipment: {}, embers: { held: 2, banked: 0 }, litBeacons: ["lastLight"], respawnBeacon: "lastLight", trace: null, classId: "vanguard", quests: { active: {}, done: [] }, bag: {}, skillLv: {}, spec: null };
const sample = () => serialize({ ...base, titles: { ...emptyTitles(), unlocked: ["keeper"], active: "keeper" } } as any, 1000);

describe("세이브 코드", () => {
  it("내보낸 코드를 다시 불러오면 같은 데이터(한글 포함)", () => {
    const raw = sample();
    const code = encodeSave(raw);
    expect(code.startsWith("EMB1.")).toBe(true);
    const r = decodeSave(code, 40, 30, 5555);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.level).toBe(7);
    const back = JSON.parse(r.raw);
    expect(back.savedAt).toBe(5555); // 저장 시각은 불러온 시각으로
    expect(back.gold).toBe(345); expect(back.titles.active).toBe("keeper");
    expect(deserialize(r.raw, 40, 30)).not.toBeNull();
  });
  it("앞뒤 공백·줄바꿈이 섞여도 읽는다", () => {
    const code = encodeSave(sample());
    expect(decodeSave(`  ${code.slice(0, 30)}\n${code.slice(30)}  `).ok).toBe(true);
  });
  it("잘리거나 바뀐 코드·엉뚱한 글은 거절", () => {
    const code = encodeSave(sample());
    expect(decodeSave(code.slice(0, -12)).ok).toBe(false);
    const parts = code.split("."); parts[1] = parts[1].slice(0, 20) + "A" + parts[1].slice(21);
    expect(decodeSave(parts.join(".")).ok).toBe(false);
    expect(decodeSave("hello").ok).toBe(false);
    expect(decodeSave("").ok).toBe(false);
  });
  it("검사값은 맞지만 세이브가 아닌 내용도 거절", () => {
    expect(decodeSave(encodeSave("{\"foo\":1}")).ok).toBe(false);
    expect(decodeSave(encodeSave("not json")).ok).toBe(false);
  });
});
