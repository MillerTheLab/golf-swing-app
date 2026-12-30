import { useUI } from '../store';
import { useState } from 'react';
import { today, uid, useMemory, type Session } from '../coach/memory';
import { missById } from '../content/misses';
import type { MissId } from '../content/types';
import { Seg, useSide } from './bits';

const CLUBS = ['Driver', '3-wood', 'Hybrid', '5-iron', '6-iron', '7-iron', '8-iron', '9-iron', 'PW', 'SW'];
export function Me() {
  const w = useSide(), { data, edit, markFeel, reset, where } = useMemory(), [note, setNote] = useState(''), [kind, setKind] = useState<'goal' | 'tendency' | 'body'>('goal');
  const [res, setRes] = useState<Session['result']>('better'), [pn, setPn] = useState(''), [sure, setSure] = useState(false);
  const list = (k: string) => data.notes.filter(n => n.kind === k);
  const feels = (s: string) => data.feels.filter(f => f.status === s);
  const misses = Object.entries(data.misses).sort((a, b) => b[1]! - a[1]!) as [MissId, number][];
  return <div className="panel">
    <h2>Your golf</h2>
    <button className="btn" onClick={() => useUI.setState({ started: false, fault: null, part: null, solo: null })}>Back to the start screen</button>
    <Seg label="Handedness" value={data.hand} options={[['right', 'I play right-handed'], ['left', 'I play left-handed']]} onChange={h => edit(m => { m.hand = h; })} />
    <h3 className="big">Feels that work for you</h3>
    {feels('worked').length ? <ul className="mem">{feels('worked').map(f => <li key={f.id}><span>{w(f.text)}</span><button className="link" onClick={() => markFeel(f, null)}>Remove</button></li>)}</ul> : <p className="note">None yet. Mark a feel “Works for me” or tell the coach when something clicks.</p>}
    {feels('failed').length > 0 && <details><summary>Feels that didn’t suit you ({feels('failed').length})</summary><ul className="mem">{feels('failed').map(f => <li key={f.id}><span>{w(f.text)}</span><button className="link" onClick={() => markFeel(f, null)}>Give it another chance</button></li>)}</ul></details>}
    {misses.length > 0 && <><h3 className="big">Misses you’ve reported</h3><ul className="bars">{misses.map(([k, n]) => <li key={k}><span>{missById(k).label}</span><i style={{ width: `${n / misses[0][1] * 100}%` }} /><b>{n}</b></li>)}</ul></>}
    <h3 className="big">Goals, habits and your body</h3>
    <ul className="mem">{(['goal', 'tendency', 'body'] as const).flatMap(k => list(k).map(n => <li key={n.id}><span><b>{{ goal: 'Goal', tendency: 'Habit', body: 'Body' }[k]}</b> {w(n.text)}</span><button className="link" onClick={() => edit(m => { m.notes = m.notes.filter(x => x.id !== n.id); })}>Remove</button></li>))}</ul>
    <form className="ask stack" onSubmit={e => { e.preventDefault(); if (note.trim()) { edit(m => { m.notes.push({ id: uid(), kind, text: note.trim(), at: today() }); }); setNote(''); } }}>
      <Seg label="Kind of note" value={kind} options={[['goal', 'Goal'], ['tendency', 'Habit'], ['body', 'Body']]} onChange={setKind} />
      <input id="note" value={note} onChange={e => setNote(e.target.value)} aria-label="Note" placeholder={{ goal: 'Break 90 this summer', tendency: 'I rush when the hole is tight', body: 'Stiff lower back, 178 cm' }[kind]} /><button className="btn solid">Save</button></form>
    <h3 className="big">Practice log</h3>
    <form className="ask stack" onSubmit={e => { e.preventDefault(); edit(m => { m.sessions.push({ id: uid(), date: today(), focus: m.thought?.text ?? 'No set focus', result: res, note: pn.trim() }); }); setPn(''); }}>
      <Seg label="How did it go" value={res} options={[['better', 'Better'], ['same', 'Same'], ['worse', 'Worse']]} onChange={setRes} />
      <input id="practice-note" value={pn} onChange={e => setPn(e.target.value)} aria-label="Practice note" placeholder="What did you notice?" /><button className="btn solid">Log today</button></form>
    <ul className="mem">{[...data.sessions].reverse().slice(0, 8).map(s => <li key={s.id}><span><b>{s.date}, {s.result}</b> {w(s.focus)}{s.note && `. ${s.note}`}</span><button className="link" onClick={() => edit(m => { m.sessions = m.sessions.filter(x => x.id !== s.id); })}>Remove</button></li>)}</ul>
    <h3 className="big">Club distances, in yards</h3>
    <div className="clubs">{CLUBS.map(c => <label key={c}>{c}<input id={`club-${c}`} type="number" inputMode="numeric" min={0} max={400} value={data.distances[c] ?? ''} onChange={e => { const v = parseInt(e.target.value); edit(m => { if (v > 0) m.distances[c] = v; else delete m.distances[c]; }); }} /></label>)}</div>
    <p className="note">{where === 'account' ? 'Saved privately to your account, on every device.' : 'Saved in this browser only.'}</p>
    {sure ? <div className="row"><span>Erase everything the coach knows?</span><button className="btn solid" onClick={() => { reset(); setSure(false); }}>Erase</button><button className="btn" onClick={() => setSure(false)}>Keep it</button></div> : <button className="link" onClick={() => setSure(true)}>Erase my history</button>}
  </div>;
}
