// Web Worker that runs the Outpost Oasis-7 Perl game, so the page stays
// responsive while Perl runs. Talks to OutpostGame.tsx with the messages
// typed in protocol.ts.

import { ZeroPerl } from "@6over3/zeroperl-ts";
import wasmUrl from "@6over3/zeroperl-ts/zeroperl.wasm?url";
import { OutpostRuntime } from "./outpostRuntime.js";
import type { FromWorker, ToWorker } from "./protocol";

// Typed view of the worker global (the app's tsconfig uses the DOM lib).
const scope = self as unknown as {
  postMessage(message: unknown, transfer: Transferable[]): void;
  onmessage: ((e: MessageEvent<ToWorker>) => void) | null;
};

// The game sources (synced from ../Perl Game by scripts/sync-arcade.mjs)
// and the browser glue modules, bundled as text.
const rawGame = import.meta.glob("./game/**/*.{pl,pm,pz}", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const rawGlue = import.meta.glob("./perl/*.pm", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const gameFiles = Object.fromEntries(Object.entries(rawGame).map(([k, v]) => [k.replace(/^\.\/game\//, ""), v]));
const glueFiles = Object.fromEntries(Object.entries(rawGlue).map(([k, v]) => [k.replace(/^\.\/perl\//, ""), v]));

const post = (m: FromWorker, transfer: Transferable[] = []) => scope.postMessage(m, transfer);

let runtime: OutpostRuntime | null = null;
let pendingInput: ((line: string | null) => void) | null = null;

// Fetch the 25 MB interpreter once per worker (zeroperl caches the bytes).
let wasmBytes: Promise<ArrayBuffer> | null = null;
function fetchWasm(): Promise<ArrayBuffer> {
  wasmBytes ??= (async () => {
    const res = await fetch(wasmUrl);
    if (!res.ok || !res.body) throw new Error(`Could not download Perl (${res.status})`);
    const total = Number(res.headers.get("content-length")) || 0;
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      post({ type: "progress", loaded: got, total });
    }
    const all = new Uint8Array(got);
    let o = 0;
    for (const c of chunks) { all.set(c, o); o += c.length; }
    return all.buffer;
  })();
  return wasmBytes;
}

async function start(home: Record<string, string>) {
  const bytes = await fetchWasm();
  // zeroperl only uses fetch() when it sees window/document; in a worker it
  // falls back to runtime file APIs. Hand it the downloaded bytes that way.
  (globalThis as Record<string, unknown>).Bun = { file: () => ({ arrayBuffer: async () => bytes }) };
  runtime = new OutpostRuntime({
    ZeroPerl,
    gameFiles,
    glueFiles,
    home,
    onOutput: (b: Uint8Array) => {
      const copy = b.slice();
      post({ type: "output", data: copy }, [copy.buffer]);
    },
    requestInput: (ctx: Record<string, unknown>) =>
      new Promise<string | null>((resolve) => {
        pendingInput = resolve;
        const script = typeof ctx.script === "string" ? ctx.script : undefined;
        post({
          type: "input",
          ctx,
          scriptText: script ? runtime?.readFile(script) ?? undefined : undefined,
        });
      }),
    onEdit: (path: string) => post({ type: "edit", path }),
    onPersist: (snapshot: Record<string, string>) => post({ type: "persist", home: snapshot }),
    onSpawn: () => post({ type: "busy" }),
  });
  post({ type: "ready" });
  const code = await runtime.run([]);
  post({ type: "exit", code });
}

scope.onmessage = (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  if (m.type === "start") {
    start(m.home).catch((err: unknown) => post({ type: "error", message: String((err as Error)?.message ?? err) }));
  } else if (m.type === "input") {
    if (m.files && runtime) for (const [path, text] of Object.entries(m.files)) runtime.writeFile(path, text);
    const resolve = pendingInput;
    pendingInput = null;
    resolve?.(m.line);
  } else if (m.type === "write") {
    runtime?.writeFile(m.path, m.text);
  }
};
