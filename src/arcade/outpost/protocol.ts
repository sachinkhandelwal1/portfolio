// Messages between the page (OutpostGame.tsx) and outpost.worker.ts.

export interface RoomContext {
  room?: number;
  title?: string;
  id?: string;
  script?: string;
  mode?: string;
}

export type ToWorker =
  | { type: "start"; home: Record<string, string> }
  | { type: "input"; line: string | null; files?: Record<string, string> }
  | { type: "write"; path: string; text: string };

export type FromWorker =
  | { type: "progress"; loaded: number; total: number }
  | { type: "ready" }
  | { type: "output"; data: Uint8Array }
  | { type: "input"; ctx: RoomContext; scriptText?: string }
  | { type: "edit"; path: string }
  | { type: "persist"; home: Record<string, string> }
  | { type: "busy" }
  | { type: "exit"; code: number }
  | { type: "error"; message: string };
