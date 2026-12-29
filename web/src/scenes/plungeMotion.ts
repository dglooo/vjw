import type { Value } from '../fx/types'
import { densityBind, type Density } from './density'
import { firstLightBind, smooth } from './flight'
import { musicTail, visibleReturn, type MusicFrame } from './musicTail'

export const plungeBind = { ...densityBind, drop: firstLightBind.soar }

export function plungeMotion() {
  const tail = musicTail(), returning = visibleReturn()
  let held = false, target = 0, position = 0, speed = 0, dive = 0
  let low = 0, kick = 0, snare = 0, surge = 0, wave = 2, crack = 0, hats = 0, flow = 0
  return (music: MusicFrame, sound: Density, dt: number, bpm: number, v: Readonly<Record<string, Value>>) => {
    const on = tail({ ...music, bpm, drop: +v.drop, hold: +v.hold })
    if (sound.reset || music.manualDrop?.reset) {
      held = false
      target = position = speed = dive = 0
      low = kick = snare = surge = crack = hats = flow = 0
      wave = 2
    }

    const t = Math.min(dt, .1) * +v.rate
    const drive = (x: number) => Math.min(1, x * +v.intensity)
    const hit = drive(sound.kick), snap = drive(sound.snare)
    const strike = snap > .28 && snap - snare > .13
    const accent = (hit > .43 && hit - kick > .18) || (strike && snap > .54)
    kick = hit
    snare = snap
    if (strike) crack = snap
    wave = strike ? 0 : Math.min(2, wave + t * 3)
    low += (drive(sound.sub) - low) * (1 - Math.exp(-t * 9))
    surge += (kick - surge) * (1 - Math.exp(-t * (kick > surge ? 34 : 8)))
    hats += (drive(sound.hats) - hats) * (1 - Math.exp(-t * 21))
    const voices = drive(sound.density), growl = drive(sound.reese), mid = drive(sound.mid)
    // Strand speeds in the shader are multiples of 1/32.
    flow = (flow + t * (.061 * low + .076 * mid + .084 * growl + .29 * hats + .085 * voices)) % 32

    // Each accent adds one chamber. Carry forward the actual velocity, never
    // queue up crossings to play back after the music has stopped.
    if (on && (!held || (accent && target - position < .58))) target++
    held = on
    const omega = 10 / +v.inertia
    const damping = Math.exp(-omega * t)
    const gap = target - position, drift = speed - omega * gap
    position = target + (drift * t - gap) * damping
    speed = (speed - omega * drift * t) * damping
    if (target - position < .0005) {
      position = target
      speed = 0
    }
    // Release settles at the next identical lip, with no reverse camera move.
    dive = Math.max(0, Math.min(1, dive + (held ? 2.8 : -1.85) * t / +v.inertia))
    returning(music.manualDrop, !held && (dive > 0 || position < target))
    return {
      position, uDive: smooth(dive), uSpeed: speed, uFlow: flow,
      uPush: +v.travel * surge, uBass: +v.travel * low, uHats: hats, uWave: [wave, crack],
      uVoices: voices, uGrowl: growl,
    }
  }
}
