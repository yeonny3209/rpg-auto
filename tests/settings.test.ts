import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, SENS_RANGE, masterGain, parseSettings, renderProfile, sanitizeSettings } from "../src/logic/settings";

describe("설정", () => {
  it("비어 있거나 깨진 입력은 기본값", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("{깨짐")).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings(42)).toEqual(DEFAULT_SETTINGS);
  });
  it("범위를 벗어난 값은 잘라 내고 이상한 타입은 기본값", () => {
    const s = sanitizeSettings({ volume: 9, cameraSens: -3, quality: "ultra" });
    expect(s).toEqual({ volume: 1, cameraSens: SENS_RANGE.min, quality: "high", pvp: true, ambient: 1 });
    expect(sanitizeSettings({ volume: "큼", cameraSens: NaN }).volume).toBe(1);
    expect(sanitizeSettings({ cameraSens: 99 }).cameraSens).toBe(SENS_RANGE.max);
  });
  it("정상 값은 그대로 왕복", () => {
    const s = { volume: 0.3, cameraSens: 1.7, quality: "low" as const, pvp: false, ambient: 0.4 };
    expect(parseSettings(JSON.stringify(s))).toEqual(s);
  });
  it("품질이 낮을수록 렌더 부담이 줄어든다", () => {
    const lo = renderProfile("low", 2), mid = renderProfile("medium", 2), hi = renderProfile("high", 3);
    expect(lo.pixelRatio).toBeLessThan(mid.pixelRatio);
    expect(mid.pixelRatio).toBeLessThan(hi.pixelRatio);
    expect(hi.pixelRatio).toBe(2);
    expect(lo.shadows).toBe(false); expect(mid.softShadows).toBe(false); expect(hi.softShadows).toBe(true);
    expect(renderProfile("high", 0).pixelRatio).toBe(1); // 이상한 dpr
  });
  it("음량: 0이면 무음, 1이면 기존 게인, 단조 증가", () => {
    expect(masterGain(0)).toBe(0);
    expect(masterGain(1)).toBeCloseTo(0.35);
    expect(masterGain(0.5)).toBeLessThan(masterGain(0.8));
    expect(masterGain(5)).toBeCloseTo(0.35);
  });
});

describe("PvP 설정", () => {
  it("기본은 켜짐, 깨진 값은 기본으로", () => {
    expect(DEFAULT_SETTINGS.pvp).toBe(true);
    expect(sanitizeSettings({ pvp: false }).pvp).toBe(false);
    expect(sanitizeSettings({ pvp: "no" }).pvp).toBe(true);
    expect(parseSettings(JSON.stringify({ volume: 0.5 })).pvp).toBe(true);
  });
});

import { ambientMul } from "../src/logic/settings";
describe("배경음 설정", () => {
  it("기본 1, 범위 밖·깨진 값은 보정", () => {
    expect(DEFAULT_SETTINGS.ambient).toBe(1);
    expect(sanitizeSettings({ ambient: 5 }).ambient).toBe(1);
    expect(sanitizeSettings({ ambient: -1 }).ambient).toBe(0);
    expect(sanitizeSettings({ ambient: "x" }).ambient).toBe(1);
    expect(sanitizeSettings({ volume: 0.5 }).ambient).toBe(1); // 옛 저장 데이터
  });
  it("0이면 완전히 꺼지고 1이면 그대로", () => { expect(ambientMul(0)).toBe(0); expect(ambientMul(1)).toBe(1); expect(ambientMul(0.5)).toBeCloseTo(0.25, 5); });
});
