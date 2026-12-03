// 포즈(attackMotion의 Pose)를 주인공 몸에 입힌다: 무기 손은 무기 위치를 향해 팔을 겨눠 붙이고(팔이 늘어나 닿는다),
// 반대 손은 자유 각도 또는 두 손 쥠(지팡이), 몸통은 비틀고 숙이며 다리는 앞뒤로 벌려 몸을 낮춘다.
import * as THREE from "three";
import type { Pose } from "../logic/attackMotion";
import type { Limbs } from "./heroModel";

const SH_R = new THREE.Vector3(0.43, 1.5, 0), SH_L = new THREE.Vector3(-0.43, 1.5, 0);
const ARM = 0.64; // 어깨→손 길이
const DOWN = new THREE.Vector3(0, -1, 0);
const _v = new THREE.Vector3(), _g = new THREE.Vector3(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _e = new THREE.Euler();
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export interface RigParts { mesh: THREE.Group; sword: THREE.Group; limbs: Limbs }
export interface RigOpts {
  facing: number; baseY: number;
  /** 지팡이를 쥐는 반대 손 위치(검 좌표계 z) */
  grip2: number;
  /** 걷기 흔들림 겹치기: 다리·팔 각도, 무기 앞뒤 흔들림, 반영 비율(0~1) */
  walkLeg: number; walkArm: number; walkSword: number; walkW: number;
  bob: number;
}

export function applyPose(r: RigParts, p: Pose, o: RigOpts): void {
  const { mesh, sword, limbs } = r;
  const w = o.walkW;
  // 다리: 앞뒤로 벌린 만큼 몸을 낮춘다(무릎이 없어서 평균 높이 손실만큼 내림). 몸이 크게 돌 때는 하체도 같이 돈다.
  const la = p.legA + o.walkLeg * w, lb = p.legB - o.walkLeg * w;
  const fade = clamp((1.8 - Math.abs(p.yaw)) / 0.6, 0, 1);
  const counter = -p.yaw * 0.6 * fade;
  limbs.legL.rotation.set(la, counter, 0);
  limbs.legR.rotation.set(lb, counter, 0);
  const crouch = 0.86 * (1 - (Math.cos(la) + Math.cos(lb)) / 2) * 0.9;
  mesh.position.y = o.baseY + p.rise - crouch + o.bob;
  mesh.rotation.set(p.lean, o.facing + p.yaw, 0, "YXZ");

  // 무기 손: 팔을 무기 쪽으로 겨누고, 닿는 거리(0.82~1.25배)로 늘려 손이 무기에 붙게 한다
  _g.set(p.sx, p.sy, p.sz + o.walkSword * w);
  _v.subVectors(_g, SH_R);
  const len = Math.max(1e-4, _v.length());
  const reach = clamp(len / ARM, 0.82, 1.25);
  _v.divideScalar(len);
  limbs.armR.quaternion.setFromUnitVectors(DOWN, _v);
  limbs.armR.scale.set(1, reach, 1);
  sword.position.copy(SH_R).addScaledVector(_v, ARM * reach);
  sword.rotation.set(p.rx, p.ry, p.rz);

  // 반대 손: 자유 각도, 두 손 쥠이면 무기 손잡이 쪽으로 겨눈다
  _qa.setFromEuler(_e.set(p.lx + o.walkArm * w, 0, p.lz));
  if (p.two > 0.001) {
    sword.updateMatrix();
    _g.set(0, 0, o.grip2 * sword.scale.z).applyQuaternion(sword.quaternion).add(sword.position);
    _v.subVectors(_g, SH_L);
    const l2 = Math.max(1e-4, _v.length());
    const reach2 = clamp(l2 / ARM, 0.7, 1.25);
    _qb.setFromUnitVectors(DOWN, _v.divideScalar(l2));
    limbs.armL.quaternion.copy(_qa).slerp(_qb, clamp(p.two, 0, 1));
    limbs.armL.scale.set(1, 1 + (reach2 - 1) * clamp(p.two, 0, 1), 1);
  } else {
    limbs.armL.quaternion.copy(_qa);
    limbs.armL.scale.set(1, 1, 1);
  }
}

/** 무기의 날(또는 지팡이 끝) 구간 두 점의 월드 좌표. span은 검 좌표계 z 구간. 호출 전에 mesh.updateMatrixWorld(true). */
export function weaponSpan(sword: THREE.Object3D, span: [number, number], base: THREE.Vector3, tip: THREE.Vector3): void {
  sword.localToWorld(base.set(0, 0, span[0]));
  sword.localToWorld(tip.set(0, 0, span[1]));
}
