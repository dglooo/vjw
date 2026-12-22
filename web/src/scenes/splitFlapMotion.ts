import type { Value } from '../fx/types'
import { smooth } from './flight'
import { musicTail, type MusicFrame } from './musicTail'
import { stereoBind } from './stereoLensesMotion'

const { drop, bass, kick, hats } = stereoBind
export const splitFlapBind = { drop, bass, kick, hats }

// Turns in half revolutions. The three yellow cards linger at the angle
// of the selected study before the second row sets the whole rack rolling.
function entrance(i: number, t: number) {
  const peek = i === 10 ? .438 : i === 11 ? .36 : i === 12 ? .412 : 0
  const tip = peek * smooth((t - .105 * (i - 10)) / .77)
  const delay = i < 8 ? .28 + .092 * (7 - i) : .147 * Math.abs(i - 10)
  return tip + (1 - peek) * smooth((t - 1 - delay) / .98)
}

function roll(i: number, phase: number, intensity: number) {
  const t = phase % 16
  if (t < 4) return entrance(i, Math.min(1, t / 1.16) + Math.max(0, t - 1.48) / 1.24)
  const column = i < 8 ? i / 7 : (i - 8) / 4
  if (t < 10) return 1 + smooth((t - 6 - (i < 8 ? 0 : .67) - 1.67 * column) / 1.38)
  // A smaller travelling throw follows the full turn, with alternate sweeps.
  const x = phase % 32 < 16 ? column : 1 - column
  const at = t - 10.54 - x * 3.4 - (i < 8 ? .5 : 0)
  const stroke = Math.min(.43, intensity * (i < 8 ? .23 : .358))
  return stroke * smooth(at / .62) * (1 - smooth((at - .69) / .66))
}

export function splitFlapMotion() {
  const tail = musicTail()
  const angles = new Float32Array(13)
  let armed = false, phase = 0, level = 0, last = NaN
  let tap = 0, age = 1, previous = 0, stroke = 0
  return (music: MusicFrame, dt: number, bpm: number, v: Readonly<Record<string, Value>>, live: number) => {
    const drop = +v.drop, manual = +v.reveal, intensity = +v.intensity
    // Ignore an already high binding when a scene enters during a drop.
    if (drop < .15) armed = true
    const held = tail({ ...music, bpm, hold: +v.hold, drop: armed ? drop : 0 })
    const tempo = Math.min(240, Math.max(60, bpm || 150)) / 60
    const step = Math.min(4.2, tempo * +v.rate)
    if (held) phase += dt * step
    level = Math.max(0, Math.min(1, level + music.dt * (held ? step * 2.5 : -Math.max(.75, step / 2.35))))
    if (!level) phase = 0
    const open = smooth(level)

    const playing = !music.silent && music.now > last && music.now - last < .5
    last = music.now
    const hit = playing ? Math.max(+v.hats, +v.kick * .86) : 0
    age += music.dt
    if (age > .34 && hit > .28 && hit - previous > .08) {
      tap = (tap + 5) % 13
      age = 0
      stroke = hit
    }
    previous = hit
    const click = age < .24 ? stroke * intensity * .115 * Math.sin(age * 13) * Math.exp(-age * 5) : 0
    let visible = 0
    for (let i = 0; i < 13; ++i) {
      const turn = roll(i, phase, intensity)
      const seat = open + (.42 - .07*i) * open * (1-open)
      const pose = turn <= 1 ? seat * turn : 2 - seat * (2 - turn)
      const a = manual ? entrance(i, manual <= .5 ? 2*manual : 4*manual-1) : pose + (i === tap ? click * (1 - open) : 0)
      angles[i] = Math.PI * a
      visible += Math.min(a, 2 - a)
    }
    return { uOpen: manual || open, uPhase: phase, uAngles: angles, uFocus: smooth((visible - 1.25) / 4.2), uLive: live }
  }
}
