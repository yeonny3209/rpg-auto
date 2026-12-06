import { codexDamageMul, codexTier, codexRegionBonus } from "../logic/codex";
import { specFx } from "../logic/specFx";
import { ngLuck } from "../logic/ng";
import { coop } from "./coop";
import { PVP, inStrike, pvpDamage } from "../logic/pvp";
import { settings } from "./settings";
import * as THREE from "three";
import { heightAt } from "../logic/terrain";
import prog from "../../data/progression.json";
import combatCfg from "../../data/combat.json";
import { clampWalkable, moveSpeedMul, regionAt, staminaRegenMul } from "../logic/regions";
import { tideMoveMul, tideRegion } from "../logic/tide";
import { activePerk } from "../logic/titles";
import { tideNow } from "./tide";
import { onDeath } from "../logic/embers";
import { sfx } from "./sfx";
import { scaledList } from "../logic/skillLevel";
import { usePotion, rollMatDrops, bagAdd, MATS } from "../logic/bag";
import { computeDamage, rollRange } from "../logic/combat";
import { gainExp } from "../logic/progression";
import { RARITIES, rarityOf, rollDrop, generateItem, type RarityId } from "../logic/items";
import { spend, regen } from "../logic/stamina";
import { activeSkills } from "../logic/specs";
import { castBlock, spendCast, gainEmber, tickSkills, tickBuff, applyBuff, EMBER, type SkillDef } from "../logic/skills";
import { resolveCircle } from "../logic/collision";
import { hitPoise, isStaggered, heavyMultipliers } from "../logic/poise";
import { $, AC, DC, HC, PC, PLAYER_RADIUS, applyDerived, beacons, cam, env, camForward, camera, flashStamina, floater, fx, keys, player, playerLight, playerMesh, playerLimbs, playerOffBlade, tickPlayerMesh, saveGame, sword, toast, ui, world } from "./core";
import { damageMulAt } from "../logic/darkness";
import { enemies, type Enemy } from "./enemies";
import { syncTrace } from "./sanctuary";
import { spawnLoot } from "./loot";
import { renderCharPanel } from "./panels";
import { reportBounty, reportQuest, titleKill } from "./questflow";
import { tutorialEvent } from "./tutorial";
import { bossCfg, type BossId } from "../logic/boss";
import { applyPose, weaponSpan, type RigOpts } from "./attackRig";
import { tintTrail } from "../logic/trailColor";
import {
  BLEND_IN, BUFFER_WINDOW, IDLE_POSE, canCancel, chargePose, classMotion, comboMotion, easeFn, emptyPose, heavyMotion, lerpPose, lungeFrac, motionForSkill, nextComboStep, samplePose,
  type Motion, type Pose,
  compileMotion,
} from "../logic/attackMotion";

export function moveInput(): THREE.Vector3 {
  const f = camForward();
  const r = new THREE.Vector3(-f.z, 0, f.x); // 화면 오른쪽
  const v = new THREE.Vector3();
  if (keys.has("KeyW")) v.add(f);
  if (keys.has("KeyS")) v.sub(f);
  if (keys.has("KeyD")) v.add(r);
  if (keys.has("KeyA")) v.sub(r);
  return v;
}

export function faceTarget() {
  if (cam.target && cam.target.state !== "dead") {
    const to = cam.target.pos.clone().sub(player.pos);
    player.facing = Math.atan2(to.x, to.z);
  }
}

export function tryDodge() {
  if (player.dead || player.dodgeT !== null || player.dodgeCd > 0) return;
  if (!spend(player.stamina, DC.staminaCost * player.dodgeCostMul)) return flashStamina();
  const dir = moveInput();
  if (swing?.kind === "emote") endSwing(false);
  if (dir.lengthSq() === 0) dir.set(Math.sin(player.facing), 0, Math.cos(player.facing));
  player.dodgeDir.copy(dir.normalize());
  player.facing = Math.atan2(dir.x, dir.z);
  player.dodgeT = 0;
  tutorialEvent("dodge");
  endSwing(true);
  Object.assign(curPose, IDLE_POSE);
  poseNow();
  player.charging = false;
  sfx.dodge();
}

const SLASH_LOOK: Record<string, { color: string; thick: number; life: number }> = {
  vanguard: { color: "#ffd38a", thick: 0.55, life: 0.22 },
  tracker: { color: "#a8ecff", thick: 0.22, life: 0.14 },
  igniter: { color: "#ff8a3c", thick: 0.4, life: 0.2 },
};
const slashLook = () => SLASH_LOOK[player.cls ?? "vanguard"] ?? SLASH_LOOK.vanguard;
function slashFx(range: number, arcDeg: number, heavy: boolean) {
  const look = slashLook();
  fx.slash(player.pos, player.facing, range, arcDeg, look, heavy);
  if (player.cls === "igniter") fx.burst(new THREE.Vector3(player.pos.x + Math.sin(player.facing) * range * 0.7, player.pos.y + 1, player.pos.z + Math.cos(player.facing) * range * 0.7), "#ff9a3c", heavy ? 9 : 4, 3);
}

// ---------- 공격 모션: 준비 → 타격 → 여운 ----------
// 한 번의 공격은 Swing 하나: 모션(키프레임)이 시간에 따라 몸 포즈를 정하고, 정해진 시각(hitAt)에 판정·이펙트가 터진다.
// 같은 장치로 가벼운 3타 콤보, 강공격, 스킬 모두를 돌린다. 마지막 타격 뒤(cancel 비율)부터는 다음 입력으로 끊어 이을 수 있다.
interface Swing {
  m: Motion; kind: "light" | "heavy" | "skill" | "emote"; step: number;
  t: number; tempo: number; next: number; startFired: boolean;
  start: Pose; dir: THREE.Vector3; lunge: number;
  sk?: SkillDef; heavy?: { dmgMul: number; poiseDmg: number }; dashed?: boolean; color: string;
}
let swing: Swing | null = null;
let comboPrev = -1, comboIdle = 99;
let buffered: { kind: "atk" | "skill"; slot: number; t: number } | null = null;
const curPose: Pose = emptyPose();
const tmpPose: Pose = emptyPose();
let walkW = 1, walkSw = 0;
const trailMain = fx.makeTrail(), trailOff = fx.makeTrail();
const _tb = new THREE.Vector3(), _tt = new THREE.Vector3();
const rig = { mesh: playerMesh, sword, limbs: playerLimbs };
const rigOpts = (bob = 0): RigOpts => ({ facing: player.facing, baseY: player.pos.y, grip2: classMotion(player.cls).grip2, walkLeg: walkSw, walkArm: -walkSw * 0.8, walkSword: walkSw * 0.12, walkW, bob });
/** 현재 포즈(curPose)를 몸에 입힌다 */
function poseNow(bob = 0) {
  playerMesh.position.x = player.pos.x; playerMesh.position.z = player.pos.z;
  applyPose(rig, curPose, rigOpts(bob));
}
let previewFrozen = false;
/** 스크린샷 검증용: 켜면 플레이어 갱신을 멈춰 미리보기 포즈가 풀리지 않는다 */
export const freezePreview = (on: boolean) => { previewFrozen = on; };
export const swingInfo = () => (swing ? { id: swing.m.id, kind: swing.kind, step: swing.step, t: swing.t, total: swing.m.total } : null);
/** 테스트·스크린샷용: 모션의 한 순간을 몸에 입힌다(f=0~1) */
export function previewMotion(m: Motion, f: number) {
  samplePose(m, m.total * f, curPose);
  walkW = 0;
  poseNow();
}

const wrapPI = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** 공격 방향 보정: 걷는 방향·정면 근처에서 가장 가까운 적 쪽으로 몸을 돌린다(고정 시점이면 그 적) */
function assistFace(range: number) {
  if (cam.target && cam.target.state !== "dead") return faceTarget();
  const mv = moveInput();
  const base = mv.lengthSq() > 0 ? Math.atan2(mv.x, mv.z) : player.facing;
  let best: Enemy | null = null, bs = Infinity;
  for (const e of enemies) {
    if (e.state === "dead") continue;
    const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz);
    if (d > range + e.def.size * 0.6 + 1.5) continue;
    const ang = Math.abs(wrapPI(Math.atan2(dx, dz) - base));
    if (ang > 1.15) continue;
    const score = d + ang * 2;
    if (score < bs) { bs = score; best = e; }
  }
  if (best) player.facing = Math.atan2(best.pos.x - player.pos.x, best.pos.z - player.pos.z);
  else if (mv.lengthSq() > 0) player.facing = base;
}

function beginSwing(m: Motion, kind: Swing["kind"], tempo: number, color: string, extra: Partial<Swing> = {}): Swing {
  const dir = new THREE.Vector3(Math.sin(player.facing), 0, Math.cos(player.facing));
  swing = { m, kind, step: 0, t: 0, tempo, next: 0, startFired: false, start: { ...curPose }, dir, lunge: m.def.lunge ?? 0, color, ...extra };
  walkW = 0;
  buffered = null;
  trailMain.clear(); trailOff.clear();
  player.attackKind = kind === "light" ? "light" : "heavy";
  player.attackT = kind === "emote" ? 0 : m.total / tempo;
  if (coop.connected) coop.send({ t: "mv", id: m.id, tempo: +tempo.toFixed(2) });
  return swing;
}
/** 모션을 끝낸다. flush면 아직 터지지 않은 스킬 효과는 지금 한꺼번에 낸다(회피로 끊어도 스킬이 날아가지 않게). */
function endSwing(flush: boolean) {
  const s = swing;
  if (!s) return;
  if (flush && s.kind === "skill") while (s.next < s.m.def.hits.length) fireHit(s, s.next++);
  swing = null;
  player.attackT = 0;
  comboIdle = 0;
  buffered = null;
}

/** 이모트: 서 있을 때만. 움직이거나 공격·회피하면 끊긴다. 다른 접속자 화면에도 같은 동작이 보인다 */
export function playEmote(id: string) {
  if (player.dead || player.dodgeT !== null || player.charging || player.dash || swing) return;
  const s = beginSwing(compileMotion(id), "emote", 1, "#ffffff");
  s.lunge = 0;
}

export function tryAttack() {
  if (player.dead || player.dodgeT !== null || player.charging || player.dash) return;
  if (swing?.kind === "emote") endSwing(false);
  if (swing && !canCancel(swing.m, swing.t)) { buffered = { kind: "atk", slot: 0, t: BUFFER_WINDOW }; return; }
  const cm = player.atkMod, cmot = classMotion(player.cls);
  const prev = swing ? (swing.kind === "light" ? swing.step : -1) : comboPrev;
  const step = nextComboStep(prev, swing ? 0 : comboIdle, cmot.window, 3);
  if (!spend(player.stamina, AC.staminaCost * cm.staminaMul * (cmot.stamina[step] ?? 1))) return flashStamina();
  assistFace(AC.range * cm.rangeMul);
  tutorialEvent("attack");
  const s = beginSwing(comboMotion(player.cls, step), "light", 1 / cm.cooldownMul, slashLook().color);
  s.step = step;
  comboPrev = step;
}

export function startCharge() {
  if (swing?.kind === "emote") endSwing(false);
  if (player.dead || player.dodgeT !== null || player.charging || player.dash) return;
  if (swing && !canCancel(swing.m, swing.t)) return;
  if (player.stamina.value <= 0) return flashStamina();
  endSwing(true);
  player.charging = true;
  player.chargeT = 0;
  walkW = 0;
  sfx.charge();
}

export function releaseCharge() {
  if (!player.charging) return;
  player.charging = false;
  if (!spend(player.stamina, HC.staminaCost)) return flashStamina();
  assistFace(HC.range * player.atkMod.rangeMul);
  const { dmgMul, poiseDmg } = heavyMultipliers(player.chargeT / HC.maxCharge, HC);
  tutorialEvent("heavy");
  beginSwing(heavyMotion(player.cls), "heavy", 1, slashLook().color, { heavy: { dmgMul, poiseDmg } });
  comboPrev = -1;
}

/** 돌진: 적과 겹치지 않는 만큼만, 벽·절벽은 피해서 앞으로 나아간다 */
function lungeMove(dir: THREE.Vector3, dist: number) {
  const np = player.pos.clone().addScaledVector(dir, dist);
  for (const e of enemies) {
    if (e.state === "dead") continue;
    if (Math.hypot(e.pos.x - np.x, e.pos.z - np.z) < PLAYER_RADIUS + e.def.size * 0.55 + 0.15) return;
  }
  player.pos.copy(np);
  resolveCircle(player.pos, PLAYER_RADIUS, world.obstacles);
  const c = clampWalkable(player.pos.x, player.pos.z); player.pos.x = c.x; player.pos.z = c.z;
}

/** 모션 시각 t의 몸 포즈. 시작 직후에는 직전 포즈에서 부드럽게 넘어온다. */
function swingPoseAt(s: Swing, t: number, out: Pose): Pose {
  samplePose(s.m, t, out);
  const k = BLEND_IN > 0 ? Math.min(1, t / BLEND_IN) : 1;
  return k < 1 ? lerpPose(s.start, out, easeFn("out", k), out) : out;
}

/** 칼날 궤적: 이번 프레임에 지나온 구간을 잘게 나눠 포즈를 계산해 날 끝의 자취를 이어 붙인다 */
function sampleTrail(s: Swing, t0: number) {
  const d = s.m.def, tr = d.trail ?? [0, 1.1];
  if (tr[1] <= tr[0]) return;
  const a = d.windup + d.strike * tr[0], b = d.windup + d.strike * tr[1] + 0.05;
  if (s.t < a || t0 > b) return;
  const cmot = classMotion(player.cls);
  const wt = Math.max(0, RARITIES.findIndex((r) => r.id === (player.equipment.weapon?.rarity ?? "common"))), wc = tintTrail(s.color, rarityOf(player.equipment.weapon?.rarity ?? "common").color, wt);
  trailMain.color.set(wc); trailMain.life = player.cls === "tracker" ? 0.16 : 0.24;
  trailOff.color.set(wc); trailOff.life = trailMain.life;
  const n = 6, from = Math.max(t0, a), to = Math.min(s.t, b);
  for (let j = 1; j <= n; j++) {
    swingPoseAt(s, from + ((to - from) * j) / n, tmpPose);
    walkW = 0;
    Object.assign(curPose, tmpPose);
    poseNow();
    playerMesh.updateMatrixWorld(true);
    weaponSpan(sword, cmot.span, _tb, _tt);
    trailMain.push(_tb, _tt);
    if (player.cls === "tracker") { weaponSpan(playerOffBlade, [0.2, 0.66], _tb, _tt); trailOff.push(_tb, _tt); }
  }
}

function swingStart(s: Swing) {
  if (s.kind === "emote") return;
  const fin = !!s.m.def.finisher || s.kind !== "light";
  fin ? sfx.heavySwing() : sfx.swing();
  if (s.m.def.dash && s.sk) { // 돌진 스킬: 준비가 끝나면 쏜살같이 나아간다
    const sk = s.sk;
    player.dash = { dir: s.dir.clone(), t: sk.time!, speed: sk.dist! / sk.time!, skill: sk };
    fx.burst(player.pos.clone().setY(player.pos.y + 0.2), "#a89880", 8, 3);
  } else if (s.lunge > 1) fx.burst(player.pos.clone().setY(player.pos.y + 0.15), "#a89880", 5, 2.5);
}

/** 정해진 시각이 되면 판정과 이펙트를 낸다 */
function fireHit(s: Swing, idx: number) {
  if (s.kind === "skill") return skillHit(s, idx);
  const d = s.m.def, h = d.hits[idx], cm = player.atkMod, fin = !!d.finisher;
  const heavy = s.kind === "heavy";
  const range = (heavy ? HC.range : AC.range) * cm.rangeMul * (fin && !heavy ? 1.12 : 1);
  const arc = (heavy ? HC.arcDeg : AC.arcDeg) * cm.arcMul * (fin && !heavy ? 1.2 : 1);
  slashFx(range, arc, fin);
  const mul = heavy ? s.heavy!.dmgMul * h.mul : (d.dmg ?? 1) * h.mul;
  const poise = heavy ? s.heavy!.poiseDmg * h.mul : AC.poiseDamage * (d.poise ?? 1) * h.mul;
  const n = strike(range, arc, mul, poise, d.hitstop ?? AC.hitstop, fin, { shake: d.shake });
  if (n > 0) gainEmber(player.sk, fin ? EMBER.gainHeavy : EMBER.gainLight);
  impactFx(s, n > 0, range);
}
/** 타격 순간의 카메라·여운 연출(맞았으면 전부, 헛쳤으면 절반) */
function impactFx(s: Swing, connected: boolean, range: number) {
  const d = s.m.def, k = connected ? 1 : 0.5;
  fx.kick({ fov: (d.fov ?? 0) * k, push: (d.push ?? 0) * k, roll: (d.roll ?? 0) * k });
  if (!connected) fx.addShake((d.shake ?? 0.3) * 0.3);
  if (connected && d.slow) fx.slowFor(d.slow, 0.3);
  if (d.finisher) {
    const p = player.pos.clone().addScaledVector(s.dir, range * 0.6);
    fx.ring(p, range * 0.4, s.color, 2.4, 0.35);
    fx.burst(p.setY(p.y + 0.3), "#a89880", 10, 4);
  }
}

/** 한 프레임 진행: 시간·돌진·타격·궤적·종료 */
function tickSwing(dt: number) {
  const s = swing;
  if (!s) { comboIdle += dt; return; }
  const d = s.m.def, t0 = s.t;
  s.t += dt * s.tempo;
  if (!s.startFired && s.t >= d.windup) { s.startFired = true; swingStart(s); }
  if (s.lunge) { const df = lungeFrac(s.m, s.t) - lungeFrac(s.m, t0); if (df > 0 && !player.dash) lungeMove(s.dir, s.lunge * df); }
  while (s.next < d.hits.length && s.t >= s.m.hitAt[s.next]) fireHit(s, s.next++);
  sampleTrail(s, t0);
  player.attackT = Math.max(0, (s.m.total - s.t) / s.tempo);
  if (s.t >= s.m.total) endSwing(false);
}

/** 이번 프레임의 포즈 결정: 모션 중이면 모션, 차지 중이면 차지 자세, 아니면 서 있는 자세로 풀린다 */
function updatePose(dt: number) {
  const s = swing;
  if (s) swingPoseAt(s, Math.min(s.t, s.m.total), curPose);
  else if (player.charging) { chargePose(player.cls, player.chargeT / HC.maxCharge, tmpPose); lerpPose(curPose, tmpPose, 1 - Math.exp(-dt * 18), curPose); walkW = 0; }
  else lerpPose(curPose, IDLE_POSE, 1 - Math.exp(-dt * 16), curPose);
}
/** 입력 선행: 모션이 끊을 수 있는 시점이 되면 미리 눌러 둔 공격·스킬을 낸다 */
function flushBuffer(dt: number) {
  const b = buffered;
  if (!b) return;
  b.t -= dt;
  if (b.t <= 0) { buffered = null; return; }
  if (!swing || canCancel(swing.m, swing.t)) { buffered = null; b.kind === "atk" ? tryAttack() : castSkill(b.slot); }
}

export interface StrikeOpts { critAdd?: number; skill?: boolean; shake?: number }
/** 부채꼴 타격. 맞힌 적 수를 반환한다. */
export function strike(range: number, arcDeg: number, mul: number, poiseDmg: number, hitstop: number, heavy: boolean, opts: StrikeOpts = {}): number {
  const fwd = new THREE.Vector3(Math.sin(player.facing), 0, Math.cos(player.facing));
  const arc = Math.cos((arcDeg / 2) * (Math.PI / 180));
  let hits = 0;
  const buffed = player.buff.t > 0;
  for (const e of enemies) {
    if (e.state === "dead") continue;
    const to = e.pos.clone().sub(player.pos).setY(0);
    const d = to.length();
    if (d > range + e.def.size * 0.6) continue;
    if (d > 0.3 && to.normalize().dot(fwd) < arc) continue;
    const staggered = isStaggered(e.poise);
    const r = computeDamage({ atk: player.atk * (buffed ? player.buff.atkMul : 1), def: e.def.def, skillMul: mul * (opts.skill ? player.skillPower : 1), critChance: player.crit + (buffed ? player.buff.crit : 0) + (opts.critAdd ?? 0), staggered });
    const broke = hitPoise(e.poise, poiseDmg, { ...PC, max: e.def.poise });
    hitEnemy(e, r.amount, r.crit || staggered, heavy, broke);
    hits++;
  }
  if (coop.connected) hits += strikePlayers(range, arcDeg, mul, opts, heavy, fwd, buffed);
  if (hits > 0) {
    fx.addHitstop(hitstop);
    fx.addShake(opts.shake ?? (heavy ? 0.7 : 0.35));
    heavy ? sfx.heavyHit() : sfx.hit();
  }
  return hits;
}

/** PvP: 같은 범위 안의 다른 접속자에게 원피해를 보낸다. 방어·PvP 배율·상한은 맞은 쪽이 적용한다(서버는 중계만). */
function strikePlayers(range: number, arcDeg: number, mul: number, opts: StrikeOpts, heavy: boolean, fwd: THREE.Vector3, buffed: boolean): number {
  let n = 0;
  if (!settings.pvp) return 0;
  for (const o of coop.others()) {
    if (!o.pv || !inStrike(o.x - player.pos.x, o.z - player.pos.z, fwd.x, fwd.z, range, arcDeg)) continue;
    const r = computeDamage({ atk: player.atk * (buffed ? player.buff.atkMul : 1), def: 0, skillMul: mul * (opts.skill ? player.skillPower : 1), critChance: player.crit + (buffed ? player.buff.crit : 0) + (opts.critAdd ?? 0) });
    coop.send({ t: "pvp", to: o.name, amount: r.amount, crit: r.crit, heavy });
    const at = new THREE.Vector3(o.x, player.pos.y + 1.6, o.z);
    floater(at, String(Math.round(r.amount * PVP.dmgMul)), r.crit ? "crit" : "");
    fx.burst(at.clone().setY(player.pos.y + 0.9), "#ff7a5a", heavy ? 10 : 5, heavy ? 5 : 3.5);
    n++;
  }
  return n;
}

// ---------- 스킬 (1~4) ----------
let auraStyle: { fx: ReturnType<typeof specFx>; color: string } | null = null;
let auraAcc = 0;
export function castSkill(slot: number) {
  if (swing?.kind === "emote") endSwing(false);
  const list = scaledList(activeSkills(player.cls, player.spec), player.skillLv);
  const sk = list[slot];
  if (!sk || player.dead || player.dodgeT !== null || player.dash || player.charging) return;
  if (swing && !canCancel(swing.m, swing.t)) { buffered = { kind: "skill", slot, t: BUFFER_WINDOW }; return; }
  const why = castBlock(player.sk, slot, list);
  if (why === "ember") { floater(player.pos.clone().setY(player.pos.y + (2.3)), "잔불 부족", "hurt"); return; }
  if (why === "cooldown" || !spendCast(player.sk, slot, list)) return;
  endSwing(true);
  const m = motionForSkill(sk.id)!;
  if (sk.type === "arc") assistFace(sk.range ?? 3); else faceTarget();
  tutorialEvent("skill");
  floater(player.pos.clone().setY(player.pos.y + (2.5)), sk.name, "exp");
  if (sk.type === "dash") { // 돌진 방향은 누른 방향(없으면 정면)
    const dir = moveInput();
    if (dir.lengthSq() === 0) dir.set(Math.sin(player.facing), 0, Math.cos(player.facing));
    player.facing = Math.atan2(dir.x, dir.z);
    if (sk.invuln) player.skillInvT = sk.invuln + m.def.windup;
  }
  beginSwing(m, "skill", 1, sk.color, { sk });
  comboPrev = -1;
}

/** 스킬 모션의 타격 시각: 판정·이펙트·버프가 여기서 터진다. 여러 번 맞는 스킬은 몫(mul)만큼 나눠 입힌다. */
function skillHit(s: Swing, idx: number) {
  const sk = s.sk!, d = s.m.def, share = d.hits[idx].mul, first = idx === 0;
  const opts: StrikeOpts = { critAdd: sk.critAdd, skill: true, shake: (d.shake ?? 0.4) * (first ? 1 : 0.6) };
  const style = specFx(sk.id);
  const fwd = s.dir;
  if (first) {
    for (let i = 0; i < style.rings; i++) fx.ring(player.pos, (sk.range ?? 1.2) * 0.5 * style.ringScale * (1 + i * 0.5), sk.color, 2 + i, 0.4 + i * 0.15);
    if (style.burst > 0) fx.burst(player.pos.clone().setY(player.pos.y + 1), sk.color, style.burst, 7);
    if (style.shake > 0) fx.addShake(style.shake);
    if (sk.type === "buff") auraStyle = { fx: style, color: sk.color };
  }
  let n = 0;
  switch (sk.type) {
    case "arc": {
      if (first) {
        sfx.heavySwing();
        fx.slash(player.pos, player.facing, sk.range!, sk.arcDeg!, { color: sk.color, thick: d.beam ? 0.18 : 0.7, life: 0.28 }, true);
        fx.burst(player.pos.clone().addScaledVector(fwd, sk.range! * 0.5).setY(player.pos.y + 1), sk.color, 18, 6);
        if (d.beam) { // 원거리: 무기 끝에서 끝까지 쏘아 보낸다
          playerMesh.updateMatrixWorld(true);
          weaponSpan(sword, classMotion(player.cls).span, _tb, _tt);
          fx.beam(_tt.clone(), player.pos.clone().addScaledVector(fwd, sk.range!).setY(player.pos.y + 1.0), sk.color, 0.14, 0.26);
        }
      }
      n = strike(sk.range!, sk.arcDeg!, sk.mul! * share, sk.poise! * share, HC.hitstop, true, opts);
      break;
    }
    case "ring":
      if (first) { sfx.heavySwing(); fx.ring(player.pos, sk.range! * 0.5, sk.color, 2, 0.4); fx.burst(player.pos.clone().setY(player.pos.y + 0.5), sk.color, 44, 8); }
      else fx.ring(player.pos, sk.range! * 0.4, sk.color, 2.4, 0.3);
      n = strike(sk.range!, 360, sk.mul! * share, (sk.poise ?? 30) * share, HC.hitstop * (d.hits.length > 1 ? 0.6 : 1), true, opts);
      break;
    case "buff":
      sfx.ignite();
      if (sk.heal) {
        const before = player.hp;
        player.hp = Math.min(player.maxHp, player.hp + player.maxHp * sk.heal);
        floater(player.pos.clone().setY(player.pos.y + (2.1)), `+${Math.round(player.hp - before)}`, "exp");
      }
      applyBuff(player.buff, sk);
      fx.ring(player.pos, 0.9, sk.color, 1.8, 0.5);
      fx.burst(player.pos.clone().setY(player.pos.y + (1)), sk.color, 26, 5);
      break;
  }
  impactFx(s, n > 0 || sk.type === "buff", sk.range ?? 2);
}

export function hitEnemy(e: Enemy, amount: number, crit: boolean, heavy: boolean, broke: boolean) {
  amount = Math.max(1, Math.round(amount * codexDamageMul(e.id, player.titles.kills))); // 도감 완성: 그 몬스터에게 +5%
  if (coop.connected && e.owner !== null && e.owner !== coop.me) { // 다른 사람이 담당하는 적: 피드백만 보이고 피해는 담당자에게 전달
    e.flashT = 0.12;
    floater(e.pos.clone().setY(e.pos.y + (1.6 + e.def.size * 0.4)), String(amount), crit ? "crit" : "");
    fx.burst(e.pos.clone().setY(e.pos.y + 0.8), "#ffb347", heavy ? 10 : 5, heavy ? 5 : 3.5);
    coop.send({ t: "hit", i: e.idx, amount, broke });
    return;
  }
  if (coop.connected) { e.contrib.add(coop.me); if (e.owner === null && !e.claimSent) { e.claimSent = true; coop.send({ t: "claim", i: e.idx }); } }
  e.hp -= amount;
  e.flashT = 0.12;
  floater(e.pos.clone().setY(e.pos.y + (1.6 + e.def.size * 0.4)), String(amount), crit ? "crit" : "");
  fx.burst(e.pos.clone().setY(e.pos.y + (0.8)), "#ffb347", heavy ? 10 : 5, heavy ? 5 : 3.5);
  const push = e.pos.clone().sub(player.pos).setY(0).normalize().multiplyScalar((heavy ? 1.1 : 0.5) / Math.max(0.7, e.def.size));
  e.pos.add(push);
  if (broke) {
    e.state = "stagger";
    e.t = 0;
    floater(e.pos.clone().setY(e.pos.y + (2.4)), "그로기!", "crit");
    sfx.stagger();
  } else if (e.state === "wander") e.state = "chase";
  if (e.hp <= 0) killEnemy(e);
}

/** reward=false면 연출만(함께 사냥에서 기여하지 않은 사람). silent=true면 서버에 알리지 않는다(서버가 알려 준 처치). */
export function killEnemy(e: Enemy, opt: { reward?: boolean; silent?: boolean } = {}) {
  const reward = opt.reward ?? true;
  if (coop.connected && !opt.silent && !e.rift) { // 내가 처치를 확정: 담당이 아니면 먼저 담당을 잡고(같은 연결이라 순서 보장) 기여자와 함께 알린다
    if (e.owner !== coop.me) coop.send({ t: "claim", i: e.idx });
    coop.send({ t: "kill", i: e.idx, by: [...new Set([...e.contrib, coop.me])] });
  }
  e.kills++; e.contrib.clear(); e.owner = null; e.mirror = null; e.claimSent = false;
  e.state = "dead";
  e.t = 0;
  e.respawnT = e.rift ? Infinity : e.boss ? bossCfg(e.id as BossId).respawnSec : 8;
  e.hpBar.visible = false;
  if (cam.target === e) cam.target = null;
  fx.burst(e.pos.clone().setY(e.pos.y + (0.6)), e.def.eyeColor, 18, 5);
  fx.burst(e.pos.clone().setY(e.pos.y + (0.6)), "#2a2433", 10, 3);
  sfx.kill();
  if (e.boss) { toast(`${e.def.name} 쓰러뜨림!`); fx.addShake(1); }
  if (!reward) return;
  gainEmber(player.sk, EMBER.gainKill);
  reportQuest("kill", e.id);
  reportBounty(e.id);
  { const before = codexTier(e.def.ai === "boss", player.titles.kills[e.id] ?? 0); const after = codexTier(e.def.ai === "boss", (player.titles.kills[e.id] ?? 0) + 1); if (after > before) toast(after >= 3 ? `도감 완성: ${e.def.name} (피해 +5%)` : `도감 ${after}단계: ${e.def.name}`);
    if (Object.values(player.titles.kills).reduce((a, b) => a + b, 0) === 0) setTimeout(() => toast("B 키로 몬스터 도감을 열 수 있다"), 1600);
    if (after >= 3 && before < 3) { const k = player.titles.kills, k2 = { ...k, [e.id]: (k[e.id] ?? 0) + 1 }, a = codexRegionBonus(k), b = codexRegionBonus(k2); if (b.regions > a.regions) setTimeout(() => toast(`지역 도감 완성! 골드·경험치 +${b.goldPct}%`), 1600); } }
  titleKill(e.id, tideRegion(regionAt(player.pos.x, player.pos.z).id) && tideNow().phase === "flood");
  dispatchEvent(new Event("codex-refresh"));
  const perk = activePerk(player.titles), cxb = codexRegionBonus(player.titles.kills);
  const gold = Math.round(rollRange(e.def.gold as [number, number]) * (1 + (perk.goldPct + cxb.goldPct) / 100));
  player.gold += gold;
  const exp = Math.round(e.def.exp * (1 + (perk.expPct + cxb.expPct) / 100));
  const r = gainExp(player.lv, exp);
  player.lv = r.state;
  player.embers = { ...player.embers, held: player.embers.held + e.def.embers };
  floater(e.pos.clone().setY(e.pos.y + (2.2)), `+${exp} EXP  ◆${gold}  ✦${e.def.embers}`, "exp");
  if (r.levelsGained > 0) onLevelUp();
  const drop = e.boss ? generateItem(Math.random, e.def.level + 2, { rarity: bossCfg(e.id as BossId).guaranteedRarity as RarityId }) : rollDrop(Math.random, e.def.level, e.def.dropChance, e.rift ? 0 : ngLuck(player.ng));
  if (drop) spawnLoot(drop, e.pos);
  const got: string[] = [];
  for (const m of rollMatDrops(Math.random, { level: e.def.level, ai: e.def.ai, embers: e.def.embers, matDrops: (e.def as { matDrops?: Record<string, number> }).matDrops })) {
    const res = bagAdd(player.bag, m.id, m.n);
    player.bag = res.bag;
    if (res.added) got.push(`${MATS[m.id].name} ×${res.added}`);
  }
  if (got.length) floater(e.pos.clone().setY(e.pos.y + 3), got.join("  "), "exp");
}

export function onLevelUp() {
  applyDerived(true);
  toast(`레벨 업!  Lv ${player.lv.level}  —  C: 능력치 배분`);
  saveGame();
  renderCharPanel();
  fx.burst(player.pos.clone().setY(player.pos.y + (1)), "#ffcc66", 30, 6);
  sfx.levelUp();
}

export function toggleLockOn() {
  if (cam.target) { cam.target = null; return; }
  let best: Enemy | null = null, bd = 16;
  const f = camForward();
  for (const e of enemies) {
    if (e.state === "dead") continue;
    const to = e.pos.clone().sub(player.pos);
    const d = to.length();
    const score = d * (1.5 - to.normalize().dot(f) * 0.5); // 화면 앞쪽 우선
    if (d < 16 && score < bd) { bd = score; best = e; }
  }
  cam.target = best;
}

let lastX = 0, lastZ = 0;
/** H: 물약 마시기 */
export function drinkPotion() {
  if (player.dead) return;
  const r = usePotion(player.hp, player.maxHp, player.bag, player.potionCd);
  if (!r.ok) {
    if (r.reason === "none") toast("물약이 없다");
    else if (r.reason === "full") toast("체력이 가득하다");
    return;
  }
  player.hp = r.hp;
  player.bag = r.bag;
  player.potionCd = MATS.potion.cooldown;
  floater(player.pos.clone().setY(player.pos.y + 2.2), `+${r.healed}`, "heal");
  fx.burst(player.pos.clone().setY(player.pos.y + 1), "#7ee8a0", 14, 3);
  sfx.pickup();
  saveGame();
}

export function updatePlayer(dt: number) {
  if (previewFrozen) return;
  if (player.potionCd > 0) player.potionCd = Math.max(0, player.potionCd - dt);
  player.pos.y = heightAt(player.pos.x, player.pos.z);
  if (dt > 0) {
    const moved = Math.hypot(player.pos.x - lastX, player.pos.z - lastZ);
    if (moved > 0.001 && moved < 3 && !player.dead) tutorialEvent("move", moved);
  }
  lastX = player.pos.x; lastZ = player.pos.z;
  player.attackCd = Math.max(0, player.attackCd - dt);
  player.hurtT = Math.max(0, player.hurtT - dt);
  if (player.dead) return;
  regen(player.stamina, player.charging ? 0 : dt * staminaRegenMul(regionAt(player.pos.x, player.pos.z)), combatCfg.stamina);
  ui.stFlash = Math.max(0, ui.stFlash - dt);
  player.dodgeCd = Math.max(0, player.dodgeCd - dt);
  if (player.charging) player.chargeT = Math.min(HC.maxCharge, player.chargeT + dt);
  tickSkills(player.sk, dt);
  tickBuff(player.buff, dt);
  if (auraStyle && player.buff.t > 0 && auraStyle.fx.auraRate > 0) {
    auraAcc += dt * auraStyle.fx.auraRate;
    while (auraAcc >= 1) { auraAcc -= 1; fx.burst(player.pos.clone().setY(player.pos.y + 0.2), auraStyle.color, 2, auraStyle.fx.auraUp + 1); }
  } else if (player.buff.t <= 0) { auraStyle = null; auraAcc = 0; }
  player.skillInvT = Math.max(0, player.skillInvT - dt);
  playerLight.intensity = player.buff.t > 0 ? 11 : 6;

  // 스킬 돌진: 입력을 무시하고 짧게 쇄도, 끝나면 타격 판정
  if (player.dash) {
    const d = player.dash;
    let step = Math.min(dt, d.t);
    if (d.skill.mul) { // 베는 돌진은 적 바로 앞에서 멈춰 그 자리에서 벤다(지나쳐 버리지 않게)
      const nx = player.pos.x + d.dir.x * d.speed * step, nz = player.pos.z + d.dir.z * d.speed * step;
      if (enemies.some((e) => e.state !== "dead" && Math.hypot(e.pos.x - nx, e.pos.z - nz) < PLAYER_RADIUS + e.def.size * 0.55 + 0.8)) { d.t = 0; step = 0; }
    }
    player.pos.addScaledVector(d.dir, d.speed * step);
    resolveCircle(player.pos, PLAYER_RADIUS, world.obstacles);
    d.t -= dt;
    if (step > 0) fx.burst(player.pos.clone().setY(player.pos.y + (0.4)), d.skill.color, 2, 2);
    if (d.t <= 0) {
      player.dash = null;
      const sk = d.skill;
      if (sk.mul) {
        const md = swing?.m.def;
        fx.slash(player.pos, player.facing, sk.range!, sk.arcDeg!, { color: sk.color, thick: 0.5, life: 0.22 }, true);
        const n = strike(sk.range!, sk.arcDeg!, sk.mul, sk.poise ?? 30, HC.hitstop, true, { critAdd: sk.critAdd, skill: true, shake: md?.shake });
        fx.kick({ fov: (md?.fov ?? 0) * (n > 0 ? 1 : 0.5), push: (md?.push ?? 0) * (n > 0 ? 1 : 0.5), roll: md?.roll });
      }
    }
    tickSwing(dt);
    updatePose(dt);
    poseNow();
    return;
  }

  // 회피 구르기: 이동 입력 무시, 빠르게 미끄러지며 한 바퀴 구름
  if (player.dodgeT !== null) {
    player.dodgeT += dt;
    const k = player.dodgeT / DC.time;
    player.pos.addScaledVector(player.dodgeDir, DC.speed * (1 - k * 0.6) * dt);
    resolveCircle(player.pos, PLAYER_RADIUS, world.obstacles);
    playerMesh.position.copy(player.pos);
    playerMesh.position.y = player.pos.y + Math.sin(Math.min(1, k) * Math.PI) * 0.25;
    playerMesh.rotation.set(Math.min(1, k) * Math.PI * 2, player.facing, 0, "YXZ");
    if (player.dodgeT >= DC.time) {
      player.dodgeT = null;
      player.dodgeCd = DC.cooldown;
      playerMesh.rotation.set(0, player.facing, 0);
    }
    return;
  }

  const dir = moveInput();
  const moving = dir.lengthSq() > 0;
  if (moving && swing?.kind === "emote") endSwing(false);
  if (moving) {
    dir.normalize();
    let speed = prog.base.moveSpeed * player.moveMul * moveSpeedMul(regionAt(player.pos.x, player.pos.z)) * tideMoveMul(regionAt(player.pos.x, player.pos.z).id, tideNow().phase);
    // 공격 중엔 느리게(타격 전엔 거의 제자리, 타격 뒤 여운에서 조금 풀림)
    if (swing) speed *= swing.t < (swing.m.hitAt[swing.m.hitAt.length - 1] ?? 0) ? 0.18 : 0.5;
    if (player.charging) speed *= HC.moveSlow;
    player.pos.addScaledVector(dir, speed * dt);
    if (!cam.target && !swing) {
      const target = Math.atan2(dir.x, dir.z);
      let diff = target - player.facing;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      player.facing += diff * Math.min(1, dt * 14);
    }
  }
  if (cam.target) faceTarget();
  resolveCircle(player.pos, PLAYER_RADIUS, world.obstacles);
  { const c = clampWalkable(player.pos.x, player.pos.z); player.pos.x = c.x; player.pos.z = c.z; }

  // 공격 모션 진행(타격·돌진·궤적) → 포즈 결정 → 몸에 입히기. 걷기 흔들림은 모션이 없을 때 겹쳐진다.
  tickSwing(dt);
  flushBuffer(dt);
  walkSw += ((moving ? Math.sin(performance.now() / 120) * 0.75 : 0) - walkSw) * Math.min(1, dt * 14);
  if (!swing && !player.charging) walkW += (1 - walkW) * Math.min(1, dt * 10);
  updatePose(dt);
  poseNow(moving && !swing ? Math.abs(Math.sin(performance.now() / 110)) * 0.06 : 0);
  tickPlayerMesh(performance.now() / 1000, moving ? 1 : 0);
}

export function hurtPlayer(rawAmount: number, opts: { pvpBy?: string } = {}) {
  if (player.dead) return;
  const amount = Math.max(1, Math.round(rawAmount * damageMulAt(env.dark)));
  player.hp = Math.max(0, player.hp - amount);
  player.hurtT = 0.2;
  player.charging = false;
  floater(player.pos.clone().setY(player.pos.y + (2)), `-${amount}`, "hurt");
  fx.addShake(0.5);
  fx.burst(player.pos.clone().setY(player.pos.y + (1)), "#e2553c", 6, 3);
  sfx.hurt();
  if (player.hp <= 0) {
    endSwing(false);
    player.dead = true;
    cam.target = null;
    if (opts.pvpBy) { // 사람에게 진 경우: 잔불·아이템은 잃지 않고 봉화에서 다시 일어난다
      coop.send({ t: "pvpkill", by: opts.pvpBy });
      toast(`${opts.pvpBy}에게 쓰러졌다… 잃은 건 없어`);
    } else {
      const r = onDeath(player.embers, player.pos);
      player.embers = r.state;
      player.trace = r.trace;
      syncTrace();
      toast(r.trace ? `쓰러졌다… 잔불 ${r.trace.amount}개가 흩어졌다` : "쓰러졌다… 봉화에서 다시 일어난다");
    }
    playerMesh.rotation.z = Math.PI / 2;
    saveGame();
    setTimeout(() => {
      player.dead = false;
      player.hp = player.maxHp;
      const b = beacons.find((x) => x.def.id === player.respawnBeacon && x.lit) ?? beacons[0];
      player.pos.copy(b.pos).add(new THREE.Vector3(0, 0, 3));
      camera.position.copy(player.pos).addScaledVector(camForward(), -cam.dist * 0.74).setY(player.pos.y + cam.height);
      playerMesh.rotation.z = 0;
      if (opts.pvpBy) { player.skillInvT = Math.max(player.skillInvT, PVP.spawnProtectSec); toast(`부활 보호 ${PVP.spawnProtectSec}초`); }
    }, opts.pvpBy ? PVP.respawnSec * 1000 : 2500);
  }
}
