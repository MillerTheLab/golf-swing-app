import type { Demo } from './practice';
import { STAGES } from './stages';

export type Posture = 'tall' | 'bow' | 'club';
export const POSTURES: [Posture, string, string][] = [
  ['tall', 'Stand tall, no club', 'Learn the move'], ['bow', 'Bow over, no club', 'What the tilt changes'], ['club', 'Bow over, with the club', 'What the club changes'],
];
export interface Rung { stageId: string; do: string; tall: string; bow: string; bowNew: string; club: string; clubNew: string; keep: string }
/** The same movement in three postures. `keep` is the part that must feel identical in all three. */
export const RUNGS: Rung[] = [
  { stageId: 'address', do: 'Stand with your palms together in front of you and your knees soft.',
    tall: 'I’m tall and balanced, with my joined hands held out in front of my belly.',
    bow: 'My arms go heavy and simply hang.', bowNew: 'You stop holding your arms up. Your backside goes back, and you feel a light stretch behind your thighs.',
    club: 'The clubhead is a small weight on the end of my arms.', clubNew: 'Your {R} hand moves below your {L}, so your {R} shoulder drops a little.', keep: 'Weight under your shoelaces, and soft shoulders.' },
  { stageId: 'takeaway', do: 'Turn your chest and let your hands go with it.',
    tall: 'My shirt buttons and my hands turn away together, like a door opening.',
    bow: 'My {L} shoulder starts moving down as well as across.', bowNew: 'Standing tall, your shoulders turned level. Bowed over, the same turn sends the {L} one down and the {R} one up.',
    club: 'The clubhead drags along behind my chest, low to the grass.', clubNew: 'There’s now something to drag. If it feels light and quick, your hands have taken over.', keep: 'Hands in front of your chest.' },
  { stageId: 'early-back', do: 'Keep turning, and let your thumbs start to rise.',
    tall: 'My {R} back pocket goes straight behind me, and my thumbs begin to tip up.',
    bow: 'My {R} hip moves back and away from the ball.', bowNew: 'You feel more pressure inside your {R} heel, because your hip is now folding as well as turning.',
    club: 'The club’s weight starts folding my wrists for me.', clubNew: 'Without a club you had to raise your thumbs. Now the swinging weight helps you do it.', keep: 'The turn comes from your back pocket, not a slide.' },
  { stageId: 'mid-back', do: 'Stop when your {L} arm points straight away from the target.',
    tall: 'My {L} arm crosses my chest and my {R} elbow points at the floor.',
    bow: 'My {L} shoulder is moving in under my chin.', bowNew: 'Standing tall, your shoulder passed below your chin on a level circle. Now it moves toward the ball.',
    club: 'The club stands up and suddenly feels light.', clubNew: 'It balances over your hands. If it still feels heavy, your wrists haven’t folded.', keep: 'Your {R} elbow points down.' },
  { stageId: 'top', do: 'Turn until your chest stops, and let your arms stop with it.',
    tall: 'My back faces the target and I’m wound up like a spring.',
    bow: 'I’m wound up, with my {L} shoulder over the spot.', bowNew: 'Your hands end up higher, because your arms are swinging up a slope. You’re still looking down at the spot.',
    club: 'My {R} palm is holding up a tray.', clubNew: 'The club wants to keep going after you stop. Stop your chest and arms together so it can’t pull you further.', keep: 'Pressure inside your {R} heel, not outside your shoe.' },
  { stageId: 'transition', do: 'Press your {L} foot before anything else unwinds.',
    tall: 'I step into my {L} foot while my hands are still behind me.',
    bow: 'I press down into my {L} foot, as if I’m about to sit and then stand up.', bowNew: 'The press goes down into the ground as well as across to the {L}. Your chest stays over the spot.',
    club: 'The clubhead is left behind and pulls on my fingers.', clubNew: 'You feel stretch and weight in your hands. That lag is what you want, so don’t rush to fix it.', keep: 'Foot first, with your back still to the target.' },
  { stageId: 'early-down', do: 'Let your belt buckle turn and your hands fall in close.',
    tall: 'My buckle turns first and my hands follow it round, close to my ribs.',
    bow: 'My arms drop toward my {R} pocket.', bowNew: 'Standing tall, your hands went around. Bowed over, they fall as well, and gravity does it for you.',
    club: 'My hands fall and the clubhead stays up behind me.', clubNew: 'You’ll want to throw the club from here. Leave it folded and let your hands drop.', keep: 'Your {R} elbow is close to your ribs.' },
  { stageId: 'delivery', do: 'Bring your hands past your {R} thigh while your body keeps turning.',
    tall: 'My {R} palm is about to throw something sidearm.',
    bow: 'My {R} shoulder moves down and under my chin.', bowNew: 'The sidearm throw becomes an underhand skip. Your {R} side feels lower than your {L}.',
    club: 'The club gets heavy, and my hands are ahead of it.', clubNew: 'The weight arrives all at once. Keep turning and it swings through by itself.', keep: 'Your buckle is ahead of your hands.' },
  { stageId: 'impact', do: 'Pass the spot with the back of your {L} hand facing the target.',
    tall: 'My {R} palm slaps through toward the target while my chest keeps turning.',
    bow: 'My {L} leg pushes me up while my chest stays over the spot.', bowNew: 'You now need to keep your bow. Standing up here is what skulls the ball.',
    club: 'My {L} hand leads and the club brushes the grass just past the ball.', clubNew: 'There’s a brush and a thump. The club wants to pull your arms straight, so let it.', keep: 'Your chest never stops at the spot.' },
  { stageId: 'early-through', do: 'Reach both arms out long toward the target.',
    tall: 'My {L} arm reaches at the target and my chest goes with it.',
    bow: 'My arms reach out and up a slope, and my {R} shoulder comes under.', bowNew: 'Your {L} shoulder now climbs as it turns, which leaves room for your {L} arm to stay long.',
    club: 'The club pulls both my arms long.', clubNew: 'Without a club you had to reach. Now the pull does it. If your {L} elbow pokes out, your chest has stopped.', keep: 'Your shirt buttons chase your hands.' },
  { stageId: 'finish', do: 'Turn all the way until your chest faces the target.',
    tall: 'I’m standing on my {L} leg, facing the target.',
    bow: 'I rise out of my bow and end up standing tall.', bowNew: 'This is where the versions meet. The tilt unwinds, and you finish as tall as when you practised upright.',
    club: 'The club goes light again and rests over my {L} shoulder.', clubNew: 'The club’s speed carries you round. If it drags you off balance, swing slower.', keep: 'You can tap your {R} toe on the ground.' },
];
export const RUNG_ALL = { do: 'Do the whole swing five times in each posture, at the same slow speed.', keep: 'It’s one movement. Only the tilt and the weight change.' };
export const DIAGNOSE: [string, string][] = [
  ['It’s wrong standing tall', 'You haven’t learned the turn yet. Fold your arms and practise that first.'],
  ['It’s right standing, but wrong bowed over', 'You’re losing your balance or your bow. Go slower and keep the feeling behind your thighs.'],
  ['It’s right bowed over, but wrong with a club', 'Your hands are reacting to the weight. Hold the club softer, swing hip to hip, and alternate one swing without it and one with it.'],
];
const at = (id: string) => STAGES.findIndex(s => s.id === id);
export function rungDemo(i: number, p: Posture): Demo {
  const base: Demo = { upright: p === 'tall', mode: p === 'club' ? 'club' : 'palms', view: 'eyes', inset: 'free' };
  if (i >= RUNGS.length) return base;
  const s = at(RUNGS[i].stageId);
  return s === 0 ? { ...base, still: true } : { ...base, win: [STAGES[s - 1].t, STAGES[s].t] };
}
