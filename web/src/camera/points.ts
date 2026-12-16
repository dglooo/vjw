// Camera point tracking (plan_camera_tracking S2.2, Variant B): each slot's `want` and its flash-safe `on` envelope,
// rule I-PT1 rev 2 (design _response_f §R3 rules 1–7) + N1 (lead pick: ONE direction per gate opening) + PP3 (falls
// first). Pure: no page, no GL, no worker. The pattern is the overlay's I-OV1 (overlay.ts stepSwitch): `on` (0..1)
// moves only in whole linear ramps of RAMP, never stopped or turned, and one gate for the three slots starts ramps
// ≥ GAP apart. So any closed 1 s holds ≤ 3 runs of any weighted sum, product, min or max of the `on` values (≤ 1.5
// flashes/s; the app's cap is WCAG = 3, post.ts). A message (frame time) changes `want` only; tick (render clock)
// moves `on`.

/** The knobs ([R0] start values): RAMP and GAP real seconds, GRACE frame seconds, SEEN runs. GAP's floor is 0.39 s
 *  (3 × GAP > 1.16 s; P-GAP), with no runtime clamp. */
export const RAMP = .2, GAP = .5, GRACE = .1, SEEN = 2

/** One run of the points lane (design _b P3, _response_h): x, y in camera frame uv. An absent family did not run on
 *  this frame; length 0 = it ran and found nothing. */
export type PointsMsg = { type: 'points'; id: number; ms: number; hands?: Float32Array; handed?: Uint8Array; score?: Float32Array; world?: Float32Array; face?: Float32Array; mouth?: number }

/** `pts`: the last seen points, held while lost. `dir`: the running ramp (0 = none), `at`: its start (render s).
 *  `seen` / `miss`: the family's runs in a row with / without the slot; `last`: its last seen frame time. */
type Slot = { pts: Float32Array; on: number; want: boolean; dir: -1 | 0 | 1; at: number; seen: number; miss: number; last: number }
export type PointsState = { handL: Slot; handR: Slot; face: Slot }

const HAND_N = 21 * 3, FACE_N = 478 * 3 // floats per hand, per face
const slot = (n: number): Slot => ({ pts: new Float32Array(n), on: 0, want: false, dir: 0, at: -Infinity, seen: 0, miss: 0, last: -Infinity })
const slots = (s: PointsState) => [s.handL, s.handR, s.face]

export function create(): PointsState {
  return { handL: slot(HAND_N), handR: slot(HAND_N), face: slot(FACE_N) }
}

/** One run of the slot's family (rule 1); `pts` null = it ran without the slot; `t` = frame time. */
function ran(o: Slot, pts: Float32Array | null, t: number) {
  if (pts) {
    o.pts = pts // the message's buffers are fresh and transferred: a view is ours to keep
    o.miss = 0
    o.last = t
    if (++o.seen >= SEEN) o.want = true
  } else {
    o.seen = 0
    if (++o.miss >= 2 && t - o.last >= GRACE) o.want = false // the run count covers a 133 ms face period (C5)
  }
}

/** One message; `t` = the frame's send time (_response_h §R4). A hand takes the slot of its label (`handed` 0 = left;
 *  S2.3 replaces this rule). */
export function step(s: PointsState, m: PointsMsg, t: number) {
  if (m.hands) {
    const got: (Float32Array | null)[] = [null, null]
    for (let i = 0; i * HAND_N < m.hands.length; i++) got[m.handed?.[i] ? 1 : 0] = m.hands.subarray(i * HAND_N, (i + 1) * HAND_N)
    ran(s.handL, got[0], t)
    ran(s.handR, got[1], t)
  }
  if (m.face) ran(s.face, m.face.length ? m.face : null, t)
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
