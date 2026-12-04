import { describe, it, expect } from "vitest";
import { EMOTES, emoteFromChat, emoteFromKey, emoteHelp } from "../src/logic/emotes";
import { compileMotion, samplePose } from "../src/logic/attackMotion";

describe("emotes", () => {
  it("모든 이모트에 모션이 있고 서버 mv 형식에 맞는다", () => {
    for (const e of EMOTES) {
      expect(e.id).toMatch(/^[a-z]{2}_[a-z0-9]{1,12}$/);
      const m = compileMotion(e.id);
      expect(m.def.hits.length).toBe(0);
      expect(m.total).toBeGreaterThan(1);
      expect(m.total).toBeLessThan(4.5);
    }
  });
  it("모든 이모트의 포즈가 끝에서 서 있는 자세로 돌아온다", () => {
    for (const e of EMOTES) {
      const m = compileMotion(e.id), p = samplePose(m, m.total);
      expect(p.rise).toBeCloseTo(0, 3); expect(p.lean).toBeCloseTo(0, 3);
      expect(Math.abs(p.yaw % (Math.PI * 2))).toBeLessThan(0.01);
      for (const v of Object.values(p)) expect(Number.isFinite(v)).toBe(true);
    }
  });
  it("명령·단축키 이름이 겹치지 않는다", () => {
    expect(new Set(EMOTES.map((e) => e.cmd)).size).toBe(EMOTES.length);
    expect(new Set(EMOTES.map((e) => e.key)).size).toBe(EMOTES.length);
    for (const k of ["KeyC","KeyF","KeyH","KeyI","KeyJ","KeyK","KeyR","KeyT"]) expect(emoteFromKey(k)).toBeNull();
  });
  it("채팅 명령 해석", () => {
    expect(emoteFromChat(" /인사 ")?.id).toBe("em_wave");
    expect(emoteFromChat("/없는명령")).toBeNull();
    expect(emoteFromChat("안녕 /인사")).toBeNull();
    expect(emoteHelp()).toContain("/환호");
  });
});
