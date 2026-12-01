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

describe("주민 순찰 경로", () => {
  const routes = [...src.matchAll(/route: \[(.*?)\] \}/g)].map((m) => [...m[1].matchAll(/x: (-?[\d.]+), z: (-?[\d.]+)/g)].map((p) => ({ x: +p[1], z: +p[2] })));
  it("순찰하는 주민이 둘이고 지점은 2~4개다", () => {
    expect(routes).toHaveLength(2);
    for (const r of routes) { expect(r.length).toBeGreaterThanOrEqual(2); expect(r.length).toBeLessThanOrEqual(4); }
  });
  it("경로를 따라 어디서든 대사 NPC와 2.5m 이상 떨어져 있다", () => {
    for (const r of routes) for (let i = 0; i + 1 < r.length; i++) for (let k = 0; k <= 20; k++) {
      const x = r[i].x + (r[i + 1].x - r[i].x) * k / 20, z = r[i].z + (r[i + 1].z - r[i].z) * k / 20;
      for (const n of list) expect(Math.hypot(x - n.x, z - n.z)).toBeGreaterThan(2.5);
    }
  });
});
