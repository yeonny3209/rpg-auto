import { describe, it, expect } from "vitest";
import { tideAt, TIDE, tideMoveMul, tideAtkMul, treasureSpots, treasureReward, fmtLeft, waterRise, treasureKey } from "../src/logic/tide";
import { regionById } from "../src/logic/regions";
import mats from "../data/materials.json";

const CYCLE = TIDE.ebbSec + TIDE.floodSec;
describe("밀물과 썰물", () => {
  it("주기: 썰물 구간 뒤 밀물, 남은 시간이 줄어든다", () => {
    expect(tideAt(0).phase).toBe("ebb");
    expect(tideAt(TIDE.ebbSec - 1).phase).toBe("ebb");
    expect(tideAt(TIDE.ebbSec).phase).toBe("flood");
    expect(tideAt(CYCLE).phase).toBe("ebb");
    expect(tideAt(10).left).toBeCloseTo(TIDE.ebbSec - 10);
    expect(tideAt(TIDE.ebbSec + 20).left).toBeCloseTo(TIDE.floodSec - 20);
    expect(tideAt(CYCLE * 5 + 3).cycle).toBe(5);
  });
  it("물 높이: 썰물 한가운데가 가장 낮고 밀물 한가운데가 가장 높다, 0~1", () => {
    expect(tideAt(TIDE.ebbSec / 2).level).toBeCloseTo(0, 5);
    expect(tideAt(TIDE.ebbSec + TIDE.floodSec / 2).level).toBeCloseTo(1, 5);
    for (let t = 0; t < CYCLE * 2; t += 7) { const l = tideAt(t).level; expect(l).toBeGreaterThanOrEqual(0); expect(l).toBeLessThanOrEqual(1); }
    expect(waterRise(1)).toBeCloseTo(TIDE.waterMaxRise);
  });
  it("같은 시각이면 누구에게나 같은 상태(음수 시각도 안전)", () => {
    expect(tideAt(12345.5)).toEqual(tideAt(12345.5));
    expect(tideAt(-5).left).toBeGreaterThan(0);
  });
  it("밀물 효과는 해안 지역에서만, 썰물엔 없다", () => {
    expect(tideMoveMul("whisperCove", "flood")).toBe(TIDE.floodMove);
    expect(tideMoveMul("drownedCoast", "flood")).toBe(TIDE.floodMove);
    expect(tideMoveMul("ashenPlains", "flood")).toBe(1);
    expect(tideMoveMul("whisperCove", "ebb")).toBe(1);
    expect(tideAtkMul("drownedCoast", "flood")).toBeGreaterThan(1);
    expect(tideAtkMul("sunkenForest", "flood")).toBe(1);
  });
  it("보물 자리: 주기마다 바뀌지만 같은 주기면 같고, 지역 안에 있다", () => {
    for (const id of TIDE.regions) {
      const a = treasureSpots(3, id), b = treasureSpots(3, id), c = treasureSpots(4, id), rg = regionById(id);
      expect(a).toEqual(b); expect(a).not.toEqual(c);
      expect(a).toHaveLength((TIDE.treasureCount as any)[id]);
      for (const p of a) expect(Math.hypot(p.x - rg.x, p.z - rg.z)).toBeLessThan(rg.r);
    }
    expect(treasureKey(2, "whisperCove", 1)).toBe("2:whisperCove:1");
  });
  it("보상: 골드 범위 안, 재료는 실제 재료이고 해안이 더 후하다", () => {
    let n = 0; const rng = () => ((n++ * 0.37) % 1);
    for (const id of TIDE.regions) {
      const c = (TIDE.rewards as any)[id];
      expect((mats as any)[c.mat]).toBeDefined();
      for (let i = 0; i < 30; i++) { const r = treasureReward(id, rng); expect(r.gold).toBeGreaterThanOrEqual(c.gold[0]); expect(r.gold).toBeLessThanOrEqual(c.gold[1]); if (r.mat) expect(r.mat).toBe(c.mat); }
    }
    expect((TIDE.rewards as any).drownedCoast.gold[0]).toBeGreaterThan((TIDE.rewards as any).whisperCove.gold[1]);
  });
  it("남은 시간 표시", () => { expect(fmtLeft(75)).toBe("1:15"); expect(fmtLeft(60)).toBe("1:00"); expect(fmtLeft(9.2)).toBe("0:10"); expect(fmtLeft(59.5)).toBe("1:00"); });
});
