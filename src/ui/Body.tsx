import { useState } from 'react';
import { PARTS, partById } from '../content/parts';
import { ALL_FEELS, STAGES } from '../content/stages';
import { goStage, play, useUI } from '../store';
import { FeelCard, useSide } from './bits';

export function Body({ ask }: { ask: (q: string) => void }) {
  const w = useSide(), ui = useUI(), p = partById(ui.part), [q, setQ] = useState('');
  const s = STAGES[ui.stage];
  const feels = p ? ALL_FEELS.filter(f => f.parts.includes(p.id)).sort((a, b) => +(b.stageId === s.id) - +(a.stageId === s.id)).slice(0, 3) : [];
  return <div className="panel">
    <h2>{p ? p.name : 'Pick a body part'}</h2>
    <div className="chips">{PARTS.map(x => <button key={x.id} aria-pressed={x.id === ui.part} onClick={() => ui.set(x.id === ui.part ? { part: null, isolate: false, solo: null } : { part: x.id, solo: null, ...(ui.view === 'eyes' && ['head', 'spine', 'shoulders', 'pelvis', 'hips', 'knees', 'feet'].includes(x.id) ? { view: 'free', inset: 'eyes' } : {}) })}>{x.name}</button>)}</div>
    {!p && <p>Choose one to light it up on the golfer, trace its path through the swing and hear what it should feel like.</p>}
    {p && <>
      <p className="lead">{w(p.feel)}</p>
      <div className="row">
        <button className="btn solid" onClick={() => play('swing')}>Play the swing</button>
        <button className="btn" aria-pressed={ui.isolate} onClick={() => ui.set({ isolate: !ui.isolate })}>Fade the rest</button>
        <button className="btn" aria-pressed={ui.hidden.includes(p.id)} onClick={() => ui.toggleHidden(p.id)}>{ui.hidden.includes(p.id) ? 'Show it' : 'Hide it'}</button>
        {p.solo && <button className="btn" aria-pressed={!!ui.solo} onClick={() => { const on = !ui.solo; ui.set({ solo: on ? p.solo : null }); if (on) play('swing'); }}>Hold everything else still</button>}
      </div>
      {ui.solo && <p className="note">{p.soloNote ?? 'This shows one part’s share of the movement. Nobody swings like this.'} {ui.solo === 'arms' && 'Upper arms, elbows, forearms and hands move as a chain, so they are shown together.'}{ui.solo === 'torso' && 'The arms ride along with the chest.'}{ui.solo === 'legs' && 'Pelvis, hips, knees and feet are linked, so they are shown together.'}</p>}
      <section className="senses">
        <div><h3>Its job</h3><p>{w(p.role)}</p></div>
        <div><h3>What you see</h3><p>{w(p.see)}</p></div>
        <div><h3>Muscles</h3><p>{p.muscles}. <button className="link" onClick={() => ui.set({ look: ui.look === 'muscle' ? 'body' : 'muscle' })}>{ui.look === 'muscle' ? 'Hide muscles' : 'Show muscles'}</button></p></div>
      </section>
      <h3 className="big">Common mistakes</h3><ul className="mistakes">{p.mistakes.map(m => <li key={m}>{w(m)}</li>)}</ul>
      {p.segment && <><h3 className="big">Through the swing</h3><ul className="parts">{STAGES.map((x, i) => <li key={x.id}><button aria-current={i === ui.stage ? 'step' : undefined} onClick={() => goStage(i)}><b>{x.short}</b><span>{w(x.segments[p.segment!])}</span></button></li>)}</ul></>}
      <form className="ask" onSubmit={e => { e.preventDefault(); if (q.trim()) { ask(`About my ${p.name.toLowerCase()} (${s.name.toLowerCase()}): ${q.trim()}`); setQ(''); } }}>
        <input id="part-question" value={q} onChange={e => setQ(e.target.value)} placeholder={`Ask about your ${p.name.toLowerCase()}`} aria-label={`Ask about your ${p.name.toLowerCase()}`} /><button className="btn solid">Ask</button></form>
      {feels.length > 0 && <><h3 className="big">Feels for this part</h3>{feels.map(f => <FeelCard key={f.id} feel={f} />)}</>}
    </>}
    {ui.hidden.length > 0 && <button className="btn" onClick={() => ui.set({ hidden: [] })}>Show all hidden parts</button>}
  </div>;
}
