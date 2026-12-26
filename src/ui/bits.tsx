import type { ReactNode } from 'react';
import { feelById } from '../content/stages';
import type { Feel } from '../content/types';
import { side } from '../content/words';
import { thoughtFromFeel, useMemory } from '../coach/memory';

export const useSide = () => { const h = useMemory(s => s.data.hand); return (t: string) => side(t, h); };
/** **bold** and paragraphs only; everything else stays plain text. */
export function Rich({ text }: { text: string }) {
  return <>{text.split(/\n{2,}/).map((p, i) => <p key={i}>{p.split(/(\*\*[^*]+\*\*)/).map((s, j): ReactNode => s.startsWith('**') && s.endsWith('**') ? <strong key={j}>{s.slice(2, -2)}</strong> : s)}</p>)}</>;
}
export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return <div className="seg" role="group" aria-label={label}>{options.map(([v, n]) => <button key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{n}</button>)}</div>;
}
export function FeelCard({ feel }: { feel: Feel }) {
  const w = useSide(), { data, setThought, markFeel } = useMemory(), rec = data.feels.find(f => f.id === feel.id), now = data.thought?.feelId === feel.id;
  const mark = (s: 'worked' | 'failed') => markFeel({ id: feel.id, text: feel.feel }, rec?.status === s ? null : s);
  return <article className={`feel ${now ? 'now' : ''} ${rec?.status ?? ''}`}>
    <h4>{w(feel.feel)}</h4>
    <dl>
      <dt>Really happens</dt><dd>{w(feel.actual)}</dd>
      <dt>Why it works</dt><dd>{w(feel.why)}</dd>
      <dt>If overdone</dt><dd>{w(feel.overdone.sign)}. {w(feel.overdone.backOff)}</dd>
    </dl>
    <div className="row">
      {now ? <span className="tag">Your swing thought</span> : <button className="btn" onClick={() => setThought(thoughtFromFeel(feel.id))}>Use this one</button>}
      <button className="btn quiet" aria-pressed={rec?.status === 'worked'} onClick={() => mark('worked')}>Works for me</button>
      <button className="btn quiet" aria-pressed={rec?.status === 'failed'} onClick={() => mark('failed')}>Not for me</button>
    </div>
  </article>;
}
export function ThoughtBar() {
  const w = useSide(), { data, setThought, markFeel } = useMemory(), t = data.thought;
  if (!t) return <section className="thought none"><p>No swing thought yet. Pick one feel from any stage, or tell the coach what the ball is doing.</p></section>;
  const id = t.feelId ?? `own-${t.text.slice(0, 40)}`, st = data.feels.find(f => f.id === id)?.status;
  return <section className="thought" aria-label="Your one swing thought">
    <span>Your one swing thought</span><p>{w(t.text)}</p>
    <div className="row">
      <button className="btn dark" aria-pressed={st === 'worked'} onClick={() => markFeel({ id, text: t.text }, 'worked')}>{st === 'worked' ? 'Saved: it works' : 'It works'}</button>
      <button className="btn clear" onClick={() => { markFeel({ id, text: t.text }, 'failed'); setThought(null); }}>Didn’t help</button>
      <button className="btn clear" onClick={() => setThought(null)}>Clear</button>
    </div>
  </section>;
}
export const feelText = (id?: string) => feelById(id)?.feel ?? '';
