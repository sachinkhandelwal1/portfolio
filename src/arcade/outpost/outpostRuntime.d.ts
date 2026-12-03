// Types for outpostRuntime.js (kept as plain JS so Node tests can run it).

export interface RuntimeOptions {
  ZeroPerl: { create(options?: Record<string, unknown>): Promise<unknown> };
  gameFiles: Record<string, string>;
  glueFiles: Record<string, string>;
  home?: Record<string, string>;
  onOutput: (bytes: Uint8Array) => void;
  requestInput: (ctx: Record<string, unknown>) => Promise<string | null>;
  onEdit?: (path: string) => void;
  onPersist?: (home: Record<string, string>) => void;
  onSpawn?: (info: { args: string[]; ms: number; exit: number }) => void;
}

export declare class OutpostRuntime {
  constructor(options: RuntimeOptions);
  homeSnapshot(): Record<string, string>;
  writeFile(path: string, text: string): void;
  readFile(path: string): string | null;
  run(args?: string[]): Promise<number>;
}
