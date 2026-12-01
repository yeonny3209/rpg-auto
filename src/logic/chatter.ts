// 마을 주민 혼잣말: 플레이어가 가까이 오면 가끔 한마디 한다. 렌더링과 무관한 순수 함수.
export interface ChatterCfg { radius: number; cooldown: number; lines: Record<string, string[]> }
export interface ChatterState { cd: number; last: number }

export const startChatter = (initialCd = 0): ChatterState => ({ cd: initialCd, last: -1 });

/** dt초 진행하고, 가까이 있고 쿨다운이 끝났으면 방금 한 말과 다른 대사를 골라 돌려준다. 못 하면 line=null */
export function stepChatter(s: ChatterState, cfg: ChatterCfg, id: string, dist: number, dt: number, rng: () => number = Math.random): { state: ChatterState; line: string | null } {
  const cd = Math.max(0, s.cd - dt);
  const lines = cfg.lines[id] ?? [];
  if (cd > 0 || dist > cfg.radius || lines.length === 0) return { state: { ...s, cd }, line: null };
  let i = Math.floor(rng() * lines.length);
  if (lines.length > 1 && i === s.last) i = (i + 1) % lines.length;
  return { state: { cd: cfg.cooldown, last: i }, line: lines[i] };
}
