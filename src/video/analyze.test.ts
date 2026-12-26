import { describe, expect, it } from 'vitest';
import { solve, type Pose } from '../biomech/solver';
import { SWING_END, T_IMPACT } from '../biomech/keys';
import { findEvents, measure, priority, type Angle } from './analyze';
import type { Frame, P } from './pose';

/** Photograph the 3D model with an ideal pinhole camera: gives footage whose true answers are known. */
const FPS = 60, LEAD = 24;
function film(view: Angle, tweak: (p: Pose) => void = () => {}, mirror = false): Frame[] {
  const map: [number, string][] = [[11, 'leadShoulder'], [12, 'trailShoulder'], [13, 'leadElbow'], [14, 'trailElbow'], [15, 'leadWrist'], [16, 'trailWrist'], [23, 'leadHip'], [24, 'trailHip'], [25, 'leadKnee'], [26, 'trailKnee'], [27, 'leadAnkle'], [28, 'trailAnkle'], [31, 'leadToe'], [32, 'trailToe'], [7, 'head'], [8, 'head'], [0, 'eye']];
  const shot = (x: number, y: number, z: number): P => { const [u, d] = view === 'face' ? [x, 5 - z] : [z, 5 + x]; return { x: 500 + 900 * u / d * 2 * (mirror ? -1 : 1), y: 900 - 1800 * y / d, z: d, v: .95 }; };
  return Array.from({ length: Math.round(SWING_END * FPS) + LEAD }, (_, i) => {
    const p = solve(Math.max(0, (i - LEAD) / FPS)); tweak(p); const px: P[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, v: 0 })), world = px.map(q => ({ ...q }));
    for (const [k, n] of map) { const v = (p.j as any)[n]; const id = mirror ? (k === 0 ? 0 : k % 2 ? k + 1 : k - 1) : k; px[id] = shot(v.x, v.y, v.z); world[id] = { x: view === 'face' ? v.x : v.z, y: -v.y, z: view === 'face' ? -v.z : v.x, v: .95 }; }
    for (const [h, a] of [[29, 27], [30, 28]]) px[h] = { ...px[a], x: px[a].x - (view === 'line' ? 20 : 0) };
    return { t: i / FPS, px, world };
  });
}
const f = (t: number) => Math.round(t * FPS) + LEAD;
describe('video analysis on known footage', () => {
  for (const v of ['face', 'line'] as const) it(`finds the key moments (${v})`, () => {
    const e = findEvents(film(v))!; expect(e).toBeTruthy();
    expect(Math.abs(e.address - LEAD)).toBeLessThanOrEqual(6); expect(Math.abs(e.top - f(.85))).toBeLessThanOrEqual(3); expect(Math.abs(e.impact - f(T_IMPACT))).toBeLessThanOrEqual(2);
  });
  for (const v of ['face', 'line'] as const) it(`finds no fault in the reference swing (${v})`, () => {
    const fr = film(v), ms = measure(fr, findEvents(fr)!, v, 'right'); expect(ms.filter(m => m.excess !== 0).map(m => `${m.id} ${m.value}`)).toEqual([]);
  });
  it('reads the same swing the same way for a left-hander', () => {
    const a = film('face'), b = film('face', undefined, true), x = measure(a, findEvents(a)!, 'face', 'right'), y = measure(b, findEvents(b)!, 'face', 'left');
    x.forEach((m, i) => expect(y[i].value!, m.id).toBeCloseTo(m.value!, 3));
  });
  it('catches hips moving toward the ball and suggests one feel', () => {
    const fr = film('line', p => { const k = Math.max(0, 1 - Math.abs(p.t - T_IMPACT) / .3) * .12; p.j.leadHip.z += k; p.j.trailHip.z += k; });
    const ms = measure(fr, findEvents(fr)!, 'line', 'right'), top = priority(ms, [], {}, () => [])!;
    expect(ms.find(m => m.id === 'hipDepth')!.excess).toBeGreaterThan(0); expect(['hipDepth', 'posture']).toContain(top.m.id);
    expect(priority(ms, [top.feel!], {}, () => [])?.feel).not.toBe(top.feel);
  });
  it('says unknown instead of guessing when points are hidden', () => {
    const fr = film('face'); fr.forEach(x => { x.px![23].v = .1; }); const ms = measure(fr, findEvents(fr)!, 'face', 'right');
    expect(ms.find(m => m.id === 'shift')).toMatchObject({ certainty: 'unknown', value: null });
  });
  it('rejects footage with no swing', () => { const p = film('face').slice(0, 20); expect(findEvents(p)).toBeNull(); });
});
