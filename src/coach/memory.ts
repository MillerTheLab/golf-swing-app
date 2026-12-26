import { create } from 'zustand';
import type { Hand } from '../content/words';
import type { MissId } from '../content/types';
import { feelById } from '../content/stages';
import { getPrivateDoc, type Doc } from './host';

export type FeelStatus = 'trying' | 'worked' | 'failed';
export interface FeelRecord { id: string; text: string; status: FeelStatus; at: string; note?: string }
export interface Thought { feelId?: string; text: string; stageId?: string; forMiss?: MissId; since: string }
export interface Note { id: string; kind: 'tendency' | 'goal' | 'body'; text: string; at: string }
export interface ChatMsg { id: string; role: 'user' | 'coach'; text: string; via?: 'claude' | 'built-in'; saved?: string[]; offer?: Thought }
export interface Session { id: string; date: string; focus: string; result: 'better' | 'same' | 'worse'; note: string }
export interface Memory {
  v: 1; updated: number; hand: Hand; misses: Partial<Record<MissId, number>>;
  distances: Record<string, number>; notes: Note[]; feels: FeelRecord[]; thought: Thought | null;
  sessions: Session[]; chat: ChatMsg[]; video: { id: string; at: string; angle: string; summary: string }[];
  /** half-to-full build-up: which level, and the current ten strikes */
  ladder?: { level: number; hits: boolean[] };
}
const empty = (): Memory => ({ v: 1, updated: 0, hand: 'right', misses: {}, distances: {}, notes: [], feels: [], thought: null, sessions: [], chat: [], video: [] });
export const uid = () => Math.random().toString(36).slice(2, 9);
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const KEY = 'first-person-golf:v1';
const load = (): Memory => { try { const r = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return r?.v === 1 ? { ...empty(), ...r } : empty(); } catch { return empty(); } };

interface Store {
  data: Memory; where: 'account' | 'browser';
  edit: (f: (m: Memory) => void) => void;
  setThought: (t: Thought | null) => void;
  markFeel: (r: { id: string; text: string }, status: FeelStatus | null) => void;
  reset: () => void;
}
let doc: Doc | null = null, ready = false, timer: ReturnType<typeof setTimeout> | undefined, saving = false, dirty = false;
async function push() {
  if (!doc || !ready) return; if (saving) { dirty = true; return; }
  saving = true; try { await doc.set(JSON.parse(JSON.stringify(useMemory.getState().data))); } catch { /* localStorage still has it */ }
  saving = false; if (dirty) { dirty = false; push(); }
}
export const useMemory = create<Store>((set, get) => ({
  data: load(), where: 'browser',
  edit(f) {
    const d = structuredClone(get().data); f(d); d.updated = Date.now();
    d.chat = d.chat.slice(-40); d.sessions = d.sessions.slice(-80); d.video = d.video.slice(-12);
    set({ data: d }); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* private mode */ }
    clearTimeout(timer); timer = setTimeout(push, 700);
  },
  setThought: t => get().edit(m => { m.thought = t; if (t) upsert(m, { id: t.feelId ?? `own-${t.text.slice(0, 40)}`, text: t.text }, 'trying', false); }),
  markFeel: (r, status) => get().edit(m => { if (status) upsert(m, r, status, true); else m.feels = m.feels.filter(x => x.id !== r.id); }),
  reset: () => get().edit(m => Object.assign(m, empty(), { hand: m.hand, ladder: undefined })),
}));
function upsert(m: Memory, r: { id: string; text: string }, status: FeelStatus, force: boolean) {
  const i = m.feels.findIndex(x => x.id === r.id);
  if (i < 0) m.feels.push({ ...r, status, at: today() }); else if (force) m.feels[i] = { ...m.feels[i], status, at: today() };
}
/** Adopt the copy on the golfer's account if it is newer than this browser's. */
export async function connectMemory() {
  doc = await getPrivateDoc(); if (!doc) return;
  try {
    const snap = await doc.get(); const cached = snap?.metadata?.fromCache;
    if (snap?.exists) { const r = snap.data() as Memory; if (r?.v === 1 && r.updated > useMemory.getState().data.updated) useMemory.setState({ data: { ...empty(), ...structuredClone(r) } }); }
    else if (cached) return; // could not confirm the account copy is really empty; stay local
    ready = true; useMemory.setState({ where: 'account' });
    if (useMemory.getState().data.updated > (snap?.exists ? (snap.data() as Memory).updated : 0)) push();
  } catch { /* stay local */ }
}
export const thoughtFromFeel = (id: string, forMiss?: MissId): Thought => { const f = feelById(id)!; return { feelId: id, text: f.feel, stageId: f.stageId, forMiss, since: today() }; };
