import { BAND_COUNT } from '../audio/energy'
import type { Sources } from '../bind'

const bands = Array.from({ length: BAND_COUNT }, (_, i) => 'band' + i)

// The modal displacement follows peaks above the current spectral floor.
// Hold sustained notes and let a new note pull the mesh before the old one dies.
export function goldNodesModes() {
  const levels = new Float32Array(BAND_COUNT)
  return (s: Readonly<Sources> | undefined, dt: number, silent: boolean) => {
    let floor = 0
    if (!silent && s) for (const key of bands) floor += (s[key] ?? 0) / BAND_COUNT
    const attack = 1 - Math.exp(-dt * 22), release = 1 - Math.exp(-dt * 6)
    for (let i = 0; i < levels.length; i++) {
      const peak = silent ? 0 : Math.min(1, Math.max(0, 3.5 * ((s?.[bands[i]] ?? 0) - floor)))
      levels[i] += (peak - levels[i]) * (peak > levels[i] ? attack : release)
    }
    return levels
  }
}
