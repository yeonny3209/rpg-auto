// 지역 배경음 파라미터 (렌더링 무관). 실제 소리는 game/sfx.ts가 낸다. 수치는 data/ambience.json.
import raw from "../../data/ambience.json";

export interface AmbParams { cutoff: number; gain: number; lfo: number; depth: number; tide: number }
const DEF = raw.default as AmbParams;
const REGIONS = raw.regions as Record<string, AmbParams>;
export const AMB_FADE = raw.fade;

/** 지역 + 조수 수위(0~1)에 맞는 목표 소리. 조수 영향이 있는 곳은 수위가 낮으면 (1-tide)배로 조용해진다. */
export function ambienceFor(regionId: string, tideLevel = 0): AmbParams {
  const p = REGIONS[regionId] ?? DEF;
  const lv = Math.min(1, Math.max(0, tideLevel));
  return { ...p, gain: p.gain * (1 - p.tide * (1 - lv)) };
}

/** 현재 소리를 목표로 부드럽게 옮긴다(프레임 시간 dt 초). */
export function stepAmbience(cur: AmbParams, target: AmbParams, dt: number): AmbParams {
  const k = Math.min(1, Math.max(0, AMB_FADE * dt * 3));
  const m = (a: number, b: number) => a + (b - a) * k;
  return { cutoff: m(cur.cutoff, target.cutoff), gain: m(cur.gain, target.gain), lfo: m(cur.lfo, target.lfo), depth: m(cur.depth, target.depth), tide: target.tide };
}
