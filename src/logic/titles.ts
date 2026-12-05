// 칭호 (렌더링 무관). 조건은 data/titles.json. 처치·지역 방문·보물 줍기를 세고, 조건을 채우면 해금된다.
import raw from "../../data/titles.json";
import { codexProgress } from "./codex";

export type TitleCond =
  | { type: "quest"; target: string }
  | { type: "kill"; target: string; count: number }
  | { type: "region"; target: string }
  | { type: "treasure"; count: number }
  | { type: "rift"; tier: number }
  | { type: "riftTheme"; target: string }
  | { type: "floodKill"; count: number }
  | { type: "titles"; count: number }
  | { type: "codexSeen"; count: number }
  | { type: "codexDone"; count: number };
export type PerkKey = "goldPct" | "expPct" | "maxHpPct" | "movePct";
export type TitlePerk = Partial<Record<PerkKey, number>>;
export interface TitleDef { id: string; name: string; desc: string; cond: TitleCond; perk?: TitlePerk }
export const TITLES = raw.titles as TitleDef[];
export interface TitleState { kills: Record<string, number>; regions: string[]; treasures: number; unlocked: string[]; active: string | null; riftBest: number; riftThemes: string[]; floodKills: number }

export const emptyTitles = (): TitleState => ({ kills: {}, regions: [], treasures: 0, unlocked: [], active: null, riftBest: 0, riftThemes: [], floodKills: 0 });
export const titleDef = (id: string) => TITLES.find((t) => t.id === id);

export const recordKill = (s: TitleState, enemyId: string): TitleState => ({ ...s, kills: { ...s.kills, [enemyId]: (s.kills[enemyId] ?? 0) + 1 } });
export const recordRegion = (s: TitleState, regionId: string): TitleState => (s.regions.includes(regionId) ? s : { ...s, regions: [...s.regions, regionId] });
export const recordTreasure = (s: TitleState, n = 1): TitleState => ({ ...s, treasures: s.treasures + n });

/** 밀물 때 해안 지역에서 잡은 수 */
export const recordFloodKill = (s: TitleState): TitleState => ({ ...s, floodKills: s.floodKills + 1 });

/** 균열 클리어 기록: 일반 균열의 최고 단계와 클리어한 테마 */
export const recordRift = (s: TitleState, tier: number, theme: string): TitleState => ({ ...s, riftBest: Math.max(s.riftBest, tier), riftThemes: s.riftThemes.includes(theme) ? s.riftThemes : [...s.riftThemes, theme] });

/** [현재, 목표] — 조건 하나짜리라 진행도는 숫자 하나로 충분하다 */
export function progressOf(t: TitleDef, s: TitleState, done: string[]): [number, number] {
  const c = t.cond;
  if (c.type === "quest") return [done.includes(c.target) ? 1 : 0, 1];
  if (c.type === "region") return [s.regions.includes(c.target) ? 1 : 0, 1];
  if (c.type === "kill") return [Math.min(s.kills[c.target] ?? 0, c.count), c.count];
  if (c.type === "rift") return [Math.min(s.riftBest, c.tier), c.tier];
  if (c.type === "floodKill") return [Math.min(s.floodKills, c.count), c.count];
  if (c.type === "codexSeen") return [Math.min(codexProgress(s.kills).seen, c.count), c.count];
  if (c.type === "codexDone") return [Math.min(codexProgress(s.kills).done, c.count), c.count];
  if (c.type === "titles") return [Math.min(s.unlocked.length, c.count), c.count];
  if (c.type === "riftTheme") return [s.riftThemes.includes(c.target) ? 1 : 0, 1];
  return [Math.min(s.treasures, c.count), c.count];
}
export const satisfied = (t: TitleDef, s: TitleState, done: string[]) => { const [a, b] = progressOf(t, s, done); return a >= b; };

/** 새로 해금된 칭호를 반영한다. 한 번 얻은 칭호는 조건이 바뀌어도 유지된다. */
export function evaluate(s: TitleState, done: string[]): { state: TitleState; fresh: string[] } {
  // 칭호 수집 칭호는 방금 얻은 칭호까지 센다 → 더 늘지 않을 때까지 반복
  let cur = s; const fresh: string[] = [];
  for (let i = 0; i < 4; i++) {
    const add = TITLES.filter((t) => !cur.unlocked.includes(t.id) && satisfied(t, cur, done)).map((t) => t.id);
    if (!add.length) break;
    cur = { ...cur, unlocked: [...cur.unlocked, ...add] }; fresh.push(...add);
  }
  return { state: cur, fresh };
}
export function setActive(s: TitleState, id: string | null): TitleState {
  if (id !== null && !s.unlocked.includes(id)) return s;
  return { ...s, active: id };
}
/** 저장 데이터 정리: 이상한 값은 버리고, 없어진 칭호 id는 제거 */
export function sanitizeTitles(v: any): TitleState {
  const e = emptyTitles();
  if (!v || typeof v !== "object") return e;
  const kills: Record<string, number> = {};
  if (v.kills && typeof v.kills === "object") for (const [k, n] of Object.entries(v.kills)) if (typeof n === "number" && Number.isFinite(n) && n > 0) kills[k] = Math.floor(n);
  const regions = Array.isArray(v.regions) ? [...new Set(v.regions.filter((r: any) => typeof r === "string"))] as string[] : [];
  const unlocked = Array.isArray(v.unlocked) ? [...new Set(v.unlocked.filter((id: any) => typeof id === "string" && titleDef(id)))] as string[] : [];
  const active = typeof v.active === "string" && unlocked.includes(v.active) ? v.active : null;
  const riftThemes = Array.isArray(v.riftThemes) ? [...new Set(v.riftThemes.filter((r: any) => typeof r === "string"))] as string[] : [];
  const riftBest = typeof v.riftBest === "number" && Number.isFinite(v.riftBest) && v.riftBest > 0 ? Math.min(100, Math.floor(v.riftBest)) : 0;
  const floodKills = typeof v.floodKills === "number" && Number.isFinite(v.floodKills) && v.floodKills > 0 ? Math.floor(v.floodKills) : 0;
  return { kills, regions, riftBest, floodKills, riftThemes, treasures: typeof v.treasures === "number" && Number.isFinite(v.treasures) && v.treasures > 0 ? Math.floor(v.treasures) : 0, unlocked, active };
}
export const displayName = (s: TitleState) => (s.active ? titleDef(s.active)?.name ?? null : null);
/** 협동 접속자에게 보내는 번호(-1 = 없음). 데이터 순서가 곧 번호라 칭호를 중간에 끼워 넣지 말고 뒤에 추가한다. */
export const titleIndex = (id: string | null) => (id ? TITLES.findIndex((t) => t.id === id) : -1);
export const titleAtIndex = (i: number) => (Number.isInteger(i) && i >= 0 ? TITLES[i] : undefined);

/** 장착한 칭호의 작은 효과(%). 칭호 하나만 낄 수 있으니 고르는 맛만 주는 수준(2~4%). */
export const NO_PERK = { goldPct: 0, expPct: 0, maxHpPct: 0, movePct: 0 };
export function activePerk(s: TitleState): Record<PerkKey, number> {
  const t = s.active && s.unlocked.includes(s.active) ? titleDef(s.active) : undefined;
  return { ...NO_PERK, ...(t?.perk ?? {}) };
}
const PERK_NAME: Record<PerkKey, string> = { goldPct: "골드", expPct: "경험치", maxHpPct: "최대 HP", movePct: "이동 속도" };
export const perkText = (p?: TitlePerk): string => Object.entries(p ?? {}).map(([k, v]) => `${PERK_NAME[k as PerkKey]} +${v}%`).join(" · ");
