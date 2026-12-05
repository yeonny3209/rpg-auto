// 세이브 코드: 저장 데이터를 글자 하나로 내보내고(복사) 다시 불러온다. 기기를 바꾸거나 서버 저장이 날아갔을 때의 안전망.
import { deserialize } from "./save";

const PREFIX = "EMB1";
const fnv = (s: string): string => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, "0"); };
const toB64 = (s: string) => { const b = new TextEncoder().encode(s); let t = ""; for (const x of b) t += String.fromCharCode(x); return btoa(t).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const fromB64 = (s: string) => { const t = atob(s.replace(/-/g, "+").replace(/_/g, "/")); const b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return new TextDecoder().decode(b); };

/** 저장 JSON 문자열 → "EMB1.<본문>.<검사값>" */
export function encodeSave(raw: string): string { const body = toB64(raw); return `${PREFIX}.${body}.${fnv(body)}`; }

export type DecodeResult = { ok: true; raw: string; level: number } | { ok: false; error: string };

/** 코드 → 저장 JSON(저장 시각은 지금으로 갱신해 서버 저장보다 새것으로 취급). 이상하면 이유를 돌려준다. */
export function decodeSave(code: string, maxLevel = 40, invCap = 30, now = Date.now()): DecodeResult {
  const parts = code.trim().replace(/\s+/g, "").split(".");
  if (parts.length !== 3 || parts[0] !== PREFIX) return { ok: false, error: "세이브 코드 모양이 아니야 (EMB1로 시작해야 해)" };
  if (fnv(parts[1]) !== parts[2]) return { ok: false, error: "코드가 중간에 잘렸거나 바뀐 것 같아" };
  let raw: string;
  try { raw = fromB64(parts[1]); } catch { return { ok: false, error: "코드를 읽을 수 없어" }; }
  const d = deserialize(raw, maxLevel, invCap);
  if (!d) return { ok: false, error: "세이브 내용이 올바르지 않아" };
  return { ok: true, raw: JSON.stringify({ ...JSON.parse(raw), savedAt: now }), level: d.level };
}
