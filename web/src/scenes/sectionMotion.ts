// СРЕЗ · the pose of the slabs, without GL. Slab 0 is always the nearest one: the flight streams the
// growth index through the queue, so no slab ever has to travel back to the far end.
import type { Value } from '../fx/types'
import { alterTurn } from './alterEgoMotion'
import { firstLightBind, smooth } from './flight'
import { visibleReturn, type MusicFrame } from './musicTail'
import { tensionBind } from './tensionMotion'

export const SLABS = 24
export const THICK = .35
const MID = (SLABS - 1) / 2, SIXTH = Math.PI / 3
export const THIRD = 2 * SIXTH
const REST_GAP = .23, SEAM = .007, PITCH = .92, RADIUS = 2.55, TWIST = .21, STEP = Math.PI + TWIST
// Some slabs start a sixth out of step: the solid only comes together in the build-up.
const LOOSE = [0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0]
// The snare walks through the slabs that the camera sees best, never the same one twice in a row.
const SNARES = [2, 4, 1, 5, 3, 6]
// Headings of the flight in the corridor between the two strands: look right, look up, bank. The camera whips to
// the next one on a hit, about every two bars.
const AIMS = [[.9, .5, .3], [-1.9, .1, -.3], [1.5, -.8, .5], [-.6, 1.2, -.5], [2.3, .2, .1], [-1.6, -.7, .6]]

export const sectionBind = { ...tensionBind, build: firstLightBind.fold }

const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Hits at once, passes the target by a tenth, settles inside a third of a second. */
export const snap = (t: number) => t <= 0 ? 0 : 1 - Math.exp(-17 * t) * Math.cos(25 * t)

export function sectionMotion() {
  const reveal = alterTurn(), finish = visibleReturn()
  const place = new Float32Array(SLABS * 4) // centre x, y, z; turn about the axis
  const form = new Float32Array(SLABS * 4) // growth index, section of the solid −1…1, light, break of the pattern
  const lean = new Float32Array(SLABS * 4) // tilt x, tilt y, gap to the nearer slab, gap to the farther one
  const kicks = new Float32Array(4).fill(9), force = new Float32Array(4)
  const hats = new Float32Array(4).fill(9), hatSeeds = new Float32Array(4), hatForce = new Float32Array(4)
  // By growth index modulo SLABS: a slab keeps its own turn while it approaches the camera.
  const turned = Float32Array.from(LOOSE, x => x * SIXTH), struck = new Float32Array(SLABS).fill(9), way = new Float32Array(SLABS)
  const symmetry = new Float32Array(SLABS), depth = new Float32Array(SLABS), gaps = new Float32Array(SLABS + 1).fill(9)
  let last = NaN, audio = NaN, frozen = 0, armed = false, clock = 0, spin = 0, flight = 0
  let open = 0, peak = 1, falling = false, burst = 9, close = 0, press = 0, low = 0, growl = 0
  let kick = 0, snare = 0, hat = 0, kickSlot = 0, hatSlot = 0, step = 0, travel = 0, aim = 0, hits = 0, turns = 0, base = 0
  const heading = [...AIMS[0]]
  return (time: number, bpm: number, music: MusicFrame, v: Readonly<Record<string, Value>>) => {
    const elapsed = time - last, sound = music.now - audio
    last = time
    audio = music.now
    const reset = !!music.manualDrop?.reset || !(elapsed >= 0 && elapsed <= .5) || sound < 0 || sound > .5
    frozen = sound === 0 ? frozen + music.dt : 0
    const live = !reset && !music.silent && frozen < .06
    if (reset) {
      armed = falling = false
      kicks.fill(9); hats.fill(9); struck.fill(9); way.fill(0)
      for (let i = 0; i < SLABS; i++) turned[i] = LOOSE[i] * SIXTH
      flight = Math.floor(flight)
      close = press = low = growl = kick = snare = hat = 0
      burst = 9
    }
    if (+v.drop <= .15 || music.manualDrop?.action === 'start') armed = true
    const now = reveal(time, bpm, armed ? +v.drop : 0, +v.rate, +v.hold, 0, music, .34)
    const dt = reset ? 0 : Math.min(.1, elapsed) * +v.rate
    const follow = (x: number, y: number, up: number, down: number) => y + (x - y) * Math.exp(-dt * (y > x ? up : down))
    clock += dt

    // The burst owns its clock: full force on the first open frame, not the ease-in of the latch.
    if (now > open && (open === 0 || falling)) {
      if (open === 0) burst = 0
      falling = false
    } else if (now < open && !falling) {
      falling = true
      peak = open
    }
    burst += dt
    open = now
    const hold = falling ? Math.min(1, open / peak) : +(open > 0)
    // A build-up is a riser, or simply the low end leaving: on real D&B `build` often stays under .2 while the
    // section level sinks from about .6 to .4 (measured on Kanine and Andy C).
    const tense = Math.max(smooth((+v.build - .01) / .13), music.energy > 0 ? smooth((.55 - music.energy) / .16) : 0)
    close = follow(close, live ? tense * (1 - hold) : 0, 2.8, hold > 0 ? 30 : 1.9)
    const shut = close * (1 - hold)
    // The longer the solid stays shut, the closer the camera creeps, the hotter the seams and the harder it shakes.
    press = follow(press, shut > .8 ? 1 : 0, .24, hold > 0 ? 9 : 2)

    const power = +v.intensity
    const k = live ? +v.kick : 0, s = live ? +v.snare : 0, h = live ? +v.hats : 0
    const bass = live ? .4 * +v.bass + .36 * +v.subBody + .24 * +v.sub : 0
    low = follow(low, bass, 26, 4.2)
    growl = follow(growl, live ? +v.bass : 0, 14, 6)
    for (let i = 0; i < 4; i++) { kicks[i] += dt; hats[i] += dt }
    for (let i = 0; i < SLABS; i++) struck[i] += dt
    if (k > .42 && k - kick > .13) {
      kickSlot = (kickSlot + 1) % 4
      kicks[kickSlot] = 0
      force[kickSlot] = k * power
      hits++
    }
    if (h > .4 && h - hat > .16) {
      hatSlot = (hatSlot + 1) % 4
      hats[hatSlot] = 0
      hatSeeds[hatSlot] = (hatSeeds[hatSlot] + 4 + hatSlot) % 97
      hatForce[hatSlot] = h * power
    }
    if (s >= .5 && snare < .5) {
      // On the open stair only slabs 3…5 are both in full view and large.
      const seat = hold > 0 ? 3 + step * 2 % 3 : SNARES[step % SNARES.length], slot = (seat + Math.floor(flight)) % SLABS
      step++
      hits++
      turned[slot] += way[slot]
      way[slot] = step % 2 ? SIXTH : -SIXTH
      struck[slot] = 0
    }
    // Two bars of drum and bass are eight hits. A clap normally carries the turn, a bare kick pattern gets it later.
    if (hold > 0 && hits >= (s >= .5 && snare < .5 ? 8 : 11)) { aim++; hits = 0 }
    if (hold === 0) hits = 0
    kick = k; snare = s; hat = h
    for (let i = 0; i < 3; i++) heading[i] = follow(heading[i], AIMS[aim % AIMS.length][i], 6.5, 6.5)
    let thrust = 0, swell = 0
    for (let i = 0; i < 4; i++) {
      thrust += force[i] * Math.exp(-7.5 * kicks[i])
      swell += force[i] * Math.exp(-5 * kicks[i])
    }

    // Fly on the groove; ease back to a whole slab so the closed solid is complete again.
    // The flight takes a kick as a swell: a jerk moves every bright face at once, and that reads as a flash.
    const blast = Math.exp(-burst / .3)
    const speed = hold * (1.7 + 1.5 * low + 3.6 * swell + 9 * blast)
    flight += dt * speed
    travel += dt * (.12 + .5 * thrust + PITCH * speed)
    if (hold === 0) flight = mix(Math.floor(flight), flight, Math.exp(-7 * dt))
    if (hold === 0 && flight % 1 < .002) flight = Math.floor(flight)
    finish(music.manualDrop, flight % 1 > 0)
    spin += dt * hold * (.24 + .5 * growl + .7 * thrust + 4.2 * blast)
    const whole = Math.floor(flight), part = flight - whole
    // Every slab looks the same after a third of a turn, the camera after a whole one. Whole turns of the flight are
    // dropped while the pose does not show them, so neither has to unwind on the way back.
    const settled = hold === 0 || (!falling && burst > 1)
    if (settled && hold > 0) base = THIRD * Math.round(spin / THIRD)
    const shake = shut * shut * (.55 + .45 * low + 1.3 * thrust) * (.6 + 1.3 * press)

    // Gaps along the axis. The kick opens them one after another from the centre out.
    let z = 0
    for (let i = 0; i < SLABS - 1; i++) {
      const far = Math.abs(i + .5 - MID)
      let wave = 0
      for (let n = 0; n < 4; n++) {
        const t = kicks[n] - far / 62
        if (t > 0 && t < .8) wave += force[n] * Math.min(1, t / .018) * Math.exp(-8.5 * t)
      }
      const tremble = .5 + .5 * Math.sin(clock * (37 + 1.9 * (i % 7)) + 2.4 * i)
      const breath = .022 * Math.sin(.9 * clock + .7 * i)
      const quiet = mix(REST_GAP + breath + .03 * low, SEAM * (.6 + 2.2 * tremble * shake), shut)
      gaps[i + 1] = quiet + wave * mix(.2, .05, shut)
      z += THICK + gaps[i + 1]
      depth[i + 1] = z
    }

    for (let i = 0; i < SLABS; i++) {
      const slot = (i + whole) % SLABS, index = i + whole, q = i - part, k4 = i * 4
      // The blast starts in the middle of the stack and reaches the ends two frames later.
      const o = hold * snap(.7 * (burst + .02 - .0028 * Math.abs(q - MID)))
      const e = Math.max(0, Math.min(1, o))
      const phi = index * STEP + spin
      const twist = (q * .075 + .28 * Math.sin(.21 * clock)) * (1 - shut) + (spin - base) * (1 - e) * (1 - shut)
      const face = phi + .28
      if (settled) symmetry[slot] = THIRD * Math.round((face - twist) / THIRD)
      const own = turned[slot] + way[slot] * snap(struck[slot])
      const angle = mix(twist, face - symmetry[slot], e) + mix(own, THIRD * Math.round((turned[slot] + way[slot]) / THIRD), shut)
      let ring = 0
      for (let n = 0; n < 4; n++) {
        const t = kicks[n] - Math.abs(q - 5) / 40
        if (t > 0 && t < .8) ring += force[n] * Math.min(1, t / .02) * Math.exp(-8 * t)
      }
      // A sixth of a turn hardly changes the outline, so the struck slab also leaps out of its place: out of the
      // stack towards the lens side, or off its strand into the corridor.
      const jump = Math.exp(-6 * struck[slot]) * Math.min(1, struck[slot] / mix(.03, .08, e)) * power
      const r = (RADIUS + .7 * ring + .16 * low - .95 * jump) * Math.max(0, o)
      const side = 3.6 + .8 * Math.sin(index * 2.4), leap = jump * mix(.85, .05, shut) * (1 - e)
      const rest = depth[SLABS - 1] / 2 - depth[i] + part * (THICK + REST_GAP) * (1 - e)
      const out = 5.1 - q * PITCH + .5 * ring + .5 * jump
      place[k4] = r * Math.cos(phi) + leap * Math.cos(side) + .012 * shake * Math.sin(clock * 71 + i * 2.7)
      place[k4 + 1] = r * Math.sin(phi) + leap * Math.sin(side) + .012 * shake * Math.sin(clock * 83 + i * 1.9)
      place[k4 + 2] = mix(rest, out, o)
      place[k4 + 3] = angle + .009 * shake * Math.sin(clock * 64 + i * 4.1)
      const tumble = hold * Math.exp(-6 * burst) * Math.sin(19 * burst + i * 2.1)
      const strike = 1 - snap(.5 * struck[slot]) // the figure inside locks later than the slab
      form[k4] = index
      form[k4 + 1] = mix(1 - 2 * (q + .5) / SLABS, .62 * Math.sin(index * .47), e)
      form[k4 + 2] = mix(1, .0, shut * +(i === 0)) * (1 + mix(1.3, .4, e) * jump)
      form[k4 + 3] = struck[slot] < 1.2 ? strike * Math.sign(way[slot]) : 0
      // On the open stair every slab leans over the flight path like a blade and turns its face to the camera.
      const blade = e * (.24 + .07 * Math.sin(1.3 * clock + index)), bowl = e * (.30 + .34 * ring)
      lean[k4] = .5 * tumble - blade * Math.sin(phi) + bowl * Math.cos(phi)
      lean[k4 + 1] = .42 * tumble * Math.cos(i * 1.7) + blade * Math.cos(phi) + bowl * Math.sin(phi)
      lean[k4 + 2] = i ? mix(gaps[i], 2 * PITCH - THICK, e) : 9
      lean[k4 + 3] = i < SLABS - 1 ? mix(gaps[i + 1], 2 * PITCH - THICK, e) : 9
    }
    // Three standpoints: under the near corner, along the shut monolith, in the corridor of the open stair.
    const o = hold * Math.min(1.08, snap(.62 * (burst + .02)))
    const sway = clock * .31, pan = (a: number, b: number, c: number) => mix(mix(a, b, close), c, o)
    // The strands stand left and right of the corridor; right and up are its own axes, it winds with the stair.
    const psi = TWIST * (flight - 1.5) + spin + Math.PI / 2, rx = Math.sin(psi), ry = -Math.cos(psi)
    const right = heading[0] + .35 * Math.sin(sway * 1.9), up = heading[1] + .3 * Math.cos(sway * 1.3), high = .75
    // Level with the slabs four steps ahead, the ones that fill the frame.
    const bank = Math.PI / 2 - psi - TWIST * 4.5 + heading[2]
    if (settled) turns = 2 * Math.PI * Math.round(bank / (2 * Math.PI))
    const view = {
      eye: [pan(-3.05 + .3 * Math.sin(sway), -4.5 + 1.1 * press, high * -ry),
        pan(-1.75 + .16 * Math.sin(sway * 1.3), -2.55 + .7 * press, high * rx),
        pan(7.75 + .2 * Math.cos(sway * .8), 5.6 - .5 * close - .35 * press, 6.4)],
      look: [pan(-.62, -.22, right * rx - up * ry), pan(-.2, -.35, right * ry + up * rx), pan(3.6, .6, .6)],
      roll: pan(-.17 + .03 * Math.sin(sway * .7), .1 + .16 * press, bank - turns),
      fov: pan(53 + 2 * thrust, 52, 74 + 9 * thrust),
    }
    return { view, mate: o > .5 ? 2 : 1, uPlace: place, uForm: form, uLean: lean, uHats: hats, open: hold, burst, shut, press, low, thrust, growl,
      clock, spin, flight, travel, hatSeeds, hatForce, flash: +v.drop * hold }
  }
}
