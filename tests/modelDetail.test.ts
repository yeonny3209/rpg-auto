import { describe, it, expect } from "vitest";
import { buildModel, hasModel } from "../src/game/models";
import enemies from "../data/enemies.json";

const count = (id: string) => { const e = (enemies as any)[id]; const m = buildModel(id, e.color, e.eye ?? "#ff0", 1); return m.body.userData.parts as number; }; // 병합 전 부품 수
describe("적 모델 디테일", () => {
  it("모든 일반 적 모델은 부품이 25개 이상이다", () => {
    for (const id of Object.keys(enemies)) if (hasModel(id)) expect(count(id), id).toBeGreaterThanOrEqual(25);
  });
  it("보스 모델은 부품이 40개 이상이다", () => {
    for (const id of ["boarKing", "mireMother", "glassColossus", "frozenLord", "ashLord"]) expect(count(id), id).toBeGreaterThanOrEqual(40);
  });
});
