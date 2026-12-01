// 전문화 스킬 연출 구분: 스킬 id별 추가 이펙트 설정(색은 specs.json의 color를 쓴다). 렌더링과 무관한 데이터 조회.
export interface SpecFx {
  /** 시전 순간 추가 링 수와 크기 배율 */
  rings: number; ringScale: number;
  /** 시전 순간 추가 파티클 수 */
  burst: number;
  /** 버프 지속 중 오라: 초당 입자 수, 상승 속도 */
  auraRate: number; auraUp: number;
  /** 화면 흔들림 가산 */
  shake: number;
}
const NONE: SpecFx = { rings: 0, ringScale: 1, burst: 0, auraRate: 0, auraUp: 0, shake: 0 };
export const SPEC_FX: Record<string, SpecFx> = {
  gd_rush: { ...NONE, burst: 22, shake: 0.4 },
  gd_oath: { ...NONE, rings: 2, ringScale: 1.6, burst: 30, auraRate: 3, auraUp: 1.2 },
  bs_wrath: { ...NONE, rings: 1, ringScale: 1.4, burst: 40, shake: 0.7 },
  bs_frenzy: { ...NONE, burst: 40, auraRate: 9, auraUp: 3.5, shake: 0.3 },
  sn_snipe: { ...NONE, burst: 26, shake: 0.5 },
  sh_ambush: { ...NONE, burst: 34, shake: 0.2 },
  sh_storm: { ...NONE, rings: 2, ringScale: 1.2, burst: 28, shake: 0.3 },
  py_wave: { ...NONE, rings: 2, ringScale: 1.5, burst: 44, shake: 0.6 },
  py_fan: { ...NONE, burst: 36, shake: 0.35 },
  cr_lance: { ...NONE, rings: 1, ringScale: 0.5, burst: 30, shake: 0.4 },
  cr_frost: { ...NONE, rings: 3, ringScale: 1.3, burst: 36, shake: 0.35 },
  sn_aim: { ...NONE, rings: 1, ringScale: 0.6, auraRate: 2, auraUp: 0.5 },
};
export const specFx = (id: string): SpecFx => SPEC_FX[id] ?? NONE;
