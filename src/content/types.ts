export type PartId = 'head' | 'spine' | 'shoulders' | 'arms' | 'elbows' | 'forearms' | 'wrists' | 'hands'
  | 'pelvis' | 'hips' | 'knees' | 'feet' | 'club';
export type MissId = 'slice' | 'hook' | 'push' | 'pull' | 'fat' | 'thin' | 'shank' | 'weak';
export type Segment = 'hands' | 'wrists' | 'arms' | 'shoulders' | 'hips' | 'knees' | 'feet';

/** Text may contain {L} and {R}: replaced by left/right (lead/trail) for the golfer's handedness. */
export interface Feel {
  id: string;
  parts: PartId[];
  feel: string;      // the sensation to chase, deliberately exaggerated
  actual: string;    // what the body really does
  why: string;       // why the sensation produces it
  overdone: { sign: string; miss: MissId[]; backOff: string };
}
export interface Stage {
  id: string; name: string; short: string; t: number;
  headline: string;  // the one physical thing to do
  see: string; body: string; hands: string; lower: string; club: string;
  bio: string; before: string; after: string; prevents: string;
  segments: Record<Segment, string>;
  mistakes: { what: string; cause: string }[];
  drill: { name: string; steps: string[] };
  feels: Feel[];
}
