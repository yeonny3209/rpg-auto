import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.mjs";
import { attachPresence } from "./presence.mjs";
import { makeStore } from "./store.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.PORT ?? 8080);
const dataDir = process.env.DATA_DIR ?? path.join(root, "server-data");
// UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN 이 있으면 외부 저장소(디스크가 임시인 무료 호스팅용), 없으면 DATA_DIR 파일
const store = makeStore({ dataDir, url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN });
const parse = (t) => { try { return t ? JSON.parse(t) : null; } catch { return null; } };
const initial = parse(await store.load("accounts"));
const world = parse(await store.load("world"));
const server = createApp({ initial: initial ?? {}, save: (json) => store.save("accounts", json), staticDir: path.join(root, "dist") });
attachPresence(server, { initialLit: world?.lit ?? [], saveWorld: (json) => store.save("world", json) });
server.listen(port, "0.0.0.0", () => console.log(`잔불의 대지 서버: http://localhost:${port} (저장: ${store.kind === "remote" ? "외부 저장소(Upstash)" : dataDir})`));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, async () => { await server.flush(); process.exit(0); });
