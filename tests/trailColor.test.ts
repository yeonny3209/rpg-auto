import { describe, it, expect } from "vitest";
import { tintTrail } from "../src/logic/trailColor";

describe("tintTrail", () => {
  it("일반은 그대로", () => { expect(tintTrail("#ffd38a", "#b8bcc4", 0)).toBe("#ffd38a"); });
  it("등급이 오를수록 무기 색에 가까워진다", () => {
    const d = (h: string) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const dist = (x: string, y: string) => d(x).reduce((s, v, i) => s + Math.abs(v - d(y)[i]), 0);
    const blue = "#5aa8ff";
    const dd = [1, 2, 3, 4].map((t) => dist(tintTrail("#ffd38a", blue, t), blue));
    for (let i = 1; i < dd.length; i++) expect(dd[i]).toBeLessThan(dd[i - 1]);
  });
  it("범위 밖 단계·잘못된 색도 안전", () => {
    expect(tintTrail("#ffd38a", "#5aa8ff", 99)).toMatch(/^#[0-9a-f]{6}$/);
    expect(tintTrail("zzz", "#5aa8ff", 2)).toMatch(/^#[0-9a-f]{6}$/);
    expect(tintTrail("#ffffff", "#000000", -3)).toBe("#ffffff");
  });
});
