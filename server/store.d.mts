export interface Store { kind: "file" | "remote"; load(key: string): Promise<string | null>; save(key: string, text: string): Promise<void> }
export function makeStore(o: { dataDir: string; url?: string; token?: string; prefix?: string; fetchImpl?: typeof fetch }): Store;
