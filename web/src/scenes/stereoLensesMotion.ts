import { alterEgoBind } from './alterEgoMotion'
import { firstLightBind, smooth } from './flight'
import { musicTail, visibleReturn, type MusicFrame } from './musicTail'

// Bindings consume the shared flash budget in order. A simultaneous snare
// should never take the last slot from the entrance.
const { drop, bass, hats, snare } = alterEgoBind
export const stereoBind = { drop, bass, kick: firstLightBind.swell, hats, snare }
const tempo = (bpm: number) => Math.max(60, Math.min(240, bpm || 150)) / 60

// One image per 30 Hz media interval. Two beats at 60 BPM fit even after wrap.
export const filmSize = [1024, 576] as const
export const frames = 61
interface Source { rawMediaTime: number; generation: number; visibility: number }

export function stereoDelay() {
  const at = new Float64Array(frames)
  let last = -Infinity, audio = -Infinity, gen = -1, visible = -1, beats = 0
  return (src: Source, now: number, bpm: number, delay: number, head: number) => {
    const t = src.rawMediaTime, dt = t - last
    const reset = src.generation !== gen || src.visibility !== visible ||
      dt < 0 || dt > .5 || now < audio || now - audio > .5
    if (reset) {
      at.fill(-Infinity)
      beats = 0
    } else beats += dt * tempo(bpm)
    const push = reset || Math.floor(t * 30 + 1e-5) !== Math.floor(last * 30 + 1e-5)
    if (push) {
      head = (head + 1) % frames
      at[head] = beats
    }
    gen = src.generation
    visible = src.visibility
    last = t
    audio = now
    // Clamp to the first valid image while the delay line fills.
    const target = beats - delay
    let tap = head
    for (let i = 0; i < frames; ++i) {
      if (Math.abs(at[i] - target) < Math.abs(at[tap] - target)) tap = i
    }
    return { push, tap }
  }
}

export function stereoMotion() {
  const tail = musicTail(), returning = visibleReturn()
  let phase = 0, advance = 0
  return (music: MusicFrame, dt: number, bpm: number, drop: number, hold: number, reveal: number, rate: number) => {
    const held = tail({ ...music, bpm, drop, hold })
    const step = tempo(bpm) * rate
    advance = Math.min(1, Math.max(0, advance + music.dt * step * (held ? 2.4 : -.5)))
    const open = Math.max(reveal, smooth(advance))
    returning(music.manualDrop, open > reveal)
    phase = open ? phase + dt * step : 0
    return { open, phase }
  }
}
