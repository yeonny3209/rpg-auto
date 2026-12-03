// 무기 희귀도에 따라 궤적 색을 무기 색 쪽으로 섞는다(희귀도 0 일반은 그대로, 4 전설은 절반 이상).
const MIX = [0, 0.15, 0.3, 0.45, 0.6];

const parse = (h: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{6})$/i.exec(h);
  if (!m) return [255, 255, 255];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const hex = (c: number[]) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");

export function tintTrail(base: string, weaponColor: string, tier: number): string {
  const t = MIX[Math.max(0, Math.min(MIX.length - 1, Math.floor(tier) || 0))];
  if (t === 0) return base;
  const a = parse(base), b = parse(weaponColor);
  return hex(a.map((v, i) => v + (b[i] - v) * t));
}
