import { ALL_FEELS, feelById, STAGES, stageById } from '../content/stages';
import { PICTURE } from '../content/bucket';
import { MINE } from '../content/mine';
import { FAULTS } from '../content/faults';
import { PARTS } from '../content/parts';
import { MISSES, type Miss } from '../content/misses';
import { LEVELS } from '../content/practice';
import type { MissId } from '../content/types';
import { thoughtFromFeel, type FeelStatus, type Memory, type Thought } from './memory';

export interface Reply {
  text: string;
  offer?: Thought;                                    // a proposed swing thought; the golfer decides
  mark?: { id: string; text: string; status: FeelStatus };
  misses?: MissId[]; notes?: { kind: 'tendency' | 'goal' | 'body'; text: string }[];
  show?: { stageId?: string; partId?: string };
}
export const findMiss = (q: string): Miss | undefined => MISSES.find(m => m.match.test(q));
const WORSE = /(didn'?t|did not|doesn'?t|not) (work|help|click)|worse|no good|failed|hated/i;
const WORKED = /\b(work(ed|s|ing)|click(ed|s)|great|loved?|better|pure[d]?|flush|perfect|helped)\b/i;

/** Next feel for this miss that has not already failed for this golfer; known-good ones first. */
export function pickFeel(miss: Miss, m: Memory, skip: string[] = []) {
  const st = (id: string) => m.feels.find(f => f.id === id)?.status;
  const pool = miss.feels.filter(id => st(id) !== 'failed' && !skip.includes(id));
  return pool.find(id => st(id) === 'worked') ?? pool[0];
}
/** Did the current swing thought, overdone, cause what the golfer is now reporting? */
export function tradeoff(m: Memory, miss: Miss) {
  const f = feelById(m.thought?.feelId); return f && f.overdone.miss.includes(miss.id) ? f : null;
}
/** Built-in coach: deterministic, works offline, only ever offers one thing to do. */
export function respond(q: string, m: Memory): Reply {
  const miss = findMiss(q), cur = m.thought;
  if (cur && !miss && WORSE.test(q)) {
    const from = MISSES.find(x => x.id === cur.forMiss) ?? MISSES.find(x => cur.feelId && x.feels.includes(cur.feelId));
    const next = from && pickFeel(from, m, [cur.feelId ?? '']);
    const mark = { id: cur.feelId ?? cur.text, text: cur.text, status: 'failed' as const };
    if (next) { const f = feelById(next)!; return { mark, offer: thoughtFromFeel(next, from!.id), show: { stageId: f.stageId }, text: `Fair enough. That feel isn’t yours, and I won’t bring it back.\n\nSame goal, different route: **${f.feel}**\n\n${f.why}` }; }
    return { mark, text: 'Noted, I’ve retired that feel. What did the ball do when you tried it? Start line and curve are enough.' };
  }
  if (miss) {
    const t = tradeoff(m, miss);
    if (t) return { misses: [miss.id], show: { stageId: t.stageId }, offer: { feelId: t.id, text: t.overdone.backOff, stageId: t.stageId, forMiss: cur?.forMiss, since: cur!.since },
      text: `That is probably the price of your current thought, not a new fault. “${t.feel}” tends to produce this when it’s overdone.\n\nKeep the idea and turn it down: **${t.overdone.backOff}**\n\nHit five like that. If the ${miss.label.toLowerCase()} stays, tell me and we’ll change direction.` };
    const id = pickFeel(miss, m);
    if (!id) return { misses: [miss.id], text: `You’ve now tried every feel I have for this and none stuck. That tells me the cause may be elsewhere. ${miss.check} A face-on and a down-the-line video would help here.` };
    const f = feelById(id)!, known = m.feels.find(x => x.id === id)?.status === 'worked';
    return { misses: [miss.id], offer: thoughtFromFeel(id, miss.id), show: { stageId: f.stageId },
      text: `${miss.what} A common reason is that ${miss.likely}. I can’t confirm that without seeing you swing.\n\n${known ? 'This one has worked for you before' : 'One thing to try'}: **${f.feel}**\n\nWhat it should really produce: ${f.actual[0].toLowerCase() + f.actual.slice(1)}\n\nOne check: ${miss.check}` };
  }
  if (cur && WORKED.test(q)) return { mark: { id: cur.feelId ?? cur.text, text: cur.text, status: 'worked' }, text: `Good. Saved as one of your feels: “${cur.text}”\n\nDon’t add anything. Hit ten more with only that, and take a full rest between each one.` };
  const lq = q.toLowerCase();
  const part = PARTS.find(p => p.name.toLowerCase().split(/ & |, /).some(n => lq.includes(n.replace(/s$/, ''))));
  const stage = STAGES.find(s => lq.includes(s.name.toLowerCase()) || lq.includes(s.short.toLowerCase()));
  if (part && stage && part.segment) return { show: { stageId: stage.id, partId: part.id }, text: `**${part.name}, ${stage.name.toLowerCase()}:** ${stage.segments[part.segment]}\n\nThe feel: ${part.feel}` };
  if (stage) return { show: { stageId: stage.id }, text: `**${stage.headline}**\n\n${stage.body}\n\nIt prevents this: ${stage.prevents}` };
  if (part) return { show: { partId: part.id }, text: `${part.role}\n\nFeel: **${part.feel}**\n\nMost common mistake: ${part.mistakes[0]}` };
  return { text: 'Tell me what the ball did: where it started, which way it curved, or how the strike felt. You can also ask about any body part or stage, such as “what do my wrists do at the top?”' };
}

// ---------- Claude ----------
export function memoryBrief(m: Memory) {
  const l = (x: string[]) => x.length ? x.join('; ') : 'none recorded';
  return [
    `Plays ${m.hand}-handed.`, `Current single swing thought: ${m.thought ? `"${m.thought.text}" (id ${m.thought.feelId ?? 'own'}, since ${m.thought.since}${m.thought.forMiss ? `, for ${m.thought.forMiss}` : ''})` : 'none'}`,
    `Feels that WORKED: ${l(m.feels.filter(f => f.status === 'worked').map(f => f.text))}`, `Feels that FAILED (never suggest again): ${l(m.feels.filter(f => f.status === 'failed').map(f => f.text))}`,
    `Misses reported (count): ${l(Object.entries(m.misses).map(([k, v]) => `${k} ${v}`))}`,
    `Tendencies: ${l(m.notes.filter(n => n.kind === 'tendency').map(n => n.text))}`, `Goals: ${l(m.notes.filter(n => n.kind === 'goal').map(n => n.text))}`, `Body and physical limits: ${l(m.notes.filter(n => n.kind === 'body').map(n => n.text))}`,
    `Club distances (yards): ${l(Object.entries(m.distances).map(([k, v]) => `${k} ${v}`))}`,
    `Recent practice: ${l(m.sessions.slice(-5).map(s => `${s.date} focus "${s.focus}" -> ${s.result}${s.note ? ` (${s.note})` : ''}`))}`,
    `Half-to-full practice ladder: ${m.ladder ? `level ${m.ladder.level + 1} of ${LEVELS.length} (${LEVELS[m.ladder.level]?.name}), ${m.ladder.hits.filter(Boolean).length} clean of ${m.ladder.hits.length} this set` : 'not started'}`,
    `Video findings: ${l(m.video.slice(-3).map(v => `${v.at} ${v.angle}: ${v.summary}`))}`,
  ].join('\n');
}
const FEEL_LIST = ALL_FEELS.map(f => `${f.id} [${f.stageId}] ${f.feel} (overdone causes: ${f.overdone.miss.join('/')})`).join('\n');
export const rules = (m: Memory, screen: string) => `You are this golfer's personal instructor inside a first-person 3D golf lesson app. You teach from inside the golfer's body: what to physically do, what to feel, what they see through their own eyes.

How you teach
- Exactly ONE thing to do per reply. Never list several fixes.
- Turn mechanics into everyday sensations. Never leave bare jargon such as "rotate your hips", "shallow the club", "maintain spine angle", "release the club" or "shift your weight" unexplained.
- Say which part is a feel and what the body actually does. Feels are exaggerations and differ between golfers.
- If a new miss could be the current swing thought overdone, say it is a trade-off and dial that thought back instead of adding a fix.
- Prefer feels that worked for them. Never suggest one that failed.
- You cannot see their swing in this chat. Say "likely" about causes, and ask at most one short question when ball flight is unclear. Never invent measurements.
- If they mention pain, tell them to stop that movement and see a professional. Do not coach through it.
- Under 130 words, warm and plain, no headings. Bold only the one instruction. Use left/right for their handedness.

The app's one master picture, "${PICTURE.name}": ${PICTURE.story} Rhythm: ${PICTURE.beat.join(', ')}. The clubface is the open end of the bucket. The Practice tab's "Stand, bow, club" section shows every stage standing upright, then bowed over, then with a club; use it to find where a movement breaks down. Refer back to the picture whenever it explains the fix. Its limits: it feels as if the lead arm goes down the target line but it really curves inward; it can tempt them to squeeze, slide or look up early.

What you remember about them
${memoryBrief(m)}${MINE ? `\n- ${MINE.summary}` : ''}

On their screen now: ${screen}

Common mistakes the golfer can watch in this stage's lesson (say where to look when useful): ${FAULTS.map(f => `${stageById(f.stageId)!.name}: ${stageById(f.stageId)!.mistakes[f.n].what}`).join('; ')}

Feels available in the app (use an id when one fits; {L}=lead side, {R}=trail side):
${FEEL_LIST}

After your reply, on a new last line, write @@ followed by one JSON object, no code fence. Omit keys that don't apply:
{"thought":{"feelId":"id or omit","text":"the one swing thought, under 15 words","stageId":"${STAGES.map(s => s.id).join('|')}"},"feelResult":"worked|failed (only if they reported how the CURRENT thought went)","misses":["${MISSES.map(x => x.id).join('|')} (only ones they reported)"],"remember":[{"kind":"tendency|goal|body","text":"short durable fact they told you"}],"show":{"stageId":"...","partId":"${PARTS.map(p => p.id).join('|')}"}}`;

/** Split streamed text into what the golfer reads and the validated instruction block. */
export function parseReply(raw: string, m: Memory): Reply {
  const i = raw.indexOf('@@'), text = (i < 0 ? raw : raw.slice(0, i)).trim(), r: Reply = { text };
  if (i < 0) return r;
  let j: any; try { const b = raw.slice(i + 2); j = JSON.parse(b.slice(b.indexOf('{'), b.lastIndexOf('}') + 1)); } catch { return r; }
  const stage = (x: unknown) => stageById(typeof x === 'string' ? x : null)?.id;
  if (j.thought && typeof j.thought.text === 'string' && j.thought.text) {
    const f = feelById(j.thought.feelId); const failed = m.feels.some(x => x.id === f?.id && x.status === 'failed');
    if (!failed) r.offer = { feelId: f?.id, text: j.thought.text.slice(0, 160), stageId: stage(j.thought.stageId) ?? f?.stageId, since: m.thought?.since ?? '', forMiss: undefined };
  }
  if (m.thought && (j.feelResult === 'worked' || j.feelResult === 'failed')) r.mark = { id: m.thought.feelId ?? m.thought.text, text: m.thought.text, status: j.feelResult };
  if (Array.isArray(j.misses)) r.misses = j.misses.filter((x: any) => MISSES.some(y => y.id === x));
  if (Array.isArray(j.remember)) r.notes = j.remember.filter((n: any) => ['tendency', 'goal', 'body'].includes(n?.kind) && typeof n.text === 'string' && n.text).slice(0, 3).map((n: any) => ({ kind: n.kind, text: n.text.slice(0, 160) }));
  if (j.show) { const p = PARTS.find(x => x.id === j.show.partId)?.id, s = stage(j.show.stageId); if (p || s) r.show = { partId: p, stageId: s }; }
  if (r.misses?.length && r.offer) r.offer.forMiss = r.misses[0];
  return r;
}
