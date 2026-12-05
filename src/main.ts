import { showEnding } from "./game/ending";
import * as THREE from "three";
import { castSkill } from "./game/player";
import { updateBeacons } from "./game/beacons";
import { generateItem } from "./logic/items";
import { $, setClass, playerMesh, beacons, cam, env, camForward, camera, fx, loaded, player, renderer, saveGame, scene, toast, world } from "./game/core";
import { enemies, projectiles, pools, type Enemy, updateEnemies, updateProjectiles } from "./game/enemies";
import { hurtPlayer, releaseCharge, startCharge, toggleLockOn, tryAttack, tryDodge, updatePlayer } from "./game/player";
import { interact, updateBeacon, updateTrace } from "./game/sanctuary";
import { spawnLoot, updateLoot } from "./game/loot";
import { updateTide, tideNow, tideChests } from "./game/tide";
import { updateLighthouse, lighthouseLamp } from "./game/coastDecor";
import { spendPoint, toggleCharPanel, toggleInvPanel } from "./game/panels";
import { drawMinimap, updateDarkness, updateFloaters, updateHud } from "./game/hud";
import { fadedMat, updateCamera, updateOcclusion } from "./game/camera";
import "./game/input";
import "./game/hud";
import "./game/panels";
import "./game/classSelect";
import "./game/dialog";
import "./game/account";
import "./game/settings";
import "./game/touch";
import { updateRemotes, remoteInfo, onlineCount, remoteMotions } from "./game/net";
import { tutorialState } from "./game/tutorial";
import { updateNpcs, npcs } from "./game/npcs";
import { updateVillagers, residentPos } from "./game/villagers";
import { updateVillageLamps } from "./game/village";
import { updateRift, startRift, startWeekly, abandonRift, riftState, record as riftRecord } from "./game/rift";
import { renderQuestLog } from "./game/questflow";
import { dialogPrimary, openDialog, closeDialog } from "./game/dialog";
import { playEmote, killEnemy, hitEnemy, previewMotion, swingInfo, freezePreview } from "./game/player";
import { compileMotion, MOTION_DEFS } from "./logic/attackMotion";
import { createEnemy, bossOf } from "./game/enemies";
import { heightAt } from "./logic/terrain";
import { ambient, ambientState } from "./game/sfx";
import { ambienceFor } from "./logic/ambience";
import { regionAt } from "./logic/regions";
import { makeEnemyMesh, makeNpcMesh } from "./game/actors";
import npcJson from "../data/npcs.json";
import enemyJson from "../data/enemies.json";

const clock = new THREE.Clock();
// 검증용 수동 진행: held가 켜지면 자동 진행을 멈추고 __game.step(dt)로만 한 프레임씩 나아간다(같은 코드 경로)
let held = false, heldT = 0;
function frame() {
  if (held) { requestAnimationFrame(frame); return; }
  tick(Math.min(clock.getDelta(), 0.05), clock.elapsedTime);
  requestAnimationFrame(frame);
}
function tick(realDt: number, t: number) {
  // 히트스톱: 잠깐 게임 시간을 멈춘다 (카메라·이펙트는 계속)
  let dt = realDt;
  const paused = document.querySelector("#charPanel.open, #invPanel.open, #classSelect.open, #dialog.open") !== null;
  if (paused) dt = 0; // 창을 열면 게임 시간 정지
  else if (fx.hitstop > 0) {
    fx.hitstop -= realDt;
    dt = realDt * 0.05;
  } else if (fx.slowT > 0) { // 마무리 일격 뒤 잠깐 느려지는 여운
    fx.slowT -= realDt;
    dt = realDt * fx.slowScale;
  }
  updatePlayer(dt);
  updateEnemies(dt);
  updateRift(dt);
  updateProjectiles(dt);
  updateLoot(dt);
  updateTide(t);
  ambient(ambienceFor(regionAt(player.pos.x, player.pos.z).id, tideNow().level), realDt);
  updateLighthouse(!!beacons.find((b) => b.def.id === "lighthouseFoot")?.lit, t, dt);
  updateBeacon(dt);
  updateBeacons(beacons, t, realDt);
  updateTrace(dt, t);
  updateNpcs(dt, t);
  updateVillagers(dt, t);
  updateVillageLamps(t);
  updateRemotes(dt);
  fx.update(realDt);
  updateCamera(realDt);
  updateOcclusion();

  renderer.render(scene, camera);
  updateFloaters(realDt);
  updateHud();
  updateDarkness(realDt);
  drawMinimap();
}
renderQuestLog();
// 첫 프레임 카메라 위치
camera.position.copy(player.pos).addScaledVector(camForward(), -cam.dist * 0.74).setY(cam.height);
frame();
if (loaded) toast(`이어하기 — Lv ${player.lv.level}`);

// 테스트·스크린샷용 디버그 핸들 (게임 플레이에 영향 없음)
(window as any).__game = {
  tide: { now: tideNow, chests: tideChests },
  lighthouse: lighthouseLamp,
  titles: () => player.titles,
  ambient: () => ambientState(),
  titleSet: (id: string | null) => { player.titles = { ...player.titles, unlocked: id && !player.titles.unlocked.includes(id) ? [...player.titles.unlocked, id] : player.titles.unlocked, active: id }; },
  setClass,
  visibleCensus: () => { const fr = new THREE.Frustum(); fr.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const out: [string, number, number][] = []; scene.children.forEach((k: any) => { let n = 0, sh = 0; k.traverse((o: any) => { if (o.isMesh && o.visible && (o.frustumCulled === false || fr.intersectsObject(o))) { n++; if (o.castShadow) sh++; } }); if (n) out.push([k.name || k.type + ":" + k.children.length, n, sh]); }); return out.sort((a, b) => b[1] - a[1]).slice(0, 12); },
  sceneCensus: () => { const c: Record<string, number> = {}; scene.children.forEach((k: any) => { let n = 0; k.traverse((o: any) => { if (o.isMesh) n++; }); const key = k.isInstancedMesh ? "instanced" : k.type + (n > 150 ? ":big" : n > 40 ? ":mid" : n > 8 ? ":small" : ":tiny"); c[key] = (c[key] || 0) + n; c[key + "#"] = (c[key + "#"] || 0) + 1; }); return c; },
  meshBreakdown: () => scene.children.map((c: any) => { let n = 0, t = 0; c.traverse((o: any) => { if (o.isMesh) { n++; const g = o.geometry; t += (g.index ? g.index.count : g.attributes.position.count) / 3; } }); return [c.name || c.type, n, Math.round(t), c.children.length]; }).sort((a: any, b: any) => b[2] - a[2]).slice(0, 14),
  renderStats: () => { let meshes = 0; scene.traverse((o: any) => { if (o.isMesh) meshes++; }); return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, meshes }; },
  showEnding,
  fx,
  makeNpc: (id: string, x: number, z: number) => { const d = (npcJson as any).npcs.find((n: any) => n.id === id); const m = makeNpcMesh(d.color, d.style, id); m.position.set(x, heightAt(x, z), z); scene.add(m); return m; },
  playerMesh,
  makeModel: (id: string, x: number, z: number) => { const d = (enemyJson as any)[id]; const m = makeEnemyMesh(d.color, d.eyeColor, d.size, d.ai === "boss" ? "charger" : d.ai, id); m.root.position.set(x, heightAt(x, z), z); scene.add(m.root); return m.root; },
  rift: { start: startRift, weekly: startWeekly, abandon: abandonRift, state: riftState, record: () => riftRecord },
  player,
  enemies,
  projectiles, residentPos,
  pools,
  cam,
  attack: tryAttack,
  hold: (on: boolean) => { held = on; if (!on) clock.getDelta(); },
  step: (dt: number, n = 1) => { for (let i = 0; i < n; i++) { heldT += dt; tick(dt, 1000 + heldT); } },
  swing: swingInfo,
  motion: { freeze: freezePreview, ids: Object.keys(MOTION_DEFS), preview: (id: string, f: number) => previewMotion(compileMotion(id), f), total: (id: string) => compileMotion(id).total },
  boss: bossOf,
  bosses: () => enemies.filter((x) => x.boss),
  tutorial: tutorialState,
  heightAt,
  npcs,
  talk: (id: string) => openDialog(npcs.find((n) => n.def.id === id)!),
  dialogPrimary,
  closeDialog,
  kill: killEnemy,
  hit: hitEnemy,
  spawn: (id: string, x: number, z: number) => createEnemy(id as any, new THREE.Vector3(x, 0, z)),
  cast: castSkill,
  emote: playEmote,
  dodge: tryDodge,
  startCharge,
  releaseCharge,
  lockOn: toggleLockOn,
  toggleCharPanel,
  toggleInvPanel,
  spawnLoot: (rarity: string, baseId?: string) => spawnLoot(generateItem(Math.random, player.lv.level, { rarity: rarity as any, baseId }), player.pos.clone().add(new THREE.Vector3(1.2, 0, 1.2))),
  spendPoint,
  save: saveGame,
  renderer, net: { remoteInfo, onlineCount, remoteMotions },
  beacons,
  env,
  scene,
  interact,
  hurt: hurtPlayer,
  fadedCount: () => fadedMat.size,
  obstacles: world.obstacles,
  occluders: world.occluders,
  nearest(filter?: string) {
    let best: Enemy | null = null, bd = Infinity;
    for (const e of enemies) {
      if (e.state === "dead" || (filter && e.id !== filter)) continue;
      const d = e.pos.distanceTo(player.pos);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  },
  faceNearest() {
    const best = (window as any).__game.nearest();
    if (!best) return Infinity;
    const to = best.pos.clone().sub(player.pos);
    player.facing = Math.atan2(to.x, to.z);
    return to.length();
  },
};

