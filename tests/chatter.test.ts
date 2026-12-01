import { describe, it, expect } from "vitest";
import cfg from "../data/villagers.json";
import { startChatter, stepChatter } from "../src/logic/chatter";

describe("주민 혼잣말", () => {
  it("멀리 있으면 말하지 않는다", () => {
    expect(stepChatter(startChatter(), cfg, "farmer", cfg.radius + 1, 0.1).line).toBeNull();
  });
  it("가까이 오면 한마디 하고 쿨다운에 들어간다", () => {
    const r = stepChatter(startChatter(), cfg, "farmer", 2, 0.1, () => 0);
    expect(r.line).toBe(cfg.lines.farmer[0]); expect(r.state.cd).toBe(cfg.cooldown);
    expect(stepChatter(r.state, cfg, "farmer", 2, 1).line).toBeNull();
  });
  it("쿨다운이 끝나면 직전과 다른 대사를 고른다", () => {
    const a = stepChatter(startChatter(), cfg, "villager", 1, 0.1, () => 0);
    const b = stepChatter({ ...a.state, cd: 0 }, cfg, "villager", 1, 0.1, () => 0);
    expect(b.line).not.toBe(a.line);
  });
  it("모르는 id·빈 대사는 조용하다", () => {
    expect(stepChatter(startChatter(), cfg, "ghost", 1, 1).line).toBeNull();
  });
  it("대사는 주민 종류마다 3개 이상이고 40자 이내다", () => {
    for (const l of Object.values(cfg.lines)) { expect(l.length).toBeGreaterThanOrEqual(3); for (const t of l) expect(t.length).toBeLessThanOrEqual(40); }
  });
});
