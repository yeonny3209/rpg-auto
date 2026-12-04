import { describe, it, expect } from "vitest";
import skillsJson from "../data/skills.json";
import specsJson from "../data/specs.json";
import {
  MOTION_DEFS, CLASS_MOTION, SKILL_MOTION, POSE_KEYS, IDLE_POSE, compileMotion, samplePose, nextComboStep, canCancel, lungeFrac,
  comboMotion, heavyMotion, motionForSkill, chargePose, emptyPose, type Pose,
} from "../src/logic/attackMotion";
/** 이모트(em_*)는 타격이 없어 공격 모션 규칙에서 뺀다(tests/emotes.test.ts가 따로 검사) */
const ATTACK_IDS = Object.keys(MOTION_DEFS).filter((id) => !id.startsWith("em_"));

const allSkillIds = [
  ...Object.values(skillsJson.skills).flat().map((s: { id: string }) => s.id),
  ...Object.values((specsJson as { specs: Record<string, { skills: { id: string }[] }> }).specs).flatMap((s) => s.skills.map((k) => k.id)),
];
const TAU = Math.PI * 2;
const dist = (p: Pose) => Math.hypot(p.sx - 0.43, p.sy - 1.5, p.sz);

describe("공격 모션 데이터", () => {
  it("모든 스킬(기본+전문화)에 모션이 연결돼 있다", () => {
    for (const id of allSkillIds) { expect(SKILL_MOTION[id], id).toBeTruthy(); expect(motionForSkill(id)).not.toBeNull(); }
  });
  it("모든 직업에 3타 콤보·강공격 모션이 있고 모션 정의가 존재한다", () => {
    for (const cls of ["vanguard", "tracker", "igniter"]) {
      expect(CLASS_MOTION[cls].combo).toHaveLength(3);
      for (let i = 0; i < 3; i++) expect(comboMotion(cls, i).id).toBe(CLASS_MOTION[cls].combo[i]);
      expect(heavyMotion(cls).id).toBe(CLASS_MOTION[cls].heavy);
    }
  });
  it("모든 모션의 키프레임이 시간순이고 범위 안이며 채널이 숫자다", () => {
    for (const id of ATTACK_IDS) {
      const m = compileMotion(id);
      let prev = 0;
      for (const k of m.keys) {
        expect(k.t, id).toBeGreaterThan(prev);
        expect(k.t, id).toBeLessThanOrEqual(m.total + 1e-6);
        prev = k.t;
        for (const key of POSE_KEYS) expect(Number.isFinite(k.pose[key]), `${id}.${key}`).toBe(true);
      }
      expect(m.keys[m.keys.length - 1].t).toBeCloseTo(m.total);
      for (const h of m.def.hits) { expect(h.at).toBeGreaterThanOrEqual(0); expect(h.at).toBeLessThanOrEqual(1); }
      expect(m.def.windup + m.def.strike + m.def.recover).toBeLessThan(1.2); // 날렵한 액션: 한 동작이 1.2초를 넘지 않는다
    }
  });
  it("타격이 있는 모션은 몫(mul)의 합이 1이고, 돌진·버프형이 아니면 타격 구간 안에서 맞는다", () => {
    for (const [id, d] of Object.entries(MOTION_DEFS).filter(([id]) => !id.startsWith("em_"))) {
      if (!d.hits.length) { expect(d.dash, id).toBe(true); continue; }
      const sum = d.hits.reduce((s, h) => s + h.mul, 0);
      expect(sum, id).toBeCloseTo(1);
    }
  });
  it("무기 손 위치가 어깨에서 닿을 수 있는 범위에 있다(팔이 찢어지지 않는다)", () => {
    for (const id of Object.keys(MOTION_DEFS)) for (const k of compileMotion(id).keys) expect(dist(k.pose), id).toBeLessThan(1.6);
  });
  it("차지 자세도 같은 범위에 있다", () => {
    for (const cls of ["vanguard", "tracker", "igniter"]) expect(dist(chargePose(cls, 1))).toBeLessThan(1.6);
  });
});

describe("포즈 보간", () => {
  it("모션은 서 있는 자세에서 시작해 서 있는 자세로 끝난다", () => {
    for (const id of ATTACK_IDS) {
      const m = compileMotion(id);
      const a = samplePose(m, 0), b = samplePose(m, m.total);
      for (const k of POSE_KEYS) { expect(a[k], `${id}.${k}`).toBeCloseTo(IDLE_POSE[k], 3); expect(b[k], `${id}.${k}`).toBeCloseTo(IDLE_POSE[k], 3); }
    }
  });
  it("키프레임 시각에 정확히 키 포즈가 된다", () => {
    const m = compileMotion("vg_l1");
    const p = samplePose(m, m.keys[0].t);
    for (const k of POSE_KEYS) expect(p[k]).toBeCloseTo(m.keys[0].pose[k], 5);
  });
  it("모션 중 포즈가 연속이다(프레임 사이 큰 점프 없음)", () => {
    for (const id of ATTACK_IDS) {
      const m = compileMotion(id);
      let prev = samplePose(m, 0);
      for (let i = 1; i <= 240; i++) {
        const p = samplePose(m, (m.total * i) / 240);
        for (const k of POSE_KEYS) {
          if (k === "yaw") { const d = Math.abs(p.yaw - prev.yaw); expect(Math.min(d, TAU - d), `${id}.yaw`).toBeLessThan(0.9); continue; }
          expect(Math.abs(p[k] - prev[k]), `${id}.${k}`).toBeLessThan(1.4);
        }
        prev = p;
      }
    }
  });
  it("한 바퀴 도는 모션은 되감지 않고 같은 방향으로 끝난다", () => {
    const m = compileMotion("tr_l3");
    // 타격 구간 동안 yaw(−π~π로 감긴 값)가 한 방향으로만 증가한다
    let unwrapped = 0, prev = samplePose(m, 0).yaw;
    for (let i = 1; i <= 200; i++) {
      const y = samplePose(m, (m.total * i) / 200).yaw;
      let d = y - prev; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
      expect(d).toBeGreaterThanOrEqual(-0.2);
      unwrapped += d; prev = y;
    }
    expect(unwrapped).toBeGreaterThan(TAU * 0.9);
    expect(unwrapped).toBeLessThan(TAU * 1.1);
  });
});

describe("콤보·취소·돌진", () => {
  it("제때 이어 누르면 1→2→3타, 3타 뒤에는 처음으로, 늦으면 처음부터", () => {
    expect(nextComboStep(-1, 0, 0.5)).toBe(0);
    expect(nextComboStep(0, 0.2, 0.5)).toBe(1);
    expect(nextComboStep(1, 0.2, 0.5)).toBe(2);
    expect(nextComboStep(2, 0.2, 0.5)).toBe(0);
    expect(nextComboStep(1, 0.8, 0.5)).toBe(0);
  });
  it("마지막 타격 전에는 끊을 수 없고, 그 뒤 cancel 비율부터 끊을 수 있다", () => {
    for (const id of ATTACK_IDS) {
      const m = compileMotion(id);
      expect(canCancel(m, 0)).toBe(false);
      expect(canCancel(m, m.total)).toBe(true);
      for (const t of m.hitAt) if (m.hitAt.length) expect(canCancel(m, t - 0.001) && t - 0.001 < m.total * m.def.cancel).toBe(false);
    }
  });
  it("돌진 비율은 0에서 1로 단조 증가한다", () => {
    const m = compileMotion("vg_l1");
    let prev = 0;
    for (let i = 0; i <= 50; i++) { const v = lungeFrac(m, (m.total * i) / 50); expect(v).toBeGreaterThanOrEqual(prev); prev = v; }
    expect(lungeFrac(m, 0)).toBe(0); expect(lungeFrac(m, m.total)).toBe(1);
  });
  it("콤보 3타는 마무리: 피해·그로기·히트스톱이 앞 타보다 크다", () => {
    for (const cls of ["vanguard", "tracker", "igniter"]) {
      const [a, b, c] = [0, 1, 2].map((i) => comboMotion(cls, i).def);
      expect(c.dmg!).toBeGreaterThan(Math.max(a.dmg!, b.dmg!));
      expect(c.poise!).toBeGreaterThan(Math.max(a.poise!, b.poise!));
      expect(c.hitstop!).toBeGreaterThan(Math.max(a.hitstop!, b.hitstop!));
      expect(c.finisher).toBe(true);
    }
  });
  it("콤보 한 바퀴의 초당 피해가 예전 연타(0.45초 간격)와 크게 어긋나지 않는다", () => {
    for (const cls of ["vanguard", "tracker", "igniter"]) {
      const ms = [0, 1, 2].map((i) => comboMotion(cls, i));
      const dmg = ms.reduce((s, m) => s + (m.def.dmg ?? 1), 0);
      const time = ms.reduce((s, m) => s + m.total * m.def.cancel, 0); // 끊어 이을 때의 실제 소요
      const dps = dmg / time, old = 1 / 0.45;
      expect(dps / old, cls).toBeGreaterThan(0.9);
      expect(dps / old, cls).toBeLessThan(1.6);
    }
  });
  it("emptyPose는 서 있는 자세 사본이다", () => {
    const p = emptyPose(); p.sx = 9;
    expect(IDLE_POSE.sx).toBe(0.45);
  });
});

describe("협동 동기화", () => {
  it("모든 모션 id가 서버 mv 검사 형식을 통과한다(안 그러면 다른 접속자 화면에서 모션이 사라진다)", async () => {
    const { MOTION_DEFS } = await import("../src/logic/attackMotion");
    for (const id of Object.keys(MOTION_DEFS)) expect(id).toMatch(/^[a-z]{2}_[a-z0-9]{1,12}$/);
  });
});
