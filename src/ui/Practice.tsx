import { useEffect, useRef } from 'react';
import { BEATS, CHECKS, LIMITS, PICTURE } from '../content/bucket';
import { FAULTS } from '../content/faults';
import { STAGES } from '../content/stages';
import { DRILLS, FREE, LEVELS, PASS, RANGE_PLAN, SET, verdict, type Item } from '../content/practice';
import { showDemo, showFault, resetDemo, useUI, type Prac } from '../store';
import { today, useMemory } from '../coach/memory';
import { MINE } from '../content/mine';
import { MySwing } from './MySwing';
import { Ladder } from './Ladder';
import { Seg, useSide } from './bits';

const LISTS: Record<Prac, Item[]> = { mine: [], ladder: [], bucket: BEATS, free: FREE, drills: DRILLS, build: LEVELS };
const INTRO: Record<Prac, string> = {
  mine: '', bucket: '', ladder: '',
  free: 'Body first with your arms folded, then palms together, then the whole swing. You need a spot on the floor to look at, and a mirror or phone helps.',
  drills: 'One drill for each part of the swing. Pick the part that’s giving you trouble and leave the rest for another day.',
  build: `Hit ${SET} balls at each level. Move up at ${PASS} clean strikes. The swing gets longer or quicker, never both at once.`,
};
export function Practice() {
  const { prac, set } = useUI(); useEffect(() => resetDemo, []);
  return <div className="panel">
    <div className="kinds"><Seg label="Practice type" value={prac} options={[...(MINE ? [['mine', 'My swing'] as [Prac, string]] : []), ['bucket', 'One picture'], ['ladder', 'Stand, bow, club'], ['free', 'No club'], ['drills', 'Drills'], ['build', 'Half to full']]} onChange={p => set({ prac: p })} /></div>
    {prac === 'mine' && MINE ? <MySwing /> : prac === 'ladder' || prac === 'mine' ? <Ladder /> : <Moves prac={prac} />}
  </div>;
}
function Moves({ prac }: { prac: Exclude<Prac, 'ladder' | 'mine'> }) {
  const w = useSide(), { pick, set } = useUI(), { data, setThought, edit } = useMemory();
  const list = LISTS[prac], i = prac === 'build' ? Math.min(data.ladder?.level ?? 0, LEVELS.length - 1) : pick[prac], it = list[i];
  useEffect(() => { showDemo(it.demo); }, [it]);
  const open = useRef<HTMLLIElement>(null), was = useRef(it.id);
  useEffect(() => { if (was.current !== it.id) { was.current = it.id; open.current?.scrollIntoView({ block: 'start' }); } }, [it]);
  const go = (n: number) => prac === 'build' ? edit(m => { m.ladder = { level: n, hits: [] }; }) : set({ pick: { ...pick, [prac]: n } });
  const missed = Object.entries(data.misses).sort((a, b) => b[1]! - a[1]!).map(x => x[0]);
  const best = prac === 'drills' ? DRILLS.find(d => d.fixes?.some(f => f === missed[0])) : undefined;
  const using = data.thought?.text === it.feel;
  return <>
    {prac === 'bucket' ? <Picture /> : <p className="note">{INTRO[prac]}</p>}
    {best && best !== it && <button className="btn" onClick={() => go(DRILLS.indexOf(best))}>For your usual miss: {best.name.toLowerCase()}</button>}
    <ol className="steps" aria-label="Steps">{list.map((x, n) => <li key={x.id} ref={n === i ? open : undefined}><button aria-current={n === i ? 'step' : undefined} onClick={() => go(n)}><b>{n + 1}</b><span>{x.name}</span></button>
      {n === i && <div className="item">
        <p className="lead">{w(it.goal)}</p>
        {'effort' in it && <p><span className="tag">{(it as typeof LEVELS[number]).effort}</span></p>}
        <ol>{it.steps.map(s => <li key={s}>{w(s)}</li>)}</ol>
        <dl className="cues"><dt>Feel</dt><dd><strong>{w(it.feel)}</strong></dd>{it.see && <><dt>See</dt><dd>{w(it.see)}</dd></>}{it.got && <><dt>You’ve got it when</dt><dd>{w(it.got)}</dd></>}<dt>How many</dt><dd>{it.reps}</dd></dl>
        {prac === 'build' && <Counter go={go} level={i} />}
        <div className="row">
          <button className="btn solid" onClick={() => showDemo(it.demo)}>{it.demo.still ? 'Show me the position' : 'Show me again'}</button>
          {using ? <span className="tag">Your swing thought</span> : <button className="btn" onClick={() => setThought({ text: it.feel, stageId: it.stageId, since: today() })}>Use this feel</button>}
          {prac !== 'build' && n < list.length - 1 && <button className="btn quiet" onClick={() => go(n + 1)}>Next</button>}
        </div>
        {it.demo.prop === 'towel' && <p className="note">Six inches is about the length of a dollar bill.</p>}
      </div>}</li>)}</ol>
    {prac === 'bucket' && <Checks />}
    {prac === 'drills' && <><h3 className="big">A 60-ball session</h3><dl className="cues">{RANGE_PLAN.map(([n, t]) => <div key={n + t}><dt>{n}</dt><dd>{t}</dd></div>)}</dl></>}
    {prac === 'build' && <p className="note">The golfer on screen keeps the same stance and rhythm at every level. Only the length of the swing changes.</p>}
    {prac === 'free' && <p className="note">Move slowly and stay inside a comfortable range. If something hurts, stop.</p>}
  </>;
}
function Picture() {
  const { data, setThought } = useMemory(), using = data.thought?.text === PICTURE.thought;
  return <section className="picture"><h2>{PICTURE.name}</h2><p className="lead">{PICTURE.story}</p>
    <p className="beat">{PICTURE.beat.map(b => <b key={b}>{b}</b>)}</p>
    <div>{using ? <span className="tag">Your swing thought</span> : <button className="btn solid" onClick={() => setThought({ text: PICTURE.thought, stageId: 'impact', since: today() })}>Make this my swing thought</button>}</div>
    <p className="note">Practise it with empty hands or a light ball. Don’t swing a real full bucket.</p></section>;
}
function Checks() {
  const w = useSide(), { fault } = useUI();
  return <><h3 className="big">If it goes wrong, look at the bucket</h3>
    <p className="note">Every mistake in the app, played out with the bucket. “Extra check” marks the ones the picture doesn’t fix by itself.</p>
    {['Hold', 'Carry', 'Press', 'Sweep', 'Follow'].map(b => <details key={b} open={b === 'Follow'}><summary>{b}</summary><ul className="checks">{FAULTS.filter(f => CHECKS[f.id].beat === b).map(f => { const c = CHECKS[f.id], name = STAGES.find(s => s.id === f.stageId)!.mistakes[f.n].what;
      return <li key={f.id}><b>{w(name)}{!c.sure && <span className="cert estimated">Extra check</span>}</b><p>{w(c.sign)} <strong>{w(c.fix)}</strong></p><button className="link" aria-pressed={fault === f.id} onClick={() => showFault(f.id)}>Watch the mistake</button></li>; })}</ul></details>)}
    <h3 className="big">Where the picture stops being true</h3>
    <ul className="mistakes">{LIMITS.map(([a, t]) => <li key={a}><b>{a}</b>{w(t)}</li>)}</ul></>;
}
function Counter({ level, go }: { level: number; go: (n: number) => void }) {
  const { data, edit } = useMemory(), hits = data.ladder?.hits ?? [], v = verdict(level, hits);
  const put = (h: boolean[]) => edit(m => { m.ladder = { level, hits: h }; });
  return <section className="count" aria-label="Strike counter">
    <p><b>{v.clean} clean</b> out of {hits.length} hit{!v.done && `, ${SET - hits.length} to go`}</p>
    <div className="dots" aria-hidden="true">{Array.from({ length: SET }, (_, n) => <i key={n} className={hits[n] === undefined ? '' : hits[n] ? 'hit' : 'miss'} />)}</div>
    {!v.done ? <div className="row"><button className="btn solid" onClick={() => put([...hits, true])}>Clean</button><button className="btn" onClick={() => put([...hits, false])}>Not clean</button>{hits.length > 0 && <button className="btn quiet" onClick={() => put(hits.slice(0, -1))}>Undo</button>}</div>
      : <><p role="status">{v.move > 0 ? 'That’s enough. Move up a level.' : v.move < 0 ? 'Drop back one level and get the strike back first.' : v.clean >= PASS ? 'You’ve finished the ladder. This is your normal swing.' : 'Close. Stay here for another ten.'}</p>
        <div className="row">{v.move !== 0 && <button className="btn solid" onClick={() => go(level + v.move)}>{v.move > 0 ? 'Next level' : 'Back a level'}</button>}<button className="btn" onClick={() => put([])}>Another ten here</button></div></>}
  </section>;
}
