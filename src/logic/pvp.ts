import cfg from "../../data/pvp.json";

export const PVP = cfg;

/** 공격자가 보낸 원피해(방어 무시 상태)를 맞은 사람 기준 PvP 피해로 바꾼다.
 *  방어력 감쇠 → PvP 배율 → 한 방 상한(최대 체력 비율). 최소 1. */
export function pvpDamage(raw: number, def: number, maxHp = 100, c = PVP): number {
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  const mitigated = raw * (100 / (100 + Math.max(0, def))) * c.dmgMul;
  const cap = Math.max(1, Math.floor(maxHp * c.perHitCap));
  return Math.max(1, Math.min(cap, Math.round(mitigated)));
}

/** 부채꼴 판정: (dx,dz)가 사거리 range+몸 반지름 안, 각도 arcDeg 안에 있는가. fwd는 단위벡터. 360도면 원형. */
export function inStrike(dx: number, dz: number, fx: number, fz: number, range: number, arcDeg: number, body = PVP.bodyRadius): boolean {
  const d = Math.hypot(dx, dz);
  if (d > range + body) return false;
  if (arcDeg >= 360 || d <= 0.3) return true;
  return (dx / d) * fx + (dz / d) * fz >= Math.cos((arcDeg / 2) * (Math.PI / 180));
}
