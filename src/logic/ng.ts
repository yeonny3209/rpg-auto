// 회차(NG+): 메인 퀘스트를 끝내면 새 회차를 시작할 수 있다. 적이 강해지고 보상·전설 드롭률이 오른다. 수치는 data/ng.json.
import cfg from "../../data/ng.json";

export const NG = cfg;
export const clampNg = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.min(cfg.max, Math.floor(n))) : 0);
export const canStartNg = (done: readonly string[], ng: number) => ng < cfg.max && done.includes(cfg.unlockQuest);

export interface Base { hp: number; atk: number; level: number; exp: number; gold: number[] }
export function ngScale<T extends Base>(def: T, ng: number): T {
  ng = clampNg(ng);
  if (!ng) return def;
  const em = 1 + cfg.expPerNg * ng, gm = 1 + cfg.goldPerNg * ng;
  return { ...def, hp: Math.round(def.hp * (1 + cfg.hpPerNg * ng)), atk: Math.round(def.atk * (1 + cfg.atkPerNg * ng)), level: def.level + cfg.levelPerNg * ng, exp: Math.round(def.exp * em), gold: def.gold.map((g) => Math.round(g * gm)) };
}
/** 드롭 희귀도 가중치 보정(rollRarity의 luck). 회차마다 전설 쪽으로 기운다. */
export const ngLuck = (ng: number) => clampNg(ng) * cfg.luckPerNg;
