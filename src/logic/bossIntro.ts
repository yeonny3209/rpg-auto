import data from "../../data/bossIntro.json";

export interface BossIntro { title: string; sub: string }
const TABLE = data as Record<string, BossIntro>;

/** 보스 이름에 맞는 소개 문구. 표에 없으면 이름만 */
export const bossIntro = (name: string): BossIntro => TABLE[name] ?? { title: name, sub: "" };

/**
 * 전투 중인 보스 이름 목록을 받아 이번 프레임에 새로 연출할 보스를 고른다.
 * 전투가 끝났다가(후퇴·사망) 다시 시작하면 또 연출한다. 한 프레임에 한 마리만.
 */
export function nextIntro(prev: ReadonlySet<string>, active: readonly string[]): { fire: string | null; seen: Set<string> } {
  const seen = new Set(active);
  const fire = active.find((n) => !prev.has(n)) ?? null;
  return { fire, seen };
}
