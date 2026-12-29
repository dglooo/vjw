import type { Value } from '../fx/types'
import { densityBind, type Density } from './density'
import { firstLightBind, smooth } from './flight'
import { musicTail, visibleReturn, type MusicFrame } from './musicTail'

export const torsionBind = { ...densityBind, drop: firstLightBind.soar }

const rest = .65
export function torsionMotion() {
  const tail = musicTail(), returning = visibleReturn()
  let held = false, age = 2, turn = rest, start = rest, direction = 1, grip = 0
  let bass = 0, peak = 0, drum = 0, strength = 0, wave = 2, snap = 0, snare = 0
  return (music: MusicFrame, sound: Density, dt: number, bpm: number, v: Readonly<Record<string, Value>>) => {
    const on = tail({ ...music, bpm, drop: +v.drop, hold: +v.hold })
    if (sound.reset || music.manualDrop?.reset) {
      held = false
      turn = start = rest
      age = wave = 2
      grip = bass = peak = drum = strength = snap = snare = 0
    }

    const t = Math.min(.1, dt) * +v.rate
    const drive = (x: number) => Math.min(1, x * +v.intensity)
    const low = drive(sound.sub), kick = drive(sound.kick), crack = drive(sound.snare)
    const hit = kick > .28 && kick - drum > .13
    const accent = hit || (crack > .44 && crack - snare > .18)
    drum = kick
    snare = crack
    wave = hit ? 0 : Math.min(2, wave + t * 4)
    if (hit) strength = kick
    bass += (low - bass) * (1 - Math.exp(-t * (low > bass ? 14 : 6)))
    peak += (drum - peak) * (1 - Math.exp(-t * (drum > peak ? 40 : 8)))
    snap += (snare - snap) * (1 - Math.exp(-t * (snare > snap ? 38 : 10)))

    // Take over from the displayed angle. A completed twist parks until
    // another real accent, independently of who owns the drop.
    const beats = t * Math.min(240, Math.max(60, bpm || 150)) / 60
    age += beats
    if (on !== held || (on && age >= 2.7 && accent)) {
      start = turn
      direction = start < 0 ? 1 : -1
      age = 0
      held = on
    }
    const force = .53 * bass + .25 * peak
    const normal = rest + +v.travel * force
    if (held) {
      grip = Math.min(1, grip + beats / .42)
      const reverse = direction * (rest + +v.travel * (2.84 + .69 * force))
      turn = start * (1 - smooth(age / .4)) + reverse * smooth((age - .72) / .96)
    } else {
      grip = Math.max(0, grip - beats / 1.55)
      turn = start + (normal - start) * smooth(age / 1.55)
    }
    returning(music.manualDrop, !held && age < 1.55)
    return {
      uTurn: turn, uGrip: smooth(grip), uWave: [wave, strength], uSnap: snap, uHats: drive(sound.hats),
      uReese: drive(sound.reese), uMid: drive(sound.mid), uVoices: drive(sound.density),
    }
  }
}
