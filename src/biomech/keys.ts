/**
 * Reference swing, right-handed 7-iron. World axes: +X = target, +Y = up, +Z = from golfer to ball.
 * "turn" is positive away from the target. Directions are world vectors.
 * These are authored values within commonly reported ranges for skilled golfers, NOT motion capture.
 */
export type V3 = [number, number, number];
export interface Key {
  t: number;
  pelvis: { turn: number; bend: number; side: number; x: number; y: number; z: number };
  chest: { turn: number; bend: number; side: number };
  arm: V3;          // lead shoulder -> lead hand
  reach: number;    // 1 = lead arm fully straight
  shaft: V3;        // grip -> clubhead
  roll: number;     // clubface: 0 = square to the arc, 90 = matches the back of a flat lead wrist at the top
  heel: number;     // trail heel lift, degrees
  footYaw: number;  // trail foot spin toward target, degrees
  kneeIn: number;   // 0 = trail knee over foot, 1 = pointing at target
  leadPressure: number; // % on lead foot, typical
  gaze: V3 | null;  // null = the ball
}
const k = (t: number, p: number[], c: number[], arm: V3, reach: number, shaft: V3, roll: number,
  foot: number[], leadPressure: number, gaze: V3 | null = null): Key => ({
  t, pelvis: { turn: p[0], bend: p[1], side: p[2], x: p[3], y: p[4], z: p[5] },
  chest: { turn: c[0], bend: c[1], side: c[2] }, arm, reach, shaft, roll,
  heel: foot[0], footYaw: foot[1], kneeIn: foot[2], leadPressure, gaze,
});
//      time   pelvis turn,bend,side,x,y,z              chest turn,bend,side  lead-arm dir        reach shaft dir            roll foot         press
export const KEYS: Key[] = [
  k(0.00, [0, 19, 0, 0, .908, -.13],       [-5, 36, 9],   [-.24, -.89, .39],  .985, [-.05, -.87, .47],  0,  [0, 0, 0],    50),
  k(0.32, [9, 19, 0, -.012, .91, -.13],    [27, 35, 8],   [-.70, -.70, .16],  .99, [-1, 0, .06],       35, [0, 0, 0],    38),
  k(0.45, [18, 18, 0, -.02, .914, -.13],   [47, 34, 7],   [-.90, -.42, .02],  .99, [-.72, .68, -.06],  55, [0, 0, 0],    30),
  k(0.58, [29, 18, 0, -.022, .92, -.13],   [67, 33, 6],   [-.97, 0, -.18],    .985, [-.10, .85, -.50],  75, [0, 0, 0],    26),
  k(0.85, [45, 18, -1, -.012, .908, -.13], [90, 33, 5],  [-.57, .62, -.53],  .97, [.95, .22, -.14],   90, [0, 0, 0],    35),
  k(0.94, [36, 21, 0, .025, .903, -.135],  [86, 35, 6],   [-.70, .42, -.56],  .97, [.72, .55, -.45],   90, [0, 0, 0],    55),
  k(1.01, [16, 22, 2, .055, .897, -.135],  [57, 36, 8],   [-.94, -.12, -.24], .98, [.10, .78, -.62],   85, [2, 0, .10],  70),
  k(1.065,[-10, 19, 4, .078, .900, -.13],  [20, 36, 11],  [-.46, -.86, .20],  .985, [-1, .02, -.05],    50, [8, 4, .25],  80),
  k(1.115,[-38, 13, 5, .092, .912, -.12],  [-22, 36, 11], [0, -.85, .5],      .99, [-.13, -.87, .47],  0,  [20, 10, .45], 84),
  k(1.165,[-52, 8, 5, .105, .926, -.105],  [-46, 31, 13], [.42, -.76, .48],   .985, [1, 0, .02],       -40, [30, 18, .6], 86),
  k(1.30, [-72, 3, 4, .125, .940, -.07],   [-84, 12, 12], [.90, -.10, .40],   .94, [.35, .86, -.34],  -80, [50, 40, .85], 90, [.75, -.5, .35]),
  k(1.50, [-85, 0, 2, .14, .940, -.045],   [-106, 3, 6],  [.80, .52, .02],    .66, [-.62, .70, .10],  -90, [64, 60, 1], 94, [.98, -.02, .15]),
  k(1.85, [-92, -2, 0, .15, .940, -.035],  [-116, -3, 2], [.66, .70, -.12],   .54, [-.62, -.30, .72], -90, [72, 70, 1], 95, [.99, .08, .05]),
];
export const SWING_END = 2.15;
export const T_IMPACT = 1.115;
