import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { trackVideo, type Frame } from '../video/pose';
import { findEvents, measure, priority, UNKNOWN, type Angle, type Events, type Measure } from '../video/analyze';
import { MISSES } from '../content/misses';
import { feelById, STAGES, stageById } from '../content/stages';
import { thoughtFromFeel, today, uid, useMemory } from '../coach/memory';
import { errorCopy, getSample } from '../coach/host';
import { memoryBrief } from '../coach/engine';
import { goStage, useUI } from '../store';
import { Rich, Seg, useSide } from './bits';

interface Look { items: { text: string; certainty: string }[]; summary: string }
interface Clip { url: string; name: string; frames: Frame[] | null; events: Events | null; busy: string | null; progress: number; error: string | null; look: Look | null; looking: boolean; lookError: string | null }
export const useVideo = create<{ angle: Angle; clips: Partial<Record<Angle, Clip>>; at: number; big: boolean }>(() => ({ angle: 'face', clips: {}, at: 0, big: false }));
const patch = (a: Angle, p: Partial<Clip>) => useVideo.setState(s => s.clips[a] ? { clips: { ...s.clips, [a]: { ...s.clips[a]!, ...p } } } : s);
let el: HTMLVideoElement | null = null, job: AbortController | null = null;
const EV: [keyof Events, string, string][] = [['address', 'Address', 'address'], ['top', 'Top', 'top'], ['impact', 'Impact', 'impact'], ['finish', 'Finish', 'finish']];
const LINKS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32], [27, 29], [28, 30]];

function addFile(a: Angle, f: File) {
  const old = useVideo.getState().clips[a]; if (old) URL.revokeObjectURL(old.url); job?.abort();
  useVideo.setState(s => ({ angle: a, at: 0, big: true, clips: { ...s.clips, [a]: { url: URL.createObjectURL(f), name: f.name, frames: null, events: null, busy: null, progress: 0, error: null, look: null, looking: false, lookError: null } } }));
}
async function run(a: Angle) {
  const v = el; if (!v || !v.videoWidth) { patch(a, { error: 'The video hasn’t finished loading yet.' }); return; }
  if (v.duration > 30) { patch(a, { error: 'This clip is over 30 seconds. Trim it to one swing and try again.' }); return; }
  job?.abort(); const ctl = job = new AbortController();
  patch(a, { busy: 'Loading the pose model', progress: 0, error: null });
  try {
    const frames = await trackVideo(v, (s, f) => patch(a, { busy: s === 'model' ? 'Loading the pose model' : 'Tracking your body', progress: f }), ctl.signal);
    const events = findEvents(frames), seen = frames.filter(f => f.px).length;
    patch(a, { frames, events, busy: null, error: seen < frames.length * .5 ? 'I could only find a body in some frames. Film with your whole body in shot, in good light, from about 4 m away.' : events ? null : 'I tracked your body but couldn’t find a full swing. Scrub to each moment below and mark it yourself.' });
    if (events) useVideo.setState({ at: events.address });
  } catch (e: any) { if (e?.name !== 'AbortError') patch(a, { busy: null, error: e?.message || 'Tracking failed on this video.' }); else patch(a, { busy: null }); }
}

/** Takes over the main stage while the Video tab is open and a clip is loaded. */
export function VideoStage() {
  const { angle, clips, at } = useVideo(), c = clips[angle]!, v = useRef<HTMLVideoElement>(null), cv = useRef<HTMLCanvasElement>(null), [dur, setDur] = useState(0);
  const n = c.frames?.length ?? 0;
  useEffect(() => { el = v.current; return () => { el = null; }; }, [c.url]);
  useEffect(() => { const x = v.current; if (x && c.frames && !c.busy && c.frames[at]) x.currentTime = c.frames[at].t; }, [at, c.frames, c.busy]);
  useEffect(() => {
    const k = cv.current, x = v.current; if (!k || !x || !x.videoWidth) return; k.width = x.videoWidth; k.height = x.videoHeight; const g = k.getContext('2d')!; g.clearRect(0, 0, k.width, k.height);
    const p = c.frames?.[at]?.px; if (!p || c.busy) return; const s = Math.max(2, k.height / 260);
    g.lineCap = 'round'; for (const [a, b] of LINKS) { const q = Math.min(p[a].v, p[b].v); g.strokeStyle = q > .5 ? '#ff7a1a' : 'rgba(255,255,255,.55)'; g.setLineDash(q > .5 ? [] : [s * 2, s * 2]); g.lineWidth = s; g.beginPath(); g.moveTo(p[a].x, p[a].y); g.lineTo(p[b].x, p[b].y); g.stroke(); }
    g.setLineDash([]); g.fillStyle = '#fff'; for (const i of new Set(LINKS.flat())) { g.beginPath(); g.arc(p[i].x, p[i].y, s * 1.1, 0, 7); g.fill(); }
  }, [at, c.frames, c.busy, dur]);
  const go = (i: number) => useVideo.setState({ at: Math.max(0, Math.min(n - 1, i)) });
  return <div className="videostage">
    <div className="vid"><video ref={v} key={c.url} src={c.url} muted playsInline preload="auto" onLoadedData={e => setDur(e.currentTarget.duration)} onError={() => patch(angle, { error: 'This browser can’t play that video. iPhone HEVC clips often fail in Chrome: set the camera to “Most Compatible”, or open this page in Safari.' })} /><canvas ref={cv} /></div>
    <div className="transport">
      {n > 0 ? <><div className="rail">{EV.map(([k, nme]) => <button key={k} aria-current={c.events?.[k] === at ? 'step' : undefined} disabled={!c.events} onClick={() => c.events && go(c.events[k])}>{nme}</button>)}</div>
        <input id="video-scrub" type="range" min={0} max={n - 1} value={at} onChange={e => go(+e.target.value)} aria-label="Video position" style={{ '--p': `${at / (n - 1) * 100}%` } as any} />
        <div className="controls"><button onClick={() => go(at - 1)} aria-label="Back one frame">‹</button><button onClick={() => go(at + 1)} aria-label="Forward one frame">›</button>
          <select id="mark-moment" aria-label="Mark this frame" value="" onChange={e => { const k = e.target.value as keyof Events; patch(angle, { events: { ...(c.events ?? { address: 0, top: n >> 1, impact: Math.round(n * .7), finish: n - 1 }), [k]: at }, error: null, look: null }); }}><option value="" disabled>This frame is really…</option>{EV.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div></>
        : <input id="video-raw-scrub" type="range" min={0} max={dur || 1} step={.01} defaultValue={0} disabled={!!c.busy} aria-label="Video position" onInput={e => { if (v.current) v.current.currentTime = +e.currentTarget.value; }} />}
    </div>
  </div>;
}

async function still(t: number): Promise<Blob> {
  const v = el!; await new Promise<void>(ok => { if (Math.abs(v.currentTime - t) < 1e-3) return ok(); v.addEventListener('seeked', () => ok(), { once: true }); v.currentTime = t; });
  const s = Math.min(1, 1100 / Math.max(v.videoWidth, v.videoHeight)), k = document.createElement('canvas'); k.width = v.videoWidth * s; k.height = v.videoHeight * s; k.getContext('2d')!.drawImage(v, 0, 0, k.width, k.height);
  return new Promise((ok, no) => k.toBlob(b => b ? ok(b) : no(new Error('frame')), 'image/jpeg', .88));
}
async function claudeLook(a: Angle, ms: Measure[]) {
  const c = useVideo.getState().clips[a]!, sample = await getSample(); if (!sample || !c.events || !c.frames) return;
  patch(a, { looking: true, lookError: null });
  try {
    const lim = await sample.limits(); if (!lim.images) throw { code: 'images_unavailable' };
    const use = EV.slice(0, Math.min(4, lim.images.maxCount)), images: Blob[] = []; for (const [k] of use) images.push(await still(c.frames[c.events[k]].t));
    el!.currentTime = c.frames[useVideo.getState().at].t;
    const known = ms.map(m => `${m.label}: ${m.value === null ? 'not measurable' : `${m.value.toFixed(1)} ${m.unit} (${m.certainty})`}`).join('\n');
    const r = await sample.json<Look>(`These ${use.length} still frames are from one golf swing, ${a === 'face' ? 'filmed face-on' : 'filmed down the target line'}, in order: ${use.map(x => x[1]).join(', ')}. The golfer plays ${useMemory.getState().data.hand}-handed.
Pose tracking already measured the body:\n${known}\n\nAbout this golfer:\n${memoryBrief(useMemory.getState().data)}\n
Look only for what body tracking can't see: the club, shaft, clubface, grip, wrist shape, ball position, balance. Rules: "observed" = plainly visible in a named frame. "estimated" = a reasonable reading of a blurry or angled view; say why it's uncertain. "unknown" = can't be judged from these frames; include the important ones. Never state degrees, speeds or yardages. Never guess to be helpful. Use plain words a beginner understands.
Reply with only JSON: {"items":[{"text":"one short sentence naming the frame","certainty":"observed|estimated|unknown"}] (4 to 6 items),"summary":"two sentences, under 45 words: the most useful thing seen and the one feel to try"}`, { images, cache: false });
    patch(a, { look: { summary: String(r?.summary ?? ''), items: (Array.isArray(r?.items) ? r.items : []).filter(i => i && typeof i.text === 'string').map(i => ({ text: i.text, certainty: ['observed', 'estimated'].includes(i.certainty) ? i.certainty : 'unknown' })) } });
  } catch (e: any) { patch(a, { lookError: e?.code === 'images_unavailable' ? 'Claude can’t receive images in this view.' : e?.code === 'invalid_json' ? 'Claude’s answer came back garbled. Try again.' : errorCopy(e?.code).replace(/ The built-in coach is answering[^.]*\.|, so the built-in coach is answering\./, '.') }); }
  finally { patch(a, { looking: false }); }
}

export function Video() {
  const w = useSide(), { angle, clips } = useVideo(), c = clips[angle], { data, setThought, edit } = useMemory(), [claude, setClaude] = useState(false), [saved, setSaved] = useState('');
  useEffect(() => { getSample().then(async s => setClaude(!!(s && (await s.limits().catch(() => null))?.images))); }, []);
  const ms = c?.frames && c.events ? measure(c.frames, c.events, angle, data.hand) : [];
  const top = priority(ms, data.feels.filter(f => f.status === 'failed').map(f => f.id), data.misses, id => MISSES.filter(x => x.feels.includes(id)).map(x => x.id));
  const drop = (f?: File | null) => { if (f) { setSaved(''); addFile(angle, f); } };
  const feel = top?.feel ? feelById(top.feel) : null;
  const compare = (m: Measure) => { useVideo.setState({ big: false }); useUI.setState({ view: angle === 'face' ? 'face' : 'line', inset: 'eyes', part: null, solo: null }); goStage(STAGES.findIndex(s => s.id === m.stageId)); };
  return <div className="panel">
    <h2>Your swing on video</h2>
    <Seg label="Camera angle" value={angle} options={[['face', 'Face-on'], ['line', 'Down the line']]} onChange={a => { job?.abort(); setSaved(''); useVideo.setState({ angle: a, at: clips[a]?.events?.address ?? 0 }); }} />
    <p>{angle === 'face' ? 'Camera at chest height, facing you, about 4 m away, whole body and club in shot.' : 'Camera at hand height behind your hands, looking along your target line.'} One swing per clip. Slow motion is best.</p>
    <label className="drop" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); drop(e.dataTransfer.files[0]); }}><input id="video-file" type="file" accept="video/*" onChange={e => { drop(e.target.files?.[0]); e.target.value = ''; }} /><b>{c ? 'Choose a different clip' : 'Choose or drop a video'}</b><span>{c ? c.name : 'Tracking runs on this device. The video isn’t uploaded.'}</span></label>
    {c && !c.busy && !c.frames && <button className="btn solid" onClick={() => run(angle)}>Track my swing</button>}
    {c?.busy && <div className="progress"><span>{c.busy}, {Math.round(c.progress * 100)}%</span><progress value={c.progress} /><button className="link" onClick={() => { job?.abort(); }}>Cancel</button></div>}
    {c?.error && <p className="warn" role="alert">{c.error}</p>}
    {ms.length > 0 && <>
      {c!.frames && <button className="btn" onClick={() => useVideo.setState(s => ({ big: !s.big }))}>{useVideo.getState().big ? 'Show the 3D golfer' : 'Show my video'}</button>}
      <h3 className="big">Work on this first</h3>
      {top && feel ? <section className="first"><p className="lead">{w(top.m.reading)}</p><p>{top.m.certainty === 'estimated' ? 'This one is an estimate, so treat it as a hint. ' : ''}Try this feel: <strong>{w(feel.feel)}</strong></p>
        <div className="row">{data.thought?.feelId === feel.id ? <span className="tag">Your swing thought</span> : <button className="btn solid" onClick={() => setThought(thoughtFromFeel(feel.id))}>Make this my swing thought</button>}<button className="btn" onClick={() => compare(top.m)}>Compare in 3D</button></div></section>
        : <p className="lead">Nothing I can measure from this angle is outside the usual range. {data.thought ? 'Keep your current thought and try' : 'Next, try'} a {angle === 'face' ? 'down-the-line' : 'face-on'} clip.</p>}
      <p className="note">Check the Address, Top and Impact buttons land on the right frames. If one is off, scrub to the right frame and correct it. Everything below depends on them.</p>
      <h3 className="big">You against the usual range</h3>
      <ul className="measures">{ms.filter(m => m.certainty !== 'unknown').map(m => <MeasureRow key={m.id} m={m} go={() => compare(m)} />)}</ul>
      <h3 className="big">What this video can’t tell us</h3>
      <ul className="mistakes">{ms.filter(m => m.certainty === 'unknown').map(m => <li key={m.id}><b>{m.label}</b>{m.reading}</li>)}{UNKNOWN.map(u => <li key={u.what}><b>{u.what}</b>{u.need}</li>)}</ul>
      {claude && <><h3 className="big">Ask Claude to look at the frames</h3><p className="note">Sends four still frames to Claude, to read the club, grip and wrists.</p><button className="btn solid" disabled={c!.looking || !useVideo.getState().big} onClick={() => claudeLook(angle, ms)}>{c!.looking ? 'Looking at your swing…' : 'Look at my frames'}</button>{!useVideo.getState().big && <p className="note">Switch back to your video first.</p>}</>}
      {c!.lookError && <p className="warn" role="alert">{c!.lookError}</p>}
      {c!.look && <><Rich text={c!.look.summary} /><ul className="measures">{c!.look.items.map((i, k) => <li key={k}><p><span className={`cert ${i.certainty}`}>{i.certainty}</span> {i.text}</p></li>)}</ul></>}
      <button className="btn" disabled={!!saved} onClick={() => { const sum = [top ? top.m.reading : 'No measured priority', c!.look?.summary].filter(Boolean).join(' '); edit(m => { m.video.push({ id: uid(), at: today(), angle: angle === 'face' ? 'face-on' : 'down the line', summary: sum }); }); setSaved('1'); }}>{saved ? 'Coach will remember this' : 'Save findings for my coach'}</button>
    </>}
  </div>;
}
function MeasureRow({ m, go }: { m: Measure; go: () => void }) {
  const [a, b] = m.range, pad = (b - a) * .8, lo = Math.min(a - pad, m.value!), hi = Math.max(b + pad, m.value!), x = (v: number) => (v - lo) / (hi - lo) * 100;
  return <li className={m.excess ? 'off' : ''}>
    <div className="mh"><b>{m.label}</b><span className={`cert ${m.certainty}`}>{m.certainty}</span></div>
    <div className="gauge" aria-hidden="true"><i style={{ left: `${x(a)}%`, width: `${x(b) - x(a)}%` }} /><em style={{ left: `${x(m.value!)}%` }} /></div>
    <p>{m.certainty === 'estimated' ? 'About ' : ''}{m.value!.toFixed(Math.abs(m.value!) < 10 ? 1 : 0)} {m.unit}. Usual: {a} to {b}. {m.reading}</p>
    <details><summary>How this was measured</summary><p>{m.how} <button className="link" onClick={go}>See {stageById(m.stageId)!.name.toLowerCase()} in 3D</button></p></details>
  </li>;
}
