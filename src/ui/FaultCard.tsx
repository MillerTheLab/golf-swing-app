import { feelById } from '../content/stages';
import type { Fault } from '../content/faults';
import { thoughtFromFeel, useMemory } from '../coach/memory';
import { showFault, useUI } from '../store';
import { Seg, useSide } from './bits';

export function FaultCard({ fault: f, mistake }: { fault: Fault; mistake: { what: string; cause: string } }) {
  const w = useSide(), { fault, fixed } = useUI(), { data, setThought } = useMemory(), now = fault === f.id, fix = feelById(f.instead)!, using = data.thought?.feelId === fix.id;
  return <article className={`fault ${now ? 'now' : ''}`}>
    <h4>{w(mistake.what)}</h4>
    {now ? <Seg label="Compare" value={fixed ? 'right' : 'wrong'} options={[['wrong', 'The mistake'], ['right', 'Done right']]} onChange={v => showFault(f.id, v === 'right')} />
      : <div className="row"><button className="btn solid" onClick={() => showFault(f.id)}>Show me this mistake</button></div>}
    <dl>
      <dt>What it feels like</dt><dd className="wrongfeel">{w(f.feels)}</dd>
      <dt>Why it fools you</dt><dd>{w(f.fools)}</dd>
      <dt>What you see</dt><dd>{w(f.see)}</dd>
      <dt>On camera or in a mirror</dt><dd>{w(f.outside)}</dd>
      <dt>What the ball tends to do</dt><dd>{w(f.ball)}</dd>
      <dt>Where it comes from</dt><dd>{w(mistake.cause)}</dd>
    </dl>
    <div className="fix"><b>Feel this instead</b><p>{w(fix.feel)}</p></div>
    <div className="row">{using ? <span className="tag">Your swing thought</span> : <button className="btn" onClick={() => setThought(thoughtFromFeel(fix.id))}>Use this feel</button>}</div>
  </article>;
}
