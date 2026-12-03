// PvP 전적: 이번 접속 동안의 처치·쓰러짐·연속 처치를 센다(저장하지 않음 — 서버가 중계만 하므로 표시용).
export interface PvpRecord { kills: number; deaths: number; streak: number; best: number; last: string }

export const newPvpRecord = (): PvpRecord => ({ kills: 0, deaths: 0, streak: 0, best: 0, last: "" });

/** 내가 상대를 쓰러뜨림. 연속 처치 안내문(2연속부터)을 함께 돌려준다 */
export function recordKill(r: PvpRecord, victim: string): { rec: PvpRecord; note: string } {
  const streak = r.streak + 1;
  const rec = { kills: r.kills + 1, deaths: r.deaths, streak, best: Math.max(r.best, streak), last: victim };
  const note = streak >= 2 ? `${streak}연속 처치!` : "";
  return { rec, note };
}

/** 내가 쓰러짐: 연속 처치가 끊긴다 */
export function recordDeath(r: PvpRecord, killer: string): PvpRecord {
  return { ...r, deaths: r.deaths + 1, streak: 0, last: killer };
}

export const kdText = (r: PvpRecord): string =>
  r.kills + r.deaths === 0 ? "전적 없음" : `${r.kills}승 ${r.deaths}패 (최고 ${r.best}연속)`;
