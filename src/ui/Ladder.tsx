import { useEffect, useRef } from 'react';
import { today, useMemory } from '../coach/memory';
import { DIAGNOSE, POSTURES, RUNG_ALL, RUNGS, rungDemo, type Posture } from '../content/posture';
import { STAGES } from '../content/stages';
import { showDemo, useUI } from '../store';
import { useSide } from './bits';

export function Ladder() {
  const w = useSide(), { rung, posture, fault, set } = useUI(), { data, setThought } = useMemory(), open = useRef<HTMLLIElement>(null), was = useRef(rung);
  useEffect(() => { showDemo(rungDemo(rung, posture)); if (was.current !== rung) { was.current = rung; open.current?.scrollIntoView({ block: 'start' }); } }, [rung, posture]);
  const rows = [...RUNGS.map(r => STAGES.find(s => s.id === r.stageId)!.name), 'The whole swing'];
  const pick = (p: Posture) => p === posture && !fault ? showDemo(rungDemo(rung, p)) : set({ posture: p });
  return <>
    <p className="note">Learn each move standing up. Then bow over, then add the club. Tap a posture to watch it, and notice what changes and what doesn’t.</p>
    <ol className="steps" aria-label="Parts of the swing">{rows.map((n, i) => { const r = RUNGS[i]; return <li key={n} ref={i === rung ? open : undefined}>
      <button aria-current={i === rung ? 'step' : undefined} onClick={() => set({ rung: i })}><b>{i + 1}</b><span>{n}</span></button>
      {i === rung && <div className="item">
        <p className="lead">{w(r ? r.do : RUNG_ALL.do)}</p>
        <div className="postures">{POSTURES.map(([p, name, tag]) => <button key={p} aria-pressed={p === posture} onClick={() => pick(p)}>
          <b>{name}</b>{r ? <><strong>{w(r[p])}</strong>{p !== 'tall' && <span><i>{tag}: </i>{w(p === 'bow' ? r.bowNew : r.clubNew)}</span>}</> : <span>{tag}</span>}</button>)}</div>
        <p className="keep"><b>The same in all three</b>{w(r ? r.keep : RUNG_ALL.keep)}</p>
        <div className="row">
          {r && (data.thought?.text === r[posture] ? <span className="tag">Your swing thought</span> : <button className="btn" onClick={() => setThought({ text: r[posture], stageId: r.stageId, since: today() })}>Use this feel</button>)}
          {i < rows.length - 1 && <button className="btn quiet" onClick={() => set({ rung: i + 1, posture: 'tall' })}>Next part</button>}
        </div>
      </div>}</li>; })}</ol>
    <h3 className="big">Where does it break down?</h3>
    <ul className="mistakes">{DIAGNOSE.map(([a, b]) => <li key={a}><b>{a}</b>{b}</li>)}</ul>
    <p className="note">The upright golfer makes exactly the same turn and arm swing as the bowed one, with only the tilt removed.</p>
  </>;
}
