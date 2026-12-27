import { useEffect, useState } from 'react';
import { today, useMemory } from '../coach/memory';
import { solve } from '../biomech/solver';
import { T_IMPACT } from '../biomech/keys';
import { MINE, MY_STEPS } from '../content/mine';
import { showDemo, showFault, useUI } from '../store';
import { Seg, useSide } from './bits';

const TOP = .85, INCH = 39.37, start = solve(0).j;
const back = (j: typeof start) => Math.min(j.leadHip.z, j.trailHip.z);
/** Read straight off the golfer on screen, so the table can't disagree with the picture. */
export function numbers(step: number) {
  const fault = MY_STEPS[step]?.motion, a = solve(TOP, null, { fault }), b = solve(T_IMPACT, null, { fault });
  const inches = (m: number) => m * INCH;
  return { headTop: inches(a.j.head.y - start.head.y), headBall: inches(b.j.head.y - start.head.y), hipsTop: inches(back(a.j) - back(start)), hipsBall: inches(back(b.j) - back(start)), club: Math.asin(a.shaftDir.y) * 180 / Math.PI, open: -b.pelvisTurn };
}
const inch = (n: number) => { const r = Math.round(Math.abs(n) * 2) / 2; return r === 0 ? 'none' : `${r} in`; };
const head = (n: number) => Math.abs(n) < .25 ? 'level' : `${inch(n)} ${n > 0 ? 'up' : 'down'}`;
const hips = (n: number) => Math.abs(n) < .5 ? 'in place' : `${inch(n)} ${n > 0 ? 'toward ball' : 'away from ball'}`;

export function MySwing() {
  const w = useSide(), { mine, fixed, set } = useUI(), { data, setThought } = useMemory(), me = MINE!, last = MY_STEPS.length - 1;
  const [shot, setShot] = useState(me.uses[0].label), use = me.uses.find(u => u.label === shot)!;
  const show = (i: number) => showFault(MY_STEPS[i].id);
  useEffect(() => { useUI.setState({ view: 'line', inset: 'face' }); }, []);
  useEffect(() => show(mine), [mine]);
  const names = ['Your usual swing', ...me.fixes.map(f => f.name)], fix = mine > 0 ? me.fixes[mine - 1] : null, using = data.thought?.text === use.thought;
  const you = numbers(0), here = numbers(mine), ref = numbers(last);
  const level = (n: number) => n < -8 ? 'past level' : n < 5 ? 'level' : n < 18 ? 'just short of level' : 'short of level', turned = (n: number) => n < 12 ? 'barely' : n < 25 ? 'partly' : 'clearly';
  const rows: [string, (n: typeof you) => string][] = [
    ['Head at the top', n => head(n.headTop)], ['Head at the ball', n => head(n.headBall)], ['Hips at the top', n => hips(n.hipsTop)], ['Club at the top', n => level(n.club)], ['Hips at the ball', n => hips(n.hipsBall)], ['Hips open at the ball', n => turned(n.open)]];
  const cols: [string, typeof you][] = [['You', you], ...(mine > 0 && mine < last ? [['This step', here] as [string, typeof you]] : []), ['Goal', ref]];
  return <>
    <section className="picture"><h2>Your swing thought</h2>
      {me.uses.length > 1 && <Seg label="Kind of shot" value={shot} options={me.uses.map(u => [u.label, u.label] as [string, string])} onChange={setShot} />}
      <p className="lead">{w(use.thought)}</p>
      <p className="beat">{use.beat.map(b => <b key={b}>{b}</b>)}</p>
      <p>{w(use.explain).split('**').map((x, i) => i % 2 ? <strong key={i}>{x}</strong> : x)}</p>
      <div>{using ? <span className="tag">Your swing thought</span> : <button className="btn solid" onClick={() => setThought({ text: use.thought, stageId: 'top', since: today() })}>Make this my swing thought</button>}</div>
      <h3 className="big">Rehearse it</h3><ol>{use.steps.map(s => <li key={s}>{w(s)}</li>)}</ol>
      <dl className="cues"><dt>You’ve got it when</dt><dd>{w(use.got)}</dd><dt>If you overdo it</dt><dd>{w(use.overdone)}</dd></dl>
      <div><button className="link" onClick={() => showDemo({ size: use.size, view: useUI.getState().view, inset: useUI.getState().inset, win: [0, 1.7] })}>{use.watch}</button></div></section>
    {me.tries && <><h3 className="big">What each thought did</h3>
      <ul className="routine tries">{me.tries.map(t => <li key={t.thought}><b>{w(t.thought)}</b><p><i>Better: </i>{w(t.better)}</p><p><i>Still there: </i>{w(t.still)}</p></li>)}</ul></>}
    {me.model && <><h3 className="big">You and {me.model.name}</h3>
      <table className="mine"><thead><tr><td /><th scope="col">You</th><th scope="col">The coach</th></tr></thead><tbody>{me.model.compare.map(([l, a, b]) => <tr key={l}><th scope="row">{l}</th><td>{a}</td><td>{b}</td></tr>)}</tbody></table>
      <p className="note">{w(me.model.note)}</p></>}
    <h3 className="big">From your swing to the goal</h3>
    <p className="note">The golfer is copying your swing. The blue outline is the goal. Each step puts one more fix in place.</p>
    <ol className="steps" aria-label="From your swing to the goal">{names.map((n, i) => <li key={n}>
      <button aria-current={i === mine ? 'step' : undefined} onClick={() => i === mine ? show(i) : set({ mine: i })}><b>{i + 1}</b><span>{n}{i === last && ' (now you’re there)'}</span></button>
      {i === mine && <div className="item">
        {mine < last && <Seg label="Compare" value={fixed ? 'right' : 'wrong'} options={[['wrong', mine ? 'With this fix' : 'Your swing'], ['right', 'The goal']]} onChange={v => showFault(MY_STEPS[mine].id, v === 'right')} />}
        {fix ? <><p>{w(fix.why)}</p><p className="lead">{w(fix.feel)}</p><ol>{fix.steps.map(s => <li key={s}>{w(s)}</li>)}</ol>
          <dl className="cues"><dt>You’ve got it when</dt><dd>{w(fix.got)}</dd><dt>If you overdo it</dt><dd>{w(fix.overdone)}</dd></dl></>
          : <p>{w('You rise as you go back, the club travels too far, and your hips move toward the ball on the way down. Watch your cap and your back pockets against the blue outline.')}</p>}
        <table className="mine"><thead><tr><td />{cols.map(c => <th key={c[0]} scope="col">{c[0]}</th>)}</tr></thead><tbody>{rows.map(([label, f]) => <tr key={label}><th scope="row">{label}</th>{cols.map(c => <td key={c[0]}>{f(c[1])}</td>)}</tr>)}</tbody></table>
        <div className="row">{i < last && <button className="btn" onClick={() => set({ mine: i + 1 })}>{i ? 'Next fix' : 'Start fixing it'}</button>}</div>
      </div>}</li>)}</ol>
    {me.model && <><h3 className="big">The coach’s routine, for your swing</h3>
      <ol className="routine">{me.model.routine.map(r => <li key={r.name}><b>{r.name}</b><p>{w(r.steps)}</p><p><i>Move on when: </i>{w(r.pass)}</p>
        <button className="link" onClick={() => showDemo({ size: r.size, view: useUI.getState().view, inset: useUI.getState().inset, win: [0, 1.7] })}>Watch this length</button></li>)}</ol></>}
    <p className="note">{w(me.source)}</p>
  </>;
}
