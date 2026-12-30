import { create } from 'zustand';
import type { PartId } from './content/types';
import type { Demo, Prop } from './content/practice';
import type { Posture } from './content/posture';
import { MINE } from './content/mine';
import { faultById } from './content/faults';
import type { Mode, Size, Solo } from './biomech/solver';
import { SWING_END } from './biomech/keys';
import { STAGES } from './content/stages';

export type View = 'eyes' | 'face' | 'line' | 'rear' | 'free';
export type Tab = 'lesson' | 'practice' | 'body' | 'coach' | 'video' | 'me';
export type Prac = 'mine' | 'bucket' | 'ladder' | 'free' | 'drills' | 'build';
export type Look = 'body' | 'xray' | 'muscle';
export interface Layers { path: boolean; plane: boolean; pressure: boolean; face: boolean }

interface UI {
  /** start screen passed, and how much of the 3D golfer has arrived (0-1) */ started: boolean; loaded: number;
  tab: Tab; stage: number; view: View; inset: View; look: Look; layers: Layers;
  part: PartId | null; isolate: boolean; hidden: PartId[]; solo: Solo;
  speed: number; loop: 'swing' | 'stage' | 'window'; playing: boolean;
  mode: Mode; size: Size; step: boolean; upright: boolean; rung: number; mine: number; posture: Posture; prop: Prop | null; win: [number, number]; prac: Prac;
  /** mistake being shown, and whether the golfer is currently doing it right for comparison */ fault: string | null; fixed: boolean; ghost: boolean; pick: { bucket: number; free: number; drills: number };
  set: (p: Partial<UI>) => void;
  toggleLayer: (k: keyof Layers) => void;
  toggleHidden: (p: PartId) => void;
}
export const useUI = create<UI>((set) => ({
  started: false, loaded: 0, tab: 'lesson', stage: 0, view: 'eyes', inset: 'face', look: 'body',
  layers: { path: true, plane: false, pressure: false, face: false },
  part: null, isolate: false, hidden: [], solo: null, speed: .25, loop: 'swing', playing: false,
  mode: 'club', size: 'full', step: false, upright: false, rung: 0, mine: 0, posture: 'tall', prop: null, win: [0, SWING_END], prac: MINE ? 'mine' : 'bucket', fault: null, fixed: false, ghost: true, pick: { bucket: 0, free: 0, drills: 0 },
  set: p => set(p),
  toggleLayer: k => set(s => ({ layers: { ...s.layers, [k]: !s.layers[k] } })),
  toggleHidden: p => set(s => ({ hidden: s.hidden.includes(p) ? s.hidden.filter(x => x !== p) : [...s.hidden, p] })),
}));

/** Playback clock. Lives outside React so 60 fps ticks don't re-render the app. */
const listeners = new Set<(t: number) => void>();
let hold = 0;
export const clock = {
  t: 0,
  on(f: (t: number) => void) { listeners.add(f); f(clock.t); return () => { listeners.delete(f); }; },
  seek(t: number, pause = true) {
    clock.t = Math.max(0, Math.min(SWING_END, t)); hold = 0;
    if (pause) useUI.setState({ playing: false });
    listeners.forEach(f => f(clock.t)); syncStage();
  },
  window(): [number, number] {
    const { loop, stage, win } = useUI.getState();
    if (loop === 'window') return win;
    if (loop === 'swing') return [0, SWING_END];
    const i = Math.max(1, stage); return [STAGES[i - 1].t, STAGES[i].t];
  },
  tick(dt: number) {
    const s = useUI.getState(); if (!s.playing) return;
    const [a, b] = clock.window();
    if (hold > 0) { hold -= dt; if (hold <= 0) clock.t = a; else return; }
    let t = clock.t + Math.min(dt, .05) * s.speed;
    if (t < a) t = a;
    if (t >= b) { t = b; hold = .9; }
    clock.t = t; listeners.forEach(f => f(t)); if (s.loop !== 'stage' && !s.fault) syncStage();
  },
};
/** The stage shown is the one being moved into (or just reached). */
function syncStage() {
  if (useUI.getState().fault) return; // stay on the lesson the mistake belongs to
  const t = clock.t; let i = STAGES.findIndex(s => t <= s.t + .004);
  if (i < 0) i = STAGES.length - 1;
  if (useUI.getState().loop !== 'stage' && useUI.getState().stage !== i) useUI.setState({ stage: i });
}
export function goStage(i: number) {
  i = Math.max(0, Math.min(STAGES.length - 1, i));
  if (useUI.getState().fault) closeFault();
  useUI.setState({ stage: i }); clock.seek(STAGES[i].t); useUI.setState({ stage: i });
}
export function play(loop: UI['loop'] = 'swing') {
  useUI.setState({ loop, playing: true }); hold = 0;
  const [a, b] = clock.window(); if (clock.t >= b - .002 || clock.t < a || loop !== 'swing') clock.t = a;
}
/** Put the golfer into a practice demonstration, and undo it again. */
export function showDemo(d: Demo) {
  useUI.setState({ fault: null, fixed: false, mode: d.mode ?? 'club', size: d.size ?? 'full', step: !!d.step, upright: !!d.upright, prop: d.prop ?? null, solo: d.solo ?? null, part: null, isolate: false, view: d.view, inset: d.inset, win: d.win ?? [0, SWING_END], loop: 'window' });
  if (d.still) clock.seek(0); else play('window');
}
export function resetDemo() { useUI.setState({ fault: null, fixed: false, mode: 'club', size: 'full', step: false, upright: false, prop: null, win: [0, SWING_END], loop: 'swing' }); }
/** The three things that change the shape of the swing, as the solver wants them. */
export const swingOptions = (s = useUI.getState()) => ({ mode: s.mode, size: s.size, step: s.step, upright: s.upright, fault: s.fault ? faultById(s.fault)![s.fixed ? 'target' : 'motion'] : undefined });
/** Perform a mistake, or the same moment done right, looping over the part of the swing that matters. */
export function showFault(id: string, fixed = false) {
  const f = faultById(id)!, s = useUI.getState(), mine = id.startsWith('mine-'), stay = s.fault === id || mine;
  resetDemo();
  useUI.setState({ fault: id, fixed, stage: STAGES.findIndex(x => x.id === f.stageId), solo: null, part: null, isolate: false, win: f.win, loop: 'window', ...(stay ? {} : { view: f.view, inset: f.view === 'eyes' ? 'face' : 'eyes' }) });
  play('window');
}
export function closeFault() { const s = STAGES[useUI.getState().stage]; resetDemo(); clock.seek(s.t); }
