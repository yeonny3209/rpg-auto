// 지역 권장 레벨에서 "한 레벨 올리는 데 필요한 처치 수"가 너무 적거나 많지 않은지 지키는 테스트.
import { describe, it, expect } from "vitest";
import regions from "../data/regions.json";
import enemies from "../data/enemies.json";
import { expToNext } from "../src/logic/progression";

const E = enemies as unknown as Record<string, { exp: number }>;
describe("성장 속도", () => {
  for (const r of (regions as unknown as { regions: { name: string; recommendedLevel: number; enemies: string[] }[] }).regions) {
    if (!r.enemies.length) continue;
    it(`${r.name}: 권장 레벨(${r.recommendedLevel}+3)에서 한 레벨에 8~40마리`, () => {
      const avg = r.enemies.reduce((a, id) => a + E[id].exp, 0) / r.enemies.length;
      const kills = expToNext(r.recommendedLevel + 3) / avg;
      expect(kills).toBeGreaterThanOrEqual(8); expect(kills).toBeLessThanOrEqual(40);
    });
  }
});
