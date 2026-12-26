import type { Mode, Size, Solo } from '../biomech/solver';
import type { View } from '../store';
import type { MissId } from './types';

export type Prop = 'rods' | 'roller' | 'towel' | 'fire';
/** What the 3D golfer performs while this item is open. */
export interface Demo { mode?: Mode; size?: Size; step?: boolean; upright?: boolean; solo?: Solo; win?: [number, number]; view: View; inset: View; prop?: Prop; still?: boolean }
export interface Item {
  id: string; name: string; goal: string; steps: string[]; feel: string; see?: string; got: string; reps: string; stageId: string; fixes?: MissId[]; demo: Demo;
}

/** No club: learn the body first, then let the arms ride on it, then join them up. */
export const FREE: Item[] = [
  { id: 'free-bow', name: 'Bow and hang', goal: 'Find your posture without a club to lean on.', stageId: 'address',
    steps: ['Stand tall with your palms pressed together.', 'Push your backside back as if closing a car door with it, until your chest tips forward.', 'Soften your knees and let your arms drop straight down.'],
    feel: 'My arms hang like wet ropes and my weight sits under my shoelaces.', see: 'Your hands hang below your chin, with your shoes just beyond them.',
    got: 'You can lift either heel without tipping forward or back.', reps: '5 slow bows', demo: { mode: 'palms', view: 'eyes', inset: 'line', still: true } },
  { id: 'free-back', name: 'Turn back, arms folded', goal: 'Turn your body away with nothing for your arms to do.', stageId: 'top',
    steps: ['Fold your arms across your chest and take your bow.', 'Turn your shirt buttons away from the target while your {R} back pocket moves behind you.', 'Stop when your {L} shoulder is under your chin. Hold for two seconds.'],
    feel: 'My {R} back pocket is being pulled straight behind me, and pressure fills my {R} heel.', see: 'Your {L} shoulder slides in under your chin. The spot on the ground stays still.',
    got: 'Your {R} knee is still soft and your head hasn’t drifted sideways.', reps: '8 turns, 2-second hold', demo: { mode: 'crossed', win: [0, .85], view: 'eyes', inset: 'face' } },
  { id: 'free-press', name: 'Press, then turn', goal: 'Learn that the ground starts the way down.', stageId: 'transition',
    steps: ['Turn back with your arms folded and stop.', 'Keep your back to the target and press into your {L} foot.', 'Only then let your {L} back pocket pull you round.'],
    feel: 'I squash an orange under my {L} foot while my back still faces the target.', see: 'Almost nothing changes yet. You feel the press before you see any turn.',
    got: 'You can pause after the press, before your chest has turned.', reps: '8 slow, with a pause after the press', demo: { mode: 'crossed', win: [.72, 1.03], view: 'face', inset: 'eyes' } },
  { id: 'free-through', name: 'Turn through and stand tall', goal: 'Let your body finish instead of stopping at the ball.', stageId: 'finish',
    steps: ['Start turned back with your arms folded.', 'Press the {L} foot, then keep turning until your belt buckle faces the target.', 'Stand up onto your {L} leg and let your {R} heel come off the ground.'],
    feel: 'My shirt buttons finish pointing at the target.', see: 'The ground slides away and the target swings into view.',
    got: 'You can tap your {R} toe on the ground without wobbling.', reps: '8, holding each finish for 3 seconds', demo: { mode: 'crossed', win: [.85, 1.85], view: 'eyes', inset: 'face' } },
  { id: 'free-body', name: 'Whole body, no arms', goal: 'Join the three body moves into one.', stageId: 'finish',
    steps: ['Arms folded, take your bow.', 'Turn back, press, turn through.', 'Say it aloud: “turn, press, through.”'],
    feel: 'Turn, press, through.', see: 'Your {L} shoulder comes in, then your {R} shoulder replaces it.',
    got: 'Ten in a row at the same speed, all finishing in balance.', reps: '10 in a row', demo: { mode: 'crossed', view: 'eyes', inset: 'face' } },
  { id: 'free-fold', name: 'Palms back, thumbs up', goal: 'Add your arms without letting them take over.', stageId: 'mid-back',
    steps: ['Press your palms together and take your bow.', 'Turn your chest and let your hands travel with it past your {R} thigh.', 'As they reach chest height, let your thumbs point up at the sky.'],
    feel: 'My chest carries my hands, and my thumbs float up.', see: 'Your hands leave to the {R}. By chest height they have slipped out of view, so drag the picture to look at them.',
    got: 'Your {L} arm is level with the ground and your hands are still in front of your chest.', reps: '10 slow', demo: { mode: 'palms', win: [0, .58], view: 'eyes', inset: 'face' } },
  { id: 'free-drop', name: 'Drop, pass, shake hands', goal: 'Feel your hands fall, then pass your body.', stageId: 'impact',
    steps: ['Swing your joined palms to the top.', 'Press your {L} foot and let your hands fall toward your {R} pocket.', 'Keep turning. Pass the spot with the back of your {L} hand facing the target, then reach out toward the target.'],
    feel: 'My hands fall past my {R} pocket, then the back of my {L} hand faces the target.', see: 'Your hands drop in from the {R}, cross your {L} thigh, and stretch out toward the target.',
    got: 'Both arms are long just after the spot, and your chest is still turning.', reps: '10 slow, then 5 at half speed', demo: { mode: 'palms', win: [.85, 1.30], view: 'eyes', inset: 'face' } },
  { id: 'free-full', name: 'The whole swing, no club', goal: 'Put it together with nothing to hit.', stageId: 'finish',
    steps: ['Palms together, bow, and look at a spot on the ground.', 'Swing in slow motion, taking about ten seconds.', 'Do it again at half speed, then once at normal speed. Hold the finish.'],
    feel: 'My body turns and my hands go along for the ride.', see: 'The spot stays still until your hands have gone past it. Then your head comes up with your chest.',
    got: 'Your slow swing and your quick one finish in the same place.', reps: '3 slow, 3 half speed, 3 normal', demo: { mode: 'palms', view: 'eyes', inset: 'face' } },
];

/** One range drill per part of the swing. */
export const DRILLS: Item[] = [
  { id: 'drill-setup', name: 'Setup: two clubs on the ground', goal: 'Aim your body the same way every time.', stageId: 'address',
    steps: ['Lay one club along your toes, pointing parallel to your target line.', 'Lay another just outside the ball, parallel to the first.', 'Take your bow between them and let your arms hang.'],
    feel: 'My weight sits under my shoelaces and my arms just hang.', got: 'You can lift either heel without tipping.', reps: 'Every ball in the first ten', fixes: ['push', 'pull'], demo: { view: 'eyes', inset: 'line', prop: 'rods', still: true } },
  { id: 'drill-roll', name: 'Takeaway: roll a ball back', goal: 'Start the club low, with your chest.', stageId: 'takeaway',
    steps: ['Put a second ball directly behind the clubhead.', 'Start back slowly and let the clubhead roll it away.', 'Stop when your hands pass your {R} thigh.'],
    feel: 'My shirt buttons drag the club back while my hands stay asleep.', got: 'The ball rolls gently straight back, not sharply in behind you.', reps: '8 rolls, no shot', demo: { win: [0, .40], view: 'eyes', inset: 'line', prop: 'roller' } },
  { id: 'drill-stop', name: 'Halfway back: stop and check', goal: 'Learn where halfway is without looking.', stageId: 'mid-back',
    steps: ['Swing back until your {L} arm is level with the ground.', 'Stop. Look at your hands, then look back at the ball.', 'Hold for two seconds, then swing through gently.'],
    feel: 'The club goes light and my thumbs point up.', got: 'The butt of the club points roughly at the ground between the ball and your toes.', reps: '8 balls', demo: { win: [0, .58], view: 'eyes', inset: 'line' } },
  { id: 'drill-pause', name: 'Top: two-second pause', goal: 'Finish your turn before you start down.', stageId: 'top',
    steps: ['Swing to the top and stop.', 'Count “one, two” without letting your grip loosen.', 'Press your {L} foot and hit the ball at 60% effort.'],
    feel: 'My back faces the target and the inside of my {R} heel is loaded.', got: 'You can hold the pause without wobbling.', reps: '10 balls', fixes: ['weak'], demo: { win: [0, .85], view: 'eyes', inset: 'face' } },
  { id: 'drill-step', name: 'Start down: the step', goal: 'Make your lower body go first without thinking about it.', stageId: 'transition',
    steps: ['Stand with your feet together and the ball in front of you.', 'Swing back. While the club is still going back, step your {L} foot toward the target.', 'Let the swing follow the step. Start without a ball.'],
    feel: 'It’s like throwing a ball: my {L} foot lands, then my arms fall.', got: 'Your foot is down before your arms start to drop.', reps: '10 without a ball, then 5 with one', fixes: ['slice', 'pull', 'fat'], demo: { step: true, view: 'face', inset: 'eyes' } },
  { id: 'drill-towel', name: 'Strike: miss the towel', goal: 'Move the bottom of your swing past the ball.', stageId: 'impact',
    steps: ['Lay a flat towel about 6 inches behind the ball.', 'Swing hip to hip and brush the grass just past the ball.', 'If you catch the towel, your weight has drifted back or your chest has stopped.'],
    feel: 'I brush the grass just past the ball, and my shirt buttons keep going.', got: 'Seven of ten miss the towel and brush past the ball.', reps: '15 balls. It works for chips too', fixes: ['fat', 'thin'], demo: { size: 'hip', view: 'eyes', inset: 'face', prop: 'towel' } },
  { id: 'drill-stopthrough', name: 'Follow-through: stop chest high', goal: 'Get both arms long after the ball.', stageId: 'early-through',
    steps: ['Swing half back.', 'Hit, then stop with your hands at chest height.', 'Check that both arms are long and your shirt buttons have turned toward the target.'],
    feel: 'I shake hands with the target using my {R} hand.', got: 'You can stop there without a jerk.', reps: '10 balls', fixes: ['hook', 'thin'], demo: { size: 'half', view: 'eyes', inset: 'face' } },
  { id: 'drill-hold', name: 'Finish: hold until it lands', goal: 'Let your balance tell you the truth about your speed.', stageId: 'finish',
    steps: ['Hit a ball at 70% effort.', 'Hold your finish until the ball lands.', 'If you wobble, hit the next one at 60%.'],
    feel: 'Someone is taking my photo and I have to stay still.', got: 'You can tap your {R} toe on the ground.', reps: '10 balls', demo: { win: [1.05, 2.15], view: 'face', inset: 'eyes' } },
];
export const RANGE_PLAN = [['10 balls', 'Hip to hip, to warm up'], ['15 balls', 'Your one drill, with a slow practice swing before each ball'], ['20 balls', 'Climb the levels'], ['10 balls', 'Full swings. Change target every time and hold every finish'], ['5 balls', 'Back to chest high, so you leave with a clean strike']];

/** Change length or effort, never both, from one level to the next. */
export const LEVELS: (Item & { effort: string })[] = [
  { id: 'lvl-1', name: 'Hip to hip', effort: '30% effort', goal: 'Find the bottom of your swing.', stageId: 'impact',
    steps: ['Take a narrow stance and a short iron.', 'Swing from hip height to hip height.', 'Listen for a soft brush of the grass.'],
    feel: 'The clubhead falls and brushes the grass past the ball.', got: '', reps: '10 balls', demo: { size: 'hip', view: 'eyes', inset: 'face' } },
  { id: 'lvl-2', name: 'Arm level to arm level', effort: '50% effort', goal: 'Let your wrists fold and unfold.', stageId: 'mid-back',
    steps: ['Swing back until your {L} arm is level with the ground.', 'Swing through until your {R} arm is level with it.', 'Let your thumbs point up on both sides.'],
    feel: 'My thumbs point up, the club falls, and my thumbs point up again.', got: '', reps: '10 balls', demo: { size: 'half', view: 'eyes', inset: 'face' } },
  { id: 'lvl-3', name: 'Same length, foot first', effort: '60% effort', goal: 'Let the ground start the downswing.', stageId: 'transition',
    steps: ['Same swing as the last level.', 'Press into your {L} foot before your arms come down.', 'Keep the swing the same length even though it feels stronger.'],
    feel: 'I press my {L} foot, then my arms fall.', got: '', reps: '10 balls', demo: { size: 'half', view: 'face', inset: 'eyes' } },
  { id: 'lvl-4', name: 'Three-quarter', effort: '70% effort', goal: 'Longer, with the same rhythm.', stageId: 'top',
    steps: ['Swing until your hands are about shoulder high.', 'Swing through to shoulder high on the other side.', 'Count the same “one, two” as before.'],
    feel: 'The swing is longer, but the beat hasn’t changed.', got: '', reps: '10 balls', demo: { size: 'three', view: 'eyes', inset: 'face' } },
  { id: 'lvl-5', name: 'Full turn, same effort', effort: 'Still 70%', goal: 'Get longer, not harder.', stageId: 'top',
    steps: ['Turn until your back faces the target.', 'Keep the effort exactly where it was.', 'Finish with your belt buckle facing the target.'],
    feel: 'My back faces the target, then my buckle faces the target.', got: '', reps: '10 balls', demo: { view: 'eyes', inset: 'face' } },
  { id: 'lvl-6', name: 'Your normal swing', effort: '80–85% effort', goal: 'Add speed without changing anything else.', stageId: 'finish',
    steps: ['Make the same full swing with a little more speed.', 'Make the loudest swish happen past the ball.', 'Hold the finish until the ball lands.'],
    feel: 'The club swishes loudest past the ball.', got: '', reps: '10 balls', demo: { view: 'eyes', inset: 'face' } },
];
export const PASS = 7, DROP = 5, SET = 10;
/** Decide what ten strikes mean. Pure, so it can be tested. */
export function verdict(level: number, hits: boolean[]): { clean: number; done: boolean; move: -1 | 0 | 1 } {
  const clean = hits.filter(Boolean).length, done = hits.length >= SET;
  return { clean, done, move: !done ? 0 : clean >= PASS && level < LEVELS.length - 1 ? 1 : clean < DROP && level > 0 ? -1 : 0 };
}

/** What each stage should feel like with your palms together and no club. Keyed by stage id. */
export const BARE: Record<string, string> = {
  address: 'Press your palms together and let them hang under your chin. Let your arms go heavy.',
  takeaway: 'Your chest turns and your joined palms slide past your {R} thigh. Your hands do nothing on their own.',
  'early-back': 'Your thumbs start to float upward as your hands pass your {R} hip.',
  'mid-back': 'Your {L} arm is level with the ground and your thumbs point up. Your hands are still in front of your chest.',
  top: 'Your {L} shoulder is under your chin. Your {R} palm feels as if it holds up a tray.',
  transition: 'Press your {L} foot while your hands are still up there. Feel the stretch across your back.',
  'early-down': 'Let your hands fall toward your {R} pocket. Don’t push them toward the spot.',
  delivery: 'Your hands reach your {R} thigh while your belt buckle has already turned past the spot.',
  impact: 'The back of your {L} hand faces the target, just past the spot, with your {L} leg firm.',
  'early-through': 'Both arms reach out long, as if you were shaking hands with the target.',
  finish: 'Your hands float up over your {L} shoulder and you stand tall on your {L} leg.',
};
