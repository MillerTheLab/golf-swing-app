import type { Hand } from '../content/words';
import type { MissId } from '../content/types';
import type { Frame, P } from './pose';

export type Angle = 'face' | 'line';
export type Certainty = 'observed' | 'estimated' | 'unknown';
export interface Events { address: number; top: number; impact: number; finish: number }
export interface Measure {
  id: string; label: string; stageId: string; certainty: Certainty; value: number | null; unit: string;
  range: [number, number]; reading: string; how: string; weight: number;
  feels: { low: string[]; high: string[] }; excess: number; // 0 = in range; >0 widths above, <0 widths below
}
const I = { nose: 0, earL: 7, earR: 8, shL: 11, shR: 12, elL: 13, elR: 14, wrL: 15, wrR: 16, hiL: 23, hiR: 24, knL: 25, knR: 26, anL: 27, anR: 28, heL: 29, heR: 30, toL: 31, toR: 32 };
const mid = (a: P, b: P): P => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, v: Math.min(a.v, b.v) });
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
const deg = 180 / Math.PI;
const angle = (a: P, m: P, b: P) => { const u = [a.x - m.x, a.y - m.y], w = [b.x - m.x, b.y - m.y]; return Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1]) / (Math.hypot(...u) * Math.hypot(...w) || 1)))) * deg; };
const smooth = (a: number[], r = 2) => a.map((_, i) => { let s = 0, n = 0; for (let j = i - r; j <= i + r; j++) if (a[j] !== undefined && !Number.isNaN(a[j])) { s += a[j]; n++; } return n ? s / n : NaN; });

/** Find the four key frames from hand height and hand speed. Returns null when no swing-like motion is present. */
export function findEvents(fr: Frame[]): Events | null {
  const ok = fr.map(f => f.px); const seen = ok.filter(Boolean).length; if (seen < fr.length * .5 || fr.length < 12) return null;
  let last: P[] | null = null; const px = ok.map(p => (last = p ?? last) ?? ok.find(Boolean)!);
  const torso = px.map(p => dist(mid(p[I.shL], p[I.shR]), mid(p[I.hiL], p[I.hiR]))).sort((a, b) => a - b)[px.length >> 1];
  const hx = smooth(px.map(p => (p[I.wrL].x + p[I.wrR].x) / 2 / torso), 1), hy = smooth(px.map(p => -(p[I.wrL].y + p[I.wrR].y) / 2 / torso), 1);
  const hipY = -mid(px[0][I.hiL], px[0][I.hiR]).y / torso, n = hx.length;
  const sp = smooth(hx.map((_, i) => i ? Math.hypot(hx[i] - hx[i - 1], hy[i] - hy[i - 1]) : 0), 1), peak = Math.max(...sp);
  if (peak < .04) return null;
  // every local high point of the hands is a candidate top; the real one is followed by the fastest drop back to hip height
  let best: { top: number; impact: number; score: number } | null = null;
  for (let i = 2; i < n - 3; i++) {
    if (!(hy[i] >= hy[i - 1] && hy[i] >= hy[i + 1] && hy[i] > hipY + .55)) continue;
    let j = i; while (j < n - 1 && !(hy[j] < hipY + .35 && hy[j + 1] >= hy[j])) j++;
    if (j >= n - 1) continue;
    let k = i; while (k > 0 && hy[k] > hipY + .35) k--; if (hy[k] > hipY + .4) continue; // must have risen from low hands
    const score = Math.max(...sp.slice(i, j + 1)); if (!best || score > best.score * 1.05) best = { top: i, impact: j, score };
  }
  if (!best) return null;
  let a = best.top; while (a > 0 && hy[a] > hipY + .3) a--;
  while (a > 1 && (sp[a] > peak * .07 || sp[a - 1] > peak * .07)) a--;
  // Down the line the first move is toward the camera and looks slow, so anchor on the stillest moment before it
  // and take the last frame at which the hands had not yet left that spot.
  let still = a, low = Infinity; const wide = smooth(sp, 3);
  for (let i = a; i >= Math.max(0, a - Math.round(n * .2)); i--) if (wide[i] < low * .8) { low = wide[i]; still = i; }
  let start = still; while (start < a && Math.hypot(hx[start + 1] - hx[still], hy[start + 1] - hy[still]) < .022) start++;
  if (Math.hypot(hx[start] - hx[a], hy[start] - hy[a]) > .02) a = start;
  let f = best.impact + 1; while (f < n - 1 && !(sp[f] < peak * .12 && hy[f] > hipY + .6)) f++;
  return { address: a, top: best.top, impact: best.impact, finish: f };
}

const MIN_VIS = .5;
export function measure(fr: Frame[], ev: Events, view: Angle, hand: Hand): Measure[] {
  const lead = hand === 'right' ? 'L' : 'R', trail = hand === 'right' ? 'R' : 'L';
  const ix = (n: string, s: string) => (I as any)[n + s] as number;
  const at = (i: number) => fr[i]?.px, wd = (i: number) => fr[i]?.world;
  const A = at(ev.address), T = at(ev.top), M = at(ev.impact), out: Measure[] = [];
  const c = (p: P[], n: string) => mid(p[ix(n, 'L')], p[ix(n, 'R')]);
  const add = (m: Omit<Measure, 'excess' | 'value' | 'certainty' | 'reading'>, need: (P | undefined)[], calc: () => number, say: (v: number, s: -1 | 0 | 1) => string, kind: 'observed' | 'estimated' = 'observed') => {
    const seen = need.length > 0 && need.every(p => p && p.v >= MIN_VIS), v = seen ? calc() : NaN;
    if (!seen || !Number.isFinite(v)) { out.push({ ...m, value: null, certainty: 'unknown', excess: 0, reading: 'Body points were hidden or blurred at this moment, so this is not measured.' }); return; }
    const w = m.range[1] - m.range[0], ex = v > m.range[1] ? (v - m.range[1]) / w : v < m.range[0] ? (v - m.range[0]) / w : 0;
    out.push({ ...m, value: v, certainty: kind, excess: ex, reading: say(v, Math.sign(ex) as -1 | 0 | 1) });
  };
  const pts = (p: P[] | null | undefined, ...n: string[]) => n.map(x => x.length > 2 && /[LR]$/.test(x) ? p?.[(I as any)[x]] : undefined);
  const both = (p: P[] | null | undefined, ...n: string[]) => pts(p, ...n.flatMap(x => [x + 'L', x + 'R']));
  const turn = (i: number, n: 'sh' | 'hi') => { // horizontal rotation of a joint line since address, from inferred depth
    const f = (q: P[]) => Math.atan2(q[ix(n, 'L')].z - q[ix(n, 'R')].z, q[ix(n, 'L')].x - q[ix(n, 'R')].x) * deg;
    let d = f(wd(i)!) - f(wd(ev.address)!); while (d > 180) d -= 360; while (d < -180) d += 360; return Math.abs(d);
  };
  const lean = (p: P[]) => { const h = c(p, 'hi'), s = c(p, 'sh'); return Math.atan2(s.x - h.x, h.y - s.y) * deg; };

  if (view === 'face') {
    const sw = A ? dist(A[I.shL], A[I.shR]) : 1, dir = A ? Math.sign(A[ix('an', lead)].x - A[ix('an', trail)].x) || 1 : 1;
    const move = (p: P[], n: 'hi' | 'ear') => (c(p, n).x - c(A!, n).x) * dir / sw * 100; // + = toward target
    add({ id: 'stance', label: 'Stance width', stageId: 'address', unit: '× shoulder joints', range: [1, 1.9], weight: .5, how: 'Ankle spacing divided by shoulder-joint spacing at address.', feels: { low: ['addr-door'], high: ['addr-door'] } },
      both(A, 'an', 'sh'), () => dist(A![I.anL], A![I.anR]) / sw, (_, s) => s < 0 ? 'Narrow, which makes balance harder.' : s > 0 ? 'Wide, which makes it harder to turn your hips.' : 'A stable width.');
    add({ id: 'headTop', label: 'Head drift to the top', stageId: 'top', unit: '% of shoulder width', range: [-45, 8], weight: 1, how: 'Sideways movement of the ear midpoint from address to top. Minus is away from the target.', feels: { low: ['mb-post'], high: ['mb-post', 'top-letters'] } },
      [...both(A, 'ear', 'sh'), ...both(T, 'ear')], () => move(T!, 'ear'), (_, s) => s > 0 ? 'Your head moves toward the target going back, so weight is not loading.' : s < 0 ? 'Your head travels a long way off the ball.' : 'Your head stays in a good window.');
    add({ id: 'swayTop', label: 'Hip sway to the top', stageId: 'mid-back', unit: '% of shoulder width', range: [-28, 14], weight: 1, how: 'Sideways movement of the hip midpoint from address to top. Minus is away from the target.', feels: { low: ['mb-post', 'eb-pocket'], high: ['mb-post'] } },
      [...both(A, 'hi', 'sh'), ...both(T, 'hi')], () => move(T!, 'hi'), (_, s) => s < 0 ? 'Your hips slide away from the target instead of turning in place.' : s > 0 ? 'Your hips slide toward the target going back.' : 'Your hips turn close to in place.');
    add({ id: 'shift', label: 'Hip shift by impact', stageId: 'transition', unit: '% of shoulder width', range: [8, 65], weight: 1.3, how: 'Sideways movement of the hip midpoint from address to impact. Plus is toward the target.', feels: { low: ['tr-foot', 'tr-skip'], high: ['ed-pocket'] } },
      [...both(A, 'hi', 'sh'), ...both(M, 'hi')], () => move(M!, 'hi'), (_, s) => s < 0 ? 'Your hips have not moved toward the target by impact, so you are probably hanging back.' : s > 0 ? 'Your hips slide well past where they started, more slide than turn.' : 'Your lower body moves toward the target in good time.');
    add({ id: 'leanImpact', label: 'Upper-body lean at impact', stageId: 'impact', unit: '° away from target', range: [3, 32], weight: 1, how: 'Angle of the hip-to-shoulder line from vertical.', feels: { low: ['de-underhand'], high: ['tr-foot', 'im-second'] } },
      both(M, 'hi', 'sh'), () => -lean(M!) * dir, (_, s) => s < 0 ? 'Your chest is on top of or ahead of the ball.' : s > 0 ? 'You are leaning back a lot at impact.' : 'Your chest is slightly behind the ball, as it should be.');
    add({ id: 'leadTop', label: 'Lead arm at the top', stageId: 'top', unit: '°', range: [105, 180], weight: .8, how: 'Shoulder–elbow–wrist angle in the picture. The arm points away from a face-on camera here, so a straight arm can look bent by 40° or more.', feels: { low: ['top-short'], high: [] } },
      T ? [T[ix('sh', lead)], T[ix('el', lead)], T[ix('wr', lead)]] : [], () => angle(T![ix('sh', lead)], T![ix('el', lead)], T![ix('wr', lead)]), (_, s) => s < 0 ? 'Your lead arm looks folded at the top, usually from swinging further than you turn.' : 'No sign of the lead arm collapsing.', 'estimated');
    add({ id: 'leadImpact', label: 'Lead arm at impact', stageId: 'impact', unit: '°', range: [155, 180], weight: 1, how: 'Shoulder–elbow–wrist angle in the picture.', feels: { low: ['et-bucket', 'im-door'], high: [] } },
      M ? [M[ix('sh', lead)], M[ix('el', lead)], M[ix('wr', lead)]] : [], () => angle(M![ix('sh', lead)], M![ix('el', lead)], M![ix('wr', lead)]), (_, s) => s < 0 ? 'Your lead elbow is bent at the strike.' : 'Your lead arm is long at the strike.');
  } else {
    const dir = A ? Math.sign((A[I.toL].x + A[I.toR].x) - (A[I.heL].x + A[I.heR].x)) || 1 : 1; // toward the ball
    const tl = A ? dist(c(A, 'sh'), c(A, 'hi')) : 1;
    add({ id: 'bend', label: 'Forward bow at address', stageId: 'address', unit: '°', range: [24, 48], weight: .9, how: 'Angle of the hip-to-shoulder line from vertical.', feels: { low: ['addr-door'], high: ['addr-ropes'] } },
      both(A, 'hi', 'sh'), () => lean(A!) * dir, (_, s) => s < 0 ? 'You stand quite upright, which leaves little room for your arms.' : s > 0 ? 'You are bent well over, probably reaching for the ball.' : 'A good bow from the hips.');
    add({ id: 'knee', label: 'Knee flex at address', stageId: 'address', unit: '°', range: [10, 38], weight: .5, how: 'Bend at the knee nearest the camera.', feels: { low: ['addr-door'], high: ['addr-door'] } },
      A ? [A[ix('hi', trail)], A[ix('kn', trail)], A[ix('an', trail)]] : [], () => 180 - angle(A![ix('hi', trail)], A![ix('kn', trail)], A![ix('an', trail)]), (_, s) => s < 0 ? 'Your knees are almost locked.' : s > 0 ? 'You are squatting more than bowing.' : 'Your knees are unlocked, not squatted.');
    add({ id: 'posture', label: 'Change in bow by impact', stageId: 'early-down', unit: '°', range: [-13, 12], weight: 1.3, how: 'Bow at impact minus bow at address. Minus means you stood up.', feels: { low: ['ed-pocket', 'im-door'], high: ['mb-chin'] } },
      [...both(A, 'hi', 'sh'), ...both(M, 'hi', 'sh')], () => (lean(M!) - lean(A!)) * dir, (_, s) => s < 0 ? 'You stand up out of your bow before you hit the ball.' : s > 0 ? 'You dip toward the ball coming down.' : 'You keep your bow through the strike.');
    add({ id: 'hipDepth', label: 'Hips toward the ball by impact', stageId: 'early-down', unit: '% of torso length', range: [-25, 9], weight: 1.4, how: 'Hip midpoint movement toward the ball from address to impact.', feels: { low: [], high: ['ed-pocket', 'addr-door'] } },
      [...both(A, 'hi', 'sh'), ...both(M, 'hi')], () => (c(M!, 'hi').x - c(A!, 'hi').x) * dir / tl * 100, (_, s) => s > 0 ? 'Your hips move toward the ball coming down, which leaves your arms no room.' : 'Your hips keep their distance from the ball.');
  }
  add({ id: 'headHeight', label: 'Head height by impact', stageId: 'impact', unit: '% of torso length', range: [-16, 9], weight: .9, how: 'Vertical movement of the ear midpoint, address to impact. Plus is up.', feels: { low: ['mb-chin'], high: ['im-second', 'ed-pocket'] } },
    [...both(A, 'sh', 'hi'), ...(view === 'face' ? both(A, 'ear') : pts(A, 'ear' + trail)), ...(view === 'face' ? both(M, 'ear') : pts(M, 'ear' + trail))],
    () => { const e = (p: P[]) => view === 'face' ? c(p, 'ear').y : p[ix('ear', trail)].y; return (e(A!) - e(M!)) / dist(c(A!, 'sh'), c(A!, 'hi')) * 100; }, (_, s) => s > 0 ? 'Your head rises before contact.' : s < 0 ? 'Your head drops a lot before contact.' : 'Your head height is steady.');
  add({ id: 'chestTurn', label: 'Shoulder turn at the top', stageId: 'top', unit: '°', range: [65, 115], weight: .7, how: 'Depth guessed by the pose model from one camera. Can be 20° out.', feels: { low: ['top-letters'], high: ['top-short'] } },
    [...both(wd(ev.address), 'sh'), ...both(wd(ev.top), 'sh')], () => turn(ev.top, 'sh'), (_, s) => s < 0 ? 'Looks like a short shoulder turn.' : s > 0 ? 'Looks like a very large turn.' : 'Looks like a full turn.', 'estimated');
  add({ id: 'hipTurn', label: 'Hip turn at the top', stageId: 'top', unit: '°', range: [25, 65], weight: .5, how: 'Depth guessed by the pose model from one camera. Can be 20° out.', feels: { low: ['eb-pocket'], high: ['mb-post'] } },
    [...both(wd(ev.address), 'hi'), ...both(wd(ev.top), 'hi')], () => turn(ev.top, 'hi'), (_, s) => s < 0 ? 'Looks like the hips barely turn.' : s > 0 ? 'Looks like the hips turn nearly as far as the chest.' : 'Looks like a normal hip turn.', 'estimated');
  const down = ev.impact - ev.top, back = ev.top - ev.address;
  add({ id: 'tempo', label: 'Tempo', stageId: 'transition', unit: ': 1 back to down', range: [2, 4.6], weight: .6, how: down >= 6 ? 'Backswing time divided by downswing time. Wrong if the clip changes speed partway.' : `Only ${down} analysed frames cover your downswing, so this is rough. Slow-motion video fixes that.`, feels: { low: ['tr-wait'], high: ['take-buttons'] } },
    A ? [{ x: 0, y: 0, z: 0, v: 1 }] : [], () => back / Math.max(1, down), (_, s) => s < 0 ? 'Quick from the top.' : s > 0 ? 'A slow, long backswing against the downswing.' : 'A normal rhythm.', down >= 6 ? 'observed' : 'estimated');
  return out;
}

export const UNKNOWN: { what: string; need: string }[] = [
  { what: 'Clubface angle and club path', need: 'A launch monitor, or reading the start line and curve of the ball.' },
  { what: 'Swing plane and shaft lean', need: 'The pose model tracks bodies, not clubs. Ask Claude to look at the still frames for a rough read.' },
  { what: 'Wrist bow or cup, and grip pressure', need: 'A close-up at the top of the swing, or a wrist sensor.' },
  { what: 'Pressure under each foot', need: 'Pressure plates. Hip movement is only a hint.' },
];
/** One priority only: biggest weighted deviation, discounting estimates and feels that already failed. */
export function priority(ms: Measure[], failed: string[], misses: Partial<Record<MissId, number>>, feelMisses: (id: string) => MissId[]) {
  return ms.filter(m => m.excess !== 0 && m.certainty !== 'unknown').map(m => {
    const pool = m.excess > 0 ? m.feels.high : m.feels.low, feel = pool.find(f => !failed.includes(f)) ?? null;
    const related = feel && feelMisses(feel).some(x => misses[x]) ? 1.25 : 1;
    return { m, feel, score: Math.min(2, Math.abs(m.excess)) * m.weight * (m.certainty === 'observed' ? 1 : .5) * related };
  }).filter(x => x.feel).sort((a, b) => b.score - a.score)[0] ?? null;
}
