// БЕСКОНЕЧНЫЙ УЗЕЛ · the cutting room: the broken beat of ШОРОХ, and what it does to one endless line of glass. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { score as clock, type Drive } from '../rustle/score'
import { shoot, type P3, type Setup } from './shots'
import { compose, FORMS, N, smoothstep, type Shape } from './weave'

// Every order was picked by eye. The drop has two shots of its own.
const REST: readonly Setup[] = ['hero', 'corner', 'hero', 'low', 'hero', 'macro']
const HOLD: readonly Setup[] = ['ride', 'halo', 'cross', 'hole', 'wide']
export const SPAN = FORMS.great.length, BEADS = 256, PULSES = 8
const HOME = 7, TEAR = .3 // beats until the knot is whole again; seconds the drop needs to tear it open
interface Levels { kick: number; snare: number; hats: number; build: number; bass: number; pace: number; force: number; orbit: number }
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const ease = (x: number) => 1 - (1 - clamp(x, 0, 1)) ** 3
const grain = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x) }
/** The packet starts just before the great left corner. */
const START = (() => { const { at } = FORMS.great; let best = 0; for (let i = 0; i < N; i++) if (at[3 * i + 2] > 0 && at[3 * i] < at[3 * best]) best = i; return best / N - .012 })()

export function score() {
  const broken = clock(), line = new Float32Array(8 * N), pulses = new Float32Array(4 * PULSES), beads = new Float32Array(4 * BEADS), life = new Float32Array(2 * BEADS)
  const kicks = Array.from({ length: 4 }, () => ({ at: 0, age: 9 })), shed = Array.from({ length: BEADS }, () => ({ from: [0, 0, 0], speed: [0, 0, 0], age: 9, span: 1, size: 0, heat: 0 }))
  let last = NaN, weight = NaN, setup: Setup = 'hero', shot = 0, side = 1, orbit = 0, cuts = 0, takes = 0, born = 0
  let on = false, near = false, wait = 0, lull = 0, gone = 99, shut = 0, low = 0, usual = 0, hats = 0
  let head = START, owed = 0, slot = 0, count = 0, kicked = 0, snared = 0, open = 0, blow = 9, spin = 0, turn = 0, whirl = 0, ring = 9
  let from: Shape = 'great', to: Shape = 'great', since = 9, over = .3
  const place = (u: number, k: number) => line[4 * (((Math.round(u * N) % N) + N) % N) + k]
  const along = (u: number, w = .004): P3 => { const d = [0, 1, 2].map(k => place(u + w, k) - place(u - w, k)), l = Math.hypot(...d) || 1; return [d[0] / l, d[1] / l, d[2] / l] }
  function drop(at: readonly number[], speed: readonly number[], span: number, size: number, heat: number) {
    Object.assign(shed[count++ % BEADS], { from: at, speed, age: 0, span, size, heat })
  }
  const spot = (u: number): P3 => [place(u, 0), place(u, 1), place(u, 2)]
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, spb = 60 / clamp(sync.bpm || 174, 60, 240), step = dt / spb
    last = time
    const released = on && !t.on && !t.reset, struck = t.burst || t.weight !== weight
    weight = t.weight
    on = t.on
    if (t.burst) born = weight
    // A long breakdown has no bass to lose. There a rising build says that the drop is near.
    if (struck || on) near = !on && v.build > (near ? .14 : .28)
    const sign = t.tense || near
    lull = sign ? 0 : lull + step
    gone = released ? 0 : gone + step
    const back = !on && gone < HOME, tense = (sign || wait > 0 && lull < 8) && !on && !t.reset && !back, waited = wait > 0 && !tense
    wait = tense ? wait + +sign * step : 0
    const next: Setup = tense ? 'last' : on ? t.phrase ? HOLD[(t.phrase - 1) % HOLD.length] : weight - born < 2 ? 'burst' : 'wide' : back ? 'home' : t.cut && shot > 3 || waited || t.reset || setup === 'home' ? REST[++takes % REST.length] : setup
    const cut = t.reset || t.burst || next !== setup
    if (t.reset) {
      takes = cuts = 0
      head = START
      gone = 99
      shut = open = spin = turn = owed = whirl = 0
      from = to = 'great'
      since = blow = ring = 9
      for (const k of kicks) k.age = 9
      for (const b of shed) b.age = 9
    }
    if (cut) {
      setup = t.reset ? 'hero' : next
      shot = orbit = 0
      side = -side
      cuts = t.burst || t.reset ? 0 : cuts + 1
      const form = shoot(setup).form
      if (form !== to) {
        from = t.burst ? 'great' : to
        to = form
        since = 0
        over = t.burst ? TEAR : back ? 1.5 : .42
      }
    }
    shot += step
    since += dt
    const s0 = shoot(setup), mix = ease(since / over)
    // Tension draws the knot tight until its holes close and it glows from inside; it trembles. The drop lets go of everything at once.
    if (t.reset) low = usual = v.bass
    low += (v.bass - low) * (1 - Math.exp(-dt * 5))
    usual += (v.bass - usual) * (1 - Math.exp(-dt / 6))
    const goal = sign && tense ? wait > 16 && wait % 8 < 1.5 ? .4 : .55 + .45 * smoothstep(v.build * 1.2) : 0
    shut += (goal - shut) * (1 - Math.exp(-step / (goal < shut ? .9 : 2)))
    if (on) shut *= Math.exp(-dt * 14)
    const apart = on ? s0.open : back ? Math.max(0, 1 - gone / 3) * +(FORMS[from].flat ? 0 : 1) : 0
    open += (apart - open) * (1 - Math.exp(-dt * (apart > open ? 11 : 6)))
    if (struck) blow = 0
    blow += dt
    if (t.burst) whirl = 6.5 * side // the blow sends the loops round the lens
    else if (struck && on) turn += .5 * side
    whirl *= Math.exp(-dt * 2.4)
    turn += dt * (.16 * side + whirl)
    ring = v.snare >= .5 && snared < .5 && !t.reset ? 0 : ring + dt
    spin += (turn - spin) * (1 - Math.exp(-dt * 9))
    const beat = Math.exp(-blow * 6) * v.force, tight = (1 - .30 * shut) * (1 - .05 * clamp(2 * (low - usual) + .25 * low, -.5, 1)) * (1 + (on ? .13 : .034) * beat)
    compose(line, { from, to, mix, tight, press: 1 - .22 * clamp(low * 1.2, 0, 1) - .1 * shut, shake: .022 * shut * shut + .010 * Math.exp(-blow * 9) * v.force, spin, time, wave: (on ? .15 : .085) * v.force * (1 - .8 * shut), since: ring })

    // The packet never stops. A kick sends a pulse ahead of it, and the band swells where it has passed.
    const pace = (on ? 7.6 : back ? 5 : tense ? 4.4 : 3.1) * v.pace / SPAN
    head = (head + dt * pace) % 1
    if (v.kick >= .45 && kicked < .45 && !t.reset) Object.assign(kicks[slot++ % kicks.length], { at: head, age: 0 })
    kicked = v.kick
    pulses.fill(0)
    pulses.set([head, 1, 1, tense ? .7 : 1.05], 0)
    kicks.forEach((k, i) => {
      k.age += dt
      k.at = (k.at + dt * (on ? 17 : 11) * v.pace / SPAN) % 1
      if (k.age < 1.5) pulses.set([k.at, .62 * v.force * smoothstep(k.age / .05) * (1 - smoothstep((k.age - .5) / 1)), 1.4, 1.5], 4 + 4 * i)
    })
    const racing = on ? smoothstep(t.birth / .2) : back ? 1 - smoothstep(gone / 3) : 0
    for (let i = 0; i < 3 && racing > 0; i++) pulses.set([(head * (1 + .0 * i) + (i + 1) / 4 + .02 * Math.sin(time * 1.3 + 2 * i)) % 1, .85 * racing, 1.2, .8], 20 + 4 * i)

    // Beads: on the outer turns inertia takes them off the packet; a snare throws them off every sharp turn along its tangent.
    const q = [place(head, 0) / tight, place(head, 1) / tight], outer = Math.abs(q[0] / 1.6 - q[1] / 1.2) > 1.2 || Math.abs(q[0] / 1.6 + q[1] / 1.2) > 1.2
    owed += dt * (outer || !FORMS[to].flat ? 21 : 0)
    for (; owed >= 1; owed--) {
      const d = along(head), [x, y, z] = spot(head), out = Math.sign(x * d[1] - y * d[0]) || 1, n = [out * d[1], -out * d[0]], a = grain(count, 1), away = .30 + .22 * grain(count, 5), fast = pace * SPAN * .34
      drop([x + .37 * n[0], y + .37 * n[1], z + .12], [d[0] * fast + away * n[0], d[1] * fast + away * n[1], .25 * (a - .3)], 1.3 + .5 * a, .030 + .050 * grain(count, 2) ** 1.5, .8)
    }
    if (v.snare >= .5 && snared < .5 && !t.reset) for (const u of FORMS[to].bends) for (let k = 0; k < 4; k++) { // a string of drops from every turn, along its tangent
      const d = along(u + .0016 * (grain(count, 1) - .5)), f = v.force * (1.3 + 3.6 * grain(count, 2)), at = spot(u)
      drop([0, 1, 2].map(i => at[i] + .3 * d[i]), [d[0] * f, d[1] * f, d[2] * f + .5 * grain(count, 3)], .34 + .3 * grain(count, 4), .016 + .042 * grain(count, 5) ** 2, .8)
    }
    if (t.burst) for (let k = 0; k < 200; k++) { // the drop: glass flies off the whole line, most of it at the lens
      const at = spot(k / 200), l = Math.hypot(...at) || 1, f = v.force * (4 + 9 * grain(k, 7))
      drop(at, [at[0] / l * f + 2 * (grain(k, 8) - .5), at[1] / l * f + 2 * (grain(k, 9) - .5), f * (1.4 * grain(k, 10) - .35)], .6 + .9 * grain(k, 11), .03 + .06 * grain(k, 12) ** 2, 1)
    }
    snared = v.snare
    shed.forEach((b, i) => {
      b.age += dt
      const x = b.age / b.span, go = (1 - Math.exp(-2.2 * b.age)) / 2.2
      beads.set([0, 1, 2].map(k => b.from[k] + b.speed[k] * go), 4 * i)
      beads[4 * i + 3] = x < 1 ? b.size * (.3 + .7 * smoothstep(x / .4)) * smoothstep(b.age / .04) * (1 - smoothstep((x - .5) / .5)) : 0
      life[2 * i] = b.heat * Math.exp(-4 * b.age)
      life[2 * i + 1] = i
    })
    hats += (v.hats - hats) * (1 - Math.exp(-dt * (v.hats > hats ? 60 : 9)))

    orbit += side * v.orbit * dt * (tense ? .1 : on ? .32 : .16)
    const u = Math.min(1, setup === 'burst' ? ease(t.birth / .45) * .8 + .2 * t.birth / (4 * spb) : shot / (on || tense ? 8 : 16))
    let view = shoot(setup, u * v.orbit, orbit), above: P3 = [0, 1, 0]
    if (setup === 'ride') { // behind the packet, just above the glass
      const mean = (a: number, w: number): P3 => [0, 1, 2].map(k => [-2, -1, 0, 1, 2].reduce((n, i) => n + place(head + (a + i * w) / SPAN, k), 0) / 5) as unknown as P3
      const eye = mean(-1.6, .3), at = mean(.9, .4), far = Math.hypot(eye[0], eye[1]) || 1 // the lens leans out, so the rest of the knot lies behind the packet
      view = { ...view, eye: [eye[0] + .55 * eye[0] / far, eye[1] + .55 * eye[1] / far, eye[2] + 1.5 - .5 * u], at: [.62 * at[0], .62 * at[1], at[2] - .55] }
      above = [0, 0, 1]
    }
    if (setup === 'burst') view = { ...view, fov: view.fov + 26 * Math.exp(-t.birth * 9) * v.orbit, roll: view.roll + .16 * Math.exp(-t.birth * 6) * Math.sin(t.birth * 31) * v.orbit }
    return { ...t, tense, cut, setup, view, above, flip: cuts % 2 > 0 && setup !== 'home' && setup !== 'hero' && setup !== 'last', u, back, shut, open, mix, from, to, tight, line, pulses, beads, life, head, thud: beat, whip: on ? beat : 0, hats, gone, heat: .55 * shut }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
