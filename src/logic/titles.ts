// 칭호 (렌더링 무관). 조건은 data/titles.json. 처치·지역 방문·보물 줍기를 세고, 조건을 채우면 해금된다.
import raw from "../../data/titles.json";

export type TitleCond =
  | { type: "quest"; target: string }
  | { type: "kill"; target: string; count: number }
  | { type: "region"; target: string }
  | { type: "treasure"; count: number };
export interface TitleDef { id: string; name: string; desc: string; cond: TitleCond }
export const TITLES = raw.titles as TitleDef[];
export interface TitleState { kills: Record<string, number>; regions: string[]; treasures: number; unlocked: string[]; active: string | null }

export const emptyTitles = (): TitleState => ({ kills: {}, regions: [], treasures: 0, unlocked: [], active: null });
export const titleDef = (id: string) => TITLES.find((t) => t.id === id);

export const recordKill = (s: TitleState, enemyId: string): TitleState => ({ ...s, kills: { ...s.kills, [enemyId]: (s.kills[enemyId] ?? 0) + 1 } });
export const recordRegion = (s: TitleState, regionId: string): TitleState => (s.regions.includes(regionId) ? s : { ...s, regions: [...s.regions, regionId] });
export const recordTreasure = (s: TitleState, n = 1): TitleState => ({ ...s, treasures: s.treasures + n });

/** [현재, 목표] — 조건 하나짜리라 진행도는 숫자 하나로 충분하다 */
export function progressOf(t: TitleDef, s: TitleState, done: string[]): [number, number] {
  const c = t.cond;
  if (c.type === "quest") return [done.includes(c.target) ? 1 : 0, 1];
  if (c.type === "region") return [s.regions.includes(c.target) ? 1 : 0, 1];
  if (c.type === "kill") return [Math.min(s.kills[c.target] ?? 0, c.count), c.count];
  return [Math.min(s.treasures, c.count), c.count];
}
export const satisfied = (t: TitleDef, s: TitleState, done: string[]) => { const [a, b] = progressOf(t, s, done); return a >= b; };

/** 새로 해금된 칭호를 반영한다. 한 번 얻은 칭호는 조건이 바뀌어도 유지된다. */
export function evaluate(s: TitleState, done: string[]): { state: TitleState; fresh: string[] } {
  const fresh = TITLES.filter((t) => !s.unlocked.includes(t.id) && satisfied(t, s, done)).map((t) => t.id);
  return fresh.length ? { state: { ...s, unlocked: [...s.unlocked, ...fresh] }, fresh } : { state: s, fresh };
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
  return { kills, regions, treasures: typeof v.treasures === "number" && Number.isFinite(v.treasures) && v.treasures > 0 ? Math.floor(v.treasures) : 0, unlocked, active };
}
export const displayName = (s: TitleState) => (s.active ? titleDef(s.active)?.name ?? null : null);
/** 협동 접속자에게 보내는 번호(-1 = 없음). 데이터 순서가 곧 번호라 칭호를 중간에 끼워 넣지 말고 뒤에 추가한다. */
export const titleIndex = (id: string | null) => (id ? TITLES.findIndex((t) => t.id === id) : -1);
export const titleAtIndex = (i: number) => (Number.isInteger(i) && i >= 0 ? TITLES[i] : undefined);
