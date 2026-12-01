import { describe, it, expect } from "vitest";
import specs from "../data/specs.json";
import { specFx, SPEC_FX } from "../src/logic/specFx";

const all = Object.values((specs as any).specs).flatMap((s: any) => s.skills);
describe("전문화 스킬 연출", () => {
  it("모르는 id는 추가 연출이 없다", () => {
    const f = specFx("nope"); expect(f.rings + f.burst + f.auraRate + f.shake).toBe(0);
  });
  it("설정된 id는 모두 실제 전문화 스킬이다", () => {
    const ids = new Set(all.map((s: any) => s.id));
    for (const k of Object.keys(SPEC_FX)) expect(ids.has(k)).toBe(true);
  });
  it("모든 전문화 스킬에 고유 연출이 있다", () => {
    for (const s of all as any[]) { const f = specFx(s.id); expect(f.rings + f.burst + f.auraRate + f.shake, s.id).toBeGreaterThan(0); }
  });
  it("오라는 버프 스킬에만 붙는다", () => {
    for (const s of all as any[]) if (specFx(s.id).auraRate > 0) expect(s.type).toBe("buff");
  });
  it("광폭화 오라가 수호의 맹세보다 격렬하다", () => {
    expect(specFx("bs_frenzy").auraRate).toBeGreaterThan(specFx("gd_oath").auraRate);
  });
});
