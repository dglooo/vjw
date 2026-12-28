import type { Density } from '../scenes/density'

// Nine tracks, one byte per die. The tape moves past the punch, never replays a loop.
export function punchRoll() {
  const slots = new Uint8Array(256 * 9), blanks = new Float32Array(256 * 4)
  let travel = 0, time = 0, next = 0
  let kick = 0, snare = 0, hats = 0

  function cut(track: number, offset: number, count: number, size: number) {
    for (let i = 0; i < count; i++) {
      const cell = Math.floor(travel) + offset + i
      const address = track * 256 + (cell & 255)
      // A second blow on the same hole has no metal left to eject.
      if (slots[address]) continue
      slots[address] = Math.round(size * 255)
      const j = 4 * (next++ & 255)
      blanks[j] = cell + .5 - travel
      blanks[j + 1] = track + .5
      blanks[j + 2] = time
      blanks[j + 3] = size
    }
  }

  function update(m: Density, dt: number, strength: number) {
    if (m.reset) {
      slots.fill(0)
      blanks.fill(0)
      travel = time = next = kick = snare = hats = 0
    }
    const drive = Math.min(1, strength * m.density)
    const advance = dt * (12 + 18 * drive + strength * (9 * m.kick + 6 * m.mid))
    // Erase at the hidden return, halfway round the circular buffer.
    for (let i = Math.floor(travel) + 1; i <= travel + advance; i++) {
      for (let row = 0; row < 9; row++) slots[row * 256 + ((i + 128) & 255)] = 0
    }
    travel = (travel + advance) % 256
    time += dt
    if (strength > 0 && m.kick > .32 && m.kick - kick > .14) {
      const width = 3 + Math.round(5 * Math.min(1, strength * m.kick) + 4 * drive)
      cut(4, -Math.floor(width / 2), width, 1)
      cut(3, 5, Math.round(drive * 5), .65)
      cut(6, 34, Math.round(width * .5), .84)
    }
    if (strength > 0 && m.snare > .32 && m.snare - snare > .14) {
      const pairs = 1 + Math.round(2 * drive)
      for (let i = 0; i < pairs; i++) {
        cut(2, i * 5 - 7, 2, .85)
        cut(6, i * 5 - 5, 2, .66)
        cut(1, i * 5 + 32, 2, .72)
      }
    }
    if (strength > 0 && m.hats > .23 && m.hats - hats > .11) {
      const run = 2 + Math.round(3 * drive)
      cut(5, 1, run, .39)
      cut(7, 9, run - 1, .32)
      cut(0, 28, run, .36)
    }
    kick = m.kick
    snare = m.snare
    hats = m.hats
    return { travel, time }
  }
  return { slots, blanks, update }
}
