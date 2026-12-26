import { AREA_MAX, type MaskStats } from '../camera/smooth'
import { smooth } from './flight'
import { musicTail, visibleReturn, type MusicFrame } from './musicTail'

// Original study coordinates, y down. The centre opens first.
// [x, y, lip radius, bead radius, rest tip, full-flow tip].
const outlets = [
  [836, 611, 6, 6.8, 652, 822],
  [267, 128, 1.4, 3.9, 249, 556],
  [365, 311, 8, 7.8, 556, 901],
  [376, 311, 4, 4.2, 448, 689],
  [398, 232, 1.7, 2.3, 335, 550],
  [440, 230, 2, 2.9, 282, 437],
  [483, 266, 3.1, 3.7, 369, 605],
  [509, 283, 5.6, 6.5, 469, 797],
  [537, 226, 1.5, 2.6, 290, 490],
  [793, 596, 2.2, 2.6, 614, 716],
  [893, 592, 2.9, 3.2, 627, 750],
  [1136, 240, 3.4, 4.2, 323, 647],
  [1194, 300, 5.2, 5.7, 414, 815],
  [1220, 238, 1.4, 2.9, 342, 543],
  [1267, 335, 14, 8.7, 559, 897],
  [1361, 174, 3.4, 5.4, 376, 691],
  [1398, 130, 1.6, 3.2, 206, 397],
]
export const lips = new Float32Array(outlets.flatMap(row => row.slice(0, 4)))

// Cache the release position. A detached bead keeps its trajectory even if
// the whole curtain starts to retract in mid-flight.
export function gravityMotion() {
  const tail = musicTail(), returning = visibleReturn()
  const drops = new Float32Array(lips.length)
  const origin = outlets.map(row => row[4])
  let act = 0, time = 0
  return (music: MusicFrame, dt: number, bpm: number, drop: number, hold: number,
    reveal: number, rate: number, bass: number) => {
    const held = tail({ ...music, bpm, drop, hold })
    const goal = held ? 1 : reveal
    act += Math.max(-music.dt * .96, Math.min(goal - act, music.dt * (held ? 1.25 : .88)))
    returning(music.manualDrop, act > reveal)
    const open = smooth(act / .37), flow = smooth((act - .37) / .63)
    const elapsed = dt * rate * (.87 + .32 * bass)
    time += elapsed
    for (let i = 0; i < outlets.length; i++) {
      const [, y, , radius, rest, full] = outlets[i]
      const period = 2.45 + (i * .87) % 2.3
      const cycle = (time / period + i * .618034) % 1
      const phase = (cycle - .68) * period
      const age = phase < 0 ? period + phase : phase
      const growth = smooth(cycle / .68) - smooth((cycle - .68) / .32)
      const amount = i === 0 ? open : flow
      const extension = rest + (full - rest) * amount
      if (age < elapsed) origin[i] = extension
      const k = i * 4
      drops[k] = y + (extension - y) * (.68 + .32 * growth)
      drops[k + 1] = origin[i] + 72 * age + 846 * age * age
      drops[k + 2] = radius * (.78 + .22 * amount)
      drops[k + 3] = cycle
    }
    return { time, open, flow, drops }
  }
}

// Place the crown at the same height as the cast. Use the actual subject's
// width to keep a distant performer legible. The signed aspect includes mirror.
export function gravityCamera() {
  let scale = 0, x = 0, top = 0, mix = 0
  return (s: MaskStats, aspect: number, amount: number, dt: number) => {
    const [x0, y0, x1, y1] = s.box
    const height = y1 - y0, width = (x1 - x0) * Math.abs(aspect)
    if (!amount || !aspect || s.area < .01 || s.area > AREA_MAX || height < .16 || !width) {
      scale = mix = 0
      return null
    }
    const goal = Math.max(680 / height, Math.min(1950 / height, 1080 / width))
    const k = scale ? 1 - Math.exp(-dt * 7) : 1
    scale += (goal - scale) * k
    x += (s.cx - x) * k
    top += (y0 - top) * k
    mix += Math.min(amount - mix, dt * 2)
    return {
      fit: [-1 / (aspect * scale), -1 / scale, x, top],
      span: Math.min(1.17, width * scale / 1190), mix,
    }
  }
}
