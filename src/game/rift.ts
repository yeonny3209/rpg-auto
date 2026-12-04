// 재의 균열(M6-1): 균열지기에게 단계를 골라 입장 → 방 5개(웨이브) → 보스 → 보상. 죽거나 포기하면 끝.
import * as THREE from "three";
import enemyData from "../../data/enemies.json";
import { $, camera, cam, player, saveGame, toast } from "./core";
import { createEnemy, clearRiftEnemies, enemies, type Enemy, type EnemyDef, type EnemyId } from "./enemies";
import { generateRift, scaleStats, riftReward, recordClear, parseRecord, heatMods, heatOf, weekId, weeklyPlan, weeklyReward, riftLoot, RIFT, type RiftPlan, type RiftRecord } from "../logic/rift";
import { clampWalkable } from "../logic/regions";
import { bagAdd, isMatId, MATS } from "../logic/bag";
import { grantRewards, titleRift, titleCheck } from "./questflow";
import { sfx } from "./sfx";

const KEY = "emberlands.rift";
export let record: RiftRecord = (() => { try { return parseRecord(localStorage.getItem(KEY)); } catch { return parseRecord(null); } })();
const saveRecord = () => { try { localStorage.setItem(KEY, JSON.stringify(record)); } catch { /* 저장 불가 */ } };

interface Run { weekly?: number; heats: string[]; limit: number; plan: RiftPlan; room: number; t: number; wait: number; back: THREE.Vector3; ended: boolean }
let run: Run | null = null;
export const riftActive = () => run !== null;
export const riftState = () => (run ? { tier: run.plan.tier, theme: run.plan.theme, room: run.room, rooms: run.plan.rooms.length, t: run.t, alive: aliveCount() } : null);
const aliveCount = () => enemies.filter((e) => e.rift && e.state !== "dead").length;

function spawnWave(r: Run) {
  const isBoss = r.room >= r.plan.rooms.length;
  const room = isBoss ? null : r.plan.rooms[r.room];
  const ids = isBoss ? [r.plan.boss] : room!.enemies;
  const mul = room?.elite ? (RIFT.roomKinds.elite.eliteMul ?? 1.8) : 1;
  const c = new THREE.Vector3(player.pos.x, 0, player.pos.z);
  ids.forEach((id, i) => {
    const base = enemyData[id as EnemyId] as EnemyDef;
    const s = scaleStats(base as never, r.plan.tier, mul, r.heats);
    const def = { ...base, hp: s.hp, atk: s.atk, level: s.level, exp: s.exp, gold: s.gold, name: room?.elite ? `정예 ${base.name}` : base.name } as EnemyDef;
    const a = (i / ids.length) * Math.PI * 2 + Math.random() * 0.5, d = isBoss ? 13 : 10 + Math.random() * 4;
    const p = clampWalkable(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d);
    const e = createEnemy(id as EnemyId, new THREE.Vector3(p.x, 0, p.z), { def, rift: true });
    e.state = "chase";
    if (mul > 1) e.mesh.root.scale.multiplyScalar(1.25);
  });
  toast(isBoss ? `보스 — ${(enemyData[r.plan.boss as EnemyId] as EnemyDef).name}` : `방 ${r.room + 1}/${r.plan.rooms.length} — ${room!.kind === "elite" ? "정예" : room!.kind === "swarm" ? "무리" : room!.kind === "ranged" ? "원거리" : room!.kind === "charger" ? "돌격" : "혼성"}`);
  sfx.ignite();
}

export const thisWeek = () => weekId(Date.now());
export const weeklyDone = () => record.weekly === thisWeek();
/** 이번 주 균열: 모두에게 같은 방·열기, 주 1회 큰 보상 */
export function startWeekly(): boolean {
  if (weeklyDone()) return false;
  const w = weeklyPlan(thisWeek());
  return startRift(w.tier, w.heats, w);
}
export function startRift(tier: number, heats: string[] = [], weekly?: { week: number; seed: number }): boolean {
  if (run || player.dead) return false;
  tier = weekly ? tier : Math.max(1, Math.min(record.unlocked, tier));
  heats = heatOf(heats).map((h) => h.id);
  const plan = generateRift(weekly ? weekly.seed : (Math.random() * 1e6) | 0, tier, heats);
  run = { weekly: weekly?.week, heats, limit: heatMods(heats).timeLimit, plan, room: 0, t: 0, wait: 1.5, back: player.pos.clone(), ended: false };
  const a = RIFT.arena;
  player.pos.set(a.x, 0, a.z + 8);
  player.hp = player.maxHp;
  cam.target = null;
  toast(`${weekly ? "주간 " : ""}재의 균열 ${tier}단계 — ${plan.themeName}${heats.length ? ` · 열기: ${heatOf(heats).map((h) => h.name).join(", ")}` : ""}`);
  ui();
  return true;
}

function leave(msg: string) {
  if (!run) return;
  clearRiftEnemies();
  if (!player.dead) { player.pos.copy(run.back); player.hp = Math.max(player.hp, 1); }
  run = null;
  toast(msg);
  hide();
}

export function abandonRift() { if (run && !run.ended) leave("균열에서 빠져나왔다"); }

function clear(r: Run) {
  r.ended = true;
  const rw = r.weekly !== undefined ? weeklyReward(r.plan.tier, r.t, r.heats) : riftReward(r.plan.tier, r.t, 0, r.heats);
  const prevRec = record;
  if (r.weekly !== undefined) record = { ...prevRec, weekly: r.weekly, clears: prevRec.clears + 1 }; // 주간은 단계 해금·최고 단계·최단 기록에 반영하지 않는다
  else {
    record = recordClear(prevRec, r.plan.tier, r.t);
    if (r.heats.length) record = { ...record, bestTime: prevRec.bestTime }; // 열기를 켠 판은 최단 기록에 넣지 않는다
  }
  saveRecord();
  grantRewards({ gold: rw.gold, exp: rw.exp });
  if (rw.book) player.bag = bagAdd(player.bag, "skillBook", rw.book).bag;
  const loot = riftLoot(r.plan.theme, r.plan.tier, r.weekly !== undefined ? 2 : 1);
  const lootTxt: string[] = [];
  for (const [id, n] of Object.entries(loot)) if (isMatId(id)) { player.bag = bagAdd(player.bag, id, n).bag; lootTxt.push(`${MATS[id].name} +${n}`); }
  if (r.weekly === undefined) titleRift(r.plan.tier, r.plan.theme); else titleCheck();
  sfx.levelUp();
  toast(`균열 ${r.plan.tier}단계 클리어! ${fmt(r.t)} · ◆ +${rw.gold} · 경험치 +${rw.exp}${rw.book ? " · 비급 +1" : ""}${lootTxt.length ? " · " + lootTxt.join(" · ") : ""}`);
  saveGame();
  r.wait = 5;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function updateRift(dt: number) {
  if (!run) return;
  const r = run;
  if (player.dead && !r.ended) { leave(`균열에서 쓰러졌다 — ${r.plan.tier}단계`); return; }
  if (r.ended) { r.wait -= dt; if (r.wait <= 0) leave("균열이 닫혔다. 마을로 돌아왔다"); return; }
  r.t += dt;
  if (r.t > r.limit) { leave(`시간 초과 — 균열에서 밀려났다 (${r.plan.tier}단계)`); return; }
  if (r.wait > 0) { r.wait -= dt; if (r.wait <= 0) spawnWave(r); ui(); return; }
  if (aliveCount() === 0) {
    r.room++;
    if (r.room > r.plan.rooms.length) clear(r); // 보스까지 끝
    else r.wait = 2.5;
  }
  ui();
}

// ---------- HUD ----------
function bar(): HTMLElement {
  let el = document.getElementById("riftBar");
  if (!el) {
    el = document.createElement("div"); el.id = "riftBar";
    el.innerHTML = `<span id="riftTxt"></span><button id="riftQuit">포기</button>`;
    document.body.appendChild(el);
    el.querySelector("button")!.addEventListener("click", abandonRift);
  }
  return el;
}
function ui() {
  if (!run) return;
  const el = bar(); el.style.display = "flex";
  const r = run, boss = r.room >= r.plan.rooms.length;
  $("riftTxt").textContent = r.ended ? `균열 ${r.plan.tier}단계 클리어 · ${fmt(r.t)}` : `${r.weekly !== undefined ? "주간 " : ""}재의 균열 ${r.plan.tier}단계 · ${boss ? "보스" : `방 ${Math.min(r.room + 1, r.plan.rooms.length)}/${r.plan.rooms.length}`} · 남은 적 ${aliveCount()} · ${r.limit < Infinity ? `남은 ${fmt(Math.max(0, r.limit - r.t))}` : fmt(r.t)}${r.heats.length ? ` · 열기 ${r.heats.length}` : ""}`;
  $("riftQuit").style.display = r.ended ? "none" : "";
}
function hide() { const el = document.getElementById("riftBar"); if (el) el.style.display = "none"; }
export { type Enemy };
