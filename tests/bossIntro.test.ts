import { describe, it, expect } from "vitest";
import { bossIntro, nextIntro } from "../src/logic/bossIntro";
import enemies from "../data/enemies.json";

describe("bossIntro", () => {
  it("모든 보스에 소개 문구가 있다", () => {
    for (const e of Object.values(enemies as Record<string, any>).filter((x) => x.ai === "boss")) {
      const b = bossIntro(e.name);
      expect(b.title).toBe(e.name);
      expect(b.sub.length).toBeGreaterThan(3);
    }
  });
  it("표에 없는 이름은 이름만", () => { expect(bossIntro("모르는 것")).toEqual({ title: "모르는 것", sub: "" }); });
  it("새로 전투에 들어온 보스에게만 한 번 발동", () => {
    let seen = new Set<string>();
    let r = nextIntro(seen, ["서리 성주"]); expect(r.fire).toBe("서리 성주"); seen = r.seen;
    r = nextIntro(seen, ["서리 성주"]); expect(r.fire).toBeNull(); seen = r.seen;
    r = nextIntro(seen, []); expect(r.fire).toBeNull(); seen = r.seen;
    r = nextIntro(seen, ["서리 성주"]); expect(r.fire).toBe("서리 성주");
  });
});
