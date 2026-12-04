// 밀물과 썰물 (렌더링 무관). 시각은 UTC 초(Date.now()/1000)라 접속자 모두 같은 상태를 본다. 수치는 data/tide.json.
import raw from "../../data/tide.json";
import { pointInRegion, regionById } from "./regions";

export type TidePhase = "ebb" | "flood";
export interface TideState { phase: TidePhase; left: number; cycle: number; level: number }
export const TIDE = raw;
const CYCLE = raw.ebbSec + raw.floodSec;

/** 썰물 구간이 앞, 밀물이 뒤. level: 0(가장 빠짐) ~ 1(가장 참), 코사인으로 부드럽게 */
export function tideAt(nowSec: number): TideState {
  const t = ((nowSec % CYCLE) + CYCLE) % CYCLE;
  const phase: TidePhase = t < raw.ebbSec ? "ebb" : "flood";
  const left = phase === "ebb" ? raw.ebbSec - t : CYCLE - t;
  const level = 0.5 + 0.5 * Math.cos((2 * Math.PI * (t - raw.ebbSec / 2 - CYCLE / 2)) / CYCLE);
  return { phase, left, cycle: Math.floor(nowSec / CYCLE), level };
}
export const tideRegion = (id: string) => (raw.regions as string[]).includes(id);
/** 밀물이면 해안 지역에서만 이동 속도가 줄어든다 */
export const tideMoveMul = (regionId: string, ph: TidePhase) => (ph === "flood" && tideRegion(regionId) ? raw.floodMove : 1);
/** 밀물이면 해안 지역의 적 공격력이 오른다 */
export const tideAtkMul = (regionId: string, ph: TidePhase) => (ph === "flood" && tideRegion(regionId) ? raw.floodAtk : 1);
export const fmtLeft = (s: number) => { const t = Math.ceil(s); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };

function seeded(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const regionSeed = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** 이번 썰물의 보물 자리: (주기 번호, 지역)만으로 정해져 모두 같다 */
export function treasureSpots(cycle: number, regionId: string): { i: number; x: number; z: number }[] {
  const n = (raw.treasureCount as Record<string, number>)[regionId] ?? 0;
  const rg = regionById(regionId), r = seeded(cycle * 7919 + regionSeed(regionId));
  return Array.from({ length: n }, (_, i) => { const p = pointInRegion(rg, r, 6, 6); return { i, x: p.x, z: p.z }; });
}
export interface TreasureReward { gold: number; mat: string | null }
export function treasureReward(regionId: string, rng: () => number): TreasureReward {
  const c = (raw.rewards as Record<string, { gold: number[]; mat: string; matChance: number }>)[regionId];
  if (!c) return { gold: 0, mat: null };
  return { gold: Math.round(c.gold[0] + rng() * (c.gold[1] - c.gold[0])), mat: rng() < c.matChance ? c.mat : null };
}
/** 줍기: 같은 주기의 같은 보물은 한 번만 */
export const treasureKey = (cycle: number, regionId: string, i: number) => `${cycle}:${regionId}:${i}`;
export const waterRise = (level: number) => level * raw.waterMaxRise;
