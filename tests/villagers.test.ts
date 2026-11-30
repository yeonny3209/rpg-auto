import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import npcs from "../data/npcs.json";

// 마을 주민(villagers.ts)은 three.js 의존이라 소스 텍스트로 배치 규칙만 검사한다(NPC·건물과 겹치지 않기).
const src = readFileSync(new URL("../src/game/villagers.ts", import.meta.url), "utf8");
const spots = [...src.matchAll(/id: "(\w+)", color: "#\w+", x: (-?[\d.]+), z: (-?[\d.]+)/g)].map((m) => ({ id: m[1], x: +m[2], z: +m[3] }));
const list = (npcs as { npcs: { x: number; z: number }[] }).npcs;

describe("마을 주민 배치", () => {
  it("주민 3명이 있고 농부·주민 모델만 쓴다", () => {
    expect(spots).toHaveLength(3);
    for (const s of spots) expect(["farmer", "villager"]).toContain(s.id);
  });
  it("대사 NPC 5명과 최소 3m 떨어져 있어 상호작용을 가리지 않는다", () => {
    for (const s of spots) for (const n of list) expect(Math.hypot(s.x - n.x, s.z - n.z)).toBeGreaterThan(3);
  });
  it("마을 안(원점 20m 이내)에 있다", () => {
    for (const s of spots) expect(Math.hypot(s.x, s.z)).toBeLessThan(20);
  });
});
