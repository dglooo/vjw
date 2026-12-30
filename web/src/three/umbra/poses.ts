// ТЕНИ · the gestures. Every person goes slowly from one key to the next; the order of the numbers is that of twice/poses.ts:
// dx, dz, lift | yaw, lean back, roll | bend back, twist, side | head back, turn | right arm: raise, swing, twist, elbow, turn, wrist, curl, spread, thumb | left arm | right leg: hip, out, knee, toe | left leg
import type { Pose } from '../twice/skeleton'

const at = (body: readonly number[], right: readonly number[], left: readonly number[], legs: readonly number[]): Pose => [0, 0, 0, ...body, ...right, ...left, ...legs]
const HANG = [-76, 4, 0, 14, 0, -8, .34, .3, .3], STAND = [2, 4, 4, 0, -3, 5, 5, 0]
const LOW = [-68, 40, 0, 26, 0, -8, .3, .3, .3], HOLD = [-60, 74, 0, 62, 0, -10, .3, .4, .3], FACE = [-34, 74, 0, 104, 0, -14, .25, .4, .3]
const FORE = [-64, 82, 0, 22, 0, -8, .3, .3, .3], BACK = [-66, -70, 0, 10, 0, -8, .3, .3, .3]
export const POSES = {
  stand: at([0, 0, 0, 4, 0, 0, 0, 0], HANG, HANG, STAND),
  gaze: at([0, 2, 0, 10, 0, 0, 30, 0], HANG, [-64, 30, 0, 26, 0, -10, .12, .8, .2], STAND),
  // One who reaches up, and one who asks for something.
  up: at([0, 3, 0, 14, 0, 0, 26, 0], HANG, [64, 40, 0, 8, 0, -14, .04, 1.25, .1], [6, 6, 10, 0, -10, 6, 4, 0]),
  higher: at([0, 5, 2, 22, 6, 0, 36, 0], [-70, -14, 0, 18, 0, -8, .3, .4, .3], [74, 30, 0, 2, 0, -24, 0, 1.4, 0], [10, 6, 12, 8, -14, 6, 2, 10]),
  ask: at([0, 0, 0, 8, -6, 0, 18, 0], HANG, [14, 62, 0, 14, 40, -20, .06, 1.1, .1], [10, 5, 12, 0, -10, 5, 4, 0]),
  // Two, forehead to forehead: he bows his head, she looks up to him.
  lean: at([0, -3, 0, -6, 0, 0, -20, 0], HOLD, HOLD, [2, 4, 4, 0, -2, 4, 4, 0]),
  near: at([0, -4, 0, -9, 0, 0, -24, 0], LOW, HOLD, [4, 4, 8, 0, -4, 4, 4, 0]),
  rest: at([0, -4, 0, -12, 0, 0, -28, 0], LOW, LOW, [4, 4, 8, 0, 2, 4, 6, 0]),
  meet: at([0, -3, 0, -2, 0, 0, -8, 0], HOLD, LOW, [2, 3, 4, 0, -2, 3, 4, 0]),
  give: at([0, -4, 0, -5, 0, 0, -14, 0], HOLD, HOLD, [2, 3, 4, 0, 4, 3, 8, 0]),
  lift: at([0, -3, 0, 0, 0, 0, -4, 0], FACE, HOLD, [-2, 3, 2, 0, 4, 3, 8, 0]),
  // One who bends over everything.
  bend: at([0, -34, 0, -46, 0, 0, -30, 0], [-60, 40, 0, 16, 0, -10, .3, .4, .3], [-60, 40, 0, 16, 0, -10, .3, .4, .3], [30, 5, 10, 0, 26, 5, 8, 0]),
  bow: at([0, -44, 0, -62, 0, 0, -44, 0], [-50, 66, 0, 10, 0, -10, .3, .5, .3], [-54, 60, 0, 12, 0, -10, .3, .5, .3], [40, 5, 14, 0, 34, 5, 12, 0]),
  over: at([0, -38, 0, -52, 10, 0, -14, 16], [-44, 70, 0, 20, 0, -14, .1, .9, .2], [-60, 44, 0, 16, 0, -10, .3, .4, .3], [34, 5, 12, 0, 28, 5, 10, 0]),
  // The giant: folded up, half way, upright, open to the hall.
  coil: at([0, -30, 0, -52, 14, 0, -46, 0], [-60, 60, 0, 60, 0, -10, .5, .2, .4], [-60, 60, 0, 60, 0, -10, .5, .2, .4], [70, 12, 90, 0, 60, 12, 84, 0]),
  half: at([0, -16, 0, -30, 8, 0, -30, 0], [-58, 30, 0, 34, 0, -12, .2, .7, .3], [-52, 34, 0, 40, 0, -12, .2, .7, .3], [40, 9, 50, 0, 22, 9, 36, 0]),
  tower: at([0, 2, 0, 8, 0, 0, 4, 0], [-68, 8, 0, 20, 0, -12, .12, .9, .2], [-64, 8, 0, 24, 0, -12, .12, .9, .2], [2, 8, 4, 0, -2, 8, 4, 0]),
  open: at([0, 4, 0, 16, 4, 3, 12, 8], [-44, 12, 0, 26, 20, -16, .05, 1.15, .1], [-52, 16, 0, 30, 20, -16, .05, 1.15, .1], [4, 9, 6, 0, -4, 9, 6, 0]),
  // Steps: heel down, the other leg past, and the same with the other foot.
  step: at([0, -4, 0, -4, 6, 0, -8, 0], BACK, FORE, [26, 2, 5, -6, -20, 2, 14, 12]),
  past: at([0, -3, 0, -4, 0, 0, -10, 0], HANG, HANG, [2, 2, 5, 0, 16, 2, 46, 6]),
  pace: at([0, -4, 0, -4, -6, 0, -8, 0], FORE, BACK, [-20, 2, 14, 12, 26, 2, 5, -6]),
  pass: at([0, -3, 0, -4, 0, 0, -10, 0], HANG, HANG, [16, 2, 46, 6, 2, 2, 5, 0]),
  // A hand that hangs from above, open and closing.
  palm: at([0, 0, 0, 0, 0, 0, 0, 0], HANG, [-84, 0, 0, 4, -30, 6, .06, 1.35, .05], STAND),
  close: at([0, 0, 0, 0, 0, 0, 0, 0], HANG, [-82, 0, 0, 8, -36, 16, .5, .9, .5], STAND),
  // Legs apart, somebody huge stands over the lens.
  wide: at([0, 0, 0, 4, 0, 0, 0, 0], HANG, HANG, [4, 13, 4, 0, -4, 13, 4, 0]),
  shift: at([0, 0, 3, 4, 0, -3, 0, 0], HANG, HANG, [8, 14, 12, 0, -6, 12, 2, 0]),
} satisfies Record<string, Pose>
export type Key = keyof typeof POSES
