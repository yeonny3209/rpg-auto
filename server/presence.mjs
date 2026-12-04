// 실시간 접속(M8-2a): 접속자 위치 공유 + 채팅. 서버가 중계만 한다(전투/적은 아직 각자 클라이언트).
import { WebSocketServer } from "ws";
import fs from "node:fs";

export const MAX_PLAYERS = 10;
export const MAX_CHAT = 120;
const LIMIT = 400; // 월드 좌표 한계(이 밖은 잘라냄)
const CLS = new Set(["vanguard", "tracker", "igniter"]);

const num = (v, lim = LIMIT) => (typeof v === "number" && Number.isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : null);
export function cleanText(s) {
  if (typeof s !== "string") return null;
  const t = s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_CHAT);
  return t || null;
}

/** @param {import("node:http").Server & {authName(t: string): string|null}} httpServer */
export function attachPresence(httpServer, opts = {}) {
  const tickMs = opts.tickMs ?? 100;
  // 공유 월드 상태: 누군가 밝힌 봉화는 모두에게 켜져 있다(파일로 보존)
  const lit = new Set();
  /** 적 담당자: 적 번호(0~999) -> 담당 접속자 이름. 담당자가 그 적의 AI를 돌리고 상태를 스트리밍한다. */
  const owners = new Map();
  const kills = new Map(); // 적 인덱스 → 처치 횟수(늦게 들어온 사람의 리스폰 시드 맞춤)
  const isIdx = (i) => Number.isInteger(i) && i >= 0 && i < 1000;
  if (opts.worldFile && fs.existsSync(opts.worldFile)) { try { for (const id of JSON.parse(fs.readFileSync(opts.worldFile, "utf8")).lit ?? []) lit.add(String(id)); } catch { /* 깨졌으면 비움 */ } }
  if (Array.isArray(opts.initialLit)) for (const id of opts.initialLit) lit.add(String(id));
  const saveWorld = () => { if (opts.saveWorld) Promise.resolve().then(() => opts.saveWorld(JSON.stringify({ lit: [...lit] }))).catch((e) => console.error("월드 저장 실패:", e?.message ?? e)); else if (opts.worldFile) fs.writeFile(opts.worldFile, JSON.stringify({ lit: [...lit] }), () => {}); };
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048 });
  /** @type {Map<string, {ws: any, p: any, lastChat: number}>} */
  const players = new Map();

  httpServer.on("upgrade", (req, socket, head) => {
    const url = new URL(req.url ?? "/", "http://x");
    if (url.pathname !== "/ws") return socket.destroy();
    const name = httpServer.authName(url.searchParams.get("token") ?? "");
    if (!name) { socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n"); return socket.destroy(); }
    wss.handleUpgrade(req, socket, head, (ws) => join(ws, name));
  });

  const send = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
  const broadcast = (o, except) => { const m = JSON.stringify(o); for (const [n, c] of players) if (n !== except && c.ws.readyState === 1) c.ws.send(m); };
  const sys = (text) => broadcast({ t: "chat", from: "", text });

  function join(ws, name) {
    const old = players.get(name);
    if (old) { send(old.ws, { t: "kicked", why: "다른 곳에서 접속했다" }); old.ws.close(); players.delete(name); for (const [i, o] of [...owners]) if (o === name) { owners.delete(i); broadcast({ t: "free", i }); } }
    if (players.size >= MAX_PLAYERS) { send(ws, { t: "full" }); return ws.close(); }
    const c = { ws, p: { name, x: 0, z: 0, ry: 0, cls: "", lv: 1, hp: 1, pv: true, wg: 0, wb: 0, ti: -1 }, lastChat: 0, dirty: true };
    players.set(name, c);
    send(ws, { t: "hello", you: name, players: [...players.values()].map((o) => o.p), lit: [...lit], owners: Object.fromEntries(owners), kills: Object.fromEntries(kills) });
    sys(`${name}님이 들어왔다`);
    ws.on("message", (raw) => {
      let m; try { m = JSON.parse(raw.toString()); } catch { return; }
      if (!m || typeof m !== "object") return;
      if (m.t === "pos") {
        const x = num(m.x), z = num(m.z), ry = num(m.ry, 7);
        if (x === null || z === null) return;
        c.p = { name, x, z, ry: ry ?? 0, cls: CLS.has(m.cls) ? m.cls : "", lv: Math.max(1, Math.min(99, Math.floor(num(m.lv, 99) ?? 1))), hp: Math.max(0, Math.min(1, num(m.hp, 1) ?? 1)), pv: m.pv !== false && m.pv !== 0, wg: Math.max(0, Math.min(4, Math.floor(num(m.wg, 4) ?? 0))), wb: Math.max(0, Math.min(7, Math.floor(num(m.wb, 7) ?? 0))), ti: Math.max(-1, Math.min(99, Math.floor(num(m.ti, 99) ?? -1))) };
        c.dirty = true;
      } else if (m.t === "claim") {
        if (!isIdx(m.i)) return;
        const cur = owners.get(m.i);
        if (cur && cur !== name && players.has(cur)) return; // 이미 다른 사람이 담당 중
        owners.set(m.i, name);
        broadcast({ t: "own", i: m.i, by: name });
      } else if (m.t === "free") {
        if (!isIdx(m.i) || owners.get(m.i) !== name) return;
        owners.delete(m.i);
        broadcast({ t: "free", i: m.i });
      } else if (m.t === "es") { // 담당자가 보내는 적 상태 스트림
        if (!Array.isArray(m.list) || m.list.length > 60) return;
        const list = [];
        for (const e of m.list) {
          if (!Array.isArray(e) || (e.length !== 6 && e.length !== 7) || !isIdx(e[0]) || owners.get(e[0]) !== name) continue;
          const [i, x, z, hp, st, ry] = e;
          const nx = num(x), nz = num(z), nh = num(hp, 1e6), nr = num(ry, 7);
          if (nx === null || nz === null || nh === null || typeof st !== "string" || st.length > 10) continue;
          const pat = typeof e[6] === "string" && /^[a-z]{1,10}$/.test(e[6]) ? e[6] : null; // 보스 패턴(전조 표시용)
          list.push(pat ? [i, nx, nz, nh, st, nr ?? 0, pat] : [i, nx, nz, nh, st, nr ?? 0]);
        }
        if (list.length) broadcast({ t: "es", list }, name);
      } else if (m.t === "hit") { // 담당이 아닌 사람의 공격 → 담당자에게 전달
        const owner = owners.get(m.i), amount = num(m.amount, 100000);
        if (!isIdx(m.i) || !owner || owner === name || amount === null || amount <= 0) return;
        const oc = players.get(owner);
        if (oc) send(oc.ws, { t: "hit", i: m.i, amount: Math.round(amount), broke: !!m.broke, by: name });
      } else if (m.t === "kill") { // 담당자가 처치를 알림 → 전원에게. by = 보상을 받을 기여자들
        if (!isIdx(m.i) || owners.get(m.i) !== name || !Array.isArray(m.by)) return;
        owners.delete(m.i); kills.set(m.i, (kills.get(m.i) ?? 0) + 1);
        broadcast({ t: "kill", i: m.i, by: m.by.filter((n) => typeof n === "string" && players.has(n)).slice(0, MAX_PLAYERS) });
      } else if (m.t === "phit") { // 담당자의 적이 다른 접속자를 때림 → 맞은 사람에게 전달(회피 판정은 맞은 쪽에서)
        const amount = num(m.amount, 5000), target = typeof m.to === "string" ? players.get(m.to) : null;
        if (target && amount !== null && amount > 0 && m.to !== name) send(target.ws, { t: "phit", amount: Math.round(amount), enemy: typeof m.enemy === "string" ? m.enemy.slice(0, 20) : "" });
      } else if (m.t === "pvp") { // 사람 대 사람 공격: 맞은 사람에게만 전달(방어·배율은 맞은 쪽이 적용). 초당 횟수만 제한
        const amount = num(m.amount, 5000), target = typeof m.to === "string" ? players.get(m.to) : null;
        const t = Date.now(), w = (c.pvpWin ??= { t, n: 0 });
        if (t - w.t >= 1000) { w.t = t; w.n = 0; }
        if (++w.n > 14) return;
        if (target && amount !== null && amount > 0 && m.to !== name) send(target.ws, { t: "pvp", from: name, amount: Math.round(amount) });
      } else if (m.t === "pvpkill") { // 맞은 사람이 쓰러졌다고 알림 → 전원에게(기록용 안내)
        if (typeof m.by === "string" && m.by !== name && players.has(m.by)) broadcast({ t: "pvpkill", killer: m.by, victim: name });
      } else if (m.t === "pool") { // 보스 바닥 장판: 담당자가 깐 장판을 다른 접속자 화면에도 보여 주고(판정은 각자) 전달
        const x = num(m.x), z = num(m.z), r = num(m.r, 12), delay = num(m.delay, 5), mul = num(m.mul, 5);
        if (x === null || z === null || r === null || r <= 0 || delay === null || delay <= 0 || mul === null || mul <= 0 || typeof m.enemy !== "string" || !/^[A-Za-z0-9_]{1,20}$/.test(m.enemy)) return;
        broadcast({ t: "pool", x, z, r, delay, mul, enemy: m.enemy }, name);
      } else if (m.t === "mv") { // 공격·스킬 모션 시작: 다른 접속자 화면에서도 같은 동작을 재생한다(판정은 각자)
        const tempo = num(m.tempo, 4);
        if (typeof m.id !== "string" || !/^[a-z]{2}_[a-z0-9]{1,12}$/.test(m.id) || tempo === null || tempo < 0.4 || tempo > 3) return;
        broadcast({ t: "mv", name, id: m.id, tempo }, name);
      } else if (m.t === "beacon") {
        if (typeof m.id !== "string" || !/^[A-Za-z0-9_]{1,32}$/.test(m.id) || lit.has(m.id) || lit.size >= 64) return;
        lit.add(m.id); saveWorld();
        broadcast({ t: "beacon", id: m.id, by: name }, name);
      } else if (m.t === "chat") {
        const text = cleanText(m.text), t = Date.now();
        if (!text || t - c.lastChat < 800) return; // 도배 방지
        c.lastChat = t;
        broadcast({ t: "chat", from: name, text });
      }
    });
    ws.on("close", () => { if (players.get(name) === c) { players.delete(name);
      for (const [i, o] of [...owners]) if (o === name) { owners.delete(i); broadcast({ t: "free", i }); } sys(`${name}님이 나갔다`); broadcast({ t: "leave", name }); } });
    ws.on("error", () => ws.close());
  }

  const timer = setInterval(() => {
    const changed = [...players.values()].filter((c) => c.dirty);
    if (!changed.length) return;
    for (const c of changed) c.dirty = false;
    broadcast({ t: "snap", players: changed.map((c) => c.p) });
  }, tickMs);
  httpServer.on("close", () => { clearInterval(timer); wss.close(); });
  return { players, lit, owners, close() { clearInterval(timer); for (const c of players.values()) c.ws.close(); wss.close(); } };
}
