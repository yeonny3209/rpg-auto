// 몬스터 도감 (렌더링 무관). 처치 수(titles.kills)만 읽는다 — 저장 형식은 바뀌지 않는다.
// 1단계: 이름·레벨 공개 / 2단계: 능력치·보상 공개 / 3단계: 그 몬스터에게 주는 피해 +5%
import raw from "../../data/codex.json";
import enemies from "../../data/enemies.json";
import regionsRaw from "../../data/regions.json";

export interface CodexEntry { dropChance: number; id: string; name: string; boss: boolean; level: number; hp: number; atk: number; def: number; exp: number; gold: [number, number] }
const E = enemies as unknown as Record<string, { name: string; ai: string; level: number; hp: number; atk: number; def: number; exp: number; gold: [number, number]; dropChance: number }>;
export const CODEX: CodexEntry[] = Object.entries(E).map(([id, d]) => ({ id, name: d.name, boss: d.ai === "boss", level: d.level, hp: d.hp, atk: d.atk, def: d.def, exp: d.exp, gold: d.gold, dropChance: d.dropChance }));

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

/** 지역별로 묶은 도감 (어느 지역에도 없는 적은 마지막 "그 밖"에 모은다) */
export function codexGroups(): { name: string; entries: CodexEntry[] }[] {
  const regions = (regionsRaw as unknown as { regions: { name: string; enemies: string[] }[] }).regions;
  const used = new Set<string>(), out: { name: string; entries: CodexEntry[] }[] = [];
  for (const r of regions) {
    const entries = r.enemies.filter((id) => !used.has(id)).map((id) => CODEX.find((c) => c.id === id)).filter((c): c is CodexEntry => !!c);
    entries.forEach((c) => used.add(c.id));
    if (entries.length) out.push({ name: r.name, entries });
  }
  const rest = CODEX.filter((c) => !used.has(c.id));
  if (rest.length) out.push({ name: "보스·그 밖", entries: rest });
  return out;
}

/** 지역의 몬스터를 모두 3단계까지 채웠는지 (그 밖 묶음은 제외) */
export function regionComplete(g: { entries: CodexEntry[] }, kills: Record<string, number>): boolean {
  return g.entries.length > 0 && g.entries.every((c) => codexTier(c.boss, kills[c.id] ?? 0) >= 3);
}
/** 지역 도감을 완성할 때마다 영구 보너스 (칭호 효과와 별개로 더해진다) */
export function codexRegionBonus(kills: Record<string, number>): { goldPct: number; expPct: number; regions: number; total: number } {
  const groups = codexGroups().filter((g) => g.name !== "보스·그 밖");
  const n = groups.filter((g) => regionComplete(g, kills)).length;
  return { goldPct: n * raw.regionBonus.goldPct, expPct: n * raw.regionBonus.expPct, regions: n, total: groups.length };
}
