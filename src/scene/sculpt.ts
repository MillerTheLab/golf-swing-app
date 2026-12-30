/**
 * A small sculpting kit. Shapes are signed distance functions (negative inside), blended together and
 * turned into one dense, smooth surface with naive surface nets.
 */
export type Sdf = (x: number, y: number, z: number) => number;
export type P3 = [number, number, number];
export interface Clay { pos: Float32Array; nor: Float32Array; /** 0 = buried, 1 = open to the sky */ ao: Float32Array; index: Uint32Array; count: number }

export const clamp = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Union and subtraction with a rounded seam of about size k. */
export const join = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export const cut = (a: number, b: number, k: number) => -join(-a, b, k);
export const both = (a: number, b: number, k: number) => -join(-a, -b, k);
export const ball = (x: number, y: number, z: number, c: P3, r: number) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
export const egg = (x: number, y: number, z: number, c: P3, r: P3) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = Math.hypot(a, b, d), g = Math.hypot(a / r[0], b / r[1], d / r[2]);
  return g < 1e-6 ? -Math.min(...r) : k * (k - 1) / g;
};
/** Rod from a to b, r1 thick at a and r2 at b. */
export const rod = (x: number, y: number, z: number, a: P3, b: P3, r1: number, r2: number) => {
  const X = b[0] - a[0], Y = b[1] - a[1], Z = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const h = clamp((px * X + py * Y + pz * Z) / (X * X + Y * Y + Z * Z));
  return Math.hypot(px - X * h, py - Y * h, pz - Z * h) - r1 - (r2 - r1) * h;
};
/** Smooth curve through [x, value] points. */
export function curve(p: [number, number][]) {
  const m = p.map((_, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); });
  return (x: number) => {
    if (x <= p[0][0]) return p[0][1];
    for (let i = 1; i < p.length; i++) if (x <= p[i][0]) {
      const [a, u] = p[i - 1], [b, v] = p[i], w = b - a, t = (x - a) / w, s = t * t, c = s * t;
      return u * (2 * c - 3 * s + 1) + m[i - 1] * w * (c - 2 * s + t) + v * (3 * s - 2 * c) + m[i] * w * (c - s);
    }
    return p[p.length - 1][1];
  };
}

const B = 6; // cells per block; blocks far from the surface are skipped
export function sculpt(f: Sdf, lo: P3, hi: P3, h: number): Clay {
  const bx = Math.ceil((hi[0] - lo[0]) / h / B), by = Math.ceil((hi[1] - lo[1]) / h / B), bz = Math.ceil((hi[2] - lo[2]) / h / B);
  const nx = bx * B + 1, ny = by * B + 1, nz = bz * B + 1, sy = nx, sz = nx * ny, v = new Float32Array(sz * nz).fill(1);
  const live: number[] = [], half = B * h / 2, far = half * Math.sqrt(3) * 1.6;
  // measure near the surface first, then mark what lies deep inside
  for (const pass of [0, 1]) for (let k = 0; k < bz; k++) for (let j = 0; j < by; j++) for (let i = 0; i < bx; i++) {
    const x0 = lo[0] + i * B * h, y0 = lo[1] + j * B * h, z0 = lo[2] + k * B * h, d = f(x0 + half, y0 + half, z0 + half), on = Math.abs(d) < far;
    if (on !== !pass || (d > 0 && !on)) continue; if (on) live.push(i, j, k);
    for (let c = 0; c <= B; c++) for (let b = 0; b <= B; b++) {
      let n = i * B + (j * B + b) * sy + (k * B + c) * sz;
      for (let a = 0; a <= B; a++, n++) if (v[n] === 1) v[n] = on ? f(x0 + a * h, y0 + b * h, z0 + c * h) : -1;
    }
  }
  const at = new Map<number, number>(), pos: number[] = [], index: number[] = [];
  const corner = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1], edges = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
  const cells = (visit: (n: number, i: number, j: number, k: number) => void) => {
    for (let q = 0; q < live.length; q += 3) for (let c = 0; c < B; c++) for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) {
      const i = live[q] * B + a, j = live[q + 1] * B + b, k = live[q + 2] * B + c; visit(i + j * sy + k * sz, i, j, k);
    }
  };
  cells((n, i, j, k) => {
    let m = 0; for (let c = 0; c < 8; c++) if (v[n + corner[c]] < 0) m |= 1 << c;
    if (m === 0 || m === 255) return;
    let x = 0, y = 0, z = 0, w = 0;
    for (let e = 0; e < 24; e += 2) {
      const a = edges[e], b = edges[e + 1]; if ((m >> a & 1) === (m >> b & 1)) continue;
      const va = v[n + corner[a]], t = va / (va - v[n + corner[b]]);
      x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; w++;
    }
    at.set(n, pos.length / 3); pos.push(lo[0] + (i + x / w) * h, lo[1] + (j + y / w) * h, lo[2] + (k + z / w) * h);
  });
  cells((n, i, j, k) => {
    if (!i || !j || !k) return; const inside = v[n] < 0;
    for (const [step, u, w] of [[1, sy, sz], [sy, sz, 1], [sz, 1, sy]]) {
      if (inside === v[n + step] < 0) continue;
      const a = at.get(n - u - w), b = at.get(n - w), c = at.get(n), d = at.get(n - u); if (a === undefined || b === undefined || c === undefined || d === undefined) continue;
      if (inside) index.push(a, b, c, a, c, d); else index.push(a, c, b, a, d, c);
    }
  });
  const count = pos.length / 3, P = new Float32Array(pos), N = new Float32Array(pos.length), ao = new Float32Array(count), e = h * .55, F = new Float32Array(pos.length);
  for (let i = 0; i < index.length; i += 3) { // plain face normals, for walls too thin to measure
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
    for (const q of [a, b, c]) { F[q] += uy * wz - uz * wy; F[q + 1] += uz * wx - ux * wz; F[q + 2] += ux * wy - uy * wx; }
  }
  for (let i = 0; i < count; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e); let X = a - b - c + d, Y = -a - b + c + d, Z = -a + b - c + d; const l = Math.hypot(X, Y, Z) || 1; X /= l; Y /= l; Z /= l;
    const L = Math.hypot(F[i * 3], F[i * 3 + 1], F[i * 3 + 2]), sure = L < 1e-12 || (X * F[i * 3] + Y * F[i * 3 + 1] + Z * F[i * 3 + 2]) / L > .6; if (!sure) { X = F[i * 3] / L; Y = F[i * 3 + 1] / L; Z = F[i * 3 + 2] / L; }
    const off = sure ? clamp(f(x, y, z), -h * .4, h * .4) : 0; // settle onto the true surface
    P[i * 3] = x - X * off; P[i * 3 + 1] = y - Y * off; P[i * 3 + 2] = z - Z * off; N.set([X, Y, Z], i * 3);
    let o = 0; for (const s of [.018, .05]) o += clamp(f(x + X * s, y + Y * s, z + Z * s) / s, 0, 1) * .5;
    ao[i] = .35 + .65 * o;
  }
  return { pos: P, nor: N, ao, index: new Uint32Array(index), count };
}
