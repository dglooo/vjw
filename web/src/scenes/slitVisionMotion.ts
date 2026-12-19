import { smooth } from './flight'

export function slitVisionMotion() {
  let time = 0, beat = 0, shift = 0, target = 0, dropAge = 10
  let drum = false, dropHigh = false
  return (dt: number, bpm: number, cut: number, reply: number, build: number, drop: number, bass: number) => {
    dt = Math.min(.08, Math.max(0, dt))
    time += dt
    beat = (beat + dt * (bpm ? Math.min(200, Math.max(90, bpm)) / 60 : 1.35)) % 64
    const accent = cut >= .5 || reply >= .5
    if (accent && !drum) target += reply >= .5 ? -1.54 : 1.07
    drum = accent
    shift += (target - shift) * (1 - Math.exp(-13 * dt))
    if (drop > .25 && !dropHigh && dropAge > 3) dropAge = 0
    dropHigh = drop > .25
    dropAge += dt
    // The drop opens every band together. Drum accents scroll only the circuits.
    const open = smooth(dropAge / .4) * (1 - smooth((dropAge - 1.35) / .8))
    const at = beat % 32
    const window = (start: number, end: number, ramp = 2) =>
      smooth((at - start) / ramp) * smooth((end - at) / ramp)
    const tracks = window(21, 29) * (1 - open)
    const wire = window(18, 23) * (1 - open)
    const print = Math.max(open, window(2, 11, 3), window(14, 20))
    const macro = window(9, 20, 3) * (beat < 32 ? 1 : -1)
    const sweep = .62 * Math.sin(time * 1.06) + .38 * Math.sin(shift)
    return { time, open, tracks, wire, print, macro, sweep, build, breath: .025 * bass }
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
