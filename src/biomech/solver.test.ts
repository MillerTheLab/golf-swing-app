import { describe, expect, it } from 'vitest';
import { BALL, BODY, FIT, readout, solve } from './solver';
import { FAULTS } from '../content/faults';
import { KEYS, SWING_END, T_IMPACT } from './keys';

const times = Array.from({ length: 431 }, (_, i) => i * SWING_END / 430);
describe('reference swing', () => {
  it('puts the clubhead on the ball at address and impact', () => {
    expect(FIT.address.err).toBeLessThan(.002); expect(FIT.impact.err).toBeLessThan(.002);
    for (const t of [0, T_IMPACT]) {
      const h = solve(t).j.clubhead;
      expect(Math.hypot(h.x - BALL.x, h.z - BALL.z)).toBeLessThan(.03);
      expect(Math.abs(h.y - .02)).toBeLessThan(.01);
    }
  });
  it('never tears a limb off or stretches a bone', () => {
    for (const t of times) {
      const p = solve(t);
      expect(p.strain, `t=${t}`).toBeLessThan(.012);
      expect(p.j.leadShoulder.distanceTo(p.j.leadElbow)).toBeCloseTo(BODY.upperArm, 2);
      expect(p.j.trailHip.distanceTo(p.j.trailKnee)).toBeCloseTo(BODY.thigh, 2);
    }
  });
  it('keeps the clubhead above ground', () => {
    for (const t of times) expect(solve(t).j.clubhead.y, `t=${t}`).toBeGreaterThan(-.012);
  });
  it('has the pelvis lead the chest in the downswing and reaches a plausible speed at impact', () => {
    const top = readout(solve(.85)), tr = readout(solve(.94));
    expect(tr.separation).toBeGreaterThan(top.separation);
    const v = solve(T_IMPACT - .002).j.clubhead.distanceTo(solve(T_IMPACT + .002).j.clubhead) / .004;
    expect(v).toBeGreaterThan(28); expect(v).toBeLessThan(45);
    expect(readout(solve(T_IMPACT)).shaftLean).toBeGreaterThan(4);
  });
  it('moves only what is asked in hold-still mode', () => {
    const a = solve(0), w = solve(.58, 'wrists'), l = solve(.85, 'legs');
    expect(w.j.leadShoulder.distanceTo(a.j.leadShoulder)).toBeLessThan(1e-6);
    expect(w.j.clubhead.distanceTo(a.j.clubhead)).toBeGreaterThan(.4);
    expect(l.j.leadKnee.distanceTo(a.j.leadKnee)).toBeGreaterThan(.02);
  });
  it('shorter swings still meet the ball, stay above ground and stop where they say', () => {
    for (const size of ['hip', 'half', 'three'] as const) {
      const h = solve(T_IMPACT, null, { size }).j.clubhead; expect(Math.hypot(h.x - BALL.x, h.z - BALL.z)).toBeLessThan(.03);
      for (const t of times) { const p = solve(t, null, { size }); expect(p.strain, `${size} t=${t}`).toBeLessThan(.012); expect(p.j.clubhead.y, `${size} t=${t}`).toBeGreaterThan(-.012); }
    }
    const top = (size: any) => solve(.85, null, { size }), end = (size: any) => solve(SWING_END, null, { size });
    for (const f of [top, end]) { const y = (['hip', 'half', 'three', 'full'] as const).map(x => f(x).j.leadHand.y); expect([...y].sort((a, b) => a - b)).toEqual(y); }
    const half = top('half').j; expect(Math.abs(half.leadHand.y - half.leadShoulder.y)).toBeLessThan(.12);
    expect(top('hip').j.leadHand.y).toBeLessThan(top('hip').j.pelvis.y + .1);
  });
  it('the hip-to-hip downswing passes over the drill towel, not into it', () => {
    for (let t = .85; t < T_IMPACT; t += .0005) { const h = solve(t, null, { size: 'hip' }).j.clubhead, d = BALL.x - h.x; if (d > .152 && d < .332) expect(h.y, `t=${t}`).toBeGreaterThan(.035); }
  });
  it('shorter swings start down from the ground up', () => {
    for (const size of ['hip', 'half', 'three'] as const) {
      const a = solve(.85, null, { size }), b = solve(.96, null, { size });
      expect((a.pelvisTurn - b.pelvisTurn) / (a.pelvisTurn + 38)).toBeGreaterThan((a.chestTurn - b.chestTurn) / (a.chestTurn + 22));
    }
  });
  it('swings without a club, keeping the same body and never over-reaching', () => {
    for (const mode of ['palms', 'crossed'] as const) for (const t of times) {
      const p = solve(t, null, { mode }), c = solve(t);
      expect(p.strain, `${mode} t=${t}`).toBeLessThan(.012); expect(p.j.head.distanceTo(c.j.head)).toBeLessThan(1e-9); expect(p.pelvisTurn).toBe(c.pelvisTurn);
      if (mode === 'palms') expect(p.j.leadHand.distanceTo(p.j.trailHand)).toBeCloseTo(.03, 3);
    }
  });
  it('every mistake is clearly different, still a possible body, and starts from the same address', () => {
    for (const { id, motion, win } of FAULTS) {
      let most = 0;
      for (const t of times) {
        const a = solve(t), b = solve(t, null, { fault: motion }); expect(b.strain, `${id} t=${t}`).toBeLessThan(.05); expect(b.j.clubhead.y, `${id} t=${t}`).toBeGreaterThan(-.12);
        if (t >= win[0] && t <= win[1]) for (const k of ['leadHand', 'clubhead', 'pelvis', 'c7', 'head', 'leadElbow', 'trailElbow'] as const) most = Math.max(most, a.j[k].distanceTo(b.j[k]));
      }
      expect(most, id).toBeGreaterThan(.09);
      if (id !== 'f-slump') expect(solve(0, null, { fault: motion }).j.clubhead.distanceTo(solve(0).j.clubhead), id).toBeLessThan(1e-6);
    }
  });
  it('bucket stays in both hands, upright until the press, open end at the target through the ball', () => {
    for (const size of ['half', 'full'] as const) for (const t of times) {
      const p = solve(t, null, { mode: 'bucket', size }); expect(p.strain, `${size} t=${t}`).toBeLessThan(.02);
      expect(p.bucket!.center.y, `t=${t}`).toBeGreaterThan(.2);
    }
    for (const t of [1.2, 1.3, 1.4]) { const j = solve(t, null, { mode: 'bucket', size: 'half' }).j; expect(j.leadShoulder.distanceTo(j.leadWrist), `long lead arm t=${t}`).toBeGreaterThan(.53); }
    expect(solve(.9, null, { mode: 'bucket' }).bucket!.axis.y).toBeGreaterThan(.99); expect(solve(T_IMPACT, null, { mode: 'bucket' }).bucket!.axis.x).toBeGreaterThan(.99);
  });
  it('standing tall is the same swing with only the tilt removed', () => {
    for (const mode of ['club', 'palms', 'crossed'] as const) for (const t of times) {
      const a = solve(t, null, { mode }), u = solve(t, null, { mode, upright: true });
      expect(u.strain, `${mode} t=${t}`).toBeLessThan(.02); expect(u.chestTurn).toBe(a.chestTurn); expect(u.pelvisTurn).toBe(a.pelvisTurn);
      const rel = (p: typeof a) => p.j.leadHand.clone().sub(p.j.leadShoulder).applyQuaternion(p.chestQ.clone().invert());
      if (mode === 'club') expect(rel(u).distanceTo(rel(a)), `t=${t}`).toBeLessThan(1e-6);
      expect(u.j.c7.y, `t=${t}`).toBeGreaterThan(1.4); expect(Math.abs(u.j.leadShoulder.y - u.j.trailShoulder.y)).toBeLessThan(.07);
    }
  });
  it('step drill starts feet together and lands before the club comes down', () => {
    const w = (t: number) => { const j = solve(t, null, { step: true }).j; return j.leadToe.x - j.trailToe.x; };
    expect(w(0)).toBeLessThan(.25); expect(w(.92)).toBeCloseTo(solve(.92).j.leadToe.x - solve(.92).j.trailToe.x, 2);
    for (const t of times) expect(solve(t, null, { step: true }).strain, `t=${t}`).toBeLessThan(.012);
  });
  it('is ordered in time', () => { KEYS.reduce((p, k) => { expect(k.t).toBeGreaterThan(p); return k.t; }, -1); });
});
