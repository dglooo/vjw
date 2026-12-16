// Camera point tracking (plan_camera_tracking S2.2, Variant B): each slot's `want` and its flash-safe `on` envelope,
// rule I-PT1 rev 2 (design _response_f §R3 rules 1–7) + N1 (lead pick: ONE direction per gate opening) + PP3 (falls
// first). Pure: no page, no GL, no worker. The pattern is the overlay's I-OV1 (overlay.ts stepSwitch): `on` (0..1)
// moves only in whole linear ramps of RAMP, never stopped or turned, and one gate for the three slots starts ramps
// ≥ GAP apart. So any closed 1 s holds ≤ 3 runs of any weighted sum, product, min or max of the `on` values (≤ 1.5
// flashes/s; the app's cap is WCAG = 3, post.ts). A message (frame time) changes `want` only; tick (render clock)
// moves `on`. S2.3 (rule P4): hands stick to slots by wrist position, One Euro per hand coordinate, hold-last-valid.
import { euro } from './euro'

/** The knobs ([R0] start values): RAMP and GAP real seconds, GRACE frame seconds, SEEN runs. GAP's floor is 0.39 s
 *  (3 × GAP > 1.16 s; P-GAP), with no runtime clamp. */
export const RAMP = .2, GAP = .5, GRACE = .1, SEEN = 2
/** One Euro β per px/s, measured at 1280 × 720 (spike M6); fcmin 1 Hz and dcutoff 1 Hz are euro()'s defaults. */
const BETA = .1

/** One run of the points lane (design _b P3, _response_h): x, y in camera frame uv. An absent family did not run on
 *  this frame; length 0 = it ran and found nothing. */
export type PointsMsg = { type: 'points'; id: number; ms: number; hands?: Float32Array; handed?: Uint8Array; score?: Float32Array; world?: Float32Array; face?: Float32Array; mouth?: number }

/** `pts`: the last seen points (a hand's filtered), held while lost; `f`: a hand's One Euro filters, one per float.
 *  `dir`: the running ramp (0 = none), `at`: its start (render s). `seen` / `miss`: the family's runs in a row with /
 *  without the slot; `last`: its last seen frame time. */
type Slot = { pts: Float32Array; f: ReturnType<typeof euro>[]; on: number; want: boolean; dir: -1 | 0 | 1; at: number; seen: number; miss: number; last: number }
export type PointsState = { handL: Slot; handR: Slot; face: Slot }

const HAND_N = 21 * 3, FACE_N = 478 * 3 // floats per hand, per face
const slot = (n: number): Slot => ({ pts: new Float32Array(n), f: [], on: 0, want: false, dir: 0, at: -Infinity, seen: 0, miss: 0, last: -Infinity })
const slots = (s: PointsState) => [s.handL, s.handR, s.face]
/** P4: a live slot holds a hand: its `on` > 0, or the family's previous run saw it (so the two runs of SEEN meet in
 *  one slot when the label flickers, _response_f). */
const live = (o: Slot) => o.on > 0 || o.seen > 0

export function create(): PointsState {
  return { handL: slot(HAND_N), handR: slot(HAND_N), face: slot(FACE_N) }
}

/** One run of the slot's family (rule 1): `seen` = the run found the slot; `t` = frame time. Exported for the
 *  envelope tests (T-PT1, P-N1): through step(), the slot rule makes some seen / lost patterns unreachable. */
export function ran(o: Slot, seen: boolean, t: number) {
  if (seen) {
    o.miss = 0
    o.last = t
    if (++o.seen >= SEEN) o.want = true
  } else {
    o.seen = 0
    if (++o.miss >= 2 && t - o.last >= GRACE) o.want = false // the run count covers a 133 ms face period (C5)
  }
}

/** One Euro on each hand float, in frame px (x and z × w, y × h; spike M6); Δt = the time since the slot's last run.
 *  A hand in a slot that is not live is a new hand: the filter restarts at its place. A live slot's point glides. */
function smooth(o: Slot, p: Float32Array, t: number, w: number, h: number) {
  if (!live(o)) o.f = Array.from(p, () => euro(1, BETA))
  for (let j = 0; j < p.length; j++) {
    const k = j % 3 === 1 ? h : w
    o.pts[j] = o.f[j](p[j] * k, t - o.last) / k
  }
}

/** One message; `t` = the frame's send time (_response_h §R4); `w`, `h` = the camera frame's size (px). */
export function step(s: PointsState, m: PointsMsg, t: number, w: number, h: number) {
  const { hands, face } = m
  if (hands) {
    const two = [s.handL, s.handR], at = [-1, -1] // each slot's hand index in this run
    const got = Array.from({ length: Math.min(2, hands.length / HAND_N | 0) }, (_, i) => hands.subarray(i * HAND_N, (i + 1) * HAND_N)) // numHands 2
    // P4: a live slot takes the hand nearest its last wrist (frame px), the nearest pair first …
    const d = (p: Float32Array, o: Slot) => Math.hypot((p[0] - o.pts[0]) * w, (p[1] - o.pts[1]) * h)
    const pairs = got.flatMap((p, i) => [0, 1].filter((k) => live(two[k])).map((k) => [d(p, two[k]), i, k]))
    for (const [, i, k] of pairs.sort((a, b) => a[0] - b[0])) if (at[k] < 0 && !at.includes(i)) at[k] = i
    // … a new hand takes its label's slot (handed 0 = left; spike M7: no flip), else the free one; the higher score first
    const score = (i: number) => m.score?.[i] ?? 0
    for (const i of got.map((_, i) => i).filter((i) => !at.includes(i)).sort((a, b) => score(b) - score(a))) {
      const k = m.handed?.[i] ? 1 : 0
      at[at[k] < 0 ? k : 1 - k] = i
    }
    two.forEach((o, k) => {
      if (at[k] >= 0) smooth(o, got[at[k]], t, w, h)
      ran(o, at[k] >= 0, t)
    })
  }
  if (face) {
    if (face.length) s.face.pts = face // no page filter (spike M6); the message's buffers are fresh and transferred: a view is ours
    ran(s.face, face.length > 0, t)
  }
}

/** Camera off, lane down, need() = 0 or the switch off (rule 1): every `want` false at once; `on` follows by ramps.
 *  The seen row restarts too: runs after a stop are not "in a row" with runs before it. */
export function stop(s: PointsState) {
  for (const o of slots(s)) {
    o.want = false
    o.seen = 0
  }
}

/** One render frame, `now` = real seconds (rule 5). The running ramps advance. At a gate opening the slots whose
 *  `want` differs from their resting `on` start together, in ONE direction: the falls if any slot waits to fall, else
 *  the rises (N1, PP3). True when an `on` moved. */
export function tick(s: PointsState, now: number): boolean {
  let moved = false, last = -Infinity
  for (const o of slots(s)) {
    if (o.dir) { // a running ramp is never stopped and never turned
      const f = Math.min(1, (now - o.at) / RAMP), on = o.dir > 0 ? f : 1 - f
      moved ||= on !== o.on
      o.on = on
      if (f === 1) o.dir = 0
    }
    last = Math.max(last, o.at)
  }
  if (now - last < GAP) return moved // one gate for the three slots
  const waits = slots(s).filter((o) => !o.dir && o.on !== (o.want ? 1 : 0)) // `want` is read at `on` 0 and 1 only
  const fall = waits.some((o) => o.on === 1)
  for (const o of waits)
    if (o.on === (fall ? 1 : 0)) {
      o.dir = fall ? -1 : 1
      o.at = now
    }
  return moved
}
