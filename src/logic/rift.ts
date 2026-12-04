// 재의 균열: 시드로 방 5개 + 보스를 만들고, 단계(1~100)에 따라 적이 강해진다. 수치는 data/rift.json.
import cfg from "../../data/rift.json";
import enemies from "../../data/enemies.json";

export const RIFT = cfg;
export interface RiftRoom { kind: string; enemies: string[]; elite: boolean }
export interface RiftPlan { seed: number; tier: number; theme: string; themeName: string; rooms: RiftRoom[]; boss: string }
export interface Scaled { hp: number; atk: number; level: number; exp: number; gold: [number, number] }
export interface RiftRecord { best: number; unlocked: number; bestTime: Record<string, number>; clears: number; weekly: number }

export const emptyRecord = (): RiftRecord => ({ best: 0, unlocked: 1, bestTime: {}, clears: 0, weekly: -1 });
export interface Heat { id: string; name: string; desc: string; hpMul: number; atkMul: number; countMul: number; reward: number; timeLimit?: number }
export const HEATS = cfg.heats as Heat[];
export const heatOf = (ids: string[]): Heat[] => ids.map((id) => HEATS.find((h) => h.id === id)).filter((h): h is Heat => !!h);
/** 열기 조합의 배율: 곱셈 효과 + 보상은 합산, 제한 시간은 가장 짧은 값 */
export function heatMods(ids: string[]) {
  const hs = heatOf([...new Set(ids)]);
  return { hpMul: hs.reduce((a, h) => a * h.hpMul, 1), atkMul: hs.reduce((a, h) => a * h.atkMul, 1), countMul: hs.reduce((a, h) => a * h.countMul, 1), reward: hs.reduce((a, h) => a + h.reward, 0), timeLimit: hs.reduce((a, h) => (h.timeLimit ? Math.min(a, h.timeLimit) : a), Infinity) };
}
export const clampTier = (t: number) => Math.max(1, Math.min(cfg.maxTier, Math.floor(Number.isFinite(t) ? t : 1)));

function rngOf(seed: number) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

type Def = { ai: string };
export function generateRift(seed: number, tier: number, heats: string[] = []): RiftPlan {
  tier = clampTier(tier);
  const cm = heatMods(heats).countMul;
  const r = rngOf(seed * 31 + tier);
  // 1~10단계는 초원, 이후 숲·사막·성채·심연·해안이 섞인다 (단계가 높을수록 센 테마 확률↑)
  const maxTheme = tier < 10 ? 0 : tier < 25 ? 1 : tier < 40 ? 2 : tier < 55 ? 3 : tier < 70 ? 4 : 5;
  const theme = cfg.themes[Math.floor(r() * (maxTheme + 1))];
  const kinds = Object.keys(cfg.roomKinds);
  const rooms: RiftRoom[] = [];
  for (let i = 0; i < cfg.rooms; i++) {
    const kind = i === cfg.rooms - 1 ? "elite" : kinds[Math.floor(r() * (kinds.length - 1))]; // 마지막 방은 항상 정예, 나머지는 elite 제외
    const k = (cfg.roomKinds as Record<string, { count: number[]; mix: string[]; eliteMul?: number }>)[kind];
    const n = Math.round((k.count[0] + Math.floor(r() * (k.count[1] - k.count[0] + 1))) * (k.eliteMul ? 1 : cm)); // 정예방은 수를 늘리지 않는다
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
export function scaleStats(base: { hp: number; atk: number; level: number; exp: number; gold: number[] }, tier: number, eliteMul = 1, heats: string[] = []): Scaled {
  const hm0 = heatMods(heats);
  tier = clampTier(tier);
  const hm = (1 + cfg.hpPerTier * (tier - 1)) * eliteMul * hm0.hpMul, am = (1 + cfg.atkPerTier * (tier - 1)) * (eliteMul > 1 ? 1.2 : 1) * hm0.atkMul;
  return {
    hp: Math.round(base.hp * hm), atk: Math.round(base.atk * am),
    level: Math.max(base.level, cfg.baseLevel + Math.floor(cfg.levelPerTier * tier)),
    exp: Math.round(base.exp * cfg.expMul * (1 + 0.08 * (tier - 1)) * (eliteMul > 1 ? 1.5 : 1)),
    gold: [Math.round(base.gold[0] * cfg.goldMul * (1 + 0.08 * (tier - 1))), Math.round(base.gold[1] * cfg.goldMul * (1 + 0.08 * (tier - 1)))],
  };
}

export interface RiftReward { gold: number; exp: number; book: number }
/** 클리어 보상: 단계에 비례, 빨리 깰수록 최대 +50%, 죽을 때마다 −15%(최소 40%). */
export function riftReward(tier: number, timeSec: number, deaths: number, heats: string[] = []): RiftReward {
  tier = clampTier(tier);
  const rw = cfg.reward;
  const speed = 1 + 0.5 * Math.max(0, Math.min(1, 1 - timeSec / (rw.timeParSec * 2)));
  const pen = Math.max(0.4, 1 - rw.deathPenalty * deaths) * (1 + heatMods(heats).reward);
  return { gold: Math.round(rw.goldPerTier * tier * speed * pen), exp: Math.round(rw.expPerTier * tier * speed * pen), book: tier % rw.bookEvery === 0 ? 1 : 0 };
}

/** 테마 전용 재료 보상(조수 균열 = 소금 결정·심해 진주). 단계에 비례, 죽거나 열기를 켜도 줄지 않는다. 일반 균열의 개수이고 주간은 ×2 */
export function riftLoot(theme: string, tier: number, mul = 1): Record<string, number> {
  const t = cfg.themes.find((x) => x.id === theme) as { loot?: { id: string; base: number; perTier: number }[] } | undefined;
  const out: Record<string, number> = {};
  for (const l of t?.loot ?? []) { const n = Math.floor((l.base + l.perTier * clampTier(tier)) * mul); if (n > 0) out[l.id] = n; }
  return out;
}

export function recordClear(rec: RiftRecord, tier: number, timeSec: number): RiftRecord {
  tier = clampTier(tier);
  const prev = rec.bestTime[tier];
  return {
    weekly: rec.weekly, best: Math.max(rec.best, tier), unlocked: Math.min(cfg.maxTier, Math.max(rec.unlocked, tier + 1)), clears: rec.clears + 1,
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
  return { best, unlocked: clampTier(Math.max(num(o.unlocked, 1), best + 1)), bestTime, clears: Math.max(0, Math.floor(num(o.clears, 0))), weekly: Math.floor(num(o.weekly, -1)) };
}
export function parseRecord(raw: string | null): RiftRecord { try { return sanitizeRecord(raw ? JSON.parse(raw) : null); } catch { return emptyRecord(); } }

// ---- 주간 균열(M6-3): 주마다 모두에게 같은 방·같은 열기. 한 주에 한 번 클리어하면 큰 보상 ----
export const WEEK_MS = 7 * 24 * 3600 * 1000;
/** 월요일 00:00 KST에 바뀌는 주 번호. (1970-01-01은 목요일이라 월요일 기준으로 4일 당긴다) */
export const weekId = (ms: number) => Math.floor((ms + 9 * 3600 * 1000 - 4 * 24 * 3600 * 1000) / WEEK_MS);
export function weeklyPlan(week: number) {
  const r = rngOf(week * 7919 + 13);
  const tier = 6 + Math.floor(r() * 25); // 6~30단계
  const pool = HEATS.map((h) => h.id), heats: string[] = [];
  while (heats.length < 2) { const id = pool[Math.floor(r() * pool.length)]; if (!heats.includes(id)) heats.push(id); }
  return { week, tier, heats, seed: week * 101 + 7 };
}
/** 주간 보상: 일반 보상의 2.5배 + 비급 2개 */
export function weeklyReward(tier: number, timeSec: number, heats: string[]): RiftReward {
  const b = riftReward(tier, timeSec, 0, heats);
  return { gold: Math.round(b.gold * 2.5), exp: Math.round(b.exp * 2.5), book: 2 };
}
