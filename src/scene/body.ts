import * as THREE from 'three';
import type { PartId } from '../content/types';
import { ball, both, clamp, curve, cut, egg, join, rod, sculpt, smooth, type P3, type Sdf } from './sculpt';

export type Slot = 'skin' | 'shirt' | 'trouser' | 'shoe' | 'sole' | 'glove' | 'cap' | 'belt' | 'steel' | 'grip' | 'bone' | 'joint' | 'muscle' | 'hair' | 'lens';
export type Side = 'lead' | 'trail';
type Weights = [bone: string, weight: number][];
/** One sculpted surface: which bones move it, and which body part and material each triangle belongs to. */
export interface Piece { geo: THREE.BufferGeometry; keys: { part: PartId; slot: Slot }[] }

const add = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = (x: number, y: number, z: number): P3 => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
const dist = (x: number, y: number, z: number, p: P3) => Math.hypot(x - p[0], y - p[1], z - p[2]);
const hash = (i: number, j: number, k: number) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
/** Smooth noise, -1 to 1, for cloth folds. */
function noise(x: number, y: number, z: number) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), a = f(x - i), b = f(y - j), c = f(z - k), m = (u: number, v: number, t: number) => u + (v - u) * t;
  return 2 * m(m(m(hash(i, j, k), hash(i + 1, j, k), a), m(hash(i, j + 1, k), hash(i + 1, j + 1, k), a), b), m(m(hash(i, j, k + 1), hash(i + 1, j, k + 1), a), m(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), a), b), c) - 1;
}

// ---------- the unposed body: standing, arms reaching forward and down. Metres, pelvis at the origin, facing +Z, lead side +X ----------
const SPINE = [0, .1, .25, .53];
/** Height of a point on the trunk's centre line; s: 0 = pelvis, 1 = base of the neck. */
export const spineY = (s: number) => { const w = 1 - s; return s < 0 ? s * .5 : s > 1 ? SPINE[3] + (s - 1) * .5 : 3 * w * w * s * SPINE[1] + 3 * w * s * s * SPINE[2] + s * s * s * SPINE[3]; };
export const REST = {
  shoulder: [.185, .495, .01] as P3, upper: unit(.15, -.6, .79), fore: unit(.02, -.47, .88),
  hip: [.095, -.02, 0] as P3, thigh: unit(.16, -1, .03), shin: unit(.13, -1, -.06),
  c7: [0, .53, 0] as P3, head: [0, .705, -.01] as P3,
  /** in the gripping hand's own frame, and the open hand's */ gripWrist: [0, .035, .061] as P3, gripFore: unit(0, .35, .94), openWrist: [0, -.07, 0] as P3, openFore: [0, -1, 0] as P3,
};
const UA = .3, FA = .265, TH = .43, SH = .43;
const ELBOW = add(REST.shoulder, REST.upper, UA), WRIST = add(ELBOW, REST.fore, FA), KNEE = add(REST.hip, REST.thigh, TH), ANKLE = add(KNEE, REST.shin, SH);
export const JOINTS = { elbow: ELBOW, knee: KNEE };
export const STATIONS = [0, .2, .4, .6, .8, 1];

function finish(f: Sdf, lo: P3, hi: P3, h: number, bones: string[], weigh: (x: number, y: number, z: number) => Weights, part: (x: number, y: number, z: number) => { part: PartId; slot: Slot }, tint?: (x: number, y: number, z: number, ny: number, nz: number) => P3 | null): Piece {
  const c = sculpt(f, lo, hi, h), n = c.count, g = new THREE.BufferGeometry();
  const si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), col = new Float32Array(n * 3).fill(1), kind = new Uint8Array(n), keys: Piece['keys'] = [], id = new Map(bones.map((b, i) => [b, i]));
  for (let i = 0; i < n; i++) {
    const x = c.pos[i * 3], y = c.pos[i * 3 + 1], z = c.pos[i * 3 + 2], w = weigh(x, y, z).filter(q => q[1] > .001).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = w.reduce((a, q) => a + q[1], 0);
    w.forEach(([b, v], k) => { si[i * 4 + k] = id.get(b)!; sw[i * 4 + k] = v / sum; });
    const p = part(x, y, z); let k = keys.findIndex(q => q.part === p.part && q.slot === p.slot); if (k < 0) { k = keys.length; keys.push(p); } kind[i] = k;
    const t = tint?.(x, y, z, c.nor[i * 3 + 1], c.nor[i * 3 + 2]); if (t) col.set(t, i * 3);
  }
  const lists: number[][] = keys.map(() => []); for (let i = 0; i < c.index.length; i += 3) lists[kind[c.index[i]]].push(c.index[i], c.index[i + 1], c.index[i + 2]);
  const idx = new Uint32Array(c.index.length); let at = 0; lists.forEach((l, i) => { idx.set(l, at); g.addGroup(at, l.length, i); at += l.length; });
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setAttribute('position', new THREE.BufferAttribute(c.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(c.nor, 3)); g.setAttribute('ao', new THREE.BufferAttribute(c.ao, 1));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  return { geo: g, keys };
}

// ---------- shapes ----------
const ring = (rows: [s: number, rx: number, rz: number, dz: number][]) => {
  const rx = curve(rows.map(r => [spineY(r[0]), r[1]])), rz = curve(rows.map(r => [spineY(r[0]), r[2]])), dz = curve(rows.map(r => [spineY(r[0]), r[3]])), lo = spineY(rows[0][0]), hi = spineY(rows[rows.length - 1][0]);
  return (x: number, y: number, z: number) => {
    const q = z - dz(y), n = Math.pow(Math.pow(Math.abs(x / rx(y)), 2.4) + Math.pow(Math.abs(q / rz(y)), 2.4), 1 / 2.4), l = Math.hypot(x, q);
    const d = n < .08 ? -Math.min(rx(y), rz(y)) : l * (n - 1) / n; return both(d * .92, Math.max(lo - y, y - hi), .012);
  };
};
const trunk = ring([[.13, .147, .100, 0], [.17, .150, .103, 0], [.24, .152, .107, .002], [.34, .147, .103, .003], [.46, .152, .107, .007], [.58, .163, .114, .011], [.72, .172, .115, .010], [.84, .178, .101, .004], [.92, .170, .082, .001], [.965, .138, .070, 0], [1, .090, .062, 0], [1.03, .062, .056, 0]]);
const limbSdf = (x: number, y: number, z: number, a: P3, d: P3, len: number, r: (t: number) => number, t0 = 0, t1 = 1) => {
  const t = clamp(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / len, t0, t1); return dist(x, y, z, add(a, d, t * len)) - r(t);
};
const along = (x: number, y: number, z: number, a: P3, d: P3) => (x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2];

const sleeveR = curve([[0, .060], [.2, .0605], [.4, .0615], [.62, .0635]]), SLEEVE = UA * .56;
const shirtSdf: Sdf = (x, y, z) => {
  const X = Math.abs(x), S = REST.shoulder;
  let d = trunk(x, y, z);
  d = join(d, egg(X, y, z, [.072, .345, .070], [.082, .062, .052]), .05); // chest
  d = join(d, egg(X, y, z, [.085, .37, -.066], [.075, .085, .040]), .05); // shoulder blades
  d = join(d, rod(X, y, z, [.03, .525, -.012], [.165, .515, -.004], .040, .040), .05); // top of the shoulders
  let a = join(ball(X, y, z, [S[0] - .006, S[1] - .004, S[2]], .0625), limbSdf(X, y, z, S, REST.upper, UA, sleeveR, 0, .6), .03);
  const t = along(X, y, z, S, REST.upper); a = both(a, t - SLEEVE, .008); a = cut(a, Math.max(limbSdf(X, y, z, S, REST.upper, UA, t => sleeveR(t) - .0098, .4, .7), SLEEVE - .030 - t), .005);
  d = join(d, a, .035);
  // folds: gathers above the belt, drag lines toward the armpits
  const low = smooth(.21, .07, y), pit = Math.exp(-((X - .15) ** 2 + (y - .40) ** 2) / .006);
  d += .0042 * low * noise(x * 26, y * 11 + 4, z * 26) + .0030 * noise(x * 13 + 7, y * 17 + X * 16, z * 13) + .0030 * pit * Math.sin((y + X * .8) * 210) * noise(x * 9, y * 9, z * 9) - .004 * low;
  // collar
  const cy = y - .548, cz = z - .004, q = cy * .94 + cz * .34, r = cz * .94 - cy * .34, col = Math.max(Math.abs(Math.hypot(x * 1.02, r) - .0645 + q * .22) - .0048, Math.abs(q - .002) - .019) + Math.exp(-((x / .010) ** 2)) * smooth(.02, .05, z) * smooth(-.02, .0, q) * .006;
  return join(d, col, .009);
};
const thighR = curve([[0, .091], [.15, .094], [.45, .085], [.8, .071], [1, .064]]), shinR = curve([[0, .064], [.18, .067], [.34, .067], [.62, .061], [.9, .059], [1.05, .061]]);
const hips = ring([[-.20, .09, .07, -.012], [-.12, .155, .108, -.012], [0, .168, .118, -.012], [.09, .156, .108, -.004], [.15, .150, .104, 0], [.205, .150, .104, 0]]);
const trouserSdf: Sdf = (x, y, z) => {
  const X = Math.abs(x), H = REST.hip; let d = hips(x, y, z);
  d = join(d, egg(X, y, z, [.078, -.055, -.058], [.084, .092, .068]), .04);
  let l = join(limbSdf(X, y, z, H, REST.thigh, TH, thighR), limbSdf(X, y, z, KNEE, REST.shin, SH, shinR, 0, 1.05), .02);
  const end = along(X, y, z, ANKLE, REST.shin); l = both(l, end - .016, .009); l = cut(l, Math.max(limbSdf(X, y, z, KNEE, REST.shin, SH, t => shinR(t) - .0105, .8, 1.2), -.026 - end), .005);
  d = join(d, l, .045);
  const kn = Math.exp(-(dist(X, y, z, KNEE) ** 2) / .012), hem = smooth(-.10, 0, end), up = Math.exp(-((y + .10) ** 2 + (X - .04) ** 2) / .008);
  return d + (.0016 + .0040 * kn + .0048 * hem + .003 * up) * noise(x * 15, y * (18 + 14 * hem), z * 15) - .0011 * Math.exp(-((z - .072) ** 2 + (X - .16 - (-.02 - y) * .16) ** 2) / .00002);
};
const beltSdf: Sdf = (x, y, z) => {
  const strap = both(hips(x, y, z) - .0075, Math.abs(y - .046) - .0165, .005), buckle = Math.max(Math.abs(x) - .023, Math.abs(y - .046) - .019, Math.abs(z - .1135) - .0055);
  return Math.min(strap, cut(buckle, Math.max(Math.abs(x) - .015, Math.abs(y - .046) - .011, .114 - z), .002));
};
const upperR = curve([[.35, .044], [.55, .0455], [.75, .042], [1, .0385]]), foreR = curve([[0, .0385], [.13, .0435], [.3, .0435], [.6, .0345], [.82, .0282], [1, .0258]]);
const armSdf: Sdf = (x, y, z) => {
  let d = join(limbSdf(x, y, z, REST.shoulder, REST.upper, UA, upperR, .38), limbSdf(x, y, z, ELBOW, REST.fore, FA, foreR), .02);
  d = join(d, ball(x, y, z, add(ELBOW, [0, -.014, -.010]), .029), .02); d = join(d, rod(x, y, z, add(ELBOW, [.016, .010, .03]), add(ELBOW, [.010, -.045, .115]), .026, .018), .03);
  return d + .0004 * noise(x * 60, y * 60, z * 60);
};

const HD = REST.head;
const headSdf: Sdf = (x0, y0, z0) => {
  const x = Math.abs(x0), y = y0 - HD[1], z = z0 - HD[2];
  let d = egg(x, y, z, [0, .025, -.008], [.077, .092, .098]);
  d = join(d, egg(x, y, z, [0, -.025, .028], [.063, .078, .062]), .04); d = join(d, egg(x, y, z, [.012, -.066, .032], [.044, .036, .046]), .028);
  d = join(d, ball(x, y, z, [.006, -.090, .064], .0165), .024); d = join(d, ball(x, y, z, [.041, -.020, .056], .019), .028); d = join(d, rod(x, y, z, [0, .024, .079], [.036, .022, .068], .010, .010), .018);
  d = cut(d, egg(x, y, z, [.031, .004, .092], [.017, .011, .013]), .014);
  d = join(d, rod(x, y, z, [0, .010, .085], [0, -.024, .1055], .0072, .0108), .012); d = join(d, ball(x, y, z, [.0105, -.030, .096], .0072), .007);
  d = join(d, egg(x, y, z, [0, -.0545, .0835], [.021, .0048, .0095]), .007); d = join(d, egg(x, y, z, [0, -.0660, .0820], [.018, .0056, .0095]), .007); d = cut(d, rod(x, y, z, [0, -.0602, .0955], [.023, -.0612, .083], .0012, .0008), .004);
  const e = x - z * .12; d = join(d, cut(egg(e, y, z, [.079, -.004, -.010], [.0085, .030, .018]), egg(e, y, z, [.0885, -.001, -.004], [.006, .019, .0095]), .005), .006);
  // neck, windpipe and the long muscles either side
  let n = rod(x, y0, z0, [0, .49, -.004], [0, .665, -.010], .056, .049); n = join(n, rod(x, y0, z0, [.018, .535, .044], [.050, .665, -.018], .012, .014), .025); n = join(n, ball(x, y0, z0, [0, .600, .040], .013), .02);
  return join(d, n, .030);
};
const hairSdf: Sdf = (x, y0, z0) => {
  const y = y0 - HD[1], z = z0 - HD[2], X = Math.abs(x), d = egg(x, y, z, [0, .022, -.009], [.0812, .097, .1025]) + .0012 * noise(x * 160, y * 50, z * 160);
  return both(d, Math.max(-.046 - y - z * .15, z - .018 - smooth(.0, .03, y) * .02 + (X < .05 ? .03 : 0)), .012);
};
const capSdf: Sdf = (x, y0, z0) => {
  const y = y0 - HD[1], z = z0 - HD[2], a = Math.atan2(x, z + .006), seam = Math.exp(-((Math.abs(((a / (Math.PI / 3) + 6.5) % 1) - .5) / .022) ** 2)) * .0010;
  let d = egg(x, y, z, [0, .036, -.006], [.0885, .0925, .1075]) + seam; d = both(d, .036 + z * .04 - y, .004); d = join(d, ball(x, y, z, [0, .1295, -.006], .0065), .004);
  const lid = (Math.hypot(x / .080, (z - .088) / .090) - 1) * .078, brim = both(Math.max(lid, .050 - z), Math.abs(y - (.046 - 3.6 * x * x - (z - .09) * .10)) - .0026, .004);
  return join(d, brim, .006);
};

/** Curve through points, as short rods with a bounding ball so far-away fingers cost almost nothing. */
function finger(pts: P3[], r: (t: number) => number, n: number) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))).getPoints(n).map(p => p.toArray() as P3), mid = c[n >> 1], R = Math.max(...c.map((p, i) => dist(...p, mid) + r(i / n)));
  return (x: number, y: number, z: number) => { const far = dist(x, y, z, mid) - R; if (far > .02) return far; let d = 1; for (let i = 0; i < n; i++) d = Math.min(d, rod(x, y, z, c[i], c[i + 1], r(i / n), r((i + 1) / n))); return d; };
}
function gripSdf(k: number, glove: boolean): Sdf {
  const C = (x: number, y: number, z: number): P3 => [x, y, z], W = REST.gripWrist;
  const fingers = [0, 1, 2, 3].map(i => {
    const y = -.030 + i * .0195, r = [.0086, .0093, .0091, .0081][i], lift = .004 * (1 - Math.abs(i - 1.3) / 2);
    return { d: finger([C(.020, y + .006, .040), C(.031 + lift, y + .002, .016), C(.0265, y, -.012), C(.004, y - .001, -.0265), C(-.019, y - .001, -.014), C(-.021, y, .006)], t => r * (1.08 - .16 * t + .07 * Math.exp(-(((t - .5) / .06) ** 2))), 14), kn: C(.0305 + lift, y + .002, .017), r };
  });
  const thumb = finger([C(-.010, .024, .042), C(-.020, .002, .030), C(-.016, -.022, .0205), C(-.0085, -.044, .0155)], t => .0125 - .0022 * t + .0012 * Math.exp(-(((t - .55) / .1) ** 2)), 12);
  return (x0, y, z) => {
    const x = x0 * k; let d = egg(x, y, z, [.009, .004, .036], [.023, .042, .029]);
    d = join(d, egg(x, y, z, [-.007, .014, .038], [.018, .027, .020]), .014); d = join(d, rod(x, y, z, [.004, .016, .046], W, .024, .0262), .02);
    for (const f of fingers) d = join(d, rod(x, y, z, f.kn, [.012, W[1] - .004, W[2] - .012], .0062, .006), .010);
    let fs = 1; for (const f of fingers) fs = join(fs, f.d(x, y, z), .0022);
    for (const f of fingers) fs = join(fs, ball(x, y, z, f.kn, f.r * 1.12), .006);
    d = join(d, fs, .007); d = join(d, thumb(x, y, z), .007);
    return cuff(d, x, y, z, W, REST.gripFore, glove);
  };
}
function openSdf(k: number, glove: boolean): Sdf {
  const W = REST.openWrist, len = [.082, .092, .086, .068], R = [.0086, .0091, .0088, .0077];
  const fingers = [0, 1, 2, 3].map(i => { const fx = .029 - i * .0192; return finger([[fx * .85, .004, 0], [fx, .03, -.001], [fx * 1.03, len[i], .005]], t => R[i] * (1.08 - .16 * t + .06 * Math.exp(-(((t - .58) / .06) ** 2))), 8); });
  const thumb = finger([[.016, -.044, .004], [.043, -.014, .007], [.053, .024, .006]], t => .0135 - .0035 * t, 10);
  return (x0, y, z) => {
    const x = x0 * k; let d = egg(x, y, z, [0, -.018, 0], [.040, .050, .0145]);
    for (let i = 0; i < 4; i++) d = join(d, rod(x, y, z, [(.029 - i * .0192) * .95, .004, -.001], [(.012 - i * .008), -.058, -.001], .0105, .012), .010);
    d = join(d, egg(x, y, z, [.022, -.030, .006], [.017, .028, .014]), .012); d = join(d, rod(x, y, z, [0, -.045, 0], W, .021, .0258), .02);
    let fs = 1; for (const f of fingers) fs = join(fs, f(x, y, z), .0015); d = join(d, fs, .006); d = join(d, thumb(x, y, z), .010);
    return cuff(d, x, y, z, W, REST.openFore, glove);
  };
}
const CUFF = .046;
function cuff(d: number, x: number, y: number, z: number, W: P3, F: P3, glove: boolean) {
  const t = along(x, y, z, W, F);
  if (!glove) return join(d, rod(x, y, z, W, add(W, F, .07), .0262, .0262), .012);
  d = join(d, rod(x, y, z, W, add(W, F, .06), .0290, .0325), .014) - .0008;
  d -= .0016 * smooth(.010, .013, t) * smooth(.036, .033, t); // the strap
  return cut(both(d, t - CUFF, .003), Math.max(rod(x, y, z, W, add(W, F, .07), .0262, .0295), CUFF - .012 - t), .002);
}

const shoeSdf: Sdf = (x, y, z) => {
  let d = rod(x, y, z, [0, .043, -.150], [0, .034, -.030], .035, .038); d = join(d, egg(x, y, z, [.002, .024, .022], [.0455, .029, .078]), .03);
  d = join(d, rod(x, y, z, [0, .058, -.120], [0, .046, -.045], .031, .028), .03); d = join(d, rod(x, y, z, [0, .060, -.132], [0, .094, -.134], .040, .042), .02);
  d = both(d, y - .090 + (z + .13) * .25, .006); d = cut(d, rod(x, y, z, [0, .085, -.132], [0, .13, -.134], .034, .036), .004);
  d += .0009 * Math.exp(-(((z + .016 + Math.abs(x) * .5) / .0025) ** 2)) + .0009 * Math.exp(-(((z + .118 - y * .2) / .0025) ** 2)); // stitched seams
  return both(d, .010 - y, .004);
};
const laces: [P3, P3][] = [0, 1, 2, 3, 4].map(i => { const z = -.092 + i * .0165; let y = .13; while (shoeSdf(0, y, z) > 0) y -= .0006; let e = .13; while (shoeSdf(.022, e, z + .006) > 0) e -= .0006; return [[0, y + .0008, z], [.022, e + .0006, z + .006]]; });
const soleSdf: Sdf = (x, y, z) => {
  const t = clamp((z + .150) / .205), foot = Math.hypot(x - .003 * t, z + .150 - t * .205) - (.0385 + .0095 * smooth(.35, .85, t) - .004 * Math.exp(-(((t - .4) / .18) ** 2))), tread = .0022 * (Math.sin(z * 330) > 0 ? 1 : 0) * smooth(.004, 0, y);
  let d = both(foot, Math.abs(y - .0085 - .004 * smooth(.3, 0, t)) - .0085, .005) + tread; if (y > .03) for (const [a, b] of laces) d = Math.min(d, rod(Math.abs(x), y, z, a, b, .0025, .0025)); return d;
};

// ---------- what moves with what ----------
const chain = (y: number): Weights => { // position along the spine to its two nearest stations
  for (let i = 1; i < STATIONS.length; i++) { const a = spineY(STATIONS[i - 1]), b = spineY(STATIONS[i]); if (y <= b || i === STATIONS.length - 1) { const t = clamp((y - a) / (b - a)); return [[`sp${i - 1}`, 1 - t], [`sp${i}`, t]]; } }
  return [];
};
/** 0 → parent, .5 → the half-way bone, 1 → child: keeps volume in tightly bent joints. */
const bend = (t: number, parent: Weights, half: string, child: string): Weights => t < .5 ? [...parent.map(([b, w]) => [b, w * (1 - 2 * t)] as [string, number]), [half, 2 * t]] : [[half, 2 - 2 * t], [child, 2 * t - 1]];
const SPB = STATIONS.map((_, i) => `sp${i}`), side = (x: number) => x >= 0 ? 'lead' : 'trail';
export const BODY_BONES = [...SPB, 'neck', 'head', ...['lead', 'trail'].flatMap(s => ['Sh0', 'Ua', 'El0', 'Fa', 'Hip0', 'Th', 'Kn0', 'Shin'].map(b => s + b))];
export const HAND_BONES = ['hand', 'half', 'fore'], SHOE_BONES = ['shoe', 'toe'];

const shirtW = (x: number, y: number, z: number) => { const s = side(x), X = Math.abs(x); return bend(smooth(-.012, .070, Math.max(trunk(x, y, z), X - .178 - (y < .40 ? .03 : 0))) * smooth(.30, .36, y + z * .8) * smooth(.095, .135, X), chain(y), `${s}Sh0`, `${s}Ua`); };
const trouserW = (x: number, y: number, z: number): Weights => {
  const s = side(x), X = Math.abs(x), t = along(X, y, z, REST.hip, REST.thigh), k = along(X, y, z, KNEE, REST.shin);
  if (k > -.09) return bend(smooth(-.075, .075, k), [[`${s}Th`, 1]], `${s}Kn0`, `${s}Shin`);
  const w = bend(smooth(-.04, .15, t), [['sp0', 1]], `${s}Hip0`, `${s}Th`), o = s === 'lead' ? 'trail' : 'lead', m = .5 * smooth(.022, 0, X); // share the crotch between both legs
  return m < .01 ? w : [...w.map(([b, v]) => [b, v * (1 - m)] as [string, number]), ...w.map(([b, v]) => [b.replace(s, o), v * m] as [string, number])];
};
const armW = (s: Side) => (x: number, y: number, z: number): Weights => bend(smooth(-.055, .055, along(x, y, z, ELBOW, REST.fore)), [[`${s}Ua`, 1]], `${s}El0`, `${s}Fa`);
const headW = (_: number, y: number, z: number): Weights => bend(smooth(.545, .655, y - (z > .03 ? 0 : 0)), [['sp5', 1]], 'neck', 'head');
const only = (b: string) => (): Weights => [[b, 1]];
const handW = (W: P3, F: P3) => (x: number, y: number, z: number): Weights => bend(smooth(-.026, .020, along(x, y, z, W, F)), [['hand', 1]], 'half', 'fore');

const flush = (t: number): P3 => [1 + .04 * t, 1 - .16 * t, 1 - .20 * t];
export interface Body { shirt: Piece; trousers: Piece; belt: Piece; arm: Record<Side, Piece>; head: Piece; hair: Piece; cap: Piece; grip: Record<Side, Piece>; open: Record<Side, Piece>; shoe: Piece; sole: Piece }
let made: Body | null = null;
/** Sculpt everything once; every golfer on screen shares it. `fine` scales the triangle size. */
export function body(fine = 1): Body {
  if (made) return made;
  const H = .0056 * fine, mirror = (p: Piece): Piece => { // the other arm
    const g = p.geo.clone(), pos = g.attributes.position, nor = g.attributes.normal, ix = g.index!; for (let i = 0; i < pos.count; i++) { pos.setX(i, -pos.getX(i)); nor.setX(i, -nor.getX(i)); }
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } return { geo: g, keys: p.keys };
  };
  const shirt = finish(shirtSdf, [-.36, .02, -.17], [.36, .60, .24], H * .86, BODY_BONES, shirtW, (x, y, z) => {
    const t = along(Math.abs(x), y, z, REST.shoulder, REST.upper), arm = Math.max(trunk(x, y, z), Math.abs(x) - .178); return { part: arm > .012 && t > .035 ? 'arms' : Math.abs(x) > .125 && y > .40 ? 'shoulders' : 'spine', slot: 'shirt' }; });
  const trousers = finish(trouserSdf, [-.36, -.93, -.18], [.36, .09, .18], H, BODY_BONES, trouserW, (x, y, z) => { const X = Math.abs(x), t = along(X, y, z, REST.hip, REST.thigh); return { part: dist(X, y, z, KNEE) < .075 || along(X, y, z, KNEE, REST.shin) > 0 ? 'knees' : t > .07 ? 'hips' : 'pelvis', slot: 'trouser' }; });
  const belt = finish(beltSdf, [-.18, .02, -.13], [.18, .075, .135], .0034 * fine, BODY_BONES, only('sp0'), (x, _y, z) => ({ part: 'pelvis', slot: Math.abs(x) < .0245 && z > .1095 ? 'steel' : 'belt' }));
  const armOf = (s: Side) => finish(armSdf, [.12, .06, .03], [.34, .42, .56], .0044 * fine, BODY_BONES, armW(s), (x, y, z) => ({ part: dist(x, y, z, WRIST) < .030 ? 'wrists' : dist(x, y, z, ELBOW) < .052 ? 'elbows' : along(x, y, z, ELBOW, REST.fore) > 0 ? 'forearms' : 'arms', slot: 'skin' }), (x, y, z) => flush(.5 * Math.exp(-(dist(x, y, z, add(ELBOW, [0, -.03, -.02])) ** 2) / .0012)));
  const head = finish(headSdf, [-.11, .42, -.14], [.11, .84, .13], .0027 * fine, BODY_BONES, headW, () => ({ part: 'head', slot: 'skin' }), (x, y0, z0) => {
    const X = Math.abs(x), y = y0 - HD[1], z = z0 - HD[2]; if (z > .066 && X < .021 && y > -.0735 && y < -.0490) { const e = smooth(.021, .015, X) * smooth(-.0735, -.071, y) * smooth(-.049, -.052, y); return [1 - .16 * e, 1 - .42 * e, 1 - .36 * e]; }
    const beard = smooth(-.035, -.055, y) * smooth(-.015, .02, z) * smooth(-.115, -.098, y); return flush(Math.max(Math.exp(-(dist(X, y, z, [.044, -.020, .07]) ** 2) / .0006), Math.exp(-(dist(X, y, z, [0, -.027, .108]) ** 2) / .0003), Math.exp(-(dist(X, y, z, [.082, -.004, -.01]) ** 2) / .0008)) * .7).map((c, i) => c * (1 - beard * [.13, .10, .06][i])) as P3; });
  const hand = (f: Sdf, W: P3, F: P3, slot: Slot, lo: P3, hi: P3, tips: P3[]) => finish(f, lo, hi, .0019 * fine, HAND_BONES, handW(W, F), (x, y, z) => ({ part: along(x, y, z, W, F) > -.012 ? 'wrists' : 'hands', slot }), slot === 'skin' ? (x, y, z) => flush(Math.max(...tips.map(p => Math.exp(-(dist(x, y, z, p) ** 2) / .00016))) * .8) : undefined);
  const gl: P3 = [-.05, -.065, -.045], gh: P3 = [.05, .075, .14], ol: P3 = [-.07, -.15, -.045], oh: P3 = [.07, .11, .045], knuckles = (k: number): P3[] => [0, 1, 2, 3].map(i => [.035 * k, -.028 + i * .0195, .017] as P3), tips = (k: number): P3[] => [0, 1, 2, 3].map(i => [(.029 - i * .0192) * k, [.082, .092, .086, .068][i], .004] as P3);
  return made = {
    shirt, trousers, belt, head, arm: { lead: armOf('lead'), trail: mirror(armOf('trail')) },
    hair: finish(hairSdf, [-.10, .62, -.13], [.10, .85, .08], .0030 * fine, BODY_BONES, only('head'), () => ({ part: 'head', slot: 'hair' })),
    cap: finish(capSdf, [-.11, .70, -.13], [.11, .85, .18], .0027 * fine, BODY_BONES, only('head'), () => ({ part: 'head', slot: 'cap' })),
    grip: { lead: hand(gripSdf(-1, true), REST.gripWrist, REST.gripFore, 'glove', gl, gh, []), trail: hand(gripSdf(1, false), REST.gripWrist, REST.gripFore, 'skin', gl, gh, knuckles(1)) },
    open: { lead: hand(openSdf(-1, true), REST.openWrist, REST.openFore, 'glove', ol, oh, []), trail: hand(openSdf(1, false), REST.openWrist, REST.openFore, 'skin', ol, oh, tips(1)) },
    shoe: finish(shoeSdf, [-.06, 0, -.20], [.06, .11, .115], .0030 * fine, SHOE_BONES, shoeW, () => ({ part: 'feet', slot: 'shoe' })),
    sole: finish(soleSdf, [-.062, -.004, -.205], [.062, .10, .115], .0024 * fine, SHOE_BONES, shoeW, (_x, y) => ({ part: 'feet', slot: y > .03 ? 'grip' : 'sole' })),
  };
}
const shoeW = (_x: number, _y: number, z: number): Weights => { const t = smooth(-.035, .020, z); return [['shoe', 1 - t], ['toe', t]]; };
