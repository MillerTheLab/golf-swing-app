import { useMemory } from '../coach/memory';
import { MINE } from '../content/mine';
import { play, resetDemo, useUI, type Tab } from '../store';
import { Seg, useSide } from './bits';

const WAYS: [Tab, string, string][] = [
  ['lesson', 'Learn the swing', 'Eleven steps, seen through your own eyes'],
  ['practice', MINE ? 'Practice my swing' : 'Practice', MINE ? 'Your swing next to your goal' : 'Drills, and building from half to full'],
  ['coach', 'Ask the coach', 'Say what the ball is doing'],
  ['video', 'Check a swing video', 'See your body positions, frame by frame'],
];
export function begin(tab: Tab) {
  resetDemo(); useUI.setState({ started: true, tab, view: 'eyes', inset: 'face', stage: 0 });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) useUI.setState({ playing: false }); else play('swing');
}
export function Start() {
  const { data, edit } = useMemory(), loaded = useUI(s => s.loaded), w = useSide();
  const [first, ...rest] = MINE ? [WAYS[1], WAYS[0], WAYS[2], WAYS[3]] : WAYS;
  return <section className="start" aria-label="Start screen">
    <h1>First-person golf</h1>
    <p className="pitch">Learn what to do, what to feel, and what you’ll see over the ball.</p>
    {data.thought && <p className="carry"><span>Your swing thought</span>{w(data.thought.text)}</p>}
    <button className="go" onClick={() => begin(first[0])}><b>{first[1]}</b><span>{first[2]}</span></button>
    <div className="ways">{rest.map(([t, n, d]) => <button key={t} onClick={() => begin(t)}><b>{n}</b><span>{d}</span></button>)}</div>
    <Seg label="Handedness" value={data.hand} options={[['right', 'Right-handed'], ['left', 'Left-handed']]} onChange={h => edit(m => { m.hand = h; })} />
    {loaded < 1 && <p className="wait" role="status"><progress value={loaded} max={1} aria-label="Loading the 3D golfer" />Loading the 3D golfer…</p>}
  </section>;
}
