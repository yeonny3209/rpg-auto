import data from "../../data/emotes.json";

export interface Emote { id: string; cmd: string; key: string; name: string }
export const EMOTES = data as Emote[];

/** 채팅 입력이 이모트 명령이면 이모트를 돌려준다("/인사", 앞뒤 공백 허용). 명령이 아니면 null */
export function emoteFromChat(text: string): Emote | null {
  const m = /^\/(\S+)\s*$/.exec(text.trim());
  return m ? EMOTES.find((e) => e.cmd === m[1]) ?? null : null;
}
export const emoteFromKey = (code: string): Emote | null => EMOTES.find((e) => e.key === code) ?? null;
export const emoteHelp = (): string => EMOTES.map((e) => `/${e.cmd}`).join(" ");
