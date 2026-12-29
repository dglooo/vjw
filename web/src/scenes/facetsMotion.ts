import { densityBind } from './density'

const { kick, sub, subBody, hats } = densityBind
export const facetsBind = { kick, sub, subBody, hats: { ...hats, release: .115 } }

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
