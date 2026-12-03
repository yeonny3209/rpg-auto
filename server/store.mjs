// 저장소 선택: 환경변수에 Upstash Redis(REST) 주소가 있으면 거기에, 없으면 DATA_DIR 파일에 저장한다.
// Render 무료 플랜처럼 디스크가 임시인 곳에서도 계정·세이브·월드가 재시작 뒤에 남게 하려는 장치. 의존성 없이 fetch만 쓴다.
import fs from "node:fs";
import path from "node:path";

/** @param {{dataDir: string, url?: string, token?: string, prefix?: string, fetchImpl?: typeof fetch}} o */
export function makeStore(o) {
  const url = (o.url ?? "").replace(/\/+$/, ""), token = o.token ?? "";
  if (url && token) return remoteStore(url, token, o.prefix ?? "emberlands:", o.fetchImpl ?? fetch);
  fs.mkdirSync(o.dataDir, { recursive: true });
  return fileStore(o.dataDir);
}

function fileStore(dir) {
  const file = (k) => path.join(dir, k + ".json");
  return {
    kind: "file",
    async load(k) { try { return fs.readFileSync(file(k), "utf8"); } catch { return null; } },
    async save(k, text) { const tmp = file(k) + ".tmp"; await fs.promises.writeFile(tmp, text); fs.renameSync(tmp, file(k)); },
  };
}

function remoteStore(url, token, prefix, doFetch) {
  const call = async (cmd) => {
    const r = await doFetch(url, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(cmd) });
    if (!r.ok) throw new Error(`store ${r.status}`);
    const j = await r.json();
    if (j.error) throw new Error(`store ${j.error}`);
    return j.result;
  };
  return {
    kind: "remote",
    async load(k) { const v = await call(["GET", prefix + k]); return typeof v === "string" ? v : null; },
    async save(k, text) { await call(["SET", prefix + k, text]); },
  };
}
