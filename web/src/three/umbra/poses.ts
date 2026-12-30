// ТЕНИ · the gestures. Every person goes slowly from one key to the next; the order of the numbers is that of twice/poses.ts:
// dx, dz, lift | yaw, lean back, roll | bend back, twist, side | head back, turn | right arm: raise, swing, twist, elbow, turn, wrist, curl, spread, thumb | left arm | right leg: hip, out, knee, toe | left leg
import type { Pose } from '../twice/skeleton'

const at = (body: readonly number[], right: readonly number[], left: readonly number[], legs: readonly number[]): Pose => [0, 0, 0, ...body, ...right, ...left, ...legs]
const HANG = [-76, 4, 0, 14, 0, -8, .34, .3, .3], STAND = [2, 4, 4, 0, -3, 5, 5, 0]
const LOW = [-77, -64, 0, 6, 0, -8, .3, .3, .3], HOLD = [-60, 74, 0, 62, 0, -10, .3, .4, .3], FACE = [-34, 74, 0, 104, 0, -14, .25, .4, .3]
const FORE = [-64, 82, 0, 22, 0, -8, .3, .3, .3], BACK = [-66, -70, 0, 10, 0, -8, .3, .3, .3]
export const POSES = {
  stand: at([0, 0, 0, 4, 0, 0, 0, 0], HANG, HANG, STAND),
  gaze: at([0, 2, 0, 10, 0, 0, 30, 0], HANG, [-64, 30, 0, 26, 0, -10, .12, .8, .2], STAND),
  // One who reaches up, and one who asks for something.
  up: at([0, -9, 0, -2, 0, 0, 22, 0], [-68, -30, 0, 12, 0, -8, .3, .4, .3], [64, 84, 0, 4, 0, -10, .04, 1.25, .1], [14, 6, 6, 0, -4, 6, 4, 8]),
  higher: at([0, -13, 2, 2, 6, 0, 30, 0], [-62, -44, 0, 18, 0, -8, .3, .4, .3], [74, 86, 0, 2, 0, -14, 0, 1.4, 0], [18, 6, 8, 0, -8, 6, 2, 16]),
  ask: at([0, 0, 0, 8, -6, 0, 18, 0], HANG, [2, 74, 0, 10, 40, -20, .06, 1.1, .1], [10, 5, 12, 0, -10, 5, 4, 0]),
  // Two, forehead to forehead: he bows his head, she looks up to him.
  lean: at([0, -4, 0, -5, 0, 0, -19, 0], LOW, LOW, [2, 4, 4, 0, -5, 4, 4, 0]),
  near: at([0, -5, 0, -8, 0, 0, -25, 0], LOW, HOLD, [4, 4, 8, 0, -6, 4, 4, 0]),
  rest: at([0, -5, 0, -10, 0, 0, -29, 0], LOW, LOW, [2, 4, 6, 0, -5, 4, 6, 0]),
  meet: at([0, -4, 0, -2, 0, 0, -5, 0], LOW, LOW, [2, 3, 4, 0, -5, 3, 4, 0]),
  give: at([0, -5, 0, -4, 0, 0, -11, 0], LOW, LOW, [3, 3, 6, 0, -6, 3, 4, 0]),
  lift: at([0, -4, 0, -1, 0, 0, 2, 0], FACE, LOW, [2, 3, 4, 0, -5, 3, 4, 0]),
  // One who bends over everything.
  bend: at([0, -12, 0, -34, 0, 0, -30, 0], [-66, 30, 0, 20, 0, -10, .3, .4, .3], [-66, 30, 0, 20, 0, -10, .3, .4, .3], [12, 5, 8, 0, 4, 5, 6, 0]),
  bow: at([0, -13, 0, -38, 0, 0, -34, 0], [-62, 40, 0, 20, 0, -10, .3, .5, .3], [-64, 38, 0, 20, 0, -10, .3, .5, .3], [14, 5, 12, 0, 4, 5, 10, 0]),
  over: at([0, -10, 0, -30, 6, 3, -22, 16], [-58, 50, 0, 26, 0, -14, .1, .9, .2], [-66, 34, 0, 20, 0, -10, .3, .4, .3], [12, 5, 8, 0, 4, 5, 6, 0]),
  // The giant, seen from the front: folded up, upright, open, and parting the trees with one hand and the other.
  fold: at([0, -12, 0, -34, 0, 0, -22, 0], [-62, 20, 0, 40, 0, -10, .3, .6, .3], [-62, 20, 0, 40, 0, -10, .3, .6, .3], [52, 16, 78, 0, 46, 16, 74, 0]),
  tower: at([0, 1, 0, 6, 0, 0, 4, 0], [-70, 6, 0, 18, 0, -12, .1, 1, .15], [-64, 6, 0, 24, 0, -12, .1, 1, .15], [2, 7, 4, 0, -2, 7, 4, 0]),
  open: at([0, 3, 0, 12, 6, 3, 12, 10], [-60, 6, 0, 26, 0, -18, .04, 1.3, .05], [-46, 8, 0, 30, 0, -18, .04, 1.3, .05], [4, 8, 6, 0, -4, 8, 6, 0]),
  part: at([0, 0, -4, 6, 18, 8, 0, 24], [4, 20, 0, 24, 0, -16, .05, 1.3, .05], [-50, 4, 0, 30, 0, -14, .1, 1.1, .1], [6, 14, 14, 0, -6, 9, 4, 0]),
  sway: at([0, 0, 4, 6, -18, -8, 0, -24], [-48, 4, 0, 32, 0, -14, .1, 1.1, .1], [8, 20, 0, 22, 0, -16, .05, 1.3, .05], [6, 9, 4, 0, -6, 14, 14, 0]),
  // Steps: heel down, the other leg past, and the same with the other foot.
  step: at([0, -4, 0, -4, 6, 0, -8, 0], BACK, FORE, [26, 2, 5, -6, -20, 2, 14, 12]),
  past: at([0, -3, 0, -4, 0, 0, -10, 0], HANG, HANG, [2, 2, 5, 0, 16, 2, 46, 6]),
  pace: at([0, -4, 0, -4, -6, 0, -8, 0], FORE, BACK, [-20, 2, 14, 12, 26, 2, 5, -6]),
  pass: at([0, -3, 0, -4, 0, 0, -10, 0], HANG, HANG, [16, 2, 46, 6, 2, 2, 5, 0]),
  // A hand that hangs from above, open and closing.
  palm: at([0, 0, 0, 0, 0, 0, 0, 0], HANG, [-80, 0, 0, 0, 0, 4, .03, 1.4, .02], STAND),
  close: at([0, 0, 0, 0, 0, 0, 0, 0], HANG, [-76, 0, 0, 0, 0, 16, .42, .7, .5], STAND),
  // Legs apart, somebody huge treads from one foot to the other over the lens.
  tread: at([0, 0, 5, 4, 0, -4, 0, 0], [-70, 4, 0, 18, 0, -8, .2, .7, .2], [-58, 4, 0, 24, 0, -8, .2, .7, .2], [30, 15, 54, 14, -4, 12, 2, 0]),
  stamp: at([0, 0, -5, 4, 0, 4, 0, 0], [-58, 4, 0, 24, 0, -8, .2, .7, .2], [-70, 4, 0, 18, 0, -8, .2, .7, .2], [-4, 12, 2, 0, 30, 15, 54, 14]),
} satisfies Record<string, Pose>
export type Key = keyof typeof POSES
