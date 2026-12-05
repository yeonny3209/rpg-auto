// 몬스터 도감 (렌더링 무관). 처치 수(titles.kills)만 읽는다 — 저장 형식은 바뀌지 않는다.
// 1단계: 이름·레벨 공개 / 2단계: 능력치·보상 공개 / 3단계: 그 몬스터에게 주는 피해 +5%
import raw from "../../data/codex.json";
import enemies from "../../data/enemies.json";

export interface CodexEntry { id: string; name: string; boss: boolean; level: number; hp: number; atk: number; def: number; exp: number; gold: [number, number] }
const E = enemies as unknown as Record<string, { name: string; ai: string; level: number; hp: number; atk: number; def: number; exp: number; gold: [number, number] }>;
export const CODEX: CodexEntry[] = Object.entries(E).map(([id, d]) => ({ id, name: d.name, boss: d.ai === "boss", level: d.level, hp: d.hp, atk: d.atk, def: d.def, exp: d.exp, gold: d.gold }));

const tiersOf = (boss: boolean) => (boss ? raw.tiers.boss : raw.tiers.normal);

/** 처치 수 → 도감 단계(0~3) */
export function codexTier(boss: boolean, kills: number): 0 | 1 | 2 | 3 {
  const t = tiersOf(boss);
  return (t.filter((n) => kills >= n).length) as 0 | 1 | 2 | 3;
}
/** 다음 단계까지 필요한 처치 수(끝이면 null) */
export function nextTierAt(boss: boolean, kills: number): number | null {
  return tiersOf(boss).find((n) => kills < n) ?? null;
}
/** 그 몬스터에게 주는 피해 배율 (3단계에서 +5%) */
export function codexDamageMul(enemyId: string, kills: Record<string, number>): number {
  const d = E[enemyId];
  if (!d) return 1;
  const boss = d.ai === "boss";
  return codexTier(boss, kills[enemyId] ?? 0) >= 3 ? 1 + (boss ? raw.bonus.boss : raw.bonus.normal) : 1;
}
/** [발견한 수, 전체, 완성한 수] */
export function codexProgress(kills: Record<string, number>): { seen: number; total: number; done: number } {
  let seen = 0, done = 0;
  for (const c of CODEX) { const t = codexTier(c.boss, kills[c.id] ?? 0); if (t >= 1) seen++; if (t >= 3) done++; }
  return { seen, total: CODEX.length, done };
}
