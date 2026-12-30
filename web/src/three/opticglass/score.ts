// СТЕКЛО · the cutting room: weight on the glass, a step of the wall, the line, the break, and how everything finds its body again. The broken clock of ПОД КОЖЕЙ. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive, type Levels } from '../underskin/score'
import { about, CUTS, hash, MOST, pieces, quat, times, turn as spun, type P3, type Piece } from './bodies'
import { place, type Place, type Setup } from './shots'

const REST: readonly Setup[] = ['wait', 'rings', 'deep']
const HOLD: readonly Setup[] = ['burst', 'hero', 'inside', 'window', 'giant', 'floor']
const MEND = 7 // beats from the release until every body is whole again
const LIMIT = 6.2 // s in which a build brings the bodies into line: by the clock, the tempo is often misread there
const FAR = 7 // no crack is longer
const BODIES = 16
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
/** Most of the way in the first bars: nobody knows how long a build will last. */
const nearer = (time: number) => 1 - (1 - Math.min(1, time / LIMIT)) ** 1.5
const cutting = new Map<Setup, { whole: Piece[]; parts: Piece[] }>()
function cutUp(setup: Setup) {
  let c = cutting.get(setup)
  if (!c) cutting.set(setup, c = { whole: pieces(place(setup).bodies, true), parts: pieces(place(setup).bodies) })
  return c
}

export function score(tile = false) {
  const broken = clock(tile), F = (n: number) => new Float32Array(n * MOST)
  const ball = F(4), turn = F(4), form = F(4), heart = F(4), mark = F(4), work = F(4), seam = F(1), rush = F(1), cuts = F(4 * CUTS), bubble = new Float32Array(40)
  const lean = Array.from({ length: BODIES }, () => ({ a: 0, v: 0, to: 0 })), away = new Float32Array(BODIES), want = new Float32Array(BODIES), open = new Float32Array(BODIES), reach = new Float32Array(BODIES), haste = new Float32Array(BODIES), stood = new Float32Array(BODIES)
  let last = NaN, setup: Setup = 'wait', spot: Place = place('wait'), seed = 0, on = false, after = false, gone = 99, strain = 0, matter = 0, limit = 1, seen = 0, age = 0
  let sim = 0, kick = 0, snare = 0, hat = 0, weight = NaN, since = 9, stepped = 9, struck = 0, blows = 0, broke = 0, low = 0, jolt = 0, loose = 9, gear = 1, burst = false, wall = 0, wallTo = 0, shiver = 0, rise = 0, dust = 0

  /** The blow lands on one body: it turns with its weight, or breaks further. */
  function strike(k: number, force: number, tear = 0) {
    struck++
    lean[k].to += (lean[k].to > .05 ? -1 : 1) * (.32 + .16 * hash(struck)) * force // first towards the lens, then back
    jolt = force
    if (!tear || !spot.bodies[k].cracks) return
    if (!reach[k]) open[k] = .15
    reach[k] = spot.run ? Math.min(3.3, spot.run * blows) : FAR // they stop before the lens
    want[k] = spot.run ? Math.min(.2, want[k] + tear) : want[k] + tear
    broke++
  }
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, beat = 60 / (sync.bpm || 174), step = dt / beat
    last = time
    let first = false
    if (t.reset) {
      gone = 99
      after = false
      low = jolt = shiver = dust = 0
      since = stepped = 9
      wall = wallTo
    }
    if (on && !t.on) {
      gone = 0
      after = true
    }
    on = t.on
    gone += step
    // The signal of a build often breaks off for a bar, and a hand is never exactly on the beat: the line stays for two bars more.
    loose = t.reset ? 9 : t.tense ? 0 : loose + step
    const healing = gone < MEND && !on, tense = (t.tense || (setup === 'press' && loose < 8)) && !healing && !p.uOpen
    if (on || tense || (t.cut && !healing)) after = false
    const scene: Setup = on ? HOLD[t.phrase % HOLD.length] : after ? setup : tense ? 'press' : REST[t.phrase % REST.length]
    if (scene !== setup || (t.cut && !healing && !tense) || t.reset) {
      const same = scene === 'burst' && setup === 'press' && limit > .4 // the bodies that the build has brought into line, if it had the time
      if (setup !== 'press') limit = 1
      setup = scene
      spot = place(setup)
      burst = t.burst
      matter = since = strain = blows = age = 0
      if (!same) {
        seed++
        for (const l of lean) l.a = l.v = l.to = 0
        if (setup === 'burst') limit = 1
        for (const a of [away, want, open, reach, haste, stood]) a.fill(0)
        // A room of the hold has been hit before we look at it.
        if (on && !spot.late) spot.bodies.forEach((b, k) => { if (b.cracks && k === spot.pull[0]) { reach[k] = open[k] = FAR; away[k] = want[k] = .05 } })
      }
      if (burst) first = true
      gear = burst ? 1.3 : 1
    }
    // The break is fast, then the splinters hang in the air: every kick lets them fly again for a moment.
    gear += ((on ? burst ? .06 : .4 : 1) - gear) * (1 - Math.exp(-dt * (burst ? 6 : 8)))
    const d = t.still && !tense && !healing && !burst ? 0 : dt * v.pace * gear, real = burst ? dt * v.pace : d
    matter += d
    age += dt
    sim += d
    strain += tense ? dt : 0

    const drum = v.kick >= .45 && kick < .45, heavy = t.weight !== weight, near = nearer(strain), clap = v.snare >= .45 && snare < .45
    kick = v.kick
    snare = v.snare
    weight = t.weight
    since += step
    stepped += step
    if (first) {
      strike(spot.pull[0], 1, .001)
      open[spot.pull[0]] = FAR
      away[spot.pull[0]] = .05
      blows = 1
    }
    if (!healing && (drum || heavy) && (since > 1.4 || (on && drum && since > .8))) {
      since = 0
      const force = v.force * (drum ? 1 : .6), k = spot.pull[on ? blows % spot.pull.length : tense ? blows % spot.pull.length : t.phrase % spot.pull.length]
      strike(k, force * (on ? .5 : tense ? .3 * (1 - near) : 1), on && blows >= (spot.late ?? 0) ? burst ? .001 : (spot.run ? .06 : .11) * force : 0)
      if (burst) open[k] = Math.max(open[k], 1)
      if (burst) gear = .8
      blows++
    }
    // The wall: one stripe at a time, never while it is still moving. In the line it ends with a dark pupil.
    if (stepped > 1.4 && (tense ? (clap && near < .8) || (near > .85 && Math.abs(wallTo % 1) !== .5) : clap)) {
      stepped = 0
      wallTo += .5
    }
    wall += (wallTo - wall) * (1 - Math.exp(-dt * 10))
    if (v.hats >= .5 && hat < .5) {
      shiver = dust = tense ? 1 - near : 1
      rise += .035
    }
    hat = v.hats
    shiver *= Math.exp(-dt * 7)
    dust *= Math.exp(-dt * 5)
    jolt *= Math.exp(-dt * 5)
    rise += d * .02
    low += (v.bass - low) * (1 - Math.exp(-dt * 5))

    const slices = Math.max(1, Math.ceil(real * 240)), mend = after ? gone / 5.6 : 0, back = 1 - smooth(gone / MEND)
    spot.bodies.forEach((b, k) => {
      const l = lean[k], goal = after ? l.to * back : l.to
      for (let s = 0; s < slices; s++) {
        l.v -= (62 * (l.a - goal) + 8 * l.v) * real / slices
        l.a += l.v * real / slices
      }
      if (after) open[k] = Math.min(open[k], 2.1 * Math.max(b.form[1], ...(b.size ?? [1])) * (1 - smooth((gone - 2.6) / 4.2)))
      else if (reach[k]) {
        open[k] = Math.min(reach[k], open[k] + 26 * real)
        away[k] = burst ? away[k] + d : away[k] + (want[k] - away[k]) * (1 - Math.exp(-d * 11))
      }
    })
    if (tense) limit = near + .035 * Math.max(0, strain - LIMIT)
    // How far each body is from the line, and how many pairs of stripes a second run through it on its way there: a strong lens that moves makes them race.
    const line = spot.bodies.map((b, k) => {
      const x = b.from && (tense || (burst && limit < 1)) ? 1 - smooth(clamp(limit * 1.5 - .16 * k)) : 0
      const race = b.from && dt ? Math.hypot(b.from[0] - b.at[0], b.from[2] - b.at[2]) * Math.max(0, stood[k] - x) / dt * (b.at[2] - spot.wall[1]) / (b.form[0] === 1 ? 1.46 * b.form[1] : .96 * b.form[2]) / spot.wall[0] : 0
      haste[k] += (race - haste[k]) * (1 - Math.exp(-dt * 9))
      stood[k] = x
      return x
    })

    // The table for the tracer: a body is one piece until it has a crack.
    const { whole, parts } = cutUp(setup), row = whole.flatMap(w => open[w.body] > .01 && spot.bodies[w.body].cracks ? parts.filter(q => q.body === w.body) : [w]).slice(0, MOST)
    const swell = low * (setup === 'press' || burst ? .4 : 1)
    cuts.fill(0)
    row.forEach((q, i) => {
      const b = spot.bodies[q.body], l = lean[q.body], s = b.still ? [0, 0, 0] : b.swing ?? [1, 0, 0], T = b.turn ?? [0, 0, 0], h = (n: number) => hash(q.body * 17.3 + i * 3.7 + n)
      const far_ = line[q.body], roll = b.from ? (b.from[0] - b.at[0]) * far_ / b.form[1] : 0
      let r = quat(T[0] + s[0] * l.a + .5 * Math.sign(roll) * far_, T[1] + s[1] * l.a, T[2] + s[2] * l.a - roll + (b.crawl ?? 0) * sim), size = q.r
      const at = [0, 1, 2].map(j => b.at[j] + (b.from ? (b.from[j] - b.at[j]) * far_ : 0)) as unknown as P3
      let o = spun(r, q.pivot)
      if (b.cracks && open[q.body] > .01) {
        const m = b.mark ?? [0, 0, 0, 1], dx = [q.pivot[0] - m[0], q.pivot[1] - m[1], (q.pivot[2] - m[2]) * .4], len = Math.hypot(...dx) || 1, out = Math.hypot(...q.pivot) / (b.form[1] || 1.6)
        // They come home from the outside in.
        const f = away[q.body] * (after ? 1 - smooth(mend * 1.7 - .7 * (1 - Math.min(1, out))) : 1), wide = f * (burst ? 3.4 : 1) * (.55 + .7 * h(1)), far = f * (b.lunge ?? .5)
        const side = spun(r, [dx[0] / len * wide, dx[1] / len * wide, dx[2] / len * wide])
        o = [o[0] + side[0] + (h(2) - .5) * .5 * far, o[1] + side[1] + (h(3) - .4) * .4 * far - (burst ? .9 * f * f : 0), o[2] + side[2] + (.3 + .9 * h(4)) * far]
        if (burst) { // what comes near the lens passes it at the side
          const x = at[0] + o[0], y = at[1] + o[1] - 1.35, l = Math.hypot(x, y) || 1, past = 2.2 * smooth((at[2] + o[2] - 4) / 2.6)
          o = [o[0] + x / l * past, o[1] + y / l * past, o[2]]
        }
        r = times(about([h(5) - .5, h(6) - .5, .5 * (h(7) - .5)], f * (burst ? 1.4 + 2.4 * h(8) : .5 + .9 * h(8))), r)
      }
      if (b.loose) { // splinters hang about the place they were torn from
        const f = !on && !after ? 0 : after ? 1 - smooth(gone / 3.4) : 1.12 - .5 * Math.exp(-3 * matter) + .5 * away[spot.pull[0]]
        if (f < .2) size = 0
        o = [0, 1, 2].map(j => b.loose![j] + (b.at[j] - b.loose![j]) * f - b.at[j]) as unknown as P3
        r = times(about([h(5) - .5, h(6) - .5, h(7) - .5], .5 * matter * (1 + h(8)) + .6 * f), r)
      }
      ball.set([at[0] + o[0], Math.max(at[1] + o[1], after || !burst ? -9 : .1), at[2] + o[2], size], 4 * i)
      turn.set(r, 4 * i)
      const [kind, R, bend, half] = b.form, fat = kind === 3 ? 1 + .22 * swell : 1
      form.set([kind, R, bend / (1 + (fat - 1) * 1.6), half * fat], 4 * i)
      heart.set([...q.pivot, q.cuts.length], 4 * i)
      const m = b.mark ?? [0, 0, 0, .01], w = b.work ?? [0, 0, 0]
      mark.set([m[0], m[1], kind === 3 ? Math.sign(m[2]) * half * fat : m[2], m[3]], 4 * i)
      work.set([w[0] * (1 + .5 * swell), w[1] * (1 + .35 * swell), w[2], q.own + 32 * q.body], 4 * i)
      seam[i] = open[q.body]
      rush[i] = haste[q.body]
      q.cuts.forEach((c, j) => cuts.set(c, 4 * (i * CUTS + j)))
    })
    bubble.fill(0)
    spot.bubbles?.forEach(([x, y, z, r], i) => {
      const f = (rise * (.5 + hash(i + .5)) + hash(i * 2.7)) % 1
      bubble.set([x + .02 * Math.sin(9 * f + i), y + (f - .5) * 3.2 * Math.min(r * 2, .2), z, r * Math.min(1, 5 * f, 5 * (1 - f))], 4 * i)
    })
    const eye = setup === 'press' ? near : burst ? Math.min(1, limit) * Math.exp(-1.6 * age) : 0
    return {
      cut: t.cut, burst: t.burst, on, tense, healing, still: t.still, setup, place: spot, seed, step: d, sim, struck, broke, orbit: t.orbit, row, away, open,
      u: tense ? limit : after ? seen * (1 - smooth(gone / 6)) : (seen = t.u), limit, // on release the lens goes back the way it came
      count: row.filter(q => !spot.bodies[q.body].unseen).length, ball, turn, form, heart, mark, work, seam, rush, cuts, bubble, wall, wallTo, jolt, shiver: .022 * shiver, dust, lamp: [1.5, 4, 9, spot.tubes ?? 1], eye, ringed: setup === 'press' ? smooth((near - .12) / .7) : burst ? smooth((limit - .12) / .7) : 0,
      amber: 1 + .5 * eye, pour: .5 - .15 * eye, bare: mix(spot.bare ?? .85, .3, eye), glow: 1.1,
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
