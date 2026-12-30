import { useEffect, useRef } from 'react';
import { clock, goStage, play, useUI, type Tab } from '../store';
import { ThoughtBar } from './bits';
import { Transport, Viewer } from './Viewer';
import { Lesson } from './Lesson';
import { Practice } from './Practice';
import { Body } from './Body';
import { ask, Coach } from './Coach';
import { Me } from './Me';
import { Start } from './Start';
import { useVideo, Video, VideoStage } from './Video';

const TABS: [Tab, string][] = [['lesson', 'Lesson'], ['practice', 'Practice'], ['body', 'Body'], ['coach', 'Coach'], ['video', 'Video'], ['me', 'My golf']];
const Claude = 'claude-share' as any;
export function App() {
  const { tab, stage, started, set } = useUI(), v = useVideo(), scroll = useRef<HTMLDivElement>(null);
  const showVideo = tab === 'video' && v.big && !!v.clips[v.angle];
  useEffect(() => { scroll.current?.scrollTo(0, 0); }, [tab, tab === 'lesson' ? stage : 0]);
  useEffect(() => { // a slow swing behind the start screen, for people who allow motion
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) play('swing');
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,textarea,select,button')) return;
      const s = useUI.getState(); if (!s.started) return;
      if (e.key === ' ') { e.preventDefault(); s.playing ? set({ playing: false }) : play(s.loop); }
      if (e.key === 'ArrowRight') e.shiftKey ? goStage(s.stage + 1) : clock.seek(clock.t + 1 / 120);
      if (e.key === 'ArrowLeft') e.shiftKey ? goStage(s.stage - 1) : clock.seek(clock.t - 1 / 120);
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, []);
  return <div className={started ? 'app' : 'app front'}>
    <main>{showVideo && started ? <VideoStage /> : <><Viewer />{started && <Transport />}</>}</main>
    {!started && <Start />}
    {started && <aside>
      <header><h1><button onClick={() => set({ started: false, fault: null, part: null, solo: null })} title="Back to the start screen">First-person golf</button></h1><Claude /></header>
      <nav aria-label="Sections">{TABS.map(([k, n]) => <button key={k} aria-current={k === tab ? 'page' : undefined} onClick={() => set({ tab: k })}>{n}</button>)}</nav>
      <div className="scroll" ref={scroll}>
        <ThoughtBar />
        {tab === 'lesson' && <Lesson />}{tab === 'practice' && <Practice />}{tab === 'body' && <Body ask={q => { set({ tab: 'coach' }); ask(q); }} />}{tab === 'coach' && <Coach />}{tab === 'video' && <Video />}{tab === 'me' && <Me />}
      </div>
    </aside>}
  </div>;
}
