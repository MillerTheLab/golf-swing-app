import * as THREE from 'three';
import type { Body, Piece } from './body';

/** The sculpted golfer as one compact file: 16-bit numbers stored as differences, so gzip shrinks them well. */
interface Entry { path: string[]; keys: Piece['keys']; groups: [number, number, number][]; n: number; t: number; lo: number[]; size: number }
const walk = (o: any, f: (p: Piece, path: string[]) => void, path: string[] = []) => { for (const k in o) o[k].geo ? f(o[k], [...path, k]) : walk(o[k], f, [...path, k]); };

export function pack(b: Body): Uint8Array {
  const parts: Uint8Array[] = [], list: Entry[] = [], put = (a: Int16Array | Uint16Array | Uint8Array) => parts.push(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
  walk(b, ({ geo, keys }, path) => {
    const A = geo.attributes, P = A.position.array, n = A.position.count, ix = geo.index!.array, lo = [1e9, 1e9, 1e9]; let size = 0;
    for (let i = 0; i < n * 3; i++) lo[i % 3] = Math.min(lo[i % 3], P[i]); for (let i = 0; i < n * 3; i++) size = Math.max(size, P[i] - lo[i % 3]);
    const pos = new Uint16Array(n * 3), nor = new Int16Array(n * 3), idx = new Uint16Array(ix.length), q = (i: number) => Math.round((P[i] - lo[i % 3]) / size * 65535);
    for (let i = 0; i < n * 3; i++) { pos[i] = q(i) - (i < 3 ? 0 : q(i - 3)); nor[i] = Math.round(A.normal.array[i] * 511) * 64; }
    for (let i = 0; i < ix.length; i++) idx[i] = ix[i] - (i ? ix[i - 1] : 0);
    put(pos); put(nor); put(idx);
    const b8 = (a: ArrayLike<number>, k: number) => put(Uint8Array.from(a, v => Math.max(0, Math.min(255, Math.round(v * k)))));
    b8(A.ao.array, 255); b8(A.color.array, 200); b8(A.skinIndex.array, 1); 
    const w = Uint8Array.from(A.skinWeight.array, v => Math.round(v * 255)); for (let i = 0; i < w.length; i += 4) w[i] += 255 - w[i] - w[i + 1] - w[i + 2] - w[i + 3]; put(w); // must add up exactly, or skin jitters
    list.push({ path, keys, groups: geo.groups.map(g => [g.start, g.count, g.materialIndex!]), n, t: ix.length, lo, size });
    const odd = n * 12 % 2; if (odd) put(new Uint8Array(1));
  });
  const head = new TextEncoder().encode(JSON.stringify(list).padEnd(Math.ceil(JSON.stringify(list).length / 2) * 2)), out = new Uint8Array(4 + head.length + parts.reduce((a, p) => a + p.length, 0));
  new DataView(out.buffer).setUint32(0, head.length, true); out.set(head, 4); let at = 4 + head.length; for (const p of parts) { out.set(p, at); at += p.length; } return out;
}
export function unpack(buf: ArrayBuffer): Body {
  const h = new DataView(buf).getUint32(0, true), list: Entry[] = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, h))), out: any = {}; let at = 4 + h;
  const u16 = (n: number) => { const a = new Uint16Array(buf, at, n); at += n * 2; return a; }, i16 = (n: number) => { const a = new Int16Array(buf, at, n); at += n * 2; return a; }, u8 = (n: number) => { const a = new Uint8Array(buf, at, n); at += n; return a; };
  for (const e of list) {
    const p = u16(e.n * 3), pos = new Float32Array(e.n * 3), now = [0, 0, 0]; for (let i = 0; i < p.length; i++) { const k = i % 3; now[k] = (now[k] + p[i]) & 65535; pos[i] = e.lo[k] + now[k] / 65535 * e.size; }
    const nor = i16(e.n * 3).slice(), d = u16(e.t), idx = new Uint16Array(e.t); let v = 0; for (let i = 0; i < e.t; i++) idx[i] = v = (v + d[i]) & 65535;
    const g = new THREE.BufferGeometry(), set = (k: string, a: THREE.TypedArray, n: number, norm: boolean) => g.setAttribute(k, new THREE.BufferAttribute(a, n, norm));
    set('position', pos, 3, false); set('normal', nor, 3, true); set('ao', u8(e.n).slice(), 1, true); set('color', Float32Array.from(u8(e.n * 3), x => x / 200), 3, false); set('skinIndex', u8(e.n * 4).slice(), 4, false); set('skinWeight', u8(e.n * 4).slice(), 4, true);
    if (e.n * 12 % 2) at++;
    g.setIndex(new THREE.BufferAttribute(idx, 1)); e.groups.forEach(x => g.addGroup(...x));
    let o = out; e.path.slice(0, -1).forEach(k => { o = o[k] ??= {}; }); o[e.path[e.path.length - 1]] = { geo: g, keys: e.keys };
  }
  return out;
}
