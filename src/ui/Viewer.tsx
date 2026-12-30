import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { readout, solve, T0_CLOSED } from '../biomech/solver';
import { SWING_END } from '../biomech/keys';
import { STAGES } from '../content/stages';
import { partById } from '../content/parts';
import { closeFault, showFault, clock, goStage, play, swingOptions, useUI, type View } from '../store';
import { insetBox } from '../scene/inset';
import { Seg } from './bits';
const Stage3D = lazy(() => import('../scene/Stage3D'));

export const VIEWS: [View, string][] = [['eyes', 'My eyes'], ['face', 'Face-on'], ['line', 'Down the line'], ['rear', 'Rear'], ['free', '3D']];
const name = (v: View) => VIEWS.find(x => x[0] === v)![1];

export function Viewer() {
  const ui = useUI(), box = useRef<HTMLDivElement>(null), [dim, setDim] = useState({ w: 800, h: 600 }), [tools, setTools] = useState(false);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setDim({ w: e.contentRect.width, h: e.contentRect.height })); ro.observe(box.current!); return () => ro.disconnect(); }, []);
  const ib = insetBox(dim.w, dim.h);
  const pick = (v: View) => ui.set({ view: v, inset: v === 'eyes' ? (ui.inset === 'eyes' ? ui.view === 'eyes' ? 'face' : ui.view : ui.inset) : 'eyes' });
  const swap = () => ui.set({ view: ui.inset, inset: ui.view });
  return <div className="viewer" ref={box}>
    <Suspense fallback={null}><Stage3D /></Suspense>
    {ui.started && ui.loaded < 1 && <p className="loading" role="status">Loading the 3D golfer…</p>}
    {ui.started && <>
    <div className="views"><Seg label="Camera" value={ui.view} options={VIEWS} onChange={pick} /></div>
    <button className="inset" style={{ width: ib.w, height: ib.h, right: ib.m, top: ib.m }} onClick={swap} aria-label={`Swap to ${name(ui.inset)} view`}><span>{name(ui.inset)}</span></button>
    {ui.fault && <div className={`iso ${ui.fixed ? 'ok' : 'wrong'}`}><Seg label="Compare" value={ui.fixed ? 'right' : 'wrong'} options={ui.fault.startsWith('mine-') ? [['wrong', ui.mine ? 'With this fix' : 'Your swing'], ['right', 'Goal']] : [['wrong', 'Mistake'], ['right', 'Done right']]} onChange={v => showFault(ui.fault!, v === 'right')} /><button onClick={closeFault}>Close</button></div>}
    {(ui.mode !== 'club' || ui.upright) && !ui.fault && !ui.part && !ui.solo && <p className="iso">{ui.upright && 'Standing tall. '}{{ club: 'With the club', palms: 'No club, palms together', crossed: 'No club, arms folded', bucket: 'Heavy bucket' }[ui.mode]}{ui.tab !== 'practice' && <button onClick={() => ui.set({ mode: 'club', upright: false })}>Back to normal</button>}</p>}
    {(ui.part || ui.solo) && <p className="iso">{ui.part && partById(ui.part)!.name}{ui.solo && ' · everything else held still'} <button onClick={() => ui.set({ part: null, solo: null, isolate: false })}>Show all</button></p>}
    <div className={`tools ${tools ? 'open' : ''}`}>
      <button className="toolbtn" aria-expanded={tools} onClick={() => setTools(!tools)}>{tools ? 'Close' : 'Show on swing'}</button>
      {tools && <div className="toolbox">
        <Seg label="Swing with" value={ui.mode} options={[['club', 'Club'], ['palms', 'Palms'], ['crossed', 'Folded'], ['bucket', 'Bucket']]} onChange={mode => ui.set({ mode })} />
        <Seg label="Posture" value={ui.upright ? 'tall' : 'bow'} options={[['bow', 'Bowed over'], ['tall', 'Standing tall']]} onChange={v => ui.set({ upright: v === 'tall' })} />
        <Seg label="Swing length" value={ui.size} options={[['hip', 'Hip'], ['half', 'Half'], ['three', '3/4'], ['full', 'Full']]} onChange={size => ui.set({ size })} />
        <Seg label="Golfer" value={ui.look} options={[['body', 'Body'], ['xray', 'Skeleton'], ['muscle', 'Muscles']]} onChange={look => ui.set({ look })} />
        {([['path', 'Clubhead path'], ['plane', 'Address shaft plane'], ['pressure', 'Foot pressure (typical)'], ['face', 'Clubface direction']] as const).map(([k, n]) =>
          (ui.mode === 'club' || k === 'pressure') && <label key={k}><input id={`layer-${k}`} type="checkbox" checked={ui.layers[k]} onChange={() => ui.toggleLayer(k)} />{n}</label>)}
        {ui.fault && <label><input id="layer-ghost" type="checkbox" checked={ui.ghost} onChange={() => ui.set({ ghost: !ui.ghost })} />Blue outline of the right move</label>}
        <Numbers />
      </div>}
    </div>
    </>}
  </div>;
}
function Numbers() {
  const [r, set] = useState(() => readout(solve(clock.t, null, swingOptions())));
  useEffect(() => { let last = 0; return clock.on(t => { const n = performance.now(); if (n - last > 90 || !useUI.getState().playing) { last = n; set(readout(solve(t, null, swingOptions()))); } }); }, []);
  const row = (n: string, v: string) => <><dt>{n}</dt><dd>{v}</dd></>, side = (v: number) => `${Math.abs(v).toFixed(0)}° ${v >= T0_CLOSED ? 'back' : 'open'}`;
  return <dl className="nums">{row('Chest turn', side(r.chestTurn))}{row('Pelvis turn', side(r.pelvisTurn))}{useUI.getState().mode === 'club' && <>{row('Lead arm to shaft', `${r.hinge.toFixed(0)}°`)}{row('Trail elbow', `${r.trailElbow.toFixed(0)}°`)}</>}{row('Pressure on lead foot', `${r.leadPressure.toFixed(0)}%`)}<p>Reference model values, not yours.</p></dl>;
}

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d={d} fill="currentColor" /></svg>;
export function Transport() {
  const { stage, playing, speed, loop, set } = useUI(), bar = useRef<HTMLInputElement>(null), rail = useRef<HTMLDivElement>(null);
  useEffect(() => clock.on(t => { if (bar.current) { bar.current.value = String(t); bar.current.style.setProperty('--p', `${t / SWING_END * 100}%`); } }), []);
  useEffect(() => { const r = rail.current, b = r?.children[stage] as HTMLElement | undefined; if (r && b) r.scrollTo({ left: b.offsetLeft - r.clientWidth / 2 + b.clientWidth / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, [stage]);
  const step = (d: number) => clock.seek(clock.t + d / 120);
  return <div className="transport">
    <div className="rail" ref={rail}>{STAGES.map((s, i) => <button key={s.id} aria-current={i === stage ? 'step' : undefined} onClick={() => { set({ loop: 'swing' }); goStage(i); }}>{s.short}</button>)}</div>
    <input id="scrub" ref={bar} type="range" min={0} max={SWING_END} step={.002} defaultValue={0} aria-label="Swing position" onInput={e => { if (!useUI.getState().fault) set({ loop: 'swing' }); clock.seek(+e.currentTarget.value); }} />
    <div className="controls">
      <button onClick={() => { if (!useUI.getState().fault) set({ loop: 'swing' }); clock.seek(clock.window()[0]); }} aria-label="Rewind to address"><Icon d="M6 5h2.5v14H6zM20 5v14L9.5 12z" /></button>
      <button onClick={() => step(-1)} aria-label="Back one frame"><Icon d="M15 5v14L6 12z" /></button>
      <button className="play" onClick={() => playing ? set({ playing: false }) : play(loop)} aria-label={playing ? 'Pause' : 'Play'}><Icon d={playing ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M7 4.5v15L20 12z'} /></button>
      <button onClick={() => step(1)} aria-label="Forward one frame"><Icon d="M9 5v14l9-7z" /></button>
      <button className="wide" aria-pressed={loop === 'stage'} onClick={() => { if (useUI.getState().fault) closeFault(); if (loop === 'stage') { set({ loop: 'swing' }); } else play('stage'); }}>Loop this move</button>
      <select id="speed" aria-label="Playback speed" value={speed} onChange={e => set({ speed: +e.target.value })}>{[[.05, '1/20×'], [.1, '1/10×'], [.25, '1/4×'], [.5, '1/2×'], [1, 'Real']].map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
    </div>
  </div>;
}
