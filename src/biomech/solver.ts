import { Matrix4, Quaternion, Vector3 } from 'three';
import { KEYS, T_IMPACT, type Key, type V3 } from './keys';

const D = Math.PI / 180;
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);

export const BODY = {
  shin: .43, thigh: .43, hipHalf: .095, hipDrop: .02, spine: .53, shoulderHalf: .185, shoulderDrop: .035,
  upperArm: .30, foreArm: .265, hand: .07, neck: .175, stanceHalf: .215, ankle: .085, footFwd: .13,
};
export const CLUB = { length: .86, butt: .11, lie: 62, headRadius: .02 };
const ARM = BODY.upperArm + BODY.foreArm + BODY.hand;

export type JointName = 'pelvis' | 'lumbar' | 'thoracic' | 'c7' | 'head' | 'eye'
  | 'leadShoulder' | 'trailShoulder' | 'leadElbow' | 'trailElbow' | 'leadWrist' | 'trailWrist'
  | 'leadHand' | 'trailHand' | 'leadHip' | 'trailHip' | 'leadKnee' | 'trailKnee'
  | 'leadAnkle' | 'trailAnkle' | 'leadToe' | 'trailToe' | 'grip' | 'butt' | 'clubhead';

export interface Pose {
  t: number;
  j: Record<JointName, Vector3>;
  pelvisQ: Quaternion; chestQ: Quaternion; headQ: Quaternion;
  leadFootQ: Quaternion; trailFootQ: Quaternion;
  shaftDir: Vector3; faceDir: Vector3; toeDir: Vector3;
  gaze: Vector3; headUp: Vector3;
  leadPressure: number; pelvisTurn: number; chestTurn: number;
  /** open hands, only without a club: where the fingers point and the palms face */
  hands: { lead: Palm; trail: Palm } | null;
  bucket: Bucket | null;
  /** largest distance (m) any limb was asked to over-reach; used by tests */
  strain: number;
}
export interface Palm { fingers: Vector3; palm: Vector3 }
/** club = normal swing; palms = palms pressed together; crossed = arms folded over the chest, body only */
export type Mode = 'club' | 'palms' | 'crossed' | 'bucket';
/** Heavy bucket: lead hand on the near rim, trail hand under the base. `axis` points out of the open end. */
export interface Bucket { center: Vector3; axis: Vector3; side: Vector3 }
export const PAIL = { r: .105, h: .19 };
const AXES: [number, V3][] = [[0, [0, 1, 0]], [.96, [0, 1, 0]], [1.055, [.55, .84, 0]], [1.115, [1, .02, .02]], [1.18, [1, .12, 0]], [1.40, [.72, .69, -.10]]];
function bucketAxis(t: number) {
  let i = 0; while (i < AXES.length - 2 && t > AXES[i + 1][0]) i++;
  const [a, u] = AXES[i], [b, v] = AXES[i + 1], x = Math.max(0, Math.min(1, (t - a) / (b - a))), e = x * x * (3 - 2 * x);
  return new Vector3(...u).lerp(new Vector3(...v), e).normalize();
}
/** hip = hip to hip; half = lead arm level to trail arm level; three = shoulder high; full */
export type Size = 'hip' | 'half' | 'three' | 'full';
export interface SwingOptions { mode?: Mode; size?: Size; /** start feet together and step into the downswing */ step?: boolean; /** standing tall: the same turn and arm swing with the tilt taken out */ upright?: boolean; fault?: FaultMotion }
type Bump = [time: number, amount: number][];
/** A wrong movement, as offsets from the reference swing. Angles in degrees, distances in metres, flies/look/hands 0-1. */
export interface FaultMotion {
  ch: Partial<Record<Channel, Bump>>;
  /** pull the hands back to where the reference swing has them */ hands?: Bump;
  /** trail elbow lifts behind / lead elbow pokes at the target */ trailFly?: Bump; leadFly?: Bump;
  /** eyes leave the ball for the target */ look?: Bump;
}
export type Solo = 'legs' | 'torso' | 'arms' | 'wrists' | null;

// ---------- interpolation ----------
/** Monotone cubic (Fritsch-Carlson): smooth, never overshoots a key pose. */
function pchip(ts: number[], ys: number[]) {
  const n = ts.length, h: number[] = [], s: number[] = [], m: number[] = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) { h[i] = ts[i + 1] - ts[i]; s[i] = (ys[i + 1] - ys[i]) / h[i]; }
  for (let i = 1; i < n - 1; i++) {
    if (s[i - 1] * s[i] > 0) {
      const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1];
      m[i] = (a + b) / (a / s[i - 1] + b / s[i]);
    }
  }
  return (t: number) => {
    if (t <= ts[0]) return ys[0];
    if (t >= ts[n - 1]) return ys[n - 1];
    let i = 0; while (t > ts[i + 1]) i++;
    const u = (t - ts[i]) / h[i], u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * h[i] * m[i]
      + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * h[i] * m[i + 1];
  };
}

// Directions are stored as (angle around a tilted plane, angle off that plane), so arcs stay arcs.
const PLANE = 55 * D;
export const PLANE_UP = new Vector3(0, Math.sin(PLANE), -Math.cos(PLANE));
export const PLANE_N = new Vector3(0, Math.cos(PLANE), Math.sin(PLANE));
const toPolar = (v: Vector3): [number, number] =>
  [Math.atan2(-v.x, -v.dot(PLANE_UP)), Math.asin(Math.max(-1, Math.min(1, v.dot(PLANE_N))))];
const fromPolar = (a: number, b: number) => new Vector3()
  .addScaledVector(PLANE_UP, -Math.cos(a) * Math.cos(b))
  .addScaledVector(X, -Math.sin(a) * Math.cos(b)).addScaledVector(PLANE_N, Math.sin(b));
function polarTrack(ts: number[], vs: Vector3[]) {
  const a: number[] = [], b: number[] = [];
  vs.forEach((v, i) => {
    let [p, q] = toPolar(v.clone().normalize());
    if (i) { while (p - a[i - 1] > Math.PI) p -= 2 * Math.PI; while (p - a[i - 1] < -Math.PI) p += 2 * Math.PI; }
    a.push(p); b.push(q);
  });
  const fa = pchip(ts, a), fb = pchip(ts, b);
  return { angle: fa, off: fb };
}

// ---------- body frames ----------
const tilt = (turn: number, bend: number, side: number) => new Quaternion().setFromAxisAngle(Z, side * D)
  .multiply(new Quaternion().setFromAxisAngle(X, bend * D))
  .multiply(new Quaternion().setFromAxisAngle(Y, -turn * D));
interface Torso { pelvis: Vector3; pelvisQ: Quaternion; chestQ: Quaternion }
function spineOf(f: Torso) {
  const pu = Y.clone().applyQuaternion(f.pelvisQ), cu = Y.clone().applyQuaternion(f.chestQ);
  const mid = pu.clone().add(cu).normalize();
  const lumbar = f.pelvis.clone().addScaledVector(pu, .10);
  const thoracic = lumbar.clone().addScaledVector(mid, .15);
  const c7 = thoracic.clone().addScaledVector(cu, BODY.spine - .25);
  const sh = (s: number) => c7.clone().addScaledVector(cu, -BODY.shoulderDrop)
    .add(new Vector3(s * BODY.shoulderHalf, 0, .01).applyQuaternion(f.chestQ));
  return { lumbar, thoracic, c7, cu, lead: sh(1), trail: sh(-1) };
}
const torsoOf = (key: Key): Torso => ({
  pelvis: new Vector3(key.pelvis.x, key.pelvis.y, key.pelvis.z),
  pelvisQ: tilt(key.pelvis.turn, key.pelvis.bend, key.pelvis.side),
  chestQ: tilt(key.chest.turn, key.chest.bend, key.chest.side),
});

// ---------- fit address and impact so the clubhead really meets the ball ----------
const HAND_SPLIT = .039;
export const BALL = new Vector3(.02, .0214, 0);
const headAtBall = () => new Vector3(BALL.x - .022, CLUB.headRadius, BALL.z);
const shaftAt = (lie: number, lean: number) =>
  new Vector3(-Math.sin(lean * D), -Math.sin(lie * D), Math.cos(lie * D)).normalize();
/** Shoulder blade glide: near the ball the lead shoulder reaches down and forward a few centimetres. */
const scapAt = (t: number) => .062 * Math.exp(-(((t - T_IMPACT) / .06) ** 2));
const SCAP_MAX = .055;
const keys: Key[] = KEYS.map(k => structuredClone(k));
const gripFrom = (head: Vector3, d: Vector3) => head.clone().addScaledVector(d, -CLUB.length);
const leadHandFrom = (g: Vector3, d: Vector3) => g.clone().addScaledVector(d, -HAND_SPLIT);
function fit(key: Key, f: (x: number) => { head: Vector3; d: Vector3 }, lo: number, hi: number) {
  const S = spineOf(torsoOf(key)).lead, want = ARM * key.reach + scapAt(key.t);
  const err = (x: number) => { const { head, d } = f(x); return leadHandFrom(gripFrom(head, d), d).distanceTo(S) - want; };
  let best = lo, bestE = Infinity;
  for (let i = 0; i <= 2000; i++) { const x = lo + (hi - lo) * i / 2000, e = Math.abs(err(x)); if (e < bestE) { bestE = e; best = x; } }
  const { head, d } = f(best);
  key.arm = leadHandFrom(gripFrom(head, d), d).sub(S).normalize().toArray() as V3;
  key.shaft = d.toArray() as V3;
  return { x: best, err: bestE };
}
const impactIdx = keys.findIndex(k => k.t === T_IMPACT);
export const FIT = {
  address: fit(keys[0], z => { BALL.z = z; return { head: headAtBall(), d: shaftAt(CLUB.lie, 1.5) }; }, .66, 1.05),
  impact: { x: 0, err: 0 },
};
BALL.z = FIT.address.x;
FIT.impact = fit(keys[impactIdx], lie => ({ head: headAtBall(), d: shaftAt(lie, 8) }), 50, 76);

// ---------- tracks ----------
const ts = keys.map(k => k.t);
const num = (f: (k: Key) => number) => pchip(ts, keys.map(f));
const vec = (f: (k: Key) => V3) => polarTrack(ts, keys.map(k => new Vector3(...f(k))));
const armT = vec(k => k.arm), shaftT = vec(k => k.shaft);
const FULL = {
  pt: num(k => k.pelvis.turn), pb: num(k => k.pelvis.bend), ps: num(k => k.pelvis.side),
  px: num(k => k.pelvis.x), py: num(k => k.pelvis.y), pz: num(k => k.pelvis.z),
  ct: num(k => k.chest.turn), cb: num(k => k.chest.bend), cs: num(k => k.chest.side),
  armA: armT.angle, armB: armT.off, reach: num(k => k.reach), shaftA: shaftT.angle, shaftB: shaftT.off, roll: num(k => k.roll),
  heel: num(k => k.heel), yaw: num(k => k.footYaw), knee: num(k => k.kneeIn), lead: num(k => k.leadPressure),
};
type Channel = keyof typeof FULL;
type Tracks = Record<Channel, (t: number) => number> & { source: (t: number) => number };
const GROUP: Record<Channel, 'lower' | 'chest' | 'arm' | 'club'> = {
  pt: 'lower', pb: 'lower', ps: 'lower', px: 'lower', py: 'lower', pz: 'lower', heel: 'lower', yaw: 'lower', knee: 'lower', lead: 'lower',
  ct: 'chest', cb: 'chest', cs: 'chest', armA: 'arm', armB: 'arm', reach: 'arm', shaftA: 'club', shaftB: 'club', roll: 'club',
};
/**
 * Shorter swings, cut from the full one and played over the same time, so the rhythm never changes.
 * `back`/`through` are the moments of the full swing where the short one turns round and stops.
 */
const CUT: Record<Exclude<Size, 'full'>, { back: number; body: number; through: number }> = {
  hip: { back: .37, body: 1.22, through: 1.185 }, half: { back: .58, body: 1.32, through: 1.29 }, three: { back: .70, body: 1.44, through: 1.42 },
};
const T_TOP = .85, T_STOP = 1.55;
/** Share of the way from the end of the backswing to the ball: ground first, then chest and arms, club last. */
const DOWN = [{ t: .94, lower: .36, chest: .13, arm: .14, club: .05 }, { t: 1.01, lower: .66, chest: .44, arm: .46, club: .27 }, { t: 1.065, lower: .86, chest: .74, arm: .77, club: .64 }];
function shorten(c: { back: number; body: number; through: number }): Tracks {
  const backs = [0, .15, .32, .5, .68, T_TOP], thru = [1.165, 1.22, 1.3, 1.42, T_STOP];
  const after = (t: number, end: number) => { const u = Math.min(1, (t - T_IMPACT) / (T_STOP - T_IMPACT)); return T_IMPACT + (end - T_IMPACT) * (1 - (1 - u) ** 2); };
  const at = [...backs, ...DOWN.map(d => d.t), T_IMPACT, ...thru];
  const out = {} as Tracks;
  for (const ch of Object.keys(FULL) as Channel[]) {
    const f = FULL[ch], g = GROUP[ch], top = f(c.back), hit = f(T_IMPACT);
    out[ch] = pchip(at, [...backs.map(t => f(t * c.back / T_TOP)), ...DOWN.map(d => top + (hit - top) * d[g]), hit,
      ...thru.map(t => f(after(t, g === 'lower' || g === 'chest' ? c.body : c.through)))]);
  }
  out.source = t => t <= T_IMPACT ? t : after(t, c.body);
  return out;
}
const TRACKS: Record<Size, Tracks> = { full: { ...FULL, source: t => t }, hip: shorten(CUT.hip), half: shorten(CUT.half), three: shorten(CUT.three) };

const eyeRef = new Vector3();
const gazeKeys = keys.map(k => k.gaze);

/** Two-bone IK. Returns the middle joint and how far out of reach the target was. */
function ik(a: Vector3, b: Vector3, l1: number, l2: number, pole: Vector3) {
  const d = b.clone().sub(a), raw = d.length(), len = Math.min(raw, (l1 + l2) * .9999);
  const dir = d.divideScalar(raw || 1);
  const x = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  return { mid: a.clone().addScaledVector(dir, x).addScaledVector(p, h), over: Math.max(0, raw - l1 - l2) };
}
const basis = (x: Vector3, y: Vector3, z: Vector3) => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
/** Frame carried by the lead arm: lets the wrist angle be transplanted onto a still arm. */
function armFrame(arm: Vector3, chestQ: Quaternion) {
  const side = X.clone().applyQuaternion(chestQ);
  const z = arm.clone().normalize(), x = side.addScaledVector(z, -side.dot(z)).normalize();
  return basis(x, new Vector3().crossVectors(z, x), z);
}

const bump = (b?: Bump) => b ? pchip(b.map(x => x[0]), b.map(x => x[1])) : () => 0;
interface Bent { tracks: Tracks; hands: (t: number) => number; trailFly: (t: number) => number; leadFly: (t: number) => number; look: (t: number) => number }
const bentCache = new WeakMap<FaultMotion, Partial<Record<Size, Bent>>>();
function bend(f: FaultMotion, size: Size): Bent {
  const all = bentCache.get(f) ?? {}; bentCache.set(f, all);
  if (!all[size]) {
    const tracks = { ...TRACKS[size] };
    for (const [c, b] of Object.entries(f.ch) as [Channel, Bump][]) {
      const base = tracks[c], add = bump(b), k = ['armA', 'armB', 'shaftA', 'shaftB'].includes(c) ? D : 1;
      tracks[c] = c === 'lead' ? t => Math.max(3, Math.min(97, base(t) + add(t))) : c === 'heel' ? t => Math.max(0, base(t) + add(t)) : t => base(t) + add(t) * k;
    }
    all[size] = { tracks, hands: bump(f.hands), trailFly: bump(f.trailFly), leadFly: bump(f.leadFly), look: bump(f.look) };
  }
  return all[size]!;
}
const smooth = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
export function solve(t: number, solo: Solo = null, { mode = 'club', size = 'full', step = false, upright = false, fault }: SwingOptions = {}): Pose {
  const wrong = fault && bend(fault, size), T = wrong ? wrong.tracks : TRACKS[size], armDir = (x: number) => fromPolar(T.armA(x), T.armB(x)), shaftAtT = (x: number) => fromPolar(T.shaftA(x), T.shaftB(x));
  // step drill: feet together, then the lead foot travels to its place while the club is still going back
  const near = step ? 1 - smooth((t - .60) / .29) : 0;
  const tl = !solo || solo === 'legs' ? t : 0, tc = !solo || solo === 'torso' ? t : 0;
  const f: Torso = {
    pelvis: new Vector3(T.px(tl), T.py(tl), T.pz(tl)),
    pelvisQ: tilt(T.pt(tl), T.pb(tl), T.ps(tl)), chestQ: tilt(T.ct(tc), T.cb(tc), T.cs(tc)),
  };
  // Standing tall: take the bow out of the body, then carry arms, club and face along rigidly with the chest.
  const tall = upright && !solo; let turnTo: Quaternion | null = null;
  if (tall) {
    turnTo = f.chestQ.clone().invert(); f.chestQ = tilt(T.ct(t), 0, 0); turnTo.premultiply(f.chestQ);
    f.pelvisQ = tilt(T.pt(t), 0, 0); f.pelvis.set(f.pelvis.x, .938, -.01 + (f.pelvis.z + .13) * .3);
  }
  if (solo === 'legs') f.pelvis.set(T.px(t) * .6, T.py(0), T.pz(0));
  f.pelvis.x -= near * .13;
  let arm = armDir(t), shaft = shaftAtT(t), reach = T.reach(t), rollT = t;
  if (turnTo) { arm.applyQuaternion(turnTo); shaft.applyQuaternion(turnTo); }
  if (solo) {
    // "Hold everything else still": re-express arm in the chest frame and shaft in the arm frame.
    const ta = solo === 'arms' ? t : 0, tw = solo === 'wrists' ? t : 0;
    const chA = tilt(T.ct(ta), T.cb(ta), T.cs(ta)), chW = tilt(T.ct(tw), T.cb(tw), T.cs(tw));
    arm = armDir(ta).applyQuaternion(chA.clone().invert()).applyQuaternion(f.chestQ);
    reach = T.reach(ta);
    const rel = shaftAtT(tw).applyQuaternion(armFrame(armDir(tw), chW).invert());
    shaft = rel.applyQuaternion(armFrame(arm, f.chestQ)); rollT = tw;
  }
  const s = spineOf(f), cq = f.chestQ;
  let strain = 0;

  // clubface
  const th = T.shaftA(rollT), ps = T.roll(rollT) * D;
  const fwd = X.clone().multiplyScalar(Math.cos(th)).addScaledVector(PLANE_UP, -Math.sin(th));
  const face = fwd.multiplyScalar(Math.cos(ps)).addScaledVector(PLANE_N, Math.sin(ps));
  if (turnTo) face.applyQuaternion(turnTo);
  face.addScaledVector(shaft, -face.dot(shaft)).normalize();
  const toe = new Vector3().crossVectors(face, shaft).normalize();

  // hands + club
  const glide = scapAt(solo === 'legs' || solo === 'torso' || solo === 'wrists' ? 0 : t);
  const leadHand = s.lead.clone().addScaledVector(arm, ARM * (mode === 'palms' ? reach - .012 : mode === 'bucket' ? Math.min(.905, reach * .76 + .15 * Math.max(0, Math.min(1, (t - 1.09) / .10)) ) : reach) + glide);
  const keep = wrong ? wrong.hands(t) : 0;
  if (keep > 0) { leadHand.lerp(solve(t, solo, { mode, size, step, upright }).j.leadHand, keep); const d = leadHand.clone().sub(s.lead); const far = ARM + glide; if (d.length() > far) leadHand.copy(s.lead).addScaledVector(d.normalize(), far); }
  s.lead.addScaledVector(arm, glide);
  const grip = leadHand.clone().addScaledVector(shaft, HAND_SPLIT);
  let trailHand = grip.clone().addScaledVector(shaft, HAND_SPLIT);
  const clubhead = grip.clone().addScaledVector(shaft, CLUB.length);
  const butt = grip.clone().addScaledVector(shaft, -CLUB.butt);
  const wristFor = (sh: Vector3, h: Vector3) => {
    const back = sh.clone().sub(h).normalize(); // the hand folds a little toward the butt end
    return h.clone().addScaledVector(back.addScaledVector(shaft, -.25).normalize(), BODY.hand);
  };
  let hands: Pose['hands'] = null, bucket: Bucket | null = null, flat: ((s: 'lead' | 'trail') => Vector3) | null = null;
  const inChest = (x: number, y: number, z: number) => new Vector3(x, y, z).applyQuaternion(cq);
  if (mode === 'palms') {
    // Palms pressed together where the grip would be. Wrists fold only as far as real ones do.
    const fingers = arm.clone().multiplyScalar(.8).addScaledVector(shaft, .5).normalize();
    const across = face.clone().addScaledVector(fingers, -face.dot(fingers)).normalize();
    hands = { lead: { fingers, palm: across.clone().negate() }, trail: { fingers, palm: across } };
    trailHand = leadHand.clone().addScaledVector(across, -.015); leadHand.addScaledVector(across, .015);
  } else if (mode === 'bucket') {
    const axis = bucketAxis(t), w = Math.max(0, axis.x);
    leadHand.add(inChest(-.05, .09, 0).multiplyScalar(1 - w * w)); // carried nearer the middle until it is thrown
    const side = arm.clone().addScaledVector(shaft, .25);
    side.addScaledVector(axis, -side.dot(axis)); side.add(inChest(0, 0, .35 * (1 - w))); side.addScaledVector(axis, -side.dot(axis)).normalize();
    const n = new Vector3().crossVectors(axis, side), over = arm.clone().multiplyScalar(1 - w).addScaledVector(n, -w);
    over.addScaledVector(side, -over.dot(side)).normalize();
    const center = leadHand.clone().addScaledVector(side, PAIL.r + .014).addScaledVector(axis, -(PAIL.h / 2 - .035));
    trailHand = center.clone().addScaledVector(axis, -PAIL.h / 2 - .014).addScaledVector(side, -.055);
    hands = { lead: { fingers: over, palm: side }, trail: { fingers: side, palm: axis } };
    bucket = { center, axis, side };
  } else if (mode === 'crossed') {
    s.lead.addScaledVector(arm, -glide);
    leadHand.copy(s.trail).add(inChest(.055, -.045, .088)); trailHand = s.lead.clone().add(inChest(-.055, -.065, .118));
    hands = { lead: { fingers: inChest(-.88, .46, -.10).normalize(), palm: inChest(0, 0, -1) }, trail: { fingers: inChest(.88, .46, -.16).normalize(), palm: inChest(0, 0, -1) } };
  }
  if (hands) { const h = hands; flat = k => (k === 'lead' ? leadHand : trailHand).clone().addScaledVector(h[k].fingers, -BODY.hand); }
  const short = trailHand.distanceTo(s.trail) - ARM * .985;
  if (short > 0 && mode !== 'crossed') s.trail.addScaledVector(trailHand.clone().sub(s.trail).normalize(), Math.min(short, SCAP_MAX));
  const leadWrist = flat ? flat('lead') : wristFor(s.lead, leadHand), trailWrist = flat ? flat('trail') : wristFor(s.trail, trailHand);
  const folded = mode === 'crossed';
  const le = ik(s.lead, leadWrist, BODY.upperArm, BODY.foreArm, (folded ? new Vector3(.25, -1, .55) : new Vector3(.45, -1, -.25).lerp(new Vector3(1, .35, .1), wrong ? wrong.leadFly(t) : 0)).applyQuaternion(cq));
  const te = ik(s.trail, trailWrist, BODY.upperArm, BODY.foreArm, (folded ? new Vector3(-.25, -1, .65) : new Vector3(-.35, -1, -.2).lerp(new Vector3(-.75, .35, -1.1), wrong ? wrong.trailFly(t) : 0)).applyQuaternion(cq));
  strain = Math.max(strain, le.over, te.over);

  // legs
  const hip = (k: number) => f.pelvis.clone().add(new Vector3(k * BODY.hipHalf, -BODY.hipDrop, 0).applyQuaternion(f.pelvisQ));
  const leadHip = hip(1), trailHip = hip(-1);
  const lift = .07 * 4 * near * (1 - near);
  const flare = (deg: number) => new Quaternion().setFromAxisAngle(Y, deg * D);
  const foot = (x: number, yaw: number, heel: number) => {
    const q = flare(yaw), pivot = new Vector3(x, .02, 0).add(new Vector3(0, 0, BODY.footFwd).applyQuaternion(flare(x > 0 ? 18 : -6)));
    const fq = q.clone().multiply(new Quaternion().setFromAxisAngle(X, heel * D));
    const ankle = pivot.clone().add(new Vector3(0, BODY.ankle - .02, -BODY.footFwd).applyQuaternion(fq));
    return { ankle, toe: pivot, q: fq };
  };
  const lf = foot(BODY.stanceHalf - near * .27, 18 - near * 8, 0), tf = foot(-BODY.stanceHalf, -6 + T.yaw(tl), T.heel(tl));
  lf.ankle.y += lift; lf.toe.y += lift;
  const kin = T.knee(tl), pt = T.pt(tl);
  const lk = ik(leadHip, lf.ankle, BODY.thigh, BODY.shin, new Vector3(.22 - Math.max(0, pt) * .009, 0, 1));
  const tk = ik(trailHip, tf.ankle, BODY.thigh, BODY.shin, new Vector3(-.12 + kin * 1.1, 0, 1 - kin * .55));
  strain = Math.max(strain, lk.over, tk.over);

  // head
  const neck = s.cu.clone().lerp(Y, .3).normalize();
  const head = s.c7.clone().addScaledVector(neck, BODY.neck);
  const gz = gazeAt(T.source(tc), head, tall ? TEE : BALL);
  if (wrong) { const l = wrong.look(t); if (l > 0) gz.lerp(new Vector3(.95, -.12, .2), l).normalize(); }
  const up = neck.clone().addScaledVector(gz, -neck.dot(gz)).normalize();
  // The eyes do part of the looking down; the skull only follows ~70% of the way.
  const chestFwd = Z.clone().applyQuaternion(cq);
  const skullF = gz.clone().multiplyScalar(.75).addScaledVector(up, .55).normalize();
  if (skullF.lengthSq() < .1) skullF.copy(chestFwd);
  const su = neck.clone().addScaledVector(skullF, -neck.dot(skullF)).normalize();
  const headQ = basis(new Vector3().crossVectors(su, skullF), su, skullF);
  const eye = head.clone().addScaledVector(skullF, .085).addScaledVector(su, .02);

  return {
    t, pelvisQ: f.pelvisQ, chestQ: cq, headQ, leadFootQ: lf.q, trailFootQ: tf.q,
    shaftDir: shaft, faceDir: face, toeDir: toe, gaze: gz, headUp: up, leadPressure: T.lead(tl) * (1 - near * .7), pelvisTurn: T.pt(tl), chestTurn: T.ct(tc), hands, bucket, strain,
    j: {
      pelvis: f.pelvis, lumbar: s.lumbar, thoracic: s.thoracic, c7: s.c7, head, eye,
      leadShoulder: s.lead, trailShoulder: s.trail, leadElbow: le.mid, trailElbow: te.mid, leadWrist, trailWrist,
      leadHand, trailHand, leadHip, trailHip, leadKnee: lk.mid, trailKnee: tk.mid,
      leadAnkle: lf.ankle, trailAnkle: tf.ankle, leadToe: lf.toe, trailToe: tf.toe, grip, butt, clubhead,
    },
  };
}
/** Standing tall there is no ball on the ground, so the eyes rest on a marker where the club would meet it. */
export const TEE = new Vector3(0, .8, 1.35);
function gazeAt(t: number, from: Vector3, spot: Vector3) {
  const g = (i: number) => gazeKeys[i] ? new Vector3(...gazeKeys[i]!).normalize() : eyeRef.copy(spot).sub(from).clone().normalize();
  if (t <= ts[0]) return g(0);
  if (t >= ts[ts.length - 1]) return g(ts.length - 1);
  let i = 0; while (t > ts[i + 1]) i++;
  const u = (t - ts[i]) / (ts[i + 1] - ts[i]), e = u * u * (3 - 2 * u);
  return g(i).lerp(g(i + 1), e).normalize();
}

TEE.copy(solve(0, null, { upright: true }).j.clubhead);

// ---------- readouts taken from the solved pose ----------
export interface Readout { pelvisTurn: number; chestTurn: number; separation: number; hinge: number; trailElbow: number; shaftLean: number; leadPressure: number }
const angleAt = (a: Vector3, m: Vector3, b: Vector3) => a.clone().sub(m).angleTo(b.clone().sub(m)) / D;
export function readout(p: Pose): Readout {
  return {
    pelvisTurn: p.pelvisTurn, chestTurn: p.chestTurn, separation: p.chestTurn - p.pelvisTurn,
    hinge: p.j.leadHand.clone().sub(p.j.leadElbow).angleTo(p.shaftDir) / D,
    trailElbow: angleAt(p.j.trailShoulder, p.j.trailElbow, p.j.trailWrist),
    shaftLean: Math.atan2(p.j.grip.x - p.j.clubhead.x, p.j.grip.y - p.j.clubhead.y) / D,
    leadPressure: p.leadPressure,
  };
}

/** Turn readouts at or above this are reported as 'back' (away from target). */
export const T0_CLOSED = 0;
