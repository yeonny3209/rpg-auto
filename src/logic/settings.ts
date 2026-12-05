// 설정(M7-1): 음량·카메라 감도·그래픽 품질. 세이브와 분리해 기기마다 따로 기억한다.
export type Quality = "low" | "medium" | "high";
export interface Settings { volume: number; cameraSens: number; quality: Quality; pvp: boolean; ambient: number }

export const DEFAULT_SETTINGS: Settings = { volume: 1, cameraSens: 1, quality: "high", pvp: true, ambient: 1 };
export const SENS_RANGE = { min: 0.4, max: 2.5 } as const;

const clamp = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);

/** 저장된 값이 깨졌거나 오래돼도 안전한 설정으로 되돌린다. */
export function sanitizeSettings(raw: unknown): Settings {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const quality: Quality = o.quality === "low" || o.quality === "medium" || o.quality === "high" ? o.quality : DEFAULT_SETTINGS.quality;
  return { volume: clamp(o.volume, 0, 1, DEFAULT_SETTINGS.volume), cameraSens: clamp(o.cameraSens, SENS_RANGE.min, SENS_RANGE.max, DEFAULT_SETTINGS.cameraSens), quality, pvp: typeof o.pvp === "boolean" ? o.pvp : DEFAULT_SETTINGS.pvp, ambient: clamp(o.ambient, 0, 1, DEFAULT_SETTINGS.ambient) };
}

export function parseSettings(text: string | null): Settings {
  if (!text) return { ...DEFAULT_SETTINGS };
  try { return sanitizeSettings(JSON.parse(text)); } catch { return { ...DEFAULT_SETTINGS }; }
}

/** 품질별 렌더 설정: 픽셀 비율 상한, 그림자 사용/종류 */
export function renderProfile(q: Quality, devicePixelRatio: number) {
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  if (q === "low") return { pixelRatio: 1, shadows: false, softShadows: false };
  if (q === "medium") return { pixelRatio: Math.min(dpr, 1.5), shadows: true, softShadows: false };
  return { pixelRatio: Math.min(dpr, 2), shadows: true, softShadows: true };
}

/** 음량 슬라이더(0~1)를 실제 게인으로. 기본 0.35를 기준으로 하고, 제곱으로 작은 값에서도 세밀하게 */
export function masterGain(volume: number): number {
  const v = Math.min(1, Math.max(0, volume));
  return 0.35 * v * v;
}

/** 배경음 슬라이더(0~1)를 배경음 게인 배율로. 효과음 음량과 별개로 0이면 완전히 꺼진다 */
export const ambientMul = (a: number): number => { const v = Math.min(1, Math.max(0, a)); return v * v; };
