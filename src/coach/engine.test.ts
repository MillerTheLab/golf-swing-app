import { describe, expect, it } from 'vitest';
import { parseReply, pickFeel, respond } from './engine';
import { MISSES, missById } from '../content/misses';
import { ALL_FEELS, feelById, STAGES } from '../content/stages';
import { side } from '../content/words';
import { BARE, DRILLS, FREE, LEVELS, verdict } from '../content/practice';
import { FAULTS, faultsAt } from '../content/faults';
import { BEATS, CHECKS } from '../content/bucket';
import { solve } from '../biomech/solver';
import { T_IMPACT } from '../biomech/keys';
import { combine, MINE, MY_STEPS } from '../content/mine';
import { numbers } from '../ui/MySwing';
import { RUNGS } from '../content/posture';
import type { Memory } from './memory';
const mem = (p: Partial<Memory> = {}): Memory => ({ v: 1, updated: 0, hand: 'right', misses: {}, distances: {}, notes: [], feels: [], thought: null, sessions: [], chat: [], video: [], ...p });
const thought = (id: string, forMiss?: any) => ({ feelId: id, text: feelById(id)!.feel, stageId: feelById(id)!.stageId, forMiss, since: '2026-01-01' });

describe('coach', () => {
  it('offers exactly one thought for a miss', () => { const r = respond('I keep slicing my 7 iron', mem()); expect(r.offer?.feelId).toBe('tr-foot'); expect(r.misses).toEqual(['slice']); });
  it('never re-offers a failed feel and prefers a proven one', () => {
    expect(pickFeel(missById('slice'), mem({ feels: [{ id: 'tr-foot', text: '', status: 'failed', at: '' }] }))).toBe('ed-elbow');
    expect(pickFeel(missById('slice'), mem({ feels: [{ id: 'et-handshake', text: '', status: 'worked', at: '' }] }))).toBe('et-handshake');
  });
  it('recognises a trade-off instead of stacking a new fix', () => {
    const r = respond('now I am hooking it', mem({ thought: thought('ed-elbow', 'slice') }));
    expect(r.offer?.feelId).toBe('ed-elbow'); expect(r.offer?.text).toBe(feelById('ed-elbow')!.overdone.backOff);
  });
  it('saves success, retires failure and moves on', () => {
    expect(respond('that worked, flushed it', mem({ thought: thought('tr-foot', 'slice') })).mark?.status).toBe('worked');
    const f = respond("didn't work at all", mem({ thought: thought('tr-foot', 'slice') })); expect(f.mark?.status).toBe('failed'); expect(f.offer?.feelId).toBe('ed-elbow');
  });
  it('answers about a part at a stage', () => { const r = respond('what do my wrists do in transition?', mem()); expect(r.show).toEqual({ stageId: 'transition', partId: 'wrists' }); });
  it('validates what Claude sends back', () => {
    const r = parseReply('Do this.\n@@{"thought":{"feelId":"nope","text":"x","stageId":"bad"},"misses":["slice","zzz"],"remember":[{"kind":"evil","text":"a"}],"show":{"partId":"wrists"}}', mem());
    expect(r.text).toBe('Do this.'); expect(r.offer?.feelId).toBeUndefined(); expect(r.offer?.stageId).toBeUndefined(); expect(r.misses).toEqual(['slice']); expect(r.notes).toEqual([]); expect(r.show?.partId).toBe('wrists');
    expect(parseReply('Hi @@{broken', mem()).text).toBe('Hi');
  });
  it('content references resolve', () => {
    expect(new Set(ALL_FEELS.map(f => f.id)).size).toBe(ALL_FEELS.length); expect(STAGES).toHaveLength(11);
    for (const m of MISSES) for (const id of m.feels) expect(feelById(id), id).toBeTruthy();
  });
  it('every stage has two mistakes to watch, each with a feel that replaces it', () => {
    for (const s of STAGES) { expect(s.mistakes).toHaveLength(2); expect(faultsAt(s.id).map(f => f.n), s.id).toEqual([0, 1]); }
    for (const f of FAULTS) expect(feelById(f.instead), f.id).toBeTruthy();
  });
  it('the bucket picture answers every mistake in the app', () => { expect(Object.keys(CHECKS).sort()).toEqual(FAULTS.map(f => f.id).sort()); });
  it('personal fixes add up and are removed one at a time', () => {
    const m = combine([{ ch: { pz: [[0, 0], [1, .1]] } }, { ch: { pz: [[.5, .2], [2, 0]], ct: [[0, 5]] }, hands: [[0, 1]] }]);
    expect(m.ch.pz!.map(x => x[0])).toEqual([0, .5, 1, 2]); expect(m.ch.pz![1][1]).toBeCloseTo(.25); expect(m.ch.ct).toEqual([[0, 5]]); expect(m.hands).toEqual([[0, 1]]);
    if (!MINE) return;
    const hit = solve(T_IMPACT).j.clubhead, n = numbers(0);
    expect(Math.abs(n.headTop - MINE.seen.headTop)).toBeLessThan(.75); expect(Math.abs(n.hipsTop - MINE.seen.hipsTop)).toBeLessThan(.75); expect(Math.abs(n.hipsBall - MINE.seen.hipsBall)).toBeLessThan(.75);
    expect(MY_STEPS.at(-1)!.motion).toBe(MY_STEPS[0].target);
    for (const s of MY_STEPS) { for (let t = 0; t < 2.15; t += .01) expect(solve(t, null, { fault: s.motion }).strain, `${s.id} t=${t}`).toBeLessThan(.02); expect(solve(T_IMPACT, null, { fault: s.motion }).j.clubhead.distanceTo(hit)).toBeLessThan(.01); }
  });
  it('compares all three postures at every stage, in order', () => { expect(RUNGS.map(r => r.stageId)).toEqual(STAGES.map(s => s.id)); });
  it('practice content points at real stages and covers every stage without a club', () => {
    for (const x of [...BEATS, ...FREE, ...DRILLS, ...LEVELS]) { expect(STAGES.some(s => s.id === x.stageId), x.id).toBe(true); expect(x.steps.length).toBeGreaterThan(1); }
    for (const s of STAGES) expect(BARE[s.id], s.id).toBeTruthy(); expect(FREE.every(x => x.demo.mode && x.demo.mode !== 'club')).toBe(true);
  });
  it('moves up at 7 of 10, back under 5, and never past the ends', () => {
    const set = (n: number) => Array.from({ length: 10 }, (_, i) => i < n);
    expect(verdict(1, set(7)).move).toBe(1); expect(verdict(1, set(6)).move).toBe(0); expect(verdict(1, set(5)).move).toBe(0); expect(verdict(1, set(4)).move).toBe(-1);
    expect(verdict(0, set(0)).move).toBe(0); expect(verdict(5, set(10)).move).toBe(0); expect(verdict(1, set(7).slice(0, 9)).done).toBe(false);
  });
  it('speaks the golfer’s handedness', () => { expect(side('{L} heel, then {R}.', 'right')).toBe('Left heel, then right.'); expect(side('Press the {L} foot.', 'left')).toBe('Press the right foot.'); });
});
