import type { ManualDrop } from '../frame'
import { smooth } from './flight'

export function slitVisionMotion() {
  let time = 0, beat = 0, shift = 0, target = 0, dropAge = 10, maskAge = 10, busy = 10
  let drum = false, dropHigh = false, holding = false, closing = false
  let open = 0, rush = 0, shutter = 0, fromOpen = 0, fromRush = 0, fromShutter = 0
  return (dt: number, bpm: number, cut: number, reply: number, build: number, drop: number, bass: number, layerTime = 0, passage = 0, maskDt = dt, duration = 1, hand?: ManualDrop, enabled = true) => {
    dt = Math.min(.08, Math.max(0, dt))
    time += dt
    beat = (beat + dt * (bpm ? Math.min(200, Math.max(90, bpm)) / 60 : 1.35)) % 64
    const accent = cut >= .5 || reply >= .5
    if (accent && !drum) target += reply >= .5 ? -1.54 : 1.07
    drum = accent
    shift += (target - shift) * (1 - Math.exp(-13 * dt))
    const reset = !enabled || hand?.reset
    if (reset) {
      holding = closing = false
      maskAge = dropAge = busy = 10
    }
    const stop = holding && !!hand?.owned && hand.action === 'release'
    const restart = hand?.action === 'start'
    const trigger = !reset && !holding && drop > .25 && (restart || (!dropHigh && busy > 3))
    if (trigger || stop) {
      const carry = stop || restart
      fromOpen = carry ? open : 0
      fromRush = carry ? rush : 0
      fromShutter = carry ? shutter : 0
      holding = trigger && restart
      closing = stop
      maskAge = dropAge = 0
      if (trigger) busy = 0
    }
    dropHigh = drop > .25
    dropAge += dt
    const entryDt = Math.min(.08, Math.max(0, maskDt))
    busy += entryDt
    maskAge += entryDt / duration
    // The drop opens every band together. Drum accents scroll only the circuits.
    const band = (from: number, age: number) => closing ? from * (1 - smooth(age / .8))
      : (from + (1 - from) * smooth(age / .4)) * (holding ? 1 : 1 - smooth((age - 1.35) / .8))
    open = band(fromOpen, dropAge)
    shutter = band(fromShutter, maskAge)
    const at = beat % 32
    const window = (start: number, end: number, ramp = 2) =>
      smooth((at - start) / ramp) * smooth((end - at) / ramp)
    const tracks = window(21, 29) * (1 - open)
    const wire = window(18, 23) * (1 - open)
    const print = Math.max(open, window(2, 11, 3), window(14, 20))
    const macro = window(9, 20, 3) * (beat < 32 ? 1 : -1)
    const sweep = .62 * Math.sin(time * 1.06) + .38 * Math.sin(shift)
    // GHOST CIRCUIT's TIME: the grille reaches its crown at 7.8 s every 12 s.
    // Cross the clock wrap on the macro, then hand back to the fresh glyphs.
    const elapsed = Math.max(0, layerTime - 7.4)
    const age = elapsed % 12
    const eyes = smooth(age / 1.7) * smooth((6.2 - age) / 1.55)
    rush = closing ? fromRush * (1 - smooth(dropAge / 1.2))
      : (fromRush + (1 - fromRush) * smooth(dropAge / .48)) * (holding ? 1 : smooth((3.3 - dropAge) / 1.2))
    if (hand && enabled) {
      hand.reversible = true
      if (holding) hand.active = true
      if (trigger || holding || open || shutter || (passage && rush)) hand.busy = true
    }
    const reveal = Math.max(eyes, rush)
    const tone = Math.max(smooth((age - 1.9) / 1.45) * smooth(7.2 - age), rush, open)
    const side = Math.floor(elapsed / 12) % 2 ? -1 : 1
    const close = side * smooth((age - 3.2) / 1.3) * smooth((6.3 - age) / 1.4)
    return {
      shutter,
      time, open, reveal, tracks: tracks * (1 - passage), wire: wire * (1 - passage),
      print: print + (tone - print) * passage, macro: macro + (close - macro) * passage,
      sweep, build, breath: .025 * bass,
    }
  }
}

// Frame distances in source heights. Stop the auto zoom when there are too few
// source texels across an eye. Fit the entire footprint, even at a frame edge.
export function eyeCrop(x: number, y: number, span: number, stage: number, aspect: number, height: number, zoom: number, macro: number) {
  const wide = Math.abs(aspect)
  const minHeight = (118 - 25 * Math.abs(macro)) / Math.max(360, height)
  // At eye level (.455H) the two apertures centre on ±.30H. Leave each
  // selected iris in its aperture as the whole print moves in for a close-up.
  const offset = Math.min(.30, stage * .32)
  const pair = .5 * span / offset
  const scale = Math.min(1, 1 / wide, Math.max(minHeight, pair * (1 - .57 * Math.abs(macro))) / zoom)
  const fit = (p: number, r: number) => Math.max(r, Math.min(1 - r, p))
  return [fit(x - macro * offset * scale * aspect / stage, wide * scale / 2), fit(y + .045 * scale, scale / 2), scale * aspect, scale]
}
