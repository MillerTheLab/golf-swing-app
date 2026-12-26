import type { Item } from './practice';

/**
 * The one picture that runs through the whole swing.
 * A plain bucket toss invites scooping and hanging back, so the target is a LOW fire just past the ball:
 * the water has to skim the grass, which only works if the body keeps moving.
 */
export const PICTURE = {
  name: 'Put out the fire',
  story: 'There’s a small fire on the ground, one step past the ball on your target line. You’re holding a heavy bucket of water in both hands. Sweep the water low along the grass and through the ball to put it out. Never let go of the bucket.',
  thought: 'Carry the bucket back with my chest, then sweep the water low at the fire.',
  beat: ['Carry', 'Press', 'Sweep', 'Follow'],
};
const half = 'half' as const;
export const BEATS: Item[] = [
  { id: 'bk-hold', name: 'Hold the full bucket', goal: 'Let the weight set your posture.', stageId: 'address',
    steps: ['Bow from your hips so the bucket hangs clear of your knees.', 'Let your arms hang long and your shoulders drop.', 'Look at the grass just past the ball. The fire is one step beyond it.'],
    feel: 'It’s heavy, so my arms hang and my feet feel planted.', see: 'The bucket hangs under your chin, with the fire off to your {L}.', got: 'You could stand like this for a minute without your back or hands tiring.', reps: '3 slow set-ups', demo: { mode: 'bucket', size: half, prop: 'fire', view: 'eyes', inset: 'free', still: true } },
  { id: 'bk-carry', name: 'Carry: chest winds it back', goal: 'Move a full bucket without spilling it.', stageId: 'mid-back',
    steps: ['Turn your chest away from the fire and let the bucket come with you.', 'Keep it out in front of your chest the whole way.', 'Stop when your {L} arm is level with the ground.'],
    feel: 'It’s too heavy for my arms, so my chest and {R} hip carry it. No drips.', see: 'The bucket leaves to the {R} with your shirt buttons.', got: 'Pressure is inside your {R} heel, and the bucket is still in front of your chest.', reps: '8 slow', demo: { mode: 'bucket', size: half, win: [0, .85], prop: 'fire', view: 'eyes', inset: 'free' } },
  { id: 'bk-press', name: 'Press: step toward the fire', goal: 'Let your feet start the throw.', stageId: 'transition',
    steps: ['Press into your {L} foot while the bucket is still back.', 'Let your belt buckle start to turn.', 'Keep the water in. The bucket comes last.'],
    feel: 'My {L} foot goes first and the heavy bucket hangs behind.', see: 'Almost nothing. The fire is still to your {L} and the bucket is still to your {R}.', got: 'You can press and pause without any water leaving the bucket.', reps: '8, with a pause after the press', demo: { mode: 'bucket', size: half, win: [.80, 1.05], prop: 'fire', view: 'free', inset: 'eyes' } },
  { id: 'bk-sweep', name: 'Sweep: low, through the ball', goal: 'Throw at the fire, not at the ball.', stageId: 'impact',
    steps: ['Let your turning chest pull the bucket through.', 'Point the open end at the fire as you pass the ball.', 'Skim the water along the grass. The first wet spot is just past the ball.'],
    feel: 'My {R} palm pushes the bottom of the bucket at the fire while my chest keeps turning.', see: 'The water crosses the ball low and runs away to your {L}.', got: 'The water would hit the bottom of the flames, not fly over them.', reps: '10 slow, then 5 at half speed', demo: { mode: 'bucket', size: half, win: [.94, 1.40], prop: 'fire', view: 'eyes', inset: 'free' } },
  { id: 'bk-follow', name: 'Follow: let it pull you round', goal: 'Keep both arms long, and never stop your chest.', stageId: 'early-through',
    steps: ['Hold on to the bucket after the water has gone.', 'Let its weight pull your {L} arm long toward the fire.', 'Let that pull turn your chest to the target. Only then does your {L} elbow fold, pointing at the ground.'],
    feel: 'The bucket pulls my {L} arm out toward the fire, and my chest goes with it.', see: 'Two long arms reach toward the fire. Then your whole view turns to the target.', got: 'Your shirt buttons and the bucket are both facing the target.', reps: '10, stopping chest high', demo: { mode: 'bucket', size: half, win: [1.06, 1.62], prop: 'fire', view: 'free', inset: 'eyes' } },
  { id: 'bk-whole', name: 'The whole toss', goal: 'Join it up and give it a rhythm.', stageId: 'finish',
    steps: ['Say “carry… press, sweep, follow” as you go.', 'Take your time on “carry”.', 'Do it with your hands empty, or with a light ball held in both hands.'],
    feel: 'One heavy, smooth swing that never stops at the ball.', got: 'Five in a row that finish in balance.', reps: '10', demo: { mode: 'bucket', size: half, prop: 'fire', view: 'eyes', inset: 'free' } },
  { id: 'bk-club', name: 'Same toss, with a club', goal: 'Keep the picture and swap the bucket for a club.', stageId: 'impact',
    steps: ['Swing chest high to chest high.', 'The clubface is the open end of the bucket. Point it at the fire.', 'Brush the grass just past the ball. The ball only happens to be in the way.'],
    feel: 'I sweep the water low through the ball and into the fire.', got: 'Seven of ten brush the grass past the ball.', reps: '10 balls at half effort', demo: { size: half, prop: 'fire', view: 'eyes', inset: 'free' } },
  { id: 'bk-full', name: 'Full swing, bigger fire', goal: 'Let the turn get longer and keep the throw the same.', stageId: 'finish',
    steps: ['Carry until your back faces the target. Your wrists fold as the club passes your hip.', 'Press, sweep, follow.', 'Let the follow carry you to a tall finish.'],
    feel: 'It’s the same low sweep, with a longer carry.', got: 'You finish tall on your {L} leg with your buckle facing the target.', reps: '10 balls at 70%', demo: { prop: 'fire', view: 'eyes', inset: 'free' } },
];

/** Every mistake in the app, replayed as something going wrong with the bucket. `sure` = the picture itself prevents it. */
export const CHECKS: Record<string, { beat: string; sign: string; fix: string; sure: boolean }> = {
  'f-slump': { beat: 'Hold', sure: true, sign: 'The bucket bangs into your knees.', fix: 'Bow from your hips so it hangs clear.' },
  'f-squeeze': { beat: 'Hold', sure: false, sign: 'Your knuckles are white before you’ve moved.', fix: 'The picture can cause this one, because heavy things get squeezed. Hold on with your fingers and keep your forearms soft.' },
  'f-whip': { beat: 'Carry', sure: true, sign: 'You tip it behind you and spill on your {R} shoe.', fix: 'Keep the bucket in front of your chest.' },
  'f-lift': { beat: 'Carry', sure: true, sign: 'You’re curling the bucket with your {R} arm.', fix: 'It’s too heavy to curl. Turn your chest instead.' },
  'f-cup': { beat: 'Carry', sure: false, sign: 'The bucket twists open as it goes back.', fix: 'The bucket only half shows this. Check that the back of your {L} hand stays flat.' },
  'f-armsonly': { beat: 'Carry', sure: true, sign: 'The bucket passes your {R} side while your chest still faces the ball.', fix: 'Your chest and the bucket arrive together.' },
  'f-elbow': { beat: 'Carry', sure: true, sign: 'Your {R} hand slips off the bottom of the bucket.', fix: 'Keep your {R} hand underneath it, with the elbow pointing down.' },
  'f-sway': { beat: 'Carry', sure: true, sign: 'The weight drags you onto the outside of your {R} shoe.', fix: 'Turn around your {R} leg and keep the weight inside your heel.' },
  'f-collapse': { beat: 'Carry', sure: true, sign: 'You pull the bucket in to your shoulder.', fix: 'Stop carrying when your chest stops.' },
  'f-reverse': { beat: 'Carry', sure: true, sign: 'You lean toward the fire as the bucket goes away from it.', fix: 'Go with the weight on the way back, then go with it on the way through.' },
  'f-overtop': { beat: 'Press', sure: true, sign: 'Your {R} shoulder heaves the water out in front of you, wide of the fire.', fix: 'Foot first. The bucket hangs back until you’ve pressed.' },
  'f-slide': { beat: 'Press', sure: false, sign: 'You run at the fire with your belt still facing the ball.', fix: 'It’s one press, not a run. Press down, then turn your buckle.' },
  'f-out': { beat: 'Press', sure: true, sign: 'The bucket swings away from your body toward your toes.', fix: 'Heavy things stay close. Let it pass near your {R} pocket.' },
  'f-cast': { beat: 'Press', sure: true, sign: 'You dump the water by your {R} foot, before the ball.', fix: 'Keep the water in until you pass the ball.' },
  'f-early-pass': { beat: 'Sweep', sure: true, sign: 'You flick your wrists and the water splashes short.', fix: 'Sweep the whole bucket with your chest. Don’t flick it.' },
  'f-stand': { beat: 'Sweep', sure: true, sign: 'Your hips bump the bucket off line.', fix: 'Keep your backside back to make room for it.' },
  'f-scoop': { beat: 'Sweep', sure: true, sign: 'The open end points at the sky and the water flies over the fire.', fix: 'Low water. Point the open end at the bottom of the flames.' },
  'f-stall': { beat: 'Sweep', sure: true, sign: 'You stop, and only a slop of water comes out.', fix: 'You can’t throw a heavy bucket and stop. Turn until your buttons face the fire.' },
  'f-wing': { beat: 'Follow', sure: true, sign: 'You snatch the bucket back in toward your ribs.', fix: 'Let it pull your {L} arm long toward the fire, with your chest going too.' },
  'f-peek': { beat: 'Sweep', sure: false, sign: 'You look up to see if the fire is out.', fix: 'The fire tempts you to look. Watch the first wet spot, just past the ball, and let your {R} shoulder bring your eyes up.' },
  'f-fallback': { beat: 'Follow', sure: true, sign: 'You lean back to throw it high.', fix: 'The fire is on the ground. Follow the bucket toward it.' },
  'f-topple': { beat: 'Follow', sure: false, sign: 'The bucket drags you off your feet.', fix: 'You threw harder than you can hold. Use a smaller bucket and finish still.' },
};
/** Where the comparison stops being true, so it can't quietly teach something wrong. */
export const LIMITS: [string, string][] = [
  ['Your arms don’t really go straight at the fire', 'It feels as if your {L} arm goes down the target line. It really follows a curve and swings inward as you turn. If shots start going straight {R}, you’re overdoing it. Let the bucket pull your chest round sooner.'],
  ['You never let go', 'You throw the water and keep the bucket. Its pull is what keeps your arms long and your chest turning.'],
  ['It’s one press, not a lunge', 'The fire is only one step away. You press into your {L} foot and turn. You don’t chase it.'],
  ['A bucket doesn’t fold your wrists', 'On swings longer than hip height, let the club’s weight fold your wrists as it passes your {R} hip. Don’t hold them stiff.'],
  ['Shorter shots need less water', 'Chip: a cup of water at a candle, still low, with your chest still turning. Putting is different: there’s no throw, only your shoulders rocking.'],
];
