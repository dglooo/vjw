import { densityBind } from './density'
import { smooth } from './flight'

const { kick, sub, subBody, hats, snare, mid } = densityBind
export const facetsBind = { kick, sub, subBody, snare, mid, hats: { ...hats, release: .115 } }

// Camera-space centre and vector from one iris to the other. Ease the move
// to a tracked portrait, but never carry framing across camera changes.
export function facetCrop() {
  let source = -1
  const crop = [0, 0, 0, 0]
  return (generation: number, dt: number, manual: number[], eyes?: number[]) => {
    const target = eyes && eyes.every(Number.isFinite) && eyes[2] > .015 ? eyes : manual
    const blend = source === generation ? 1 - Math.exp(-dt * (target === eyes ? 16 : 4)) : 1
    source = generation
    for (let i = 0; i < 4; i++) crop[i] = crop[i] * (1 - blend) + target[i] * blend
    return crop
  }
}

// Launch each pressure front from the eye that was in focus on its kick.
// Leave the old fronts travelling when the focus crosses to the other eye.
export function facetsMotion() {
  const fronts = new Float32Array(4).fill(12), origins = new Float32Array(4)
  let next = 0, clock = 0, last = -1, pressure = 0, pulse = 0
  let side = 1, travel = 1, dwell = 0, drum = false, backbeat = false
  return (dt: number, speed: number, kick: number, snare: number, mid: number) => {
    const step = Math.min(.08, dt) * speed
    clock += step
    // A sparse passage with no snare can still move the focus on sustained mids.
    dwell += step * (.53 + .94 * mid)
    if (travel === 1 && ((snare > .42 && !backbeat && dwell > .92) || (mid > .1 && dwell > 2.08))) {
      side = -side
      travel = dwell = 0
    }
    backbeat = snare > .42 || (backbeat && snare > .18)
    travel = Math.min(1, travel + step * (1.01 + .64 * mid))
    const focus = side * (2 * smooth(travel) - 1)
    for (let i = 0; i < 4; i++) fronts[i] = Math.min(12, fronts[i] + step * 12.8)
    if (kick > .38 && !drum && clock - last >= .24) {
      origins[next] = 6 + 2.5 * focus
      fronts[next] = 0
      next = (next + 1) % 4
      last = clock
    }
    drum = kick > .38 || (drum && kick > .16)
    pulse = Math.max(kick, pulse * Math.exp(-8.2 * step))
    pressure += (pulse - pressure) * (1 - Math.exp(-23 * step))
    return { clock, pressure, focus, fronts, origins }
  }
}
