import { STAGES } from '../content/stages';
import type { PartId, Segment } from '../content/types';
import { BARE } from '../content/practice';
import { faultsAt } from '../content/faults';
import { closeFault, goStage, play, useUI } from '../store';
import { FaultCard } from './FaultCard';
import { FeelCard, useSide } from './bits';

const SEG: [Segment, string, PartId][] = [['hands', 'Hands', 'hands'], ['wrists', 'Wrists', 'wrists'], ['arms', 'Arms', 'arms'], ['shoulders', 'Shoulders', 'shoulders'], ['hips', 'Hips', 'pelvis'], ['knees', 'Knees', 'knees'], ['feet', 'Feet', 'feet']];
export function Lesson() {
  const w = useSide(), { stage, mode, set } = useUI(), bare = mode !== 'club', s = STAGES[stage];
  return <div className="panel" key={s.id}>
    <h2>{s.name}</h2>
    <p className="lead">{w(s.headline)}</p>
    <div className="row">{stage > 0 && <button className="btn solid" onClick={() => { if (useUI.getState().fault) closeFault(); set({ view: 'eyes', inset: 'face' }); play('stage'); }}>Watch this move through my eyes</button>}
      <button className="btn" aria-pressed={bare} onClick={() => { if (useUI.getState().fault) closeFault(); set({ mode: bare ? 'club' : 'palms' }); }}>{bare ? 'No club: on' : 'Try it without a club'}</button></div>
    {bare && <p className="bare"><b>Without a club</b>{w(BARE[s.id])}</p>}
    <a className="link" href="#mistakes" onClick={e => { e.preventDefault(); document.getElementById('mistakes')?.scrollIntoView({ block: 'start' }); }}>See the common mistakes here</a>
    <section className="senses">
      <div><h3>See</h3><p>{w(s.see)}</p></div>
      <div><h3>Feel in your body</h3><p>{w(s.body)}</p></div>
      <div><h3>Hands</h3><p>{w(s.hands)}</p></div>
      <div><h3>Lower body</h3><p>{w(s.lower)}</p></div>
      <div><h3>Club</h3><p>{w(s.club)}</p></div>
    </section>
    <h3 className="big">Feels to try, one at a time</h3>
    <p className="note">These are sensations, and they exaggerate on purpose. Different golfers need different ones, so keep what works and bin the rest.</p>
    {s.feels.map(f => <FeelCard key={f.id} feel={f} />)}
    <h3 className="big" id="mistakes">What going wrong feels like</h3>
    <p className="note">Watch the golfer get it wrong on purpose, exaggerated so you can see it. The blue outline and blue line show the right move.</p>
    {faultsAt(s.id).map(f => <FaultCard key={f.id} fault={f} mistake={s.mistakes[f.n]} />)}
    <h3 className="big">What each part is doing</h3>
    <ul className="parts">{SEG.map(([k, n, p]) => <li key={k}><button onClick={() => set({ part: p, tab: 'body' })}><b>{n}</b><span>{w(s.segments[k])}</span></button></li>)}</ul>
    <h3 className="big">Just before, just after</h3>
    <div className="flow">
      {stage > 0 && <button onClick={() => goStage(stage - 1)}><b>Before</b>{w(s.before)}</button>}{stage === 0 && <div><b>Before</b>{w(s.before)}</div>}
      {stage < STAGES.length - 1 ? <button onClick={() => goStage(stage + 1)}><b>After</b>{w(s.after)}</button> : <div><b>After</b>{w(s.after)}</div>}
    </div>
    <h3 className="big">Mistake this prevents</h3><p>{w(s.prevents)}</p>
    <h3 className="big">Drill: {s.drill.name}</h3><ol>{s.drill.steps.map(x => <li key={x}>{w(x)}</li>)}</ol>
    <details><summary>The biomechanics</summary><p>{w(s.bio)}</p><p className="note">Typical ranges for skilled golfers. Your own depend on your build and mobility.</p></details>
  </div>;
}
