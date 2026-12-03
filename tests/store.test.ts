import { describe, it, expect } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { makeStore } from "../server/store.mjs";
import { createApp } from "../server/app.mjs";

describe("저장소 선택", () => {
  it("주소·토큰이 없으면 파일에 저장하고 다시 읽는다", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "st-"));
    const s = makeStore({ dataDir: dir });
    expect(s.kind).toBe("file");
    expect(await s.load("a")).toBeNull();
    await s.save("a", '{"x":1}');
    expect(await s.load("a")).toBe('{"x":1}');
  });
  it("Upstash REST 형식(POST [명령…], Bearer 토큰)으로 저장·읽기를 부른다", async () => {
    const mem = new Map<string, string>(), calls: any[] = [];
    const fetchImpl = (async (url: string, init: any) => {
      calls.push({ url, auth: init.headers.authorization, cmd: JSON.parse(init.body) });
      const [op, k, v] = JSON.parse(init.body);
      if (op === "SET") { mem.set(k, v); return new Response(JSON.stringify({ result: "OK" })); }
      return new Response(JSON.stringify({ result: mem.get(k) ?? null }));
    }) as unknown as typeof fetch;
    const s = makeStore({ dataDir: "/nonexistent", url: "https://x.upstash.io/", token: "T", fetchImpl });
    expect(s.kind).toBe("remote");
    await s.save("accounts", "{}");
    expect(await s.load("accounts")).toBe("{}");
    expect(await s.load("none")).toBeNull();
    expect(calls[0]).toMatchObject({ url: "https://x.upstash.io", auth: "Bearer T", cmd: ["SET", "emberlands:accounts", "{}"] });
  });
  it("오류 응답이면 예외를 던진다", async () => {
    const fetchImpl = (async () => new Response("no", { status: 401 })) as unknown as typeof fetch;
    const s = makeStore({ dataDir: "/x", url: "https://x", token: "T", fetchImpl });
    await expect(s.load("a")).rejects.toThrow();
  });
  it("앱이 외부 저장 함수로 계정을 내보내고, 그 내용으로 다시 시작해도 로그인된다", async () => {
    let saved = "";
    const a = createApp({ save: async (j: string) => { saved = j; } });
    await new Promise<void>((r) => a.listen(0, r));
    const port = (a.address() as any).port;
    const reg = await fetch(`http://127.0.0.1:${port}/api/register`, { method: "POST", body: JSON.stringify({ name: "저장확인", password: "pw12345" }) });
    expect(reg.status).toBe(201);
    await a.flush();
    expect(saved).toContain("저장확인");
    a.close();
    const b = createApp({ initial: JSON.parse(saved) });
    await new Promise<void>((r) => b.listen(0, r));
    const p2 = (b.address() as any).port;
    const login = await fetch(`http://127.0.0.1:${p2}/api/login`, { method: "POST", body: JSON.stringify({ name: "저장확인", password: "pw12345" }) });
    expect(login.status).toBe(200);
    b.close();
  });
});
