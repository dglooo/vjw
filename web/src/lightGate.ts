// Rule I-LG1 (design_reaction_hotkeys _response_c §R1 rev 2, _response_d; plan_reaction_hotkeys S1.1): ONE record gates
// every switch that moves light: the reactions, the camera overlay and the camera points. A run = every ramp that one
// feature starts in one frame, or one analyser commit with the vs2 mix move that it causes. The key features = the
// reactions and the overlay; the points are automatic.
// 1. A feature starts a run only while the gate is open: now − gate.last ≥ GAP. The start writes gate.last = now. So one
//    feature starts per opening.
// 2. Inside a run the feature's own rule holds: one k (I-OV1); one direction, falls first (I-PT1); one kind (I-RK1 rev 2).
//    Every ramp is whole, linear and RAMP = 0.2 s long.
// 3. On every frame where the vs2 mix moved or is off its target: gate.last = max(gate.last, now − RAMP). So the gate
//    opens 0.3 s after the mix rests, as after a ramp. Every cause counts: a key, a pad, the mouse (lightFrame).
// 4. At an opening, of the two key features the one that started less recently steps first (turn). The points wait
//    GAP + YIELD (0.05 s), so a waiting key goes first.
// 5. Each module keeps its own RAMP and GAP. Every GAP is ≥ 0.39 s; today they are 0.5 s, the camera take's 0.4 s. No
//    constant lives here.
// 6. A camera take (camera/angles.ts takeStep; plan_multicam S4.3) is a run without a ramp: its cut writes gate.last = now.
//    While one waits, on every frame from HOLD_AHEAD (0.5 s) before its line, or from the press if it waits for no line,
//    it writes gate.last = max(gate.last, now − TAKE_GAP). So the others, who need 0.5 s, wait until 0.5 s after the cut, and
//    the take, which needs 0.4 s, finds the gate open. It reads the gate before that write. turn() counts the write as a
//    start, so a take that holds the gate steps last. A frame of 0.1 s or more can let another start in; the take then
//    waits for its next line.

/** `last`: the start of the last light run, real seconds; -Infinity before the first. */
export type LightGate = { last: number }
/** One key feature's frame: it reads the gate, and a start writes `gate.last = t` (rule 1). */
export type Step = (t: number, gate: LightGate) => void

const ran = new WeakMap<Step, number>() // turn()'s memory, per step function: the count of starts at its last start
let starts = 0

/** One frame of the key features (rule 4): every step runs. A step that changes `gate.last` during its call is a
 *  starter; on later calls the least recent starter runs first (never started: first; ties: the order of `steps`).
 *  `steps` is never mutated, so a new array per call alternates too (N3). */
export function turn(steps: readonly Step[], gate: LightGate, t: number) {
  for (const step of steps.toSorted((a, b) => (ran.get(a) ?? 0) - (ran.get(b) ?? 0))) {
    const last = gate.last
    step(t, gate)
    if (gate.last !== last) ran.set(step, ++starts)
  }
}

/** The app's light frame, in this order (N2): rule 3 on the vs2 mix (`mix`: the last frame's value, `target`: the one
 *  in force), then `points()` (the camera tick, where the points step), then turn(keys). So nothing reads a gate that
 *  a moving mix has not closed yet, a long frame included. */
export function lightFrame(gate: LightGate, t: number, mix: number, target: number, ramp: number, points: () => void, keys: readonly Step[]) {
  if (mix !== target) gate.last = Math.max(gate.last, t - ramp)
  points()
  turn(keys, gate, t)
}
