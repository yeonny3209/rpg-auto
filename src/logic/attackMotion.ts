// 공격 모션: 직업별 3타 콤보·강공격·스킬의 준비→타격→여운 포즈를 키프레임으로 다루는 순수 로직(렌더링 무관).
// 포즈는 숫자 채널 묶음(Pose)이고, 키프레임 사이를 이징으로 보간한다. 값은 data/attackMotion.json.
import raw from "../../data/attackMotion.json";

/** 몸 기준 좌표: x=무기 든 쪽(+), y=위, z=앞. 각도는 라디안. */
export const POSE_KEYS = ["sx", "sy", "sz", "rx", "ry", "rz", "two", "yaw", "lean", "lx", "lz", "legA", "legB", "rise"] as const;
export type PoseKey = (typeof POSE_KEYS)[number];
export type Pose = Record<PoseKey, number>;

/** 서 있을 때의 포즈. sx~sz=무기 손 위치, rx~rz=무기 회전, two=반대 손도 무기를 쥠(0~1), yaw/lean=몸통 비틀기·숙이기,
 * lx/lz=반대 팔 각도, legA/legB=다리 앞뒤 벌림, rise=몸이 뜬 높이 */
export const IDLE_POSE: Pose = { sx: 0.45, sy: 1.0, sz: 0.1, rx: 0, ry: 0.3, rz: 0, two: 0, yaw: 0, lean: 0, lx: 0, lz: 0.06, legA: 0, legB: 0, rise: 0 };

export type Ease = "lin" | "in" | "in3" | "out" | "out3" | "io" | "back";
const EASE: Record<Ease, (t: number) => number> = {
  lin: (t) => t,
  in: (t) => t * t,
  in3: (t) => t * t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  out3: (t) => 1 - (1 - t) ** 3,
  io: (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)),
  back: (t) => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; }, // 살짝 넘쳤다 돌아오는 여운
};
export const easeFn = (e: Ease, t: number) => EASE[e](Math.max(0, Math.min(1, t)));

export interface HitDef { at: number; mul: number } // at: 타격 구간(strike) 안의 위치 0~1, mul: 피해 몫
export interface MotionDef {
  windup: number; strike: number; recover: number;
  hits: HitDef[];
  keys: [number, Ease, Partial<Pose>][];
  /** 이 비율 이후(마지막 타격 뒤)엔 다음 입력으로 끊을 수 있다 */
  cancel: number;
  lunge?: number; dmg?: number; poise?: number; hitstop?: number; shake?: number; push?: number; roll?: number; fov?: number; slow?: number;
  trail?: [number, number]; finisher?: boolean; dash?: boolean; beam?: boolean; hold?: boolean;
}
export interface ClassMotion {
  combo: string[]; heavy: string; window: number; stamina: number[]; span: [number, number]; grip2: number; charge: Partial<Pose>;
}
interface Raw { blendIn: number; bufferWindow: number; motions: Record<string, MotionDef>; classes: Record<string, ClassMotion>; skills: Record<string, string> }
const DATA = raw as unknown as Raw;
export const BLEND_IN = DATA.blendIn;
export const BUFFER_WINDOW = DATA.bufferWindow;
export const MOTION_DEFS = DATA.motions;
export const CLASS_MOTION = DATA.classes;
export const SKILL_MOTION = DATA.skills;

export interface Motion {
  id: string; def: MotionDef; total: number;
  /** 타격 시각(초) */
  hitAt: number[];
  keys: { t: number; ease: Ease; pose: Pose }[];
}

const TAU = Math.PI * 2;
export const emptyPose = (): Pose => ({ ...IDLE_POSE });
export const lerpPose = (a: Pose, b: Pose, k: number, out: Pose = emptyPose()): Pose => {
  for (const key of POSE_KEYS) out[key] = a[key] + (b[key] - a[key]) * k;
  return out;
};
export const fullPose = (p: Partial<Pose>, base: Pose = IDLE_POSE): Pose => ({ ...base, ...p });

const cache = new Map<string, Motion>();
/** 정의를 시간순 키프레임(모든 채널이 채워진)으로 풀어 둔다. 앞 키의 값을 이어받고, 끝에는 서 있는 포즈가 자동으로 붙는다. */
export function compileMotion(id: string): Motion {
  const hit = cache.get(id);
  if (hit) return hit;
  const def = MOTION_DEFS[id];
  if (!def) throw new Error(`알 수 없는 모션: ${id}`);
  const total = def.windup + def.strike + def.recover;
  const keys: Motion["keys"] = [];
  let prev: Pose = { ...IDLE_POSE };
  for (const [t, ease, p] of def.keys) {
    const pose = fullPose(p, prev);
    keys.push({ t, ease, pose });
    prev = pose;
  }
  const last = keys[keys.length - 1];
  if (!last || last.t < total - 1e-6) {
    // 마지막 키가 한 바퀴 이상 돌았다면 같은 방향으로 돌아 끝낸다(되감기 방지)
    const end = { ...IDLE_POSE, yaw: Math.round(prev.yaw / TAU) * TAU };
    keys.push({ t: total, ease: "out", pose: end });
  }
  const m: Motion = { id, def, total, hitAt: def.hits.map((h) => def.windup + def.strike * h.at), keys };
  cache.set(id, m);
  return m;
}

const wrapYaw = (y: number) => y - TAU * Math.round(y / TAU);
/** 모션 시작 후 t초의 포즈. 시작은 서 있는 포즈에서 출발한다(이어 치기는 호출 측에서 BLEND_IN만큼 섞는다). */
export function samplePose(m: Motion, t: number, out: Pose = emptyPose()): Pose {
  const keys = m.keys;
  let p0: Pose = IDLE_POSE, t0 = 0;
  for (const k of keys) {
    if (t <= k.t) {
      const f = k.t > t0 ? (t - t0) / (k.t - t0) : 1;
      lerpPose(p0, k.pose, easeFn(k.ease, f), out);
      out.yaw = wrapYaw(out.yaw);
      return out;
    }
    p0 = k.pose; t0 = k.t;
  }
  Object.assign(out, IDLE_POSE);
  return out;
}

/** 직전 타격 이후 얼마 안에 누르면 콤보가 이어진다. 다음에 낼 단계(0부터) */
export function nextComboStep(prev: number, sinceEnd: number, window: number, steps = 3): number {
  if (prev < 0 || sinceEnd > window) return 0;
  return (prev + 1) % steps;
}

/** 모션 시각 t에 다음 입력으로 끊을 수 있는가(모든 타격이 끝난 뒤 + cancel 비율 이후) */
export function canCancel(m: Motion, t: number): boolean {
  const lastHit = m.hitAt.length ? m.hitAt[m.hitAt.length - 1] : 0;
  return t >= Math.max(lastHit, m.total * m.def.cancel);
}

/** 돌진 거리 누적 비율(0~1): 타격 구간 동안 앞으로 쏠리듯 나아간다 */
export function lungeFrac(m: Motion, t: number): number {
  const a = m.def.windup * 0.6, b = m.def.windup + m.def.strike;
  if (t <= a) return 0;
  if (t >= b) return 1;
  return easeFn("out", (t - a) / (b - a));
}

export function motionForSkill(skillId: string): Motion | null {
  const id = SKILL_MOTION[skillId];
  return id ? compileMotion(id) : null;
}
export function comboMotion(cls: string | null, step: number): Motion {
  const c = CLASS_MOTION[cls ?? "vanguard"] ?? CLASS_MOTION.vanguard;
  return compileMotion(c.combo[step % c.combo.length]);
}
export function heavyMotion(cls: string | null): Motion {
  return compileMotion((CLASS_MOTION[cls ?? "vanguard"] ?? CLASS_MOTION.vanguard).heavy);
}
export const classMotion = (cls: string | null): ClassMotion => CLASS_MOTION[cls ?? "vanguard"] ?? CLASS_MOTION.vanguard;
/** 강공격 준비(차지) 자세: 차지 비율 k(0~1)만큼 서 있는 포즈에서 차지 포즈로 */
export function chargePose(cls: string | null, k: number, out: Pose = emptyPose()): Pose {
  return lerpPose(IDLE_POSE, fullPose(classMotion(cls).charge), Math.max(0, Math.min(1, k)), out);
}
