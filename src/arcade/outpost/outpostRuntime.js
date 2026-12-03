// Runs the Outpost Oasis-7 Perl game on a WebAssembly Perl (zeroperl).
//
// The game itself (outpost.pl, lib/, puzzles/) runs unmodified in one
// interpreter. Every time it would start a separate `perl` process (to run
// or test the player's script), a fresh interpreter is created on the same
// in-memory filesystem instead. See perl/OutpostWeb.pm and
// perl/OutpostChild.pm for the Perl side.
//
// Environment-agnostic: used by the browser worker and by Node tests.

import { VFS, WasiFsProcess, claimNextInstance } from './wasiFs.js';

const HOME = '/home';
const SKIP_PERSIST = /^\.outpost\/(sandbox|selftest|try\.io)/;

// Perl strings here are bytes; carry them through JSON as \u00XX escapes.
const asciiJson = (obj) =>
  JSON.stringify(obj).replace(/[\u007f-￿]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const bytesToLatin1 = (chunks) => {
  let s = '';
  for (const c of chunks) for (let i = 0; i < c.length; i += 8192) s += String.fromCharCode(...c.subarray(i, i + 8192));
  return s;
};
const latin1ToBytes = (s) => Uint8Array.from(s, (ch) => ch.charCodeAt(0) & 0xff);

export class OutpostRuntime {
  /**
   * @param {object} o
   * @param {typeof import('@6over3/zeroperl-ts').ZeroPerl} o.ZeroPerl
   * @param {Record<string,string>} o.gameFiles  paths relative to the game root
   * @param {Record<string,string>} o.glueFiles  perl/*.pm, by file name
   * @param {Record<string,string>} [o.home]     saved player files (snapshot of /home)
   * @param {(bytes: Uint8Array) => void} o.onOutput
   * @param {(ctx: object) => Promise<string|null>} o.requestInput
   * @param {(path: string) => void} [o.onEdit]
   * @param {(home: Record<string,string>) => void} [o.onPersist]
   * @param {(info: object) => void} [o.onSpawn]
   */
  constructor(o) {
    this.o = o;
    this.vfs = new VFS();
    for (const [rel, text] of Object.entries(o.gameFiles)) this.vfs.writeFile(`/game/${rel}`, text);
    for (const [name, text] of Object.entries(o.glueFiles)) this.vfs.writeFile(`/site/${name}`, text);
    this.vfs.mkdirp(HOME);
    for (const [rel, text] of Object.entries(o.home || {})) {
      if (rel.endsWith('/')) this.vfs.mkdirp(`${HOME}/${rel}`);
      else this.vfs.writeFile(`${HOME}/${rel}`, latin1ToBytes(text));
    }
    // The browser terminal understands colour; the game would otherwise
    // turn it off because STDOUT isn't a tty.
    if (!this.vfs.exists(`${HOME}/.outpost/save.json`)) this.vfs.writeFile(`${HOME}/.outpost/save.json`, '{"color":1}\n');
    this.env = { HOME, OUTPOST_HOME: HOME, TERM: 'xterm-256color', USER: 'engineer', PATH: '/usr/bin' };
  }

  homeSnapshot() {
    const out = {};
    const walk = (node, rel) => {
      for (const [name, child] of node.entries) {
        const r = rel ? `${rel}/${name}` : name;
        if (SKIP_PERSIST.test(r)) continue;
        if (child.type === 'dir') { out[r + '/'] = ''; walk(child, r); }
        else out[r] = bytesToLatin1([child.data.subarray(0, child.size)]);
      }
    };
    walk(this.vfs.lookup(HOME), '');
    return out;
  }

  writeFile(path, text) { this.vfs.writeFile(path, text); }
  readFile(path) { return this.vfs.readFile(path); }

  async newPerl(proc, env) {
    claimNextInstance(proc);
    return this.o.ZeroPerl.create({ env: { ...this.env, ...env } });
  }

  // Run "perl ARGS" as described by the JSON request from Perl; returns JSON.
  async runChild(reqJson) {
    const req = JSON.parse(reqJson);
    const out = [], err = [];
    const proc = new WasiFsProcess(this.vfs, { stdout: (b) => out.push(b), stderr: (b) => err.push(b) });
    proc.stdin = latin1ToBytes(req.stdin || '');
    const t0 = Date.now();
    const child = await this.newPerl(proc, req.env || {});
    child.registerFunction('js_spawn', async (j) => child.createString(await this.runChild(j.toString())));
    let exit = 0;
    try {
      const r = await child.eval(
        "BEGIN { push @INC, '/site' } use OutpostChild (); OutpostChild::run_request($ARGV[0]);",
        [reqJson],
      );
      exit = r.exitCode;
      if (!r.success && r.exitCode < 0) {
        exit = 255;
        if (r.error) err.push(new TextEncoder().encode(r.error));
      }
    } finally {
      try { child.flush(); } catch { /* interpreter already gone */ }
      try { child.dispose(); } catch { /* ignore */ }
    }
    let stderr = bytesToLatin1(err);
    const timedOut = exit === 124 && /\[timed out after \d+s\]\n?$/.test(stderr);
    if (timedOut) stderr = stderr.replace(/\n?\[timed out after \d+s\]\n?$/, '');
    this.o.onSpawn?.({ args: req.args, ms: Date.now() - t0, exit });
    return asciiJson({ stdout: bytesToLatin1(out), stderr, exit: exit & 0xff, timed_out: timedOut ? 1 : 0 });
  }

  // Start the game; resolves with the exit code when the player quits.
  async run(args = []) {
    const proc = new WasiFsProcess(this.vfs, { stdout: this.o.onOutput, stderr: this.o.onOutput });
    const perl = await this.newPerl(proc, {});
    this.perl = perl;
    perl.registerFunction('js_readline', async (ctx) => {
      let context = {};
      try { context = JSON.parse(ctx.toString()); } catch { /* no context */ }
      this.o.onPersist?.(this.homeSnapshot());
      const line = await this.o.requestInput(context);
      if (line === null || line === undefined) return perl.createUndef();
      return perl.createString(line + '\n');
    });
    perl.registerFunction('js_spawn', async (j) => perl.createString(await this.runChild(j.toString())));
    perl.registerFunction('js_edit', (p) => { this.o.onEdit?.(p.toString()); });
    const r = await perl.eval(
      [
        "BEGIN { unshift @INC, '/game/lib'; push @INC, '/site'; }",
        'use OutpostWeb (); OutpostWeb::install();',
        "$0 = '/game/outpost.pl';",
        "do '/game/outpost.pl'; die $@ if $@;",
      ].join('\n'),
      args,
    );
    try { perl.flush(); } catch { /* ignore */ }
    this.o.onPersist?.(this.homeSnapshot());
    if (!r.success && r.error) this.o.onOutput(new TextEncoder().encode(`\n${r.error}\n`));
    return r.exitCode;
  }
}
