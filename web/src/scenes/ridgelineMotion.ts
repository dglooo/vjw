import type { MaskStats } from '../camera/smooth'
import type { FrameInput } from '../frame'
import type { Value } from '../fx/types'
import { djCrop } from './atletikaMotion'
import { firstLightBind, smooth } from './flight'

const { buoyancy, spray, swell } = firstLightBind
export const ridgeBind = {
  kick: swell, bass: buoyancy, hats: spray,
  sub: { ...buoyancy, source: 'sub', attack: .06, release: .24 },
}

// A little closer than the printed portraits. The same eased crop (including
// its fast upward guard) follows the head in the dark and during a discharge.
export function ridgeCrop() {
  const fit = djCrop()
  let last: MaskStats | undefined, at = 0
  return (stats: MaskStats, aspect: number, mirror: boolean, dt: number, generation: number, zoom: number, time: number) => {
    // Each accepted mask publishes a new stats object. Never project new
    // camera frames through a stale silhouette if the segmenter stalls.
    if (stats !== last) {
      at = time
      last = stats
    }
    return fit(stats, time - at < .4 ? aspect : 0, mirror, dt, generation, 1.145 * zoom)
  }
}

// The lightning and the portrait share one onset. No music clock, no retry
// after a refusal, and no late portrait if a camera comes online mid-strike.
export function ridgeStorm(random = Math.random) {
  let last = -Infinity, due = Infinity, start = -Infinity, span = 1
  let light = 0, seed = 0, count = 0, subject = -1
  return (budget: FrameInput['flashBudget'], v: Readonly<Record<string, Value>>, camera: number) => {
    const t = budget?.time ?? 0
    if (!budget || !(+v.lightning > 0) || !Number.isFinite(t)) {
      last = -Infinity
      light = 0
    } else {
      if (t < last || t - last > .5) {
        light = 0
        due = t + 3 + 3 * random()
      } else if (t >= due) {
        due = t + Math.max(4, +v.interval) * (2 + 2 * random()) / 3
        if (budget.admit()) {
          start = t
          span = +v.duration
          light = +v.lightning
          seed = random() * 8
          count = random() < .48 ? 2 : 1
          subject = camera
        }
      }
      last = t
      light = Math.min(light, +v.lightning)
    }
    if (subject !== camera) subject = -1
    const age = light ? t - start : 0
    const afterglow = light ? 1 - smooth((age / span - .47) / .53) : 0
    return {
      uReveal: subject < 0 ? 0 : afterglow * light,
      uBolt: light * (1 - smooth((age - .066) / .48)) / (1 + 4.2 * age * age),
      uChannels: afterglow ? count : 0, uSeed: seed,
    }
  }
}
