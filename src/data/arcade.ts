import type { ArcadeGame } from "../types";

/** Games playable in the Arcade tab. Each runs entirely in the browser. */
export const arcadeGames: ArcadeGame[] = [
  {
    id: "outpost",
    title: "Outpost Oasis-7",
    tagline: "A Perl adventure in text, systems & automation",
    description:
      "A sandstorm has knocked out a desert outpost and every system there runs on Perl. " +
      "Work through 25 rooms with DROM-1, a camel-shaped maintenance droid, writing real Perl " +
      "scripts that are checked against hidden, randomized test cases: from print \"hello\" " +
      "to log analysers, log rotation, config templating and a CI pipeline runner.",
    skills: ["Perl", "WebAssembly", "Game design", "Test harness"],
    cover: "arcade/covers/outpost.webp",
    howTo: [
      "Type commands in the terminal, or use the buttons above it.",
      "Write your script in the editor on the right. Then run it with `run` and test it with `check`.",
      "Progress is saved in this browser.",
    ],
    tech:
      "The original terminal game runs unmodified on a Perl 5 interpreter compiled to WebAssembly, " +
      "inside a Web Worker. Each run or test of your script starts a fresh interpreter on an " +
      "in-memory filesystem.",
    bestOn: "Desktop with a keyboard",
  },
  {
    id: "choppy-waters",
    title: "Choppy Waters",
    tagline: "A PID tuning game",
    description:
      "Tune the autopilot (steering) and cruise control (throttle) of a 10 m launch so it runs a " +
      "buoyed channel through choppy water, wind gusts and tidal current. Every run is scored out " +
      "of 1000, and a built-in coach explains what your Kp, Ki and Kd are doing wrong.",
    skills: ["Python", "pygame", "NumPy", "Control systems", "WebAssembly"],
    cover: "arcade/covers/choppy-waters.webp",
    howTo: [
      "Pick a level, read the briefing, then drag the Kp / Ki / Kd sliders.",
      "SPACE starts and pauses, R retries, T changes time warp, H shows help.",
      "Click the game first so it receives your keyboard input.",
    ],
    tech:
      "The Python/pygame game, compiled to WebAssembly with pygbag. The boat physics, wave field, " +
      "wind gusts, sensor noise and PID loops all run in your browser. The browser build uses a " +
      "coarser water grid to keep the frame rate up.",
    bestOn: "Desktop with a mouse and keyboard",
    src: "arcade/choppy-waters/index.html",
    loadingNote:
      "First visit downloads Python, pygame and NumPy compiled to WebAssembly (about 20 MB). " +
      "Your browser caches them, so later visits start much faster.",
  },
];
