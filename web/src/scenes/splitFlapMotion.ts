import type { Value } from '../fx/types'
import { smooth } from './flight'
import { musicTail, type MusicFrame } from './musicTail'
import { stereoBind } from './stereoLensesMotion'

const { drop, bass, kick, hats } = stereoBind
export const splitFlapBind = { drop, bass, kick, hats }

// Half-turn units. Both stops come from the selected half-open views.
const tip = [.438, .36, .412], peak = [.65, .473, .434]
const wink = (t: number) => smooth(t / .61) * (1 - smooth((t - 1.07) / .72))

function peek(slot: number, t: number, manual: number, lift: number) {
  if (t < 4) {
    const enter = manual ? 2*manual : t / 1.16
    const first = tip[slot] * smooth((enter - .105*slot) / .77)
    const close = manual ? 0 : smooth((t - 2.44 - .16*slot) / .99)
    return (first + (peak[slot] - tip[slot]) * lift) * (1 - close)
  }
  // Staggered single eyes, a longer pair, then a short answering pair.
  if (slot === 1) return 0
  if (t < 8) return .47 * wink(t - 4 - slot)
  if (t < 12) return .46 * smooth((t - 8 - .35*slot) / .8) * (1 - smooth((t - 10.36 - .23*slot) / .86))
  if (t < 14) return slot === 0 ? .52 * wink(t - 12) : 0
  return .45 * wink(t - 14 - .095*(2-slot))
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
      tap = (tap + 5) % 8
      age = 0
      stroke = hit
    }
    previous = hit
    const click = age < .24 ? stroke * intensity * .115 * Math.sin(age * 13) * Math.exp(-age * 5) : 0
    // Reposition the gaze only between gestures, with the cards seated.
    const t = manual ? 0 : phase % 16
    const mirror = !manual && phase % 32 >= 16
    const start = t < 4 || t >= 12 ? 2 : t < 8 ? 1 : 0
    const first = mirror ? 2-start : start
    const lift = manual ? smooth(2*manual-1) : smooth((t-1.48)/.5) * (1 - smooth((t-2.6)/.91))
    const gain = manual ? 1 : intensity * open
    angles.fill(0)
    if (!manual) angles[tap] = Math.PI * click * (1-open)
    for (let slot = 0; slot < 3; ++slot) {
      const index = 8 + first + (mirror ? 2-slot : slot)
      angles[index] = Math.PI * Math.min(.65, gain * peek(slot, t, manual, lift))
    }
    return { uOpen: manual || open, uPhase: phase, uAngles: angles, uCenter: .306 + .194*first,
      uFocus: t < 4 ? .051*lift : 0, uLive: live }
  }
}
