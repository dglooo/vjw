// НАТЯЖЕНИЕ · the cutting room: blows on loaded threads, the limit, the snap, and how they find their rings again. The broken clock of ПОД КОЖЕЙ. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive, type Levels } from '../underskin/score'
import { BUNDLES, hash, HOOKS, hook, quat, type P3 } from './rig'
import { place, type Place, type Setup } from './shots'

const REST: readonly Setup[] = ['wait', 'waist', 'comb', 'cage']
const HOLD: readonly Setup[] = ['hero', 'axis', 'cord', 'nave', 'net']
const MEND = 7 // beats from the release until everything is tight again
const LIMIT = 22 // beats in which a build reaches the limit
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
/** Most of the way in the first bars: nobody knows how long a build will last. */
const nearer = (beats: number) => 1 - (1 - Math.min(1, beats / LIMIT)) ** 1.5

export function score(tile = false) {
  const broken = clock(tile), rings = new Float32Array(HOOKS * 4), turns = new Float32Array(HOOKS * 4)
  const tear = new Float32Array(BUNDLES * 4), hit = new Float32Array(BUNDLES * 4), push = new Float32Array(BUNDLES * 3), warm = new Float32Array(BUNDLES * 4)
  const give = Array.from({ length: HOOKS }, () => ({ age: 9, by: 0, to: [0, 0, 0] as P3 })), torn = new Float32Array(BUNDLES)
  let last = NaN, setup: Setup = 'wait', spot: Place = place('wait'), seed = 0, on = false, after = false, gone = 99, strain = 0, matter = 0, strung = false
  let parted = 0, blows = 0, sim = 0, kick = 0, hat = 0, tick = 0, weight = NaN, struck = 0, since = 9, low = 0, slow = 0, flare = 0, jolt = 0, loose = 9, gear = 1, snapped = 0, twang = [-1, -1, -1, 0], burst = false, spit = 0, gust = 0, wave = 9, came = 0

  /** Two rings of a bundle, the way from one to the other, and a direction across it. */
  function strike(k: number, force: number) {
    const b = spot.bundles[k], p = spot.rings[b.a].at, q = spot.rings[b.b].at, d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, h = (x: number) => hash(struck * 2.3 + x)
    struck++
    hit.set([11 * force, h(1) < .5 ? mix(.24, .4, h(2)) : mix(.6, .76, h(2)), .24, 3.4 + 1.2 * h(3)], 4 * k)
    // Across the bundle and mostly up and down: that is how a lens at its side sees it.
    const a = 1.2 + .7 * h(4), up: P3 = [Math.cos(a) * .4, Math.sin(a), Math.cos(a) * .6]
    push.set(up, 3 * k)
    wave = 0
    for (const [i, way] of [[b.a, 1], [b.b, -1]] as const) give[i] = { age: 0, by: .075 * force * way, to: [d[0] / l, d[1] / l, d[2] / l] }
    jolt = force
  }
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, beat = 60 / (sync.bpm || 174), step = dt / beat
    last = time
    let fresh = false, pre = 0, first = false
    if (t.reset) {
      gone = 99
      after = false
      low = slow = flare = jolt = 0
      since = 9
    }
    if (on && !t.on) { // it lets go: what is loose falls, and the shot stays until all is tied
      gone = 0
      after = true
    }
    on = t.on
    gone += step
    // The signal of a build often breaks off for a bar, and a hand is never exactly on the beat: the load stays for two bars more.
    loose = t.reset ? 9 : t.tense ? 0 : loose + step
    const healing = gone < MEND && !on, tense = (t.tense || (setup === 'press' && loose < 8)) && !healing && !p.uOpen
    if (on || tense || (t.cut && !healing)) after = false
    const scene: Setup = on ? HOLD[t.phrase % HOLD.length] : after ? 'heal' : tense ? 'press' : REST[t.phrase % REST.length]
    if (scene !== setup || (t.cut && !healing && !tense) || t.reset) {
      const same = scene === 'heal' && setup === 'hero' // the same rings: nothing is strung anew
      setup = scene
      spot = place(setup)
      burst = t.burst
      matter = since = strain = came = parted = blows = 0
      if (!same) {
        seed++
        fresh = true
        slow = 0 // every shot starts with the twist it was built with
        for (const g of give) g.age = 9
        torn.fill(0)
        // The first picture of a drop is already in the air.
        if (burst || setup === 'hero') spot.bundles.forEach((_, k) => { torn[k] = [.2, .2, .2, .3, .36][k] ?? .3 })
        else if (on) spot.bundles.forEach((_, k) => { torn[k] = .1 })
        else if (after) spot.bundles.forEach((_, k) => { torn[k] = .5 })
        spot.cords.forEach((c, i) => { torn[spot.bundles.length + i] = +(c.snaps !== undefined && (after || (on && !c.snaps))) })
        pre = burst || setup === 'hero' ? .07 : after ? .5 : on ? .05 : 0
      }
      if (burst) {
        flare = 1 // paid for by the drop input
        first = true
        spit = 1.6
        snapped++
      }
      strung = on && !burst && setup !== 'hero'
      gear = 1
    }
    // The snap is fast, then it hangs in the air: every kick lets it run again for a moment.
    gear += ((on ? burst ? matter < .13 ? 1 : .17 : .32 : 1) - gear) * (1 - Math.exp(-dt * 9))
    const d = t.still && !tense && !healing ? 0 : dt * v.pace * gear
    matter += d
    sim += d
    wave += d
    strain += tense ? step : 0

    const drum = v.kick >= .45 && kick < .45, heavy = t.weight !== weight, near = nearer(strain), before = fresh ? new Float32Array(BUNDLES) : torn.slice()
    hit.fill(0)
    kick = v.kick
    weight = t.weight
    since += step
    const turnOf = spot.pull[on ? blows % spot.pull.length : 0] // at rest the big one; after the drop one after another
    if (first) strike(spot.pull[0], 1.2)
    if (tense && strain > .45 * LIMIT && strain < LIMIT && strain >= came) { // the first fibres go, then it holds its breath
      came = strain + 2
      torn[spot.pull[0]] = Math.max(.08, torn[spot.pull[0]]) + .03
      snapped++
      spit = .5
    }
    if (!t.tense && !healing && (drum || heavy) && (since > 1.4 || (on && drum && since > .8))) {
      since = 0
      const force = v.force * (drum ? 1 : .6)
      strike(turnOf, force * (on ? .8 : tense ? .5 : 1))
      if (on && matter > .1) {
        torn[turnOf] = Math.min(.72, torn[turnOf] + .11 * force)
        const other = spot.pull[(blows + 1) % spot.pull.length]
        if (other !== turnOf) torn[other] = Math.min(.6, torn[other] + .06 * force)
        snapped++
        parted += .06 * force // fibre by fibre
        blows++
        spot.cords.forEach((c, i) => { if (c.snaps && c.snaps <= blows) torn[spot.bundles.length + i] = 1 })
        spit = 1
        gear = 1
      }
    }
    twang = [-1, -1, -1, 0]
    if (v.hats >= .5 && hat < .5) {
      tick++
      const quiet = tense ? 1 - near : 1, all = spot.bundles.reduce((n, b) => n + b.n, 0)
      twang = [1, 2, 3].map(k => Math.floor(all * hash(tick * 1.7 + k))).concat(6 * quiet)
      spit = Math.max(spit, .3 * quiet)
    }
    hat = v.hats
    gust += 11 * dt * spit // lint that was thrown does not come back
    spit *= Math.exp(-dt * 5)
    jolt *= Math.exp(-dt * 5)
    flare *= Math.exp(-dt * 4)
    low += (v.bass - low) * (1 - Math.exp(-dt * 1.6))
    slow += d * (tense ? .02 : .035)

    spot.bundles.forEach((b, k) => {
      const mend = after ? smooth(gone / 4.2) : 0
      if (after) torn[k] = Math.min(torn[k], 1 - mend * 1.05)
      tear.set([before[k], torn[k], after ? clamp(1.05 - (gone - 1.6) / 4.6) : 0, tense ? 5 * near : healing ? 1.4 : 0], 4 * k)
      const [, , at, long] = b.heat ?? [0, 0, .5, 0]
      const level = b.heat ? tense ? .06 + .94 * near : on ? .4 + .1 * flare : after ? .4 * (1 - smooth(gone / 5)) : .3 : 0
      warm.set([level, at, Math.max(.01, long * (tense ? 1 + 1.2 * near : 1)), strung ? .62 + matter / (beat * 1.1) * .4 : 1], 4 * k)
    })
    spot.cords.forEach((c, i) => {
      const k = spot.bundles.length + i
      tear.set([before[k], torn[k], 0, .8], 4 * k)
      warm.set([(c.heat ?? 0) * (tense ? .25 + .85 * near : on ? 1 : .5), c.hurt, (c.wide ?? .2), 1], 4 * k)
      if (hit[4 * turnOf]) {
        hit.set([1.3 * jolt, .5, .3, 1], 4 * k)
        push.set([.2, 1, .3], 3 * k)
      }
      if (c.whip && torn[k] && !before[k] && !after) {
        hit.set([1, c.hurt, .6, 0], 4 * k)
        push.set(c.whip, 3 * k)
      }
    })
    // The rings: tons of iron. They turn against each other with the bass, give a little under a blow, and swing free after the snap.
    const free = on ? smooth(matter / .5) : after ? 1 - smooth(gone / MEND) : 0, pull = tense ? near : 0
    spot.rings.forEach((r, i) => {
      const g = give[i], w = i % 2 ? 1 : -1, y = g.by * Math.exp(-5 * g.age) * Math.sin(17 * g.age), a = matter * (.8 + .23 * i) + i * 2
      g.age += d
      const main = spot.bundles[spot.pull[0]], end = i === main.a ? -1 : i === main.b ? 1 : 0, p_ = spot.rings[main.a].at, q_ = spot.rings[main.b].at, l = Math.hypot(q_[0] - p_[0], q_[1] - p_[1], q_[2] - p_[2]) || 1
      const swing = i === spot.close ? .06 : +(r.r > .5)
      const o = (j: 0 | 1 | 2) => r.at[j] + y * swing * g.to[j] + end * pull * .7 * (q_[j] - p_[j]) / l + free * swing * .16 * Math.sin(a + j * 2.1)
      rings.set([o(0), o(1), o(2), r.r], 4 * i)
      turns.set(quat((r.yaw ?? 0) + free * swing * .1 * Math.sin(a), (r.pitch ?? 0) + free * swing * .12 * Math.sin(a * .8 + 1), (r.spin ?? 0) + end * pull * .3 + w * (i === spot.close ? .25 * slow : slow + .3 * low * (tense ? .3 : 1) + free * .2 * Math.sin(a * .5))), 4 * i)
    })
    spot.cords.forEach((c, i) => {
      rings.set([...c.a, 0, ...c.b, 0], 4 * (spot.rings.length + 2 * i))
      turns.set([0, 0, 0, 1, 0, 0, 0, 1], 4 * (spot.rings.length + 2 * i))
    })
    // Sparks fall from the place that is about to go.
    const c = spot.cords.find(c => c.heat), b = spot.bundles.find(b => b.heat)
    const tied = (k: number, angle: number) => hook([rings[4 * k], rings[4 * k + 1], rings[4 * k + 2]], rings[4 * k + 3], [turns[4 * k], turns[4 * k + 1], turns[4 * k + 2], turns[4 * k + 3]], angle)
    const [x, y, k] = c ? [c.a, c.b, c.hurt] : b ? [tied(b.a, b.heat![0]), tied(b.b, b.heat![0] + (b.twist ?? 0)), b.heat![2]] : [[0, -9, 9], [0, -9, 9], 0]
    const from: P3 = [mix(x[0], y[0], k), mix(x[1], y[1], k), mix(x[2], y[2], k)]
    return {
      cut: t.cut, burst: t.burst, on, tense, healing, still: t.still, setup, spot, seed, fresh, pre, step: d, sim, struck, snapped, orbit: t.orbit,
      u: tense ? near + .012 * Math.max(0, strain - LIMIT) : t.u, rings, turns, tear, hit, push, warm, twang, from,
      spark: tense ? .1 + .5 * near : on ? .75 + .6 * flare : .22, spit, gust, wave: [spot.rope ?? -1, wave, sim], jolt, shutter: .02 * gear, fall: healing ? 5.5 : tense ? 4 : on ? 2.4 : 1, air: healing ? 1.5 : on ? .75 : 1.15,
      parted: Math.min(.95, .62 + parted),
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
