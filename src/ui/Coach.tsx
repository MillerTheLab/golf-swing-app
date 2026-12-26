import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { errorCopy, getSample } from '../coach/host';
import { parseReply, respond, rules, type Reply } from '../coach/engine';
import { uid, useMemory, today } from '../coach/memory';
import { missById, MISSES } from '../content/misses';
import { partById } from '../content/parts';
import { STAGES, stageById } from '../content/stages';
import { side } from '../content/words';
import { goStage, useUI } from '../store';
import { Rich, useSide } from './bits';

export const useChat = create<{ live: string | null; notice: string; claude: boolean | null; ctl: AbortController | null }>(() => ({ live: null, notice: '', claude: null, ctl: null }));
getSample().then(s => useChat.setState({ claude: !!s }));

function apply(r: Reply, via: 'claude' | 'built-in') {
  const saved: string[] = [];
  useMemory.getState().edit(m => {
    r.misses?.forEach(x => { m.misses[x] = (m.misses[x] ?? 0) + 1; saved.push(`Miss: ${missById(x).label.toLowerCase()}`); });
    r.notes?.forEach(n => { if (!m.notes.some(x => x.text.toLowerCase() === n.text.toLowerCase())) { m.notes.push({ id: uid(), ...n, at: today() }); saved.push(n.text); } });
    if (r.mark) { const i = m.feels.findIndex(f => f.id === r.mark!.id), rec = { ...r.mark, at: today() }; if (i < 0) m.feels.push(rec); else m.feels[i] = { ...m.feels[i], ...rec }; saved.push(r.mark.status === 'worked' ? 'This feel works for you' : 'This feel doesn’t suit you'); if (r.mark.status === 'failed') m.thought = null; }
    const same = r.offer && m.thought?.text === r.offer.text;
    m.chat.push({ id: uid(), role: 'coach', text: r.text, via, saved, offer: same ? undefined : r.offer });
  });
  if (r.show?.stageId) { useUI.setState({ loop: 'swing' }); goStage(STAGES.findIndex(s => s.id === r.show!.stageId)); }
  if (r.show?.partId) useUI.setState({ part: r.show.partId as any });
}
export async function ask(q: string) {
  const st = useMemory.getState(); if (useChat.getState().live !== null || !q.trim()) return;
  st.edit(m => { m.chat.push({ id: uid(), role: 'user', text: q.trim() }); });
  const m = useMemory.getState().data, sample = await getSample(), ui = useUI.getState();
  if (!sample) { apply(respond(q, m), 'built-in'); return; }
  const ctl = new AbortController(); useChat.setState({ live: '', notice: '', ctl });
  const s = STAGES[ui.stage], screen = `${s.name} stage${ui.part ? `, ${partById(ui.part)!.name} highlighted` : ''}. That stage's instruction: "${side(s.headline, m.hand)}"`;
  try {
    const turns = m.chat.slice(-16).map(c => ({ role: c.role === 'user' ? 'user' as const : 'assistant' as const, content: side(c.text, m.hand) }));
    const { text } = await sample([{ role: 'user', content: rules(m, screen) }, ...turns], { cache: false, signal: ctl.signal, onText: ({ text }) => useChat.setState({ live: text.split('@@')[0] }) });
    apply(parseReply(text, m), 'claude');
  } catch (e: any) {
    if (e?.code === 'cancelled') { if (e.text?.split('@@')[0].trim()) apply({ text: e.text.split('@@')[0].trim() }, 'claude'); }
    else { useChat.setState({ notice: errorCopy(e?.code) }); if (e?.code !== 'refused') apply(respond(q, m), 'built-in'); }
  } finally { useChat.setState({ live: null, ctl: null }); }
}

export function Coach() {
  const w = useSide(), { data, setThought, edit } = useMemory(), { live, notice, claude, ctl } = useChat(), [q, setQ] = useState(''), end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [data.chat.length, live]);
  const send = (x: string) => { setQ(''); ask(x); };
  const followUps = data.thought ? ['That worked', 'That didn’t work'] : [];
  return <div className="panel coach">
    <h2>Your coach</h2>
    <div className="chat" aria-live="polite">
      {data.chat.length === 0 && <div className="msg coach"><p>What is the ball doing? Tell me your usual miss, how the strike feels, or anything your body won’t do. I’ll give you one thing to work on.</p></div>}
      {data.chat.map(c => <div key={c.id} className={`msg ${c.role}`}>
        <Rich text={w(c.text)} />
        {!!c.saved?.length && <p className="saved">Remembered: {c.saved.map(w).join('; ')}</p>}
        {c.offer && (data.thought?.text === c.offer.text ? <span className="tag">Your swing thought</span> :
          <button className="btn solid" onClick={() => { setThought({ ...c.offer!, since: today() }); if (c.offer!.stageId) goStage(STAGES.findIndex(s => s.id === c.offer!.stageId)); }}>{data.thought ? 'Switch my swing thought to this' : 'Make this my swing thought'}</button>)}
        {c.offer?.stageId && <button className="link" onClick={() => goStage(STAGES.findIndex(s => s.id === c.offer!.stageId))}>See it at {stageById(c.offer.stageId)!.name.toLowerCase()}</button>}
      </div>)}
      {live !== null && <div className="msg coach">{live ? <Rich text={w(live)} /> : <p className="think">Thinking about your swing…</p>}<button className="link" onClick={() => ctl?.abort()}>Stop</button></div>}
      <div ref={end} />
    </div>
    {notice && <p className="note" role="status">{notice}</p>}
    <div className="chips">{[...followUps, ...MISSES.map(m => m.label)].map(x => <button key={x} disabled={live !== null} onClick={() => send(followUps.includes(x) ? x : `My miss right now: ${x.toLowerCase()}`)}>{x}</button>)}</div>
    <form className="ask" onSubmit={e => { e.preventDefault(); send(q); }}>
      <input id="coach-question" value={q} onChange={e => setQ(e.target.value)} placeholder="My 7-iron starts left and curves right…" aria-label="Message your coach" /><button className="btn solid" disabled={live !== null || !q.trim()}>Send</button></form>
    <p className="note">{claude === null ? 'Connecting…' : claude ? 'Answers come from Claude, using your saved history.' : 'Using the built-in coach. Open this page on claude.ai to talk with Claude.'} {data.chat.length > 0 && <button className="link" onClick={() => edit(m => { m.chat = []; })}>Clear chat</button>}</p>
  </div>;
}
