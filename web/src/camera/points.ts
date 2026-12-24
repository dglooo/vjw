// Camera point tracking (plan_camera_tracking S2.2, Variant B): each slot's `want` and its flash-safe `on` envelope,
// rule I-PT1 rev 2 (design _response_f §R3 rules 1–7) + N1 (lead pick: ONE direction per gate opening) + PP3 (falls
// first). Pure: no page, no GL, no worker. The pattern is the overlay's I-OV1 (overlay.ts stepSwitch): `on` (0..1)
// moves only in whole linear ramps of RAMP, never stopped or turned, and one gate for the three slots starts ramps
// ≥ GAP apart. So any closed 1 s holds ≤ 3 runs of any weighted sum, product, min or max of the `on` values (≤ 1.5
// flashes/s; the app's cap is WCAG = 3, post.ts). A message (frame time) changes `want` only; tick (render clock)
// moves `on`. S2.3 (rule P4): hands stick to slots by wrist position, One Euro per hand coordinate, hold-last-valid.
// S2.4 (rule P6 rev 2, P9): fill() writes the 15 named sources, anchor() the face's place for the overlay. L12 (S4.4):
// reset() at the switch-off idles them. cut() on a camera take is the one exception to the ramps (plan_multicam S2.6).
// S2.5 (P7 rev 2, design _g "Rate"): pack() the texel rows, setEdges() the package's edge lists, runBits() the rate.
import type { Sources } from '../bind'
import type { Profile } from '../quality'
import { euro } from './euro'
import { FACE, HANDS } from './users'

/** The knobs ([R0] start values): RAMP and GAP real seconds, GRACE frame seconds, SEEN runs. GAP's floor is 0.39 s
 *  (3 × GAP > 1.16 s; P-GAP), with no runtime clamp. */
export const RAMP = .2, GAP = .5, GRACE = .1, SEEN = 2
/** Rule I-LG1 rule 4 (lightGate.ts): on the shared record the points open GAP + YIELD after `gate.last` (s, real time),
 *  so a key that waits at an opening starts first. It orders them at ≥ 20 frames per 1 s (design _response_d). */
export const YIELD = 0.05
/** One Euro β per px/s, measured at 1280 × 720 (spike M6); fcmin 1 Hz and dcutoff 1 Hz are euro()'s defaults. */
const BETA = .1
/** [R0] pinch and grip (C11, world metres ÷ the hand size wrist → 9): pinch = 1 − the thumb-to-index tip gap ÷ size, the
 *  spike's map (M8: an open palm read ≤ .39 on the turn clip); grip runs from 0 at a mean tip reach ÷ size of OPEN (an
 *  open hand) to 1 at FIST. β per unit/s: a 0.2 s pinch crosses .5 one 30 Hz frame after the raw value. */
// ponytail: linear maps, grip's ends from hand proportions (unmeasured); calibrate on a fist clip if the triggers misfire
const OPEN = 1.7, FIST = .8, BETA_PG = 1
const TIPS = [4, 8, 12, 16, 20] // RG4: the thumb, index, middle, ring and pinky tips (tasks-vision hand landmarks)

const REST = { mouth: 0, smile: 0, frown: 0, browDown: 0, pucker: 0 }
export type FaceShapes = typeof REST

/** One run of the points lane (design _b P3, _response_h): x, y in camera frame uv. An absent family did not run on
 *  this frame; length 0 = it ran and found nothing. */
export type PointsMsg = { type: 'points'; id: number; ms: number; hands?: Float32Array; handed?: Uint8Array; score?: Float32Array; world?: Float32Array; face?: Float32Array } & Partial<FaceShapes>

/** `pts`: the last seen points (a hand's filtered), held while lost; `f`: a hand's One Euro filters, one per float, then
 *  pinch's and grip's. `dir`: the running ramp (0 = none), `at`: its start (render s). `seen` / `miss`: the family's
 *  runs in a row with / without the slot; `last`: its last seen frame time. `pinch`, `grip`: a hand's, filtered, held. */
type Slot = { pts: Float32Array; f: ReturnType<typeof euro>[]; on: number; want: boolean; dir: -1 | 0 | 1; at: number; seen: number; miss: number; last: number; pinch: number; grip: number }
/** `spread`: the last run's that saw both hands; `mouth`: the last face's `jawOpen`; `edges`: setEdges()'s lists. */
export type PointsState = { handL: Slot; handR: Slot; face: Slot; spread: number; edges: { hand: ArrayLike<number>; face: ArrayLike<number> } } & FaceShapes

const HAND_N = 21 * 3, FACE_N = 478 * 3 // floats per hand, per face
const slot = (n: number): Slot => ({ pts: new Float32Array(n), f: [], on: 0, want: false, dir: 0, at: -Infinity, seen: 0, miss: 0, last: -Infinity, pinch: 0, grip: 0 })
const clamp = (x: number) => (x > 0 ? Math.min(x, 1) : 0) // NaN → 0
const slots = (s: PointsState) => [s.handL, s.handR, s.face]
/** P4: a live slot holds a hand: its `on` > 0, or the family's previous run saw it (so the two runs of SEEN meet in
 *  one slot when the label flickers, _response_f). A reset() slot holds none: its next hand restarts the filters. */
const live = (o: Slot) => o.last > -Infinity && (o.on > 0 || o.seen > 0)

export function create(): PointsState {
  return { handL: slot(HAND_N), handR: slot(HAND_N), face: slot(FACE_N), spread: 0, ...REST, edges: { hand: [], face: [] } }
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

/** One Euro on each hand float, in frame px (x and z × w, y × h; spike M6), and on pinch and grip from the hand's world
 *  points `q` (absent: they hold); Δt = the time since the slot's last run. A hand in a slot that is not live is a new
 *  hand: the filters restart at its place. A live slot's values glide. */
function smooth(o: Slot, p: Float32Array, q: Float32Array | undefined, t: number, w: number, h: number) {
  if (!live(o)) o.f = Array.from({ length: p.length + 2 }, (_, j) => euro(1, j < p.length ? BETA : BETA_PG))
  for (let j = 0; j < p.length; j++) {
    const k = j % 3 === 1 ? h : w
    o.pts[j] = o.f[j](p[j] * k, t - o.last) / k
  }
  if (!q?.length) return
  const d = (a: number, b: number) => Math.hypot(q[a * 3] - q[b * 3], q[a * 3 + 1] - q[b * 3 + 1], q[a * 3 + 2] - q[b * 3 + 2])
  const size = d(0, 9), reach = TIPS.reduce((r, i) => r + d(0, i), 0) / TIPS.length / size
  o.pinch = o.f[p.length](clamp(1 - d(4, 8) / size), t - o.last)
  o.grip = o.f[p.length + 1](clamp((OPEN - reach) / (OPEN - FIST)), t - o.last)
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
      if (at[k] >= 0) smooth(o, got[at[k]], m.world?.subarray(at[k] * HAND_N, (at[k] + 1) * HAND_N), t, w, h)
      ran(o, at[k] >= 0, t)
    })
    // P6: the palm centres' (landmark 9) distance ÷ the frame diagonal, in frame px; it holds while a hand is lost
    if (at[0] >= 0 && at[1] >= 0) s.spread = clamp(Math.hypot((s.handL.pts[27] - s.handR.pts[27]) * w, (s.handL.pts[28] - s.handR.pts[28]) * h) / Math.hypot(w, h))
  }
  if (face) {
    if (face.length) {
      s.face.pts = face // no page filter (spike M6); the message's buffers are fresh and transferred: a view is ours
      s.mouth = m.mouth ?? s.mouth
      s.smile = m.smile ?? 0
      s.frown = m.frown ?? 0
      s.browDown = m.browDown ?? 0
      s.pucker = m.pucker ?? 0
    }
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

/** The switch off (plan_camera_tracking L12): stop(), and every slot reads as never seen, so fill()'s 13 values beside
 *  `hands` and `face` read idle (X / Y .5, the rest 0). `on` still falls by its ramps and the points hold, so pack()'s
 *  textures fade them where they were. */
export function reset(s: PointsState) {
  stop(s)
  for (const o of slots(s)) {
    o.last = -Infinity
    o.pinch = o.grip = 0
  }
  s.spread = 0
  Object.assign(s, REST)
}

/** A warm take to another angle (plan_multicam C12c): reset(), and every `on` is 0 in this frame with no ramp left, so the
 *  old angle's points never sit on the new picture. The step is part of the take's own run on the light gate (I-LG1). */
export function cut(s: PointsState) {
  reset(s)
  for (const o of slots(s)) o.on = o.dir = 0
}

/** One render frame, `now` = real seconds (rule 5). The running ramps advance. At a gate opening the slots whose
 *  `want` differs from their resting `on` start together, in ONE direction: the falls if any slot waits to fall, else
 *  the rises (N1, PP3). True when an `on` moved. `gate`: rule I-LG1's record (lightGate.ts), shared with the keys: the
 *  opening waits GAP + YIELD after `gate.last`, and a frame that starts a ramp writes it. None = the slots' own gate. */
export function tick(s: PointsState, now: number, gate?: { last: number }): boolean {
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
  if (gate ? now - gate.last < GAP + YIELD : now - last < GAP) return moved // one gate for the three slots
  const waits = slots(s).filter((o) => !o.dir && o.on !== (o.want ? 1 : 0)) // `want` is read at `on` 0 and 1 only
  const fall = waits.some((o) => o.on === 1)
  for (const o of waits)
    if (o.on === (fall ? 1 : 0)) {
      o.dir = fall ? -1 : 1
      o.at = now
      if (gate) gate.last = now
    }
  return moved
}

/** The face points' box in camera uv (y down): its centre x, y and its height. */
function box({ face: { pts } }: PointsState) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (let j = 0; j < pts.length; j += 3) {
    x0 = Math.min(x0, pts[j])
    x1 = Math.max(x1, pts[j])
    y0 = Math.min(y0, pts[j + 1])
    y1 = Math.max(y1, pts[j + 1])
  }
  return [(x0 + x1) / 2, (y0 + y1) / 2, y1 - y0]
}

/** P6 (rev 2): the 15 named sources into `out`, each render frame after tick(). `xf` = cam.xf (xf.ts: camUv = stageUv ·
 *  xf.xy + xf.zw, stage y down): a place on the stage as shown, x 0 left … 1 right, y 0 bottom … 1 top, mirror applied.
 *  A slot never seen reads idle (X / Y .5, the rest 0); a lost one holds, as its points do; `hands` and `face` follow
 *  `on`. Distances are in frame px (a turned hand reads the same), pinch and grip in world metres (C11). */
export function fill(s: PointsState, xf: ArrayLike<number>, out: Sources) {
  const { handL: L, handR: R, face: F } = s, [hx, hy, hs] = box(s)
  const x = (o: Slot, u: number) => (o.last > -Infinity ? clamp((u - xf[2]) / xf[0]) : .5)
  const y = (o: Slot, v: number) => (o.last > -Infinity ? clamp(1 - (v - xf[3]) / xf[1]) : .5)
  out.hands = Math.min(1, L.on + R.on) // _response_f rule 7: monotone inside a shared ramp (rev 1 took the larger one)
  out.handLX = x(L, L.pts[27]) // landmark 9, the palm centre
  out.handLY = y(L, L.pts[28])
  out.handRX = x(R, R.pts[27])
  out.handRY = y(R, R.pts[28])
  out.pinchL = L.pinch
  out.pinchR = R.pinch
  out.gripL = L.grip
  out.gripR = R.grip
  out.spread = s.spread
  out.face = F.on
  out.headX = x(F, hx)
  out.headY = y(F, hy)
  out.headSize = F.last > -Infinity ? clamp(hs) : 0 // the box height ÷ the frame height (lean in = larger)
  out.mouthOpen = s.mouth
}

/** P9: the face's box centre and height in camera frame uv (y down, not mirrored) and the face slot's `on`. It holds
 *  the last face, as the face points do (.5, .5, 0 before any). No caller in this epic: the overlay's follow takes it. */
export function anchor(s: PointsState) {
  const [x, y, size] = s.face.last > -Infinity ? box(s) : [.5, .5, 0]
  return { x, y, size, on: s.face.on }
}

/** PP6: the package's edge lists as flat index pairs (a0, b0, a1, b1, …), from the points worker's `ready`; the page
 *  never imports tasks-vision. pack() writes them; before this call the edge rows stay 0, an index in range. */
export function setEdges(s: PointsState, hand: ArrayLike<number>, face: ArrayLike<number>) {
  s.edges = { hand, face }
}

/** n point texels of a slot from texel `at`: x, y (camera frame uv), z (the model's depth), a = the slot's `on`. A
 *  missing or NaN coordinate writes 0: `a` × anything must vanish (NaN × 0 = NaN). */
const put = (out: Float32Array, at: number, { pts, on }: Slot, n: number) => {
  for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) out[4 * (at + i) + c] = c < 3 ? pts[3 * i + c] || 0 : on
}
/** Edge texels from texel `at`: x, y = one pair of the flat list (an edge row runs on into the next one). */
const link = (out: Float32Array, at: number, list: ArrayLike<number>) => {
  for (let j = 0; j < list.length; j++) out[4 * (at + Math.floor(j / 2)) + (j % 2)] = list[j]
}

/** P7 rev 2 (_response_h "Textures"): the texel rows, RGBA floats, into zero-filled `hands` (21 × 3: row 0 the left
 *  hand, row 1 the right, row 2 the 21 edges) and `face` (1024 × 4: row 0 the 478 points, rows 1–3 the 2556 edges, 1024
 *  per row, ptEdge's wrap). Call it when a message arrived or tick() returned true: after the last message `a` follows
 *  `on` down to 0 ("off" = a 0 in every point texel) and the points hold. */
export function pack(s: PointsState, hands: Float32Array, face: Float32Array) {
  put(hands, 0, s.handL, 21)
  put(hands, 21, s.handR, 21)
  link(hands, 42, s.edges.hand)
  put(face, 0, s.face, 478)
  link(face, 1024, s.edges.face)
}

/** Design _g "Rate": the families (HANDS | FACE, users.ts) to run on lane frame `k`. Full: every needed family on every
 *  frame. Light: the same, but the face beside hands on every 2nd frame only (even k, so frame 0 runs both). */
// ponytail: [R0] start table (gap G1, S0.0 left S-R1 UNKNOWN); a failed S-R1 rung replaces it on every profile (S3.5)
export function runBits(need: number, profile: Profile, k: number) {
  return profile === 'light' && need === (HANDS | FACE) && k % 2 ? HANDS : need
}
