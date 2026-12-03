import { useCallback, useEffect, useRef, useState } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { EditorView, basicSetup } from "codemirror";
import { keymap } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import { StreamLanguage } from "@codemirror/language";
import { perl } from "@codemirror/legacy-modes/mode/perl";
import { oneDark } from "@codemirror/theme-one-dark";
import type { FromWorker, RoomContext, ToWorker } from "./protocol";
import "./OutpostGame.css";

const SAVE_KEY = "outpost-oasis7-home";
const QUICK = ["task", "lesson", "run", "check", "hint", "map", "next", "help"];

function loadHome(): Record<string, string> {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}
function saveHome(home: Record<string, string>) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(home));
  } catch {
    /* storage full or blocked: progress just won't persist */
  }
}

type Phase = "loading" | "running" | "ended" | "error";

/** Outpost Oasis-7, the Perl adventure, running on WebAssembly Perl. */
export function OutpostGame() {
  const termHost = useRef<HTMLDivElement>(null);
  const editorHost = useRef<HTMLDivElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const termRef = useRef<Terminal | null>(null);
  const editorRef = useRef<EditorView | null>(null);
  // Line editing state for the terminal.
  const line = useRef({ buf: "", cur: 0, history: [] as string[], hist: -1, waiting: false, queue: [] as string[] });
  // Which file the editor shows, and whether it has unsent edits.
  const file = useRef<{ path: string | null; dirty: boolean }>({ path: null, dirty: false });

  const [phase, setPhase] = useState<Phase>("loading");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [ctx, setCtx] = useState<RoomContext>({});
  const [waiting, setWaiting] = useState(false);
  const [busySince, setBusySince] = useState<number | null>(null);
  const [slow, setSlow] = useState(false);

  // The terminal's onData handler needs the current phase without re-binding.
  const phaseRef = useRef<Phase>(phase);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const setEditorText = (text: string) => {
    const view = editorRef.current;
    if (!view) return;
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
    file.current.dirty = false;
  };

  // Send a line of input to the game, saving the editor first so `run` and
  // `check` always test what's on screen.
  const submit = useCallback((text: string) => {
    const l = line.current;
    if (!l.waiting) {
      l.queue.push(text);
      return;
    }
    l.waiting = false;
    setWaiting(false);
    setBusySince(Date.now());
    const files: Record<string, string> = {};
    if (file.current.path && editorRef.current && file.current.dirty) {
      files[file.current.path] = editorRef.current.state.doc.toString();
      file.current.dirty = false;
    }
    workerRef.current?.postMessage({ type: "input", line: text, files } satisfies ToWorker);
  }, []);

  const runCommand = useCallback(
    (cmd: string) => {
      const term = termRef.current;
      const l = line.current;
      if (!term || !l.waiting) return;
      // Replace whatever is typed with the command, echo it, then send it.
      if (l.cur) term.write(`\x1b[${l.cur}D`);
      term.write(`\x1b[K${cmd}\r\n`);
      l.buf = "";
      l.cur = 0;
      submit(cmd);
      term.focus();
    },
    [submit],
  );

  const startWorker = useCallback(() => {
    workerRef.current?.terminate();
    const term = termRef.current;
    const worker = new Worker(new URL("./outpost.worker.ts", import.meta.url), { type: "module" });
    workerRef.current = worker;
    line.current.waiting = false;
    line.current.queue = [];
    setPhase("loading");
    setWaiting(false);
    setBusySince(null);
    setSlow(false);
    worker.onmessage = (e: MessageEvent<FromWorker>) => {
      const m = e.data;
      switch (m.type) {
        case "progress":
          setProgress(m.total ? m.loaded / m.total : 0);
          break;
        case "ready":
          setPhase("running");
          break;
        case "output":
          term?.write(m.data);
          break;
        case "input": {
          setCtx(m.ctx);
          const path = m.ctx.script ?? null;
          if (path && m.scriptText !== undefined) {
            if (file.current.path !== path || !file.current.dirty) {
              file.current.path = path;
              setEditorText(m.scriptText);
            }
          }
          setBusySince(null);
          setSlow(false);
          const l = line.current;
          l.waiting = true;
          setWaiting(true);
          const next = l.queue.shift();
          if (next !== undefined) {
            term?.write(next + "\r\n");
            submit(next);
          }
          break;
        }
        case "edit":
          editorRef.current?.focus();
          break;
        case "persist":
          saveHome(m.home);
          break;
        case "busy":
          break;
        case "exit":
          setPhase("ended");
          setBusySince(null);
          term?.write("\r\n\x1b[90m[ session ended -- press Enter or Restart to play again ]\x1b[0m\r\n");
          break;
        case "error":
          setError(m.message);
          setPhase("error");
          break;
      }
    };
    worker.onerror = (e) => {
      setError(e.message || "The Perl worker crashed.");
      setPhase("error");
    };
    worker.postMessage({ type: "start", home: loadHome() } satisfies ToWorker);
  }, [submit]);

  // Terminal + editor setup.
  useEffect(() => {
    const term = new Terminal({
      convertEol: true,
      cursorBlink: true,
      fontFamily: '"JetBrains Mono", "Cascadia Mono", Consolas, Menlo, monospace',
      fontSize: window.innerWidth < 640 ? 12 : 14,
      lineHeight: 1.15,
      scrollback: 5000,
      theme: { background: "#0b1220", foreground: "#e5e9f0", cursor: "#facc15", selectionBackground: "#334155" },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(termHost.current!);
    termRef.current = term;
    const doFit = () => {
      try {
        fit.fit();
      } catch {
        /* not visible yet */
      }
    };
    doFit();
    const ro = new ResizeObserver(doFit);
    ro.observe(termHost.current!);

    const redraw = (oldCur: number) => {
      const l = line.current;
      let s = oldCur ? `\x1b[${oldCur}D` : "";
      s += l.buf + "\x1b[K";
      const back = l.buf.length - l.cur;
      if (back) s += `\x1b[${back}D`;
      term.write(s);
    };
    const onData = term.onData((data) => {
      const l = line.current;
      if (data === "\r") {
        const text = l.buf;
        term.write("\r\n");
        l.buf = "";
        l.cur = 0;
        l.hist = -1;
        if (text.trim()) l.history.unshift(text);
        if (phaseRef.current === "ended") startWorker();
        else submit(text);
        return;
      }
      const old = l.cur;
      if (data === "\x7f" || data === "\b") {
        if (!l.cur) return;
        l.buf = l.buf.slice(0, l.cur - 1) + l.buf.slice(l.cur);
        l.cur--;
      } else if (data === "\x1b[D") {
        if (l.cur) { l.cur--; term.write("\x1b[D"); }
        return;
      } else if (data === "\x1b[C") {
        if (l.cur < l.buf.length) { l.cur++; term.write("\x1b[C"); }
        return;
      } else if (data === "\x1b[A" || data === "\x1b[B") {
        const h = l.hist + (data === "\x1b[A" ? 1 : -1);
        if (h < -1 || h >= l.history.length) return;
        l.hist = h;
        l.buf = h === -1 ? "" : l.history[h];
        l.cur = l.buf.length;
      } else if (data === "\x1b[H" || data === "\x01") {
        if (l.cur) term.write(`\x1b[${l.cur}D`);
        l.cur = 0;
        return;
      } else if (data === "\x1b[F" || data === "\x05") {
        if (l.buf.length - l.cur) term.write(`\x1b[${l.buf.length - l.cur}C`);
        l.cur = l.buf.length;
        return;
      } else if (data === "\x03" || data === "\x15") {
        l.buf = "";
        l.cur = 0;
      } else if (data.startsWith("\x1b")) {
        return;
      } else {
        // Typed or pasted text; pasted newlines submit lines one at a time.
        const parts = data.replace(/\r\n?/g, "\n").split("\n");
        for (let i = 0; i < parts.length; i++) {
          // Drop control characters (tabs, escapes) from typed or pasted text.
          const text = [...parts[i]].filter((ch) => ch >= " ").join("");
          l.buf = l.buf.slice(0, l.cur) + text + l.buf.slice(l.cur);
          l.cur += text.length;
          if (i < parts.length - 1) {
            redraw(old);
            term.write("\r\n");
            const full = l.buf;
            l.buf = "";
            l.cur = 0;
            submit(full);
            return;
          }
        }
      }
      redraw(old);
    });

    const editor = new EditorView({
      parent: editorHost.current!,
      state: EditorState.create({
        doc: "# Your script appears here once the game starts.\n",
        extensions: [
          // Ctrl/Cmd+S: save now instead of opening the browser's save dialog.
          keymap.of([
            {
              key: "Mod-s",
              run: (view) => {
                if (file.current.path) {
                  workerRef.current?.postMessage({ type: "write", path: file.current.path, text: view.state.doc.toString() } satisfies ToWorker);
                  file.current.dirty = false;
                }
                return true;
              },
            },
          ]),
          basicSetup,
          StreamLanguage.define(perl),
          oneDark,
          EditorView.updateListener.of((u) => {
            // setEditorText() clears this again right after its own change.
            if (u.docChanged) file.current.dirty = true;
          }),
          EditorView.theme({ "&": { height: "100%" }, ".cm-scroller": { fontFamily: '"JetBrains Mono", Consolas, Menlo, monospace' } }),
        ],
      }),
    });
    editorRef.current = editor;

    startWorker();
    term.focus();
    return () => {
      onData.dispose();
      ro.disconnect();
      workerRef.current?.terminate();
      workerRef.current = null;
      term.dispose();
      editor.destroy();
    };
  }, [startWorker, submit]);

  // Offer a restart if Perl seems stuck (e.g. an infinite loop the watchdog can't see).
  useEffect(() => {
    if (busySince === null) return;
    const t = setTimeout(() => setSlow(true), 20000);
    return () => clearTimeout(t);
  }, [busySince]);

  const restart = () => {
    termRef.current?.write("\r\n\x1b[33m[ restarting the outpost... your progress is saved ]\x1b[0m\r\n");
    startWorker();
    termRef.current?.focus();
  };

  const resetAll = () => {
    if (!window.confirm("Erase all Outpost Oasis-7 progress and scripts in this browser?")) return;
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      /* ignore */
    }
    termRef.current?.reset();
    file.current = { path: null, dirty: false };
    startWorker();
  };

  const scriptName = ctx.script ? ctx.script.replace(/^\/home\//, "") : "";

  return (
    <div className="outpost">
      <div className="outpost__bar">
        <div className="outpost__quick" role="toolbar" aria-label="Game commands">
          {QUICK.map((c) => (
            <button key={c} type="button" className="outpost__cmd" disabled={!waiting} onClick={() => runCommand(c)}>
              {c}
            </button>
          ))}
        </div>
        <div className="outpost__status">
          {phase === "running" && !waiting && <span className="outpost__busy">DROM is working…</span>}
          {slow && (
            <span className="outpost__slow">
              Taking too long?{" "}
              <button type="button" className="outpost__link" onClick={restart}>
                Restart
              </button>
            </span>
          )}
          <button type="button" className="outpost__cmd outpost__cmd--ghost" onClick={restart}>
            Restart
          </button>
          <button type="button" className="outpost__cmd outpost__cmd--ghost" onClick={resetAll}>
            Reset progress
          </button>
        </div>
      </div>

      <div className="outpost__panes">
        <div className="outpost__term-wrap">
          <div ref={termHost} className="outpost__term" onClick={() => termRef.current?.focus()} />
          {phase === "loading" && (
            <div className="outpost__overlay">
              <p>Booting a Perl 5 interpreter compiled to WebAssembly…</p>
              <div className="outpost__progress" aria-hidden="true">
                <span style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
              <p className="outpost__hint">About 25 MB, downloaded once.</p>
            </div>
          )}
          {phase === "error" && (
            <div className="outpost__overlay">
              <p>Something went wrong: {error}</p>
              <button type="button" className="outpost__cmd" onClick={restart}>
                Try again
              </button>
            </div>
          )}
        </div>

        <div className="outpost__editor-wrap">
          <div className="outpost__editor-head">
            <span className="outpost__file">{scriptName || "solve.pl"}</span>
            <span className="outpost__hint">Saved automatically when you type a command</span>
          </div>
          <div ref={editorHost} className="outpost__editor" />
        </div>
      </div>
    </div>
  );
}
