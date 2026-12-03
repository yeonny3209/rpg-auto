import { describe, it, expect } from "vitest";
import { newPvpRecord, recordKill, recordDeath, kdText } from "../src/logic/pvpRecord";

describe("pvpRecord", () => {
  it("처치가 쌓이고 2연속부터 안내문이 나온다", () => {
    let r = newPvpRecord();
    const a = recordKill(r, "가"); r = a.rec;
    expect(a.note).toBe("");
    const b = recordKill(r, "나"); r = b.rec;
    expect(b.note).toBe("2연속 처치!");
    expect(r.kills).toBe(2); expect(r.best).toBe(2);
  });
  it("쓰러지면 연속이 끊기고 최고 기록은 남는다", () => {
    let r = recordKill(recordKill(newPvpRecord(), "가").rec, "나").rec;
    r = recordDeath(r, "다");
    expect(r.streak).toBe(0); expect(r.best).toBe(2); expect(r.deaths).toBe(1);
    expect(kdText(r)).toBe("2승 1패 (최고 2연속)");
  });
  it("전적이 없으면 안내만", () => { expect(kdText(newPvpRecord())).toBe("전적 없음"); });
  it("원본을 바꾸지 않는다", () => {
    const r = newPvpRecord(); recordKill(r, "x"); recordDeath(r, "y");
    expect(r).toEqual(newPvpRecord());
  });
});
