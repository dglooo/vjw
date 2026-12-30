// ПОДО ЛЬДОМ · the cutting room: something strikes from below, the sheet cracks, slabs get up. The broken clock and the tension of ПОД КОЖЕЙ; what the ice does with them. Pure logic, no GL.
import type { ManualDrop } from '../../frame'
import type { Sync } from '../../audio/sync'
import { smooth } from '../../scenes/flight'
import { score as clock, type Drive, type Levels } from '../underskin/score'
import { net, type Net } from './cracks'
import { age, place, type Place, type Setup } from './shots'
import { LANDS, pose, rise, RUBBLE, topple } from './slabs'

const REST: readonly Setup[] = ['low', 'deep', 'shore', 'seam']
const HOLD: readonly Setup[] = ['hero', 'gap', 'under', 'field', 'rim']
const FREEZE = 7 // beats from the release until the sheet is whole again
const NEARER = 25 // beats in which the blows of a build reach the lens
const KNOCK = 4 // beats of silence between the blows that follow, right under it
const mix = (a: number, b: number, k: number) => a + (b - a) * k
/** Most of the way in the first bars: nobody knows how long a build will last. */
const nearer = (beats: number) => 1 - (1 - Math.min(1, beats / NEARER)) ** 1.6
const hash = (x: number) => { const s = Math.sin(x) * 43758.5453; return s - Math.floor(s) }

/** How high the sheet stands at a place. The same as heave() in sheet.vert. */
export function heave(blows: Float32Array, swell: readonly [number, number], x: number, z: number) {
  let h = swell[0] * (Math.sin(.31 * x + .17 * z + swell[1]) + .6 * Math.sin(-.19 * x + .37 * z + .7 * swell[1] + 1))
  for (let i = 0; i < 16; i += 4) {
    const d = Math.hypot(x - blows[i], z - blows[i + 1]), a = blows[i + 2], w = d - 7 * a
    h += blows[i + 3] * (Math.exp(-.16 * d * d - 3.4 * a) * Math.sin(Math.min(11 * a, 6.283)) + .35 * Math.exp(-.7 * w * w - 1.6 * a) * smooth((d - .4) / 2.1))
  }
  return h
}

export function score(tile = false) {
  const broken = clock(tile), nets = new Map<Setup, Net>(), blows = new Float32Array(16), spit = new Float32Array(24), spitTo = new Float32Array(24), feet = new Float32Array(24)
  let last = NaN, setup: Setup = 'low', spot: Place = place('low'), seed = 1, take = 0, on = false, after = false, gone = 99, strain = 0, matter = 0, burst = false, frozen = false
  let sim = 0, kick = 0, hat = 0, tick = 0, shiver = 0, weight = NaN, struck = 0, since = 9, blow = 0, spurt = 0, foot = 0, swell = 0, phase = 0, low = 0, flare = 0, jolt = 0, came = 0, fell = 0, loose = 9
  let cracks = net()

  function lie(shot: Setup) {
    const to = shot === 'heal' ? 'hero' : shot // it closes where the slabs of the picture stood
    let n = nets.get(to)
    if (!n) nets.set(to, n = net(2400))
    // Out of sight a sheet full of cracks freezes over.
    if (!n.count || n.count > (to === 'field' ? 1500 : 900)) age(n, to, to.charCodeAt(0) - 90)
    cracks = n
  }
  function spray(x: number, z: number, tx: number, tz: number, time: number, force: number, high = 0, old = 0) {
    spurt = (spurt + 1) % 6
    spit.set([x, z, old, force], 4 * spurt)
    spitTo.set([tx, tz, time, high], 4 * spurt)
  }
  function steam(x: number, z: number, wide: number, much: number) {
    foot = 2 + (foot + 1) % 4
    feet.set([x, z, wide, much], 4 * foot)
  }
  /** It hits the sheet from below: the ice jumps, one crack runs, snow and water spit out of it. */
  function strike(x: number, z: number, force: number, beat: number, to?: readonly [number, number], calm = 1) {
    blow = (blow + 1) % 4
    struck++
    blows.set([x, z, 0, .13 * force], 4 * blow)
    const h = (k: number) => hash(struck * 3.7 + k), near = struck % 2 === 0, a = 6.283 * h(1)
    const end = to ?? (near ? [mix(-.8, .8, h(2)), mix(-1, .5, h(3))] as const : [x + (2.5 + 2 * h(2)) * Math.cos(a), z + 1.8 * Math.sin(a)] as const)
    const far = Math.hypot(end[0] - x, end[1] - z), time = .6 * beat
    if (cracks.count < 2150) cracks.run([x, z], end, struck * 17 + 3, { born: sim, speed: far / time, force: struck % 3 === 1 ? .62 + .38 * force : .16 + .26 * force, forks: 3, gape: .0035, step: .2 })
    spray(x, z, mix(x, end[0], .6), mix(z, end[1], .6), .6 * time, .62 * force * Math.sqrt(calm))
    steam(mix(x, end[0], .3), mix(z, end[1], .3), .5, .9 * force * calm)
  }
  return (time: number, sync: Sync, p: Drive, v: Levels, hand?: ManualDrop) => {
    const t = broken(time, sync, p, v, hand), dt = t.reset ? 0 : time - last, beat = 60 / (sync.bpm || 174), step = dt / beat
    last = time
    if (t.reset) {
      for (const a of [blows, spit, spitTo, feet]) a.fill(0)
      nets.clear()
      gone = 99
      after = false
      swell = low = flare = jolt = shiver = 0
      since = 9
    }
    if (on && !t.on) { // it lets go: the slabs sink, and the shot stays until the next cut
      gone = 0
      after = true
      for (const k of [...nets.keys()]) if (k !== 'hero') nets.delete(k)
    }
    on = t.on
    gone += step
    // A hand is never exactly on the beat: the shot of the build waits one more beat for the drop.
    loose = t.reset ? 9 : t.tense ? 0 : loose + step
    const healing = gone < FREEZE && !on, tense = (t.tense || (setup === 'press' && loose < 1.2)) && !healing && !p.uOpen
    if (on || tense || (t.cut && !healing)) after = false
    const scene: Setup = on ? HOLD[t.phrase % HOLD.length] : after ? 'heal' : tense ? 'press' : REST[t.phrase % REST.length]
    if (scene !== setup || (t.cut && !healing && !tense) || t.reset) {
      setup = scene
      spot = place(setup)
      seed = ++take
      burst = t.burst
      matter = came = fell = 0
      since = strain = 0
      if (tense) nets.delete('press')
      for (const a of [blows, spit, feet]) a.fill(0)
      lie(setup)
      spot.slabs.filter(s => s.form < RUBBLE).slice(0, 2).forEach((s, i) => feet.set([s.x - 1, s.z + .4, i ? .7 : 1.2, burst ? 1 + .15 * i : on ? .55 : .09], 4 * i))
      if (!spot.slabs.length) feet.set([spot.fire[0][0], spot.fire[0][1] - 1, spot.fire[0][2], setup === 'deep' ? 0 : .09], 0)
      if (on) for (const [i, s] of spot.slabs.filter(s => s.form < RUBBLE && !s.wait).entries()) if (i < 3) {
        const w = (s.form ? 1.3 : 2.8) * (s.size ?? 1), c = Math.cos(s.yaw), k = -Math.sin(s.yaw), power = burst ? 1.25 : .7
        spray(s.x - w * c, s.z - w * k + .4, s.x + w * c, s.z + w * k + .4, .12, power, 0, burst ? .06 : .25)
        if (i === 2) spray(spot.slabs[0].x - 2.4, spot.slabs[0].z + .5, spot.slabs[0].x + 1.6, spot.slabs[0].z + .2, .9, .16, 4.5) // water runs off the tall one
        else spray(s.x + (i % 2 ? w : -w) * c, s.z + (i % 2 ? w : -w) * k, s.x + (i % 2 ? 1.5 : -1.5) * w * c, s.z, .1, power * 1.1, .8, burst ? .04 : .2)
      }
      if (burst) {
        flare = 1 // paid for by the drop input
        blow = (blow + 1) % 4
        blows.set([spot.slabs[0].x, spot.slabs[0].z, 0, .34], 4 * blow)
      }
      if (after) blows.set([-.5, -9, 0, .3], 0)
    }
    const d = t.still && !tense && !healing ? 0 : dt * v.pace, was = matter
    matter += d
    sim += d
    strain += tense ? step : 0
    for (let i = 0; i < 4; i++) blows[4 * i + 2] += d
    for (let i = 0; i < 6; i++) {
      spit[4 * i + 2] += d
      if (i > 1) feet[4 * i + 3] *= Math.exp(-d * 1.5)
    }

    // Without a drum it still strikes on 1 and 3, only softer. The place wanders.
    const drum = v.kick >= .45 && kick < .45, heavy = t.weight !== weight, near = nearer(strain)
    kick = v.kick
    weight = t.weight
    since += step
    if (tense) {
      // Every blow lands closer to the lens and sooner than the last. Then silence, and one more knock if the music still waits.
      if (strain >= came) {
        came = strain + mix(2, .8, smooth(strain / 16))
        if (came >= NEARER) came = strain + KNOCK
        const k = nearer(strain + 1), z = mix(-12, -1.1, k), x = (struck % 2 ? 1 : -1) * mix(2.6, .35, k)
        strike(x, z, mix(.7, 1.05, k) * v.force, beat, [.1 * x, Math.min(.5, z + mix(4.6, 1.7, k))], 1 - .85 * k)
      }
    } else if (!healing && (drum || heavy) && (since > 1.4 || (on && drum && since > .8)) && matter > (on ? .5 : .05)) {
      since = 0
      const [x, z, wide, deep] = spot.blows, a = 2.4 * struck + seed, force = v.force * (drum ? 1 : .55) * (on ? .8 : 1)
      strike(x + wide * Math.sin(a) * hash(struck + .3), z + deep * Math.cos(a), force, beat)
      if (on) {
        jolt = force
        const s = spot.slabs[struck % 3]
        if (s) spray(s.x - 1.2, s.z + .5, s.x + 1.2, s.z + .5, .1, .7 * force)
      }
    }
    if (v.hats >= .5 && hat < .5) {
      tick++
      shiver = 1
      if (!on && !healing && cracks.count < 1900) { // hairlines
        const h = (k: number) => hash(tick * 1.3 + k), x = mix(-1.5, 1.5, h(1)), z = mix(-3.2, -.7, h(2)), a = 6.283 * h(3), l = .25 + .6 * h(4)
        cracks.run([x, z], [x + l * Math.cos(a), z + l * Math.sin(a)], tick * 5 + 2, { born: sim, speed: l / .07, force: .2, gape: .0006, forks: 1, step: .1 })
      }
    }
    hat = v.hats
    shiver *= Math.exp(-dt * 8)
    jolt *= Math.exp(-d * 4)
    flare *= Math.exp(-dt * 4)
    low += (v.bass - low) * (1 - Math.exp(-dt * 1.4))
    swell += ((tense ? .01 : .012 + .045 * low) - swell) * (1 - Math.exp(-dt * 2))
    phase += d * 1.5

    const hit = 4 * blow, thud = blows[hit + 3] * Math.exp(-5.5 * blows[hit + 2]) * Math.sin(Math.min(17 * blows[hit + 2], 6.283)) // the lens lies on the same sheet
    const waves = [swell, phase] as const, ride = (x: number, z: number) => heave(blows, waves, x, z), sink = healing ? gone : after ? 99 : 0
    const slabs = spot.slabs.flatMap((s, i) => {
      if (sink > 4) return []
      const small = s.form >= RUBBLE, late = small ? 0 : s.wait ?? 0, up = late ? rise(matter - late * beat) : burst ? rise(matter + .5 - (s.wait ?? 0) * beat) : 1, over = s.fall ? topple(matter - s.fall[0] * beat) : 0
      if (up <= 0) return []
      if (late && was <= late * beat) {
        spray(s.x - 1.6, s.z + .5, s.x + 1.6, s.z + .5, .3, .9)
        steam(s.x, s.z + .6, 1.5, .9)
      }
      const lands = s.fall ? s.fall[0] * beat + LANDS : 1e9
      if (was < lands && matter >= lands) { // tons of ice on ice: a wave, and everything flies
        const l = 1.6 * (s.size ?? 1) * s.fall![1], x = s.x + l * Math.sin(s.yaw), z = s.z + l * Math.cos(s.yaw)
        fell++
        blow = (blow + 1) % 4
        blows.set([x, z, 0, .22], 4 * blow)
        spray(x - 1.8, z, x + 1.8, z, .08, 1.15)
        spray(x + 1.4, z + .7, x - 1.4, z + .7, .1, .9)
        steam(x, z + .5, 1.8, 1)
      }
      return [{ form: s.form, own: i + s.form * .3, pose: pose(s, up, over + (healing && !small ? .3 * (i % 2 ? 1 : -1) * smooth(sink / 3.6) : 0), (small ? 1.4 : 7.6) * (s.size ?? 1) * smooth(small ? sink / (1.4 + (s.wait ?? 0) * 3) : sink / 3.6) - ride(s.x, s.z), .022 * jolt * Math.sin(13 * matter + 2.1 * i)) }]
    })
    if (healing) frozen = true
    else if (frozen) { // the frost has gone over it: whole again
      frozen = false
      nets.delete('hero')
      if (setup === 'heal') cracks = net(2400)
    }
    const [[fx, fz, reach, power], second] = spot.fire, breath = (.86 + .28 * low) * (1 + .5 * flare) * (after ? mix(1, 1.25, smooth((gone - 3) / 4)) : 1), way = seed % 2 ? 1 : -1, pass = way * mix(-1, 1, t.u) * (1.5 * reach + 2.2)
    const fire = tense ? [mix(0, .1, near), mix(-9, -1.7, near), mix(2.9, 1.3, near), mix(1.5, 1.35, near), second[0], second[1], second[2], second[3] * (1 - .8 * near)] : [fx, fz, reach, power, ...second]
    fire[3] *= breath
    fire[7] *= breath
    return {
      cut: t.cut, burst: t.burst, on, tense, healing, still: t.still, time, setup, seed, sim, struck, fell, cracks, blows, spit, spitTo, feet, slabs, ride, thud, fire, swell: waves,
      quiet: tense && came - strain > 1 && strain > NEARER && blows[4 * blow + 2] > .7, u: tense ? near + .05 * Math.max(0, strain - NEARER) : t.u, // the lens never stops creeping
      orbit: t.orbit, ember: spot.ember, shiver, tick,
      body: tense ? [2.4 * Math.sin(.55 * strain), fire[1] - 1.4, .5 * Math.cos(.55 * strain), 1.8] : on && setup !== 'under' ? [0, 90, 0, 3] : [fx + pass, fz + .5 * reach * Math.sin(seed * 2.1 + 2 * t.u), .25 * Math.sin(seed), Math.min(3, 1.35 * reach)],
      // It comes fast over the water and crawls when it reaches the lens.
      frost: [-.6, -9.6, 10.4 * (1 - (1 - Math.min(1, Math.max(0, (gone - 2) / 4.4))) ** 1.8) + 14 * smooth((gone - 5.9) / 1.1), after && gone > 2 ? 1 - smooth((gone - FREEZE + .4) / 1.8) : 0],
    }
  }
}
export type Take = ReturnType<ReturnType<typeof score>>
