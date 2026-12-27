import type { FaultMotion, Size } from '../biomech/solver';
import type { Fault } from './faults';

/**
 * One golfer's own swing, described as offsets from the reference swing and grouped into fixes.
 * Personal data: it lives in `mine.local.ts`, which git ignores. Without that file the "My swing" section is hidden.
 */
export interface Fix { id: string; name: string; stageId: string; why: string; feel: string; steps: string[]; got: string; overdone: string; motion: FaultMotion; /** where this fix should end up, if not the reference swing */ to?: FaultMotion }
/** One swing thought and how to rehearse it, for one kind of shot. */
export interface Use { label: string; thought: string; beat: string[]; explain: string; steps: string[]; got: string; overdone: string; size: Size; watch: string }
export interface Profile {
  /** where the numbers came from, and what they can't tell */ source: string;
  uses: Use[]; summary: string;
  /** what the videos showed, checked against the model by a test: inches */ seen: { headTop: number; hipsTop: number; hipsBall: number };
  fixes: Fix[];
  /** what each swing thought did, newest first */ tries?: { thought: string; better: string; still: string }[];
  /** a golfer they are copying: what was measured on both, and a routine */
  model?: { name: string; note: string; compare: [label: string, you: string, them: string][]; routine: { name: string; size: Size; steps: string; pass: string }[] };
}
const files = import.meta.glob<{ MINE: Profile }>('./mine.local.ts', { eager: true });
export const MINE: Profile | null = Object.values(files)[0]?.MINE ?? null;

type Bump = [number, number][];
const at = (b: Bump, t: number) => {
  if (t <= b[0][0]) return b[0][1];
  for (let i = 1; i < b.length; i++) if (t <= b[i][0]) { const [a, u] = b[i - 1], [c, v] = b[i]; return u + (v - u) * (t - a) / (c - a); }
  return b[b.length - 1][1];
};
const add = (a: Bump | undefined, b: Bump | undefined): Bump | undefined => !a ? b : !b ? a
  : [...new Set([...a, ...b].map(x => x[0]))].sort((x, y) => x - y).map(t => [t, at(a, t) + at(b, t)]);
/** Several movements at once. */
export function combine(list: FaultMotion[]): FaultMotion {
  return list.reduce<FaultMotion>((m, f) => {
    const ch = { ...m.ch }; for (const k of Object.keys(f.ch) as (keyof typeof ch)[]) ch[k] = add(ch[k], f.ch[k]);
    const cap = (b?: Bump): Bump | undefined => b?.map(([t, v]) => [t, Math.min(1, v)]);
    return { ch, hands: cap(add(m.hands, f.hands)), trailFly: cap(add(m.trailFly, f.trailFly)), leadFly: cap(add(m.leadFly, f.leadFly)), look: cap(add(m.look, f.look)) };
  }, { ch: {} });
}
export type Shown = Pick<Fault, 'id' | 'stageId' | 'win' | 'view' | 'motion' | 'flight'> & { /** what "right" means here; the reference swing if missing */ target?: FaultMotion };
/** Step 0 is the golfer's swing today. Each later step has one more fix in place, and the last is the goal. */
export const stepsOf = (p: Profile): Shown[] => {
  const to = p.fixes.map(f => f.to ?? { ch: {} }), target = combine(to);
  return [...p.fixes, null].map((_, i) => ({
    id: `mine-${i}`, stageId: p.fixes[Math.max(0, i - 1)].stageId, win: [0, 1.3], view: 'line', target,
    motion: i === p.fixes.length ? target : combine([...to.slice(0, i), ...p.fixes.slice(i).map(f => f.motion)]),
  }));
};
export const MY_STEPS: Shown[] = MINE ? stepsOf(MINE) : [];
