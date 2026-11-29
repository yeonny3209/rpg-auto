// 재의 균열: 시드로 방 5개 + 보스를 만들고, 단계(1~100)에 따라 적이 강해진다. 수치는 data/rift.json.
import cfg from "../../data/rift.json";
import enemies from "../../data/enemies.json";

export const RIFT = cfg;
export interface RiftRoom { kind: string; enemies: string[]; elite: boolean }
export interface RiftPlan { seed: number; tier: number; theme: string; themeName: string; rooms: RiftRoom[]; boss: string }
export interface Scaled { hp: number; atk: number; level: number; exp: number; gold: [number, number] }
export interface RiftRecord { best: number; unlocked: number; bestTime: Record<string, number>; clears: number }

export const emptyRecord = (): RiftRecord => ({ best: 0, unlocked: 1, bestTime: {}, clears: 0 });
export const clampTier = (t: number) => Math.max(1, Math.min(cfg.maxTier, Math.floor(Number.isFinite(t) ? t : 1)));

function rngOf(seed: number) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

type Def = { ai: string };
export function generateRift(seed: number, tier: number): RiftPlan {
  tier = clampTier(tier);
  const r = rngOf(seed * 31 + tier);
  // 1~10단계는 초원, 이후 숲·사막이 섞인다 (단계가 높을수록 센 테마 확률↑)
  const maxTheme = tier < 10 ? 0 : tier < 25 ? 1 : 2;
  const theme = cfg.themes[Math.floor(r() * (maxTheme + 1))];
  const kinds = Object.keys(cfg.roomKinds);
  const rooms: RiftRoom[] = [];
  for (let i = 0; i < cfg.rooms; i++) {
    const kind = i === cfg.rooms - 1 ? "elite" : kinds[Math.floor(r() * (kinds.length - 1))]; // 마지막 방은 항상 정예, 나머지는 elite 제외
    const k = (cfg.roomKinds as Record<string, { count: number[]; mix: string[]; eliteMul?: number }>)[kind];
    const n = k.count[0] + Math.floor(r() * (k.count[1] - k.count[0] + 1));
    const list: string[] = [];
    for (let j = 0; j < n; j++) {
      const ai = k.mix[Math.floor(r() * k.mix.length)];
      const cand = theme.pool.filter((id) => (enemies as Record<string, Def>)[id].ai === ai);
      list.push(cand.length ? cand[Math.floor(r() * cand.length)] : theme.pool[0]);
    }
    rooms.push({ kind, enemies: list, elite: !!k.eliteMul });
  }
  return { seed, tier, theme: theme.id, themeName: theme.name, rooms, boss: theme.boss };
}

/** 단계에 따른 능력치. 1단계 = 원본의 대략 1.0배, 100단계에서 HP ×18.8 / 공격 ×10.9. */
export function scaleStats(base: { hp: number; atk: number; level: number; exp: number; gold: number[] }, tier: number, eliteMul = 1): Scaled {
  tier = clampTier(tier);
  const hm = (1 + cfg.hpPerTier * (tier - 1)) * eliteMul, am = (1 + cfg.atkPerTier * (tier - 1)) * (eliteMul > 1 ? 1.2 : 1);
  return {
    hp: Math.round(base.hp * hm), atk: Math.round(base.atk * am),
    level: Math.max(base.level, cfg.baseLevel + Math.floor(cfg.levelPerTier * tier)),
    exp: Math.round(base.exp * cfg.expMul * (1 + 0.08 * (tier - 1)) * (eliteMul > 1 ? 1.5 : 1)),
    gold: [Math.round(base.gold[0] * cfg.goldMul * (1 + 0.08 * (tier - 1))), Math.round(base.gold[1] * cfg.goldMul * (1 + 0.08 * (tier - 1)))],
  };
}

export interface RiftReward { gold: number; exp: number; book: number }
/** 클리어 보상: 단계에 비례, 빨리 깰수록 최대 +50%, 죽을 때마다 −15%(최소 40%). */
export function riftReward(tier: number, timeSec: number, deaths: number): RiftReward {
  tier = clampTier(tier);
  const rw = cfg.reward;
  const speed = 1 + 0.5 * Math.max(0, Math.min(1, 1 - timeSec / (rw.timeParSec * 2)));
  const pen = Math.max(0.4, 1 - rw.deathPenalty * deaths);
  return { gold: Math.round(rw.goldPerTier * tier * speed * pen), exp: Math.round(rw.expPerTier * tier * speed * pen), book: tier % rw.bookEvery === 0 ? 1 : 0 };
}

export function recordClear(rec: RiftRecord, tier: number, timeSec: number): RiftRecord {
  tier = clampTier(tier);
  const prev = rec.bestTime[tier];
  return {
    best: Math.max(rec.best, tier), unlocked: Math.min(cfg.maxTier, Math.max(rec.unlocked, tier + 1)), clears: rec.clears + 1,
    bestTime: { ...rec.bestTime, [tier]: prev === undefined ? Math.round(timeSec) : Math.min(prev, Math.round(timeSec)) },
  };
}

export function sanitizeRecord(x: unknown): RiftRecord {
  const o = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  const bestTime: Record<string, number> = {};
  if (o.bestTime && typeof o.bestTime === "object") for (const [k, v] of Object.entries(o.bestTime as object)) {
    const t = Number(k); if (Number.isInteger(t) && t >= 1 && t <= cfg.maxTier && typeof v === "number" && v > 0 && v < 1e6) bestTime[String(t)] = Math.round(v);
  }
  const best = clampTier(num(o.best, 0)) * (num(o.best, 0) >= 1 ? 1 : 0);
  return { best, unlocked: clampTier(Math.max(num(o.unlocked, 1), best + 1)), bestTime, clears: Math.max(0, Math.floor(num(o.clears, 0))) };
}
export function parseRecord(raw: string | null): RiftRecord { try { return sanitizeRecord(raw ? JSON.parse(raw) : null); } catch { return emptyRecord(); } }
