// A small in-memory POSIX-ish filesystem exposed to WebAssembly through the
// WASI preview1 file API.
//
// zeroperl ships its own in-memory filesystem, but it leaves out mkdir,
// rename, unlink, rmdir and readdir, ignores O_APPEND and shares one file
// position between handles opened on the same path. The Perl game needs all
// of those (log rotation, File::Find, File::Path ...), so installWasiFsHook()
// swaps zeroperl's file functions for the ones below when the interpreter's
// WebAssembly module is instantiated.
//
// Plain JavaScript (no TypeScript) so the same file runs in the browser
// worker and in Node-based tests.

const E = {
  SUCCESS: 0, ACCES: 2, BADF: 8, EXIST: 20, INVAL: 28, IO: 29, ISDIR: 31,
  NOENT: 44, NOSYS: 52, NOTDIR: 54, NOTEMPTY: 55, NOTSUP: 58, SPIPE: 70,
};
const FT = { UNKNOWN: 0, CHAR: 2, DIR: 3, REG: 4 };
const O = { CREAT: 1, DIRECTORY: 2, EXCL: 4, TRUNC: 8 };
const FD_APPEND = 1;

const enc = new TextEncoder();
const dec = new TextDecoder();
const nowNs = () => BigInt(Date.now()) * 1000000n;

let inoCounter = 1;
function mkDir() { return { type: 'dir', entries: new Map(), mtime: nowNs(), ino: inoCounter++ }; }
function mkFile(data) {
  const d = data ?? new Uint8Array(0);
  return { type: 'file', data: d, size: d.length, mtime: nowNs(), ino: inoCounter++ };
}

function normalize(path) {
  const out = [];
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out;
}

export class VFS {
  constructor() { this.root = mkDir(); }

  // ---- path helpers (absolute paths) ----
  lookup(path) {
    let node = this.root;
    for (const part of normalize(path)) {
      if (node.type !== 'dir') return null;
      node = node.entries.get(part);
      if (!node) return null;
    }
    return node;
  }
  parentOf(path) {
    const parts = normalize(path);
    const name = parts.pop();
    const parent = this.lookup('/' + parts.join('/'));
    return { parent, name };
  }
  mkdirp(path) {
    let node = this.root;
    for (const part of normalize(path)) {
      let next = node.entries.get(part);
      if (!next) { next = mkDir(); node.entries.set(part, next); node.mtime = nowNs(); }
      if (next.type !== 'dir') throw new Error(`not a directory: ${path}`);
      node = next;
    }
    return node;
  }

  // ---- convenience API for JavaScript callers ----
  writeFile(path, content) {
    const parts = normalize(path);
    const name = parts.pop();
    const dir = this.mkdirp('/' + parts.join('/'));
    const data = typeof content === 'string' ? enc.encode(content) : content;
    dir.entries.set(name, mkFile(data));
  }
  readFile(path) {
    const n = this.lookup(path);
    if (!n || n.type !== 'file') return null;
    return dec.decode(n.data.subarray(0, n.size));
  }
  exists(path) { return this.lookup(path) !== null; }
  remove(path) {
    const { parent, name } = this.parentOf(path);
    if (parent && parent.type === 'dir') parent.entries.delete(name);
  }
  // { 'rel/path': 'content', 'emptydir/': '' } for everything under dir
  snapshot(dir) {
    const out = {};
    const walk = (node, rel) => {
      for (const [name, child] of node.entries) {
        const r = rel ? `${rel}/${name}` : name;
        if (child.type === 'dir') {
          if (child.entries.size === 0) out[r + '/'] = '';
          walk(child, r);
        } else out[r] = dec.decode(child.data.subarray(0, child.size));
      }
    };
    const n = this.lookup(dir);
    if (n && n.type === 'dir') walk(n, '');
    return out;
  }
  // Inverse of snapshot(): replace the tree under dir.
  restore(dir, files) {
    const { parent, name } = this.parentOf(dir);
    if (parent) parent.entries.delete(name);
    this.mkdirp(dir);
    for (const [rel, content] of Object.entries(files)) {
      if (rel.endsWith('/')) this.mkdirp(`${dir}/${rel}`);
      else this.writeFile(`${dir}/${rel}`, content);
    }
  }
}

// One WASI "process" view of a VFS: its own fd table and stdio.
export class WasiFsProcess {
  constructor(vfs, { stdout, stderr } = {}) {
    this.vfs = vfs;
    this.stdout = stdout || (() => {});
    this.stderr = stderr || (() => {});
    this.stdin = new Uint8Array(0);
    this.stdinPos = 0;
    this.memory = null;
    this.fds = new Map();
    this.nextFd = 4;
    this.fds.set(3, { kind: 'dir', node: vfs.root, path: '/', preopen: '/' });
  }
  setStdin(text) { this.stdin = enc.encode(text ?? ''); this.stdinPos = 0; }

  view() { return new DataView(this.memory.buffer); }
  bytes() { return new Uint8Array(this.memory.buffer); }
  str(ptr, len) { return dec.decode(this.bytes().slice(ptr, ptr + len)); }
  iovs(ptr, n) {
    const v = this.view();
    const out = [];
    for (let i = 0; i < n; i++) {
      const buf = v.getUint32(ptr + i * 8, true);
      const len = v.getUint32(ptr + i * 8 + 4, true);
      out.push(new Uint8Array(this.memory.buffer, buf, len));
    }
    return out;
  }
  absPath(dirfd, rel) {
    const d = this.fds.get(dirfd);
    if (!d || d.kind !== 'dir') return null;
    return rel.startsWith('/') ? rel : `${d.path.replace(/\/$/, '')}/${rel}`;
  }
  writeFilestat(ptr, node) {
    const v = this.view();
    const ft = !node ? FT.CHAR : node.type === 'dir' ? FT.DIR : FT.REG;
    const size = node && node.type === 'file' ? node.size : node ? 4096 : 0;
    const t = node ? node.mtime : 0n;
    v.setBigUint64(ptr, 1n, true);
    v.setBigUint64(ptr + 8, BigInt(node ? node.ino : 0), true);
    v.setUint8(ptr + 16, ft);
    v.setBigUint64(ptr + 24, 1n, true);
    v.setBigUint64(ptr + 32, BigInt(size), true);
    v.setBigUint64(ptr + 40, t, true);
    v.setBigUint64(ptr + 48, t, true);
    v.setBigUint64(ptr + 56, t, true);
  }

  // Returns the replacement import functions.
  imports() {
    const self = this;
    const vfs = this.vfs;
    const fdOf = (fd) => self.fds.get(fd);

    const writeToFile = (f, chunks, at) => {
      const node = f.node;
      let pos = at;
      const total = chunks.reduce((s, c) => s + c.length, 0);
      const end = pos + total;
      if (end > node.data.length) {
        const grown = new Uint8Array(Math.max(end, node.data.length * 2, 64));
        grown.set(node.data.subarray(0, node.size));
        node.data = grown;
      }
      if (pos > node.size) node.data.fill(0, node.size, pos);
      for (const c of chunks) { node.data.set(c, pos); pos += c.length; }
      node.size = Math.max(node.size, end);
      node.mtime = nowNs();
      return total;
    };
    const readFromFile = (f, chunks, at) => {
      const node = f.node;
      let pos = at, n = 0;
      for (const c of chunks) {
        const len = Math.min(c.length, node.size - pos);
        if (len <= 0) break;
        c.set(node.data.subarray(pos, pos + len));
        pos += len; n += len;
      }
      return n;
    };

    return {
      fd_write(fd, iovs, iovsLen, nwritten) {
        const chunks = self.iovs(iovs, iovsLen).map((c) => c.slice());
        const total = chunks.reduce((s, c) => s + c.length, 0);
        if (fd === 1 || fd === 2) {
          const all = new Uint8Array(total);
          let o = 0;
          for (const c of chunks) { all.set(c, o); o += c.length; }
          (fd === 1 ? self.stdout : self.stderr)(all);
          self.view().setUint32(nwritten, total, true);
          return E.SUCCESS;
        }
        const f = fdOf(fd);
        if (!f) return E.BADF;
        if (f.kind === 'null') { self.view().setUint32(nwritten, total, true); return E.SUCCESS; }
        if (f.kind !== 'file') return E.ISDIR;
        if (f.append) f.pos = f.node.size;
        const n = writeToFile(f, chunks, f.pos);
        f.pos += n;
        self.view().setUint32(nwritten, n, true);
        return E.SUCCESS;
      },
      fd_pwrite(fd, iovs, iovsLen, offset, nwritten) {
        const f = fdOf(fd);
        if (!f || f.kind !== 'file') return E.BADF;
        const n = writeToFile(f, self.iovs(iovs, iovsLen).map((c) => c.slice()), Number(offset));
        self.view().setUint32(nwritten, n, true);
        return E.SUCCESS;
      },
      fd_read(fd, iovs, iovsLen, nread) {
        const chunks = self.iovs(iovs, iovsLen);
        if (fd === 0) {
          let n = 0;
          for (const c of chunks) {
            const len = Math.min(c.length, self.stdin.length - self.stdinPos);
            if (len <= 0) break;
            c.set(self.stdin.subarray(self.stdinPos, self.stdinPos + len));
            self.stdinPos += len; n += len;
          }
          self.view().setUint32(nread, n, true);
          return E.SUCCESS;
        }
        const f = fdOf(fd);
        if (!f) return E.BADF;
        if (f.kind === 'null') { self.view().setUint32(nread, 0, true); return E.SUCCESS; }
        if (f.kind !== 'file') return E.ISDIR;
        const n = readFromFile(f, chunks, f.pos);
        f.pos += n;
        self.view().setUint32(nread, n, true);
        return E.SUCCESS;
      },
      fd_pread(fd, iovs, iovsLen, offset, nread) {
        const f = fdOf(fd);
        if (!f || f.kind !== 'file') return E.BADF;
        const n = readFromFile(f, self.iovs(iovs, iovsLen), Number(offset));
        self.view().setUint32(nread, n, true);
        return E.SUCCESS;
      },
      fd_seek(fd, offset, whence, newOffset) {
        if (fd <= 2) return E.SPIPE;
        const f = fdOf(fd);
        if (!f) return E.BADF;
        if (f.kind !== 'file') return f.kind === 'null' ? E.SUCCESS : E.ISDIR;
        const base = whence === 0 ? 0 : whence === 1 ? f.pos : f.node.size;
        const p = base + Number(offset);
        if (p < 0) return E.INVAL;
        f.pos = p;
        self.view().setBigUint64(newOffset, BigInt(p), true);
        return E.SUCCESS;
      },
      fd_tell(fd, out) {
        const f = fdOf(fd);
        if (!f || f.kind !== 'file') return E.BADF;
        self.view().setBigUint64(out, BigInt(f.pos), true);
        return E.SUCCESS;
      },
      fd_close(fd) {
        if (fd <= 3) return E.SUCCESS;
        if (!self.fds.delete(fd)) return E.BADF;
        return E.SUCCESS;
      },
      fd_renumber(from, to) {
        const f = fdOf(from);
        if (!f) return E.BADF;
        self.fds.set(to, f);
        self.fds.delete(from);
        return E.SUCCESS;
      },
      fd_fdstat_get(fd, ptr) {
        const v = self.view();
        let ft = FT.CHAR, flags = 0;
        if (fd > 2) {
          const f = fdOf(fd);
          if (!f) return E.BADF;
          ft = f.kind === 'dir' ? FT.DIR : f.kind === 'file' ? FT.REG : FT.CHAR;
          flags = f.append ? FD_APPEND : 0;
        }
        v.setUint8(ptr, ft);
        v.setUint16(ptr + 2, flags, true);
        v.setBigUint64(ptr + 8, 0xFFFFFFFFFn, true);
        v.setBigUint64(ptr + 16, 0xFFFFFFFFFn, true);
        return E.SUCCESS;
      },
      fd_fdstat_set_flags(fd, flags) {
        const f = fdOf(fd);
        if (f) f.append = !!(flags & FD_APPEND);
        return E.SUCCESS;
      },
      fd_fdstat_set_rights() { return E.SUCCESS; },
      fd_filestat_get(fd, ptr) {
        if (fd <= 2) { self.writeFilestat(ptr, null); return E.SUCCESS; }
        const f = fdOf(fd);
        if (!f) return E.BADF;
        self.writeFilestat(ptr, f.kind === 'null' ? null : f.node);
        return E.SUCCESS;
      },
      fd_filestat_set_size(fd, size) {
        const f = fdOf(fd);
        if (!f || f.kind !== 'file') return E.BADF;
        const n = Number(size);
        if (n > f.node.data.length) {
          const grown = new Uint8Array(n);
          grown.set(f.node.data.subarray(0, f.node.size));
          f.node.data = grown;
        } else if (n > f.node.size) f.node.data.fill(0, f.node.size, n);
        f.node.size = n;
        f.node.mtime = nowNs();
        return E.SUCCESS;
      },
      fd_filestat_set_times(fd, atim, mtim, flags) {
        const f = fdOf(fd);
        if (!f || !f.node) return E.BADF;
        if (flags & 8) f.node.mtime = nowNs(); else if (flags & 4) f.node.mtime = mtim;
        return E.SUCCESS;
      },
      fd_prestat_get(fd, ptr) {
        const f = fdOf(fd);
        if (!f || !f.preopen) return E.BADF;
        const v = self.view();
        v.setUint8(ptr, 0);
        v.setUint32(ptr + 4, enc.encode(f.preopen).length, true);
        return E.SUCCESS;
      },
      fd_prestat_dir_name(fd, ptr, len) {
        const f = fdOf(fd);
        if (!f || !f.preopen) return E.BADF;
        self.bytes().set(enc.encode(f.preopen).subarray(0, len), ptr);
        return E.SUCCESS;
      },
      fd_readdir(fd, buf, bufLen, cookie, bufused) {
        const f = fdOf(fd);
        if (!f) return E.BADF;
        if (f.kind !== 'dir') return E.NOTDIR;
        const names = [['.', f.node], ['..', f.node], ...f.node.entries];
        const bytes = self.bytes();
        const v = self.view();
        let used = 0;
        for (let i = Number(cookie); i < names.length; i++) {
          const [name, node] = names[i];
          const nb = enc.encode(name);
          const head = new Uint8Array(24);
          const hv = new DataView(head.buffer);
          hv.setBigUint64(0, BigInt(i + 1), true);
          hv.setBigUint64(8, BigInt(node.ino), true);
          hv.setUint32(16, nb.length, true);
          hv.setUint8(20, node.type === 'dir' ? FT.DIR : FT.REG);
          const entry = new Uint8Array(24 + nb.length);
          entry.set(head); entry.set(nb, 24);
          const room = bufLen - used;
          bytes.set(entry.subarray(0, Math.min(room, entry.length)), buf + used);
          used += Math.min(room, entry.length);
          if (used >= bufLen) break;
        }
        v.setUint32(bufused, used, true);
        return E.SUCCESS;
      },
      fd_sync() { return E.SUCCESS; },
      fd_datasync() { return E.SUCCESS; },
      fd_advise() { return E.SUCCESS; },
      fd_allocate() { return E.SUCCESS; },

      path_open(dirfd, dirflags, pathPtr, pathLen, oflags, rightsBase, rightsInh, fdflags, fdOut) {
        const p = self.absPath(dirfd, self.str(pathPtr, pathLen));
        if (p === null) return E.NOTDIR;
        if (p === '/dev/null') {
          const fd = self.nextFd++;
          self.fds.set(fd, { kind: 'null', node: null, path: p });
          self.view().setUint32(fdOut, fd, true);
          return E.SUCCESS;
        }
        let node = vfs.lookup(p);
        if (node) {
          if ((oflags & O.CREAT) && (oflags & O.EXCL)) return E.EXIST;
          if ((oflags & O.DIRECTORY) && node.type !== 'dir') return E.NOTDIR;
          if (oflags & O.TRUNC) {
            if (node.type === 'dir') return E.ISDIR;
            node.size = 0; node.mtime = nowNs();
          }
        } else {
          if (!(oflags & O.CREAT)) return E.NOENT;
          const { parent, name } = vfs.parentOf(p);
          if (!parent) return E.NOENT;
          if (parent.type !== 'dir') return E.NOTDIR;
          node = mkFile();
          parent.entries.set(name, node);
          parent.mtime = nowNs();
        }
        const fd = self.nextFd++;
        self.fds.set(fd, {
          kind: node.type === 'dir' ? 'dir' : 'file',
          node, pos: 0, append: !!(fdflags & FD_APPEND),
          path: '/' + normalize(p).join('/'),
        });
        self.view().setUint32(fdOut, fd, true);
        return E.SUCCESS;
      },
      path_filestat_get(dirfd, flags, pathPtr, pathLen, ptr) {
        const p = self.absPath(dirfd, self.str(pathPtr, pathLen));
        if (p === null) return E.NOTDIR;
        const node = vfs.lookup(p);
        if (!node) return E.NOENT;
        self.writeFilestat(ptr, node);
        return E.SUCCESS;
      },
      path_filestat_set_times(dirfd, flags, pathPtr, pathLen, atim, mtim, fst) {
        const node = vfs.lookup(self.absPath(dirfd, self.str(pathPtr, pathLen)) ?? '');
        if (!node) return E.NOENT;
        if (fst & 8) node.mtime = nowNs(); else if (fst & 4) node.mtime = mtim;
        return E.SUCCESS;
      },
      path_create_directory(dirfd, pathPtr, pathLen) {
        const p = self.absPath(dirfd, self.str(pathPtr, pathLen));
        if (p === null) return E.NOTDIR;
        if (vfs.lookup(p)) return E.EXIST;
        const { parent, name } = vfs.parentOf(p);
        if (!parent) return E.NOENT;
        if (parent.type !== 'dir') return E.NOTDIR;
        parent.entries.set(name, mkDir());
        parent.mtime = nowNs();
        return E.SUCCESS;
      },
      path_remove_directory(dirfd, pathPtr, pathLen) {
        const p = self.absPath(dirfd, self.str(pathPtr, pathLen));
        const node = p && vfs.lookup(p);
        if (!node) return E.NOENT;
        if (node.type !== 'dir') return E.NOTDIR;
        if (node.entries.size) return E.NOTEMPTY;
        vfs.remove(p);
        return E.SUCCESS;
      },
      path_unlink_file(dirfd, pathPtr, pathLen) {
        const p = self.absPath(dirfd, self.str(pathPtr, pathLen));
        const node = p && vfs.lookup(p);
        if (!node) return E.NOENT;
        if (node.type === 'dir') return E.ISDIR;
        vfs.remove(p);
        return E.SUCCESS;
      },
      path_rename(oldfd, oldPtr, oldLen, newfd, newPtr, newLen) {
        const from = self.absPath(oldfd, self.str(oldPtr, oldLen));
        const to = self.absPath(newfd, self.str(newPtr, newLen));
        if (from === null || to === null) return E.NOTDIR;
        const node = vfs.lookup(from);
        if (!node) return E.NOENT;
        const dst = vfs.parentOf(to);
        if (!dst.parent) return E.NOENT;
        if (dst.parent.type !== 'dir') return E.NOTDIR;
        const existing = dst.parent.entries.get(dst.name);
        if (existing && existing.type === 'dir' && existing.entries.size) return E.NOTEMPTY;
        const src = vfs.parentOf(from);
        src.parent.entries.delete(src.name);
        dst.parent.entries.set(dst.name, node);
        return E.SUCCESS;
      },
      path_readlink(dirfd, pathPtr, pathLen) {
        const p = self.absPath(dirfd, self.str(pathPtr, pathLen));
        return p && vfs.lookup(p) ? E.INVAL : E.NOENT;
      },
      path_symlink() { return E.NOTSUP; },
      path_link() { return E.NOTSUP; },
    };
  }
}

// Patch WebAssembly.instantiate so the next zeroperl instance uses `proc`
// for its file and stdio calls. Call claimNextInstance(proc) right before
// ZeroPerl.create().
let pending = null;
let hooked = false;
let compiled = null;
export function claimNextInstance(proc) {
  pending = proc;
  if (hooked) return;
  hooked = true;
  const original = WebAssembly.instantiate.bind(WebAssembly);
  WebAssembly.instantiate = async (source, imports) => {
    const proc = pending;
    if (proc && imports && imports.wasi_snapshot_preview1) {
      pending = null;
      const ours = proc.imports();
      const wasi = { ...imports.wasi_snapshot_preview1 };
      for (const [name, fn] of Object.entries(ours)) wasi[name] = fn;
      // Compile the (large) module once and reuse it for every interpreter.
      let module = source instanceof WebAssembly.Module ? source : null;
      if (!module) {
        const len = source.byteLength;
        if (!compiled || compiled.len !== len) compiled = { len, module: await WebAssembly.compile(source) };
        module = compiled.module;
      }
      const instance = await original(module, { ...imports, wasi_snapshot_preview1: wasi });
      proc.memory = instance.exports.memory;
      return { instance, module };
    }
    return original(source, imports);
  };
}
