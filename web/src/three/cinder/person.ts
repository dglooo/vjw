// ЧЕЛОВЕК ИЗ ПЕПЛА · who is there. Keeps the person at one size in the wood, finds the arm that speaks, and decides when
// the ash lets go of one body to look for another. Pure logic, no GL.
/** What the camera shows now. `aspect` is negative for a mirrored picture; `frame` is another number for every new frame. */
export interface Sight { stats: { area: number; cx: number; cy: number; box: readonly number[] }; aspect: number; cut: number; frame: string | number; media: number }

export const WIDE = 16 / 9 // the picture that somebody of ash is drawn in
const SOMEBODY = { stats: { area: .245, cx: .47, cy: .62, box: [.19, .06, .7, 1] }, aspect: WIDE }
const FLESH = .36 // m² of a person in the picture, whatever part of them the lens sees
const LOST = 1.1, FOUND = .3, LET_GO = .55, GATHER = 1.5 // s
const { abs, exp, max, min, sqrt } = Math
const near = (a: number, b: number, k: number) => a + (b - a) * k

export function person() {
  let last = NaN, live = false, seen = -1, here = 0, change = 9, cut = NaN, frame: string | number = '', media = 0, passed = 1, span = 1 / 30
  let area = 0, x = 0, y = 0, foot = 1, left = .4, right = .4, wide = WIDE
  /** `still`: nobody changes the subject now, the music has the scene. */
  return (time: number, sight: Sight | null) => {
    const raw = time - last, reset = !(raw >= 0 && raw <= .5), dt = reset ? 0 : raw
    last = time
    const good = !!sight && sight.stats.area > .012 && sight.stats.area < .75 && sight.stats.box[3] - sight.stats.box[1] > .12
    // How long somebody has been there, or away.
    here = good === seen > 0 ? here + dt : 0
    seen = good ? 1 : -1
    change += dt
    const want = good ? live || here > FOUND : live && here <= LOST
    let swap = reset, fresh = false
    if (reset) {
      live = good
      change = 9
    } else if (want !== live && change > LET_GO + GATHER) change = 0
    if (!reset && change >= LET_GO && change - dt < LET_GO && want !== live) {
      live = want
      swap = true
    }
    if (live && sight && sight.cut !== cut && !Number.isNaN(cut)) { // another camera: the old body has nothing to do with this one
      swap = true
      change = max(change, LET_GO)
    }
    cut = live && sight ? sight.cut : NaN
    const shown = live && good ? sight : null, now = live ? shown : SOMEBODY
    // An empty picture changes nothing: the ash keeps the last pose until it lets go.
    const id = live ? shown?.frame ?? frame : `ash ${Math.floor(time * 30)}`
    if (swap || id !== frame) {
      const at = live ? sight?.media ?? media : time
      span = swap ? 1 / 30 : min(.12, max(1 / 60, at > media ? at - media : passed * span))
      fresh = true
      passed = 0
      frame = id
      media = at
    }
    if (now) {
      const { area: a, cx, cy, box } = now.stats, k = swap ? 1 : 1 - exp(-dt / 1.3), q = swap ? 1 : 1 - exp(-dt / .9)
      wide = now.aspect
      area = near(area, a, k)
      x = near(x, cx, q)
      y = near(y, cy, k)
      foot = near(foot, box[3], k)
      const [a0, a1] = wide > 0 ? [cx - box[0], box[2] - cx] : [box[2] - cx, cx - box[0]]
      left = near(left, a0, k)
      right = near(right, a1, k)
    }
    const tall = min(2.6, max(.55, sqrt(FLESH / (max(.01, area) * abs(wide))))), mx = wide * tall // metres for one picture
    // Feet that are in the picture stand on the ground. A body that the frame cuts off stands in the smoke.
    const low = min(1, max(0, (foot - .93) / .05)), up = near((foot - y) * tall, 1.32, low)
    const carry = min(1 - passed, dt / span), moving = passed < 1
    passed = min(1, passed + dt / span)
    const box = now?.stats.box ?? [0, 0, 1, 1]
    return {
      live, swap, fresh, unit: 1 / tall, heart: x, wide: abs(wide),
      place: [mx, -tall, -x * mx, up + y * tall] as [number, number, number, number],
      /** The height of the middle of the body, where its lower end is, and how far its crown is above the middle. */
      up, low: up - (foot - y) * tall, high: max(.2, (y - (now?.stats.box[1] ?? 0)) * tall - .1),
      box: [max(0, box[0] - .015), max(0, box[1] - .02), min(1, box[2] + .015), min(1, box[3] + .01)] as [number, number, number, number],
      carry: [carry, moving ? 1 / span : 0] as [number, number],
      /** The arm that reaches out stays whole: the wind takes the other side. */
      torn: left >= right ? 1 : -1,
      /** 1: the ash belongs to nobody. */
      lost: change < LET_GO ? change / LET_GO : max(0, 1 - (change - LET_GO) / GATHER),
      let: change === 0 && !reset,
    }
  }
}
export type Person = ReturnType<ReturnType<typeof person>>
