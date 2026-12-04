// 실시간 접속(M8-2a): 로그인 중이면 서버에 연결해 내 위치를 보내고, 다른 접속자를 보여 준다. 채팅 포함.
// 전투/적은 아직 각자 클라이언트에서 돈다(서버는 위치·채팅 중계만). 서버가 없거나 로그아웃이면 아무것도 하지 않는다.
import * as THREE from "three";
import { titleIndex, titleAtIndex } from "../logic/titles";
import { makeHero, type Hero, type Limbs } from "./heroModel";
import { classDef, type ClassId } from "../logic/classes";
import { $, camera, fx, player, scene, toast } from "./core";
import { heightAt } from "../logic/terrain";
import { pvpDamage } from "../logic/pvp";
import { settings, pvpBoard } from "./settings";
import { RARITIES, weaponBaseIndex, weaponBaseAt } from "../logic/items";
import { emoteFromChat, emoteHelp } from "../logic/emotes";
import { playEmote } from "./player";
import { recordKill, recordDeath } from "../logic/pvpRecord";
import { beacons } from "./core";
import { setLit } from "./beacons";
import { reportQuest } from "./questflow";
import { coop } from "./coop";
import { applyPose, weaponSpan } from "./attackRig";
import type { Trail } from "./fx";
import { compileMotion, classMotion, emptyPose, samplePose, type Motion, type Pose } from "../logic/attackMotion";
import { enemies, applyRemoteHit, applyKill, setOwner, applyStream, ownedStates, releaseAll, spawnRemotePool } from "./enemies";
import { hurtPlayer } from "./player";
import { playerInvulnerable, floater } from "./core";

const classColor = (cls: string) => (cls ? classDef(cls as ClassId).color : "#9aa3b2");
interface Remote { wg?: number; wb?: number; ti?: number; cls: string; pv: boolean; tag: THREE.Sprite; hero: Hero; rest: { p: THREE.Vector3; r: THREE.Euler }; mv: { m: Motion; t: number; tempo: number } | null; trail: Trail | null; tick: Hero["tick"]; limbs: Limbs; walk: number; group: THREE.Group; tx: number; tz: number; try: number; name: string; hp: number; bar: THREE.Mesh }
const trailPool: Trail[] = []; // 접속자가 나가면 궤적 리본을 비워 두었다가 다음 사람이 재사용한다
const _tb = new THREE.Vector3(), _tt = new THREE.Vector3();
const remotes = new Map<string, Remote>();
let ws: WebSocket | null = null, me = "", wantOn = false, retry: number | undefined, posTimer: number | undefined;
let auth = { token: "", base: "" };
let lastSent = { x: 1e9, z: 1e9, ry: 0, t: 0 };

/** 이름표 그림: PvP가 켜진 사람은 앞에 ⚔ 를 붙이고 붉은 기운을 준다(때릴 수 있다는 표시) */
function drawName(c: HTMLCanvasElement, text: string, pv: boolean, ti = -1) {
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, c.width, c.height);
  const label = pv ? `⚔ ${text}` : text, title = titleAtIndex(ti)?.name, y = title ? 42 : 32;
  g.font = "bold 30px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineWidth = 6; g.strokeStyle = "#000c"; g.strokeText(label, 128, y);
  g.fillStyle = pv ? "#ffb9a0" : "#ffe9b8"; g.fillText(label, 128, y);
  if (title) { g.font = "bold 22px sans-serif"; g.lineWidth = 5; g.strokeText(`「${title}」`, 128, 14); g.fillStyle = "#9fe0f0"; g.fillText(`「${title}」`, 128, 14); }
}
/** 다른 접속자 무기의 희귀도 단계(0~4) 반영 */
function setGrade(h: Hero, wg: unknown) { const t = Math.max(0, Math.min(RARITIES.length - 1, Math.floor(Number(wg) || 0))); h.grade(t, RARITIES[t].color); }
function nameSprite(text: string, pv = true, ti = -1): THREE.Sprite {
  const c = document.createElement("canvas"); c.width = 256; c.height = 64;
  drawName(c, text, pv, ti);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false }));
  sp.scale.set(2.6, 0.65, 1); sp.position.y = 2.3; sp.renderOrder = 10;
  return sp;
}
function makeRemote(p: { name: string; x: number; z: number; ry: number; cls: string; hp?: number; pv?: boolean; wg?: number; wb?: number; ti?: number }): Remote {
  const group = new THREE.Group();
  const hero = makeHero();
  hero.cloth.color.set(classColor(p.cls));
  hero.look(p.cls || null);
  setGrade(hero, p.wg); hero.shape(weaponBaseAt(p.wb));
  hero.sword.scale.z = p.cls ? classDef(p.cls as ClassId).attack.rangeMul : 1;
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.12), new THREE.MeshBasicMaterial({ color: "#d94a3a", depthTest: false, transparent: true }));
  bar.position.set(0, p.cls === "igniter" ? 2.7 : 2.4, 0); bar.renderOrder = 11;
  const tag = nameSprite(p.name, p.pv !== false, p.ti ?? -1); tag.position.y = p.cls === "igniter" ? 3.0 : 2.75;
  group.add(hero.root, tag, bar);
  group.position.set(p.x, heightAt(p.x, p.z), p.z);
  group.rotation.y = p.ry;
  scene.add(group);
  return { group, tx: p.x, tz: p.z, try: p.ry, name: p.name, hp: p.hp ?? 1, bar, limbs: hero.limbs, walk: 0, tick: hero.tick, cls: p.cls, pv: p.pv !== false, ti: p.ti ?? -1, tag, hero, rest: { p: hero.sword.position.clone(), r: hero.sword.rotation.clone() }, mv: null, trail: null };
}
function applyPlayers(list: any[]) {
  for (const p of list) {
    if (p.name === me) continue;
    const r = remotes.get(p.name);
    if (!r) remotes.set(p.name, makeRemote(p));
    else { r.cls = p.cls || r.cls; r.tx = p.x; r.tz = p.z; r.try = p.ry; r.hp = p.hp ?? 1; if (p.wg !== r.wg) { r.wg = p.wg; setGrade(r.hero, p.wg); } if (p.wb !== r.wb) { r.wb = p.wb; r.hero.shape(weaponBaseAt(p.wb)); } const pv = p.pv !== false, ti = p.ti ?? -1; if (pv !== r.pv || ti !== r.ti) { r.pv = pv; r.ti = ti; const m = r.tag.material as THREE.SpriteMaterial; drawName(m.map!.image as HTMLCanvasElement, r.name, pv, ti); m.map!.needsUpdate = true; } }
  }
}
function drop(name: string) {
  const r = remotes.get(name); if (!r) return;
  if (r.trail) { r.trail.clear(); trailPool.push(r.trail); r.trail = null; }
  scene.remove(r.group); r.group.traverse((o: any) => { o.geometry?.dispose?.(); o.material?.map?.dispose?.(); o.material?.dispose?.(); });
  remotes.delete(name);
}
/** 다른 사람이 밝힌(또는 서버에 기록된) 봉화를 내 월드에도 켠다. 점화 보상(경험치)은 없고 퀘스트 진행만 인정한다. */
function applyLit(ids: string[], by?: string) {
  for (const id of ids) {
    const b = beacons.find((x) => x.def.id === id);
    if (!b || b.lit) continue;
    setLit(b, true, !!by);
    reportQuest("beacon", id);
    if (by) toast(`${by}님이 봉화를 밝혔다 — ${b.def.name}`);
  }
}
/** 내가 봉화를 밝혔을 때 서버에 알린다 */
export function reportBeaconLit(id: string) { if (ws?.readyState === 1) ws.send(JSON.stringify({ t: "beacon", id })); }
function clearAll() { for (const n of [...remotes.keys()]) drop(n); }

// ---------- 채팅 ----------
const log = document.createElement("div"); log.id = "chatLog";
const input = document.createElement("input"); input.id = "chatInput"; input.maxLength = 120; input.placeholder = "채팅 (Enter 전송, Esc 취소)";
document.body.append(log, input);
function addChat(from: string, text: string) {
  const line = document.createElement("div");
  line.className = from ? "cl" : "cl sys";
  line.textContent = from ? `${from}: ${text}` : text;
  log.append(line);
  while (log.children.length > 7) log.firstChild!.remove();
  setTimeout(() => line.classList.add("old"), 12000);
}
function openChat() { if (!ws || ws.readyState !== 1) return; input.classList.add("open"); input.focus(); }
function closeChat() { input.classList.remove("open"); input.value = ""; input.blur(); }
addEventListener("keydown", (e) => {
  if (e.target === input) {
    if (e.key === "Enter") { const t = input.value.trim(); const em = emoteFromChat(t); if (em) playEmote(em.id); else if (t === "/도움") addChat("", `이모트: ${emoteHelp()}`); else if (t && ws?.readyState === 1) ws.send(JSON.stringify({ t: "chat", text: t })); closeChat(); }
    else if (e.key === "Escape") closeChat();
    return;
  }
  if (e.code === "Enter" && ws?.readyState === 1 && !(e.target as HTMLElement | null)?.closest?.("input")
      && !$("classSelect").classList.contains("open") && !$("dialog").classList.contains("open") && !document.getElementById("acctModal")?.classList.contains("open")) {
    e.preventDefault(); openChat();
  }
});

// ---------- 연결 ----------
function connect() {
  if (!wantOn || ws) return;
  const url = (auth.base || location.origin).replace(/^http/, "ws") + "/ws?token=" + auth.token;
  const sock = new WebSocket(url);
  ws = sock;
  sock.onopen = () => {
    posTimer = window.setInterval(() => { sendPos(); sendEnemies(); }, 100);
  };
  sock.onmessage = (ev) => {
    let m: any; try { m = JSON.parse(ev.data); } catch { return; }
    if (m.t === "hello") { me = m.you; coop.me = me; coop.connected = true; if (settings.pvp) toast("⚔ PvP 켜짐 — 다른 접속자도 때릴 수 있어 (설정에서 끌 수 있음)"); for (const [i, n] of Object.entries(m.kills ?? {})) { const en = enemies[+i]; if (en) en.kills = Math.max(en.kills, n as number); } for (const [i, by] of Object.entries(m.owners ?? {})) setOwner(+i, by as string); applyPlayers(m.players); applyLit(m.lit ?? []); for (const b of beacons) if (b.lit) reportBeaconLit(b.def.id); addChat("", `접속자 ${m.players.length}명 — Enter로 채팅`); }
    else if (m.t === "snap") applyPlayers(m.players);
    else if (m.t === "beacon") applyLit([m.id], m.by);
    else if (m.t === "own") setOwner(m.i, m.by);
    else if (m.t === "free") setOwner(m.i, null);
    else if (m.t === "es") applyStream(m.list);
    else if (m.t === "hit") { const e = enemies[m.i]; if (e && e.owner === me) applyRemoteHit(e, m.amount, !!m.broke, m.by); }
    else if (m.t === "kill") applyKill(m.i, m.by);
    else if (m.t === "phit") { if (playerInvulnerable()) floater(player.pos.clone().setY(player.pos.y + 2), "회피!", "exp"); else hurtPlayer(m.amount); }
    else if (m.t === "pvp") { // 다른 접속자의 공격: 방어·PvP 배율·상한은 내 쪽에서 적용
      if (player.dead || !settings.pvp || typeof m.from !== "string") return;
      if (playerInvulnerable()) floater(player.pos.clone().setY(player.pos.y + 2), "회피!", "exp");
      else hurtPlayer(pvpDamage(Number(m.amount), player.def, player.maxHp), { pvpBy: m.from });
    }
    else if (m.t === "pvpkill") { if (typeof m.killer === "string" && typeof m.victim === "string") { if (m.killer === coop.me) { const k = recordKill(pvpBoard.rec, m.victim); pvpBoard.rec = k.rec; if (k.note) toast(k.note); } else if (m.victim === coop.me) pvpBoard.rec = recordDeath(pvpBoard.rec, m.killer); const msg = m.killer === coop.me ? `${m.victim}을(를) 쓰러뜨렸다!` : `${m.killer}이(가) ${m.victim}을(를) 쓰러뜨렸다`; toast(msg); addChat("", msg); } }
    else if (m.t === "pool") spawnRemotePool(m.enemy, m.x, m.z, m.r, m.delay, m.mul);
    else if (m.t === "mv") { const r = remotes.get(m.name); if (r && typeof m.id === "string") { try { r.mv = { m: compileMotion(m.id), t: 0, tempo: Number(m.tempo) || 1 }; } catch { /* 모르는 모션이면 무시 */ } } }
    else if (m.t === "leave") drop(m.name);
    else if (m.t === "chat") addChat(m.from, m.text);
    else if (m.t === "kicked") { wantOn = false; toast(`접속 종료: ${m.why}`); }
    else if (m.t === "full") { wantOn = false; toast("서버가 가득 찼다 (최대 10명)"); }
  };
  sock.onclose = () => {
    if (ws === sock) ws = null;
    window.clearInterval(posTimer); clearAll(); me = ""; coop.connected = false; coop.me = ""; releaseAll();
    if (wantOn) { window.clearTimeout(retry); retry = window.setTimeout(connect, 3000); }
  };
  sock.onerror = () => sock.close();
}
function sendEnemies() {
  if (!ws || ws.readyState !== 1) return;
  const list = ownedStates();
  if (list.length) ws.send(JSON.stringify({ t: "es", list }));
}
function sendPos() {
  if (!ws || ws.readyState !== 1 || !player.cls) return;
  const t = performance.now(), x = player.pos.x, z = player.pos.z, ry = player.facing;
  const moved = Math.abs(x - lastSent.x) > 0.02 || Math.abs(z - lastSent.z) > 0.02 || Math.abs(ry - lastSent.ry) > 0.05;
  if (!moved && t - lastSent.t < 1000) return; // 가만히 있어도 1초에 한 번은 알린다
  lastSent = { x, z, ry, t };
  ws.send(JSON.stringify({ t: "pos", x: +x.toFixed(2), z: +z.toFixed(2), ry: +ry.toFixed(2), cls: player.cls, lv: player.lv.level, hp: +(player.hp / Math.max(1, player.maxHp)).toFixed(2), pv: settings.pvp ? 1 : 0, wb: weaponBaseIndex(player.equipment.weapon?.baseId), ti: titleIndex(player.titles.active), wg: Math.max(0, RARITIES.findIndex((r) => r.id === (player.equipment.weapon?.rarity ?? "common"))) }));
}
addEventListener("ember-auth", (e) => {
  const d = (e as CustomEvent).detail as { online: boolean; token: string | null; base: string };
  const on = !!(d.online && d.token);
  auth = { token: d.token ?? "", base: d.base };
  if (!on) { wantOn = false; const s = ws; ws = null; s?.close(); clearAll(); return; }
  if (wantOn && ws) return;
  wantOn = true; connect();
});

coop.send = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
coop.others = () => [...remotes.values()].map((r) => ({ name: r.name, x: r.group.position.x, z: r.group.position.z, pv: r.pv }));

const _rp: Pose = emptyPose();
/** 다른 접속자의 공격 모션 재생: 시작 신호(mv)를 받으면 같은 키프레임을 몸에 입힌다. 끝나면 서 있는 자세로 되돌린다. */
function stepRemoteMotion(r: Remote, dt: number) {
  const s = r.mv, h = r.hero;
  if (!s) return;
  s.t += dt * s.tempo;
  if (s.t >= s.m.total) {
    r.mv = null; r.trail?.clear();
    h.root.position.y = 0; h.root.rotation.set(0, 0, 0);
    h.sword.position.copy(r.rest.p); h.sword.rotation.copy(r.rest.r);
    for (const a of [r.limbs.armL, r.limbs.armR]) { a.quaternion.identity(); a.scale.set(1, 1, 1); }
    r.limbs.legL.rotation.set(0, 0, 0); r.limbs.legR.rotation.set(0, 0, 0);
    return;
  }
  samplePose(s.m, s.t, _rp);
  const d = s.m.def, tr = d.trail ?? [0, 1.1];
  const inTrail = tr[1] > tr[0] && s.t >= d.windup + d.strike * tr[0] && s.t <= d.windup + d.strike * tr[1] + 0.05;
  applyPose({ mesh: h.root, sword: h.sword, limbs: r.limbs }, _rp, { facing: 0, baseY: 0, grip2: classMotion((r.cls || "vanguard") as ClassId).grip2, walkLeg: 0, walkArm: 0, walkSword: 0, walkW: 0, bob: 0 });
  if (inTrail) { // 무기 궤적 리본
    if (!r.trail) r.trail = trailPool.pop() ?? fx.makeTrail();
    r.trail.color.set(classColor(r.cls)); r.trail.life = r.cls === "tracker" ? 0.16 : 0.24;
    r.group.updateMatrixWorld(true);
    weaponSpan(h.sword, classMotion((r.cls || "vanguard") as ClassId).span, _tb, _tt);
    r.trail.push(_tb, _tt);
  }
}
export function updateRemotes(dt: number) {
  const k = Math.min(1, dt * 10);
  for (const r of remotes.values()) {
    const g = r.group;
    const px = g.position.x, pz = g.position.z;
    g.position.x += (r.tx - g.position.x) * k;
    g.position.z += (r.tz - g.position.z) * k;
    const speed = Math.hypot(g.position.x - px, g.position.z - pz) / Math.max(dt, 1e-3); // 걷는 속도에 맞춰 팔다리를 흔든다
    r.walk += dt * Math.min(9, speed * 1.8);
    const amp = Math.min(0.9, speed * 0.16), sw = Math.sin(r.walk) * amp;
    r.tick(performance.now() / 1000 + r.walk * 0.01, Math.min(1, speed / 3));
    r.limbs.legL.rotation.x = sw; r.limbs.legR.rotation.x = -sw; r.limbs.armL.rotation.x = -sw * 0.8; r.limbs.armR.rotation.x = sw * 0.3;
    g.position.y = heightAt(g.position.x, g.position.z);
    let d = r.try - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    g.rotation.y += d * k;
    stepRemoteMotion(r, dt);
    r.bar.scale.x = Math.max(0.02, r.hp); r.bar.position.x = -0.6 * (1 - r.hp);
    r.bar.quaternion.copy(camera.quaternion).premultiply(g.quaternion.clone().invert()); // 막대가 늘 카메라를 보게
  }
}
export const onlineCount = () => (ws?.readyState === 1 ? remotes.size + 1 : 0);
export const remoteInfo = () => [...remotes.values()].map((r) => ({ name: r.name, ti: r.ti ?? -1, x: +r.group.position.x.toFixed(1), z: +r.group.position.z.toFixed(1) }));

/** 디버그: 지금 재생 중인 원격 모션 */
export const remoteMotions = () => [...remotes.values()].filter((r) => r.mv).map((r) => ({ name: r.name, id: r.mv!.m.id, t: +r.mv!.t.toFixed(2) }));
