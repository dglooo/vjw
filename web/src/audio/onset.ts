// (b) onsets, design S2: half-wave-rectified spectral flux of log-compressed magnitudes + causal peak-pick
// (post_max = 0, no look-ahead). Pure: the onset worklet runs it per hop, Vitest runs it on synthetic spectra.

export interface Onset { t: number; strength: number } // t = AudioContext time from currentFrame, s

export interface DetectorOpts {
  threshold: number // onset when odf > mean · threshold + floor
  meanWindow: number // hops in the adaptive mean
  minGap: number // s between onsets
  // knob: absolute ODF floor (log units summed over the bins fed in), so silence and a bare noise floor never fire.
  // 1 is calibrated for all 257 bins (plan_pilot S2.1); band detectors (drums.ts) tune their own.
  floor: number
}
const DEFAULTS: DetectorOpts = { threshold: 1.5, meanWindow: 16, minGap: 0.05, floor: 1 } // knobs
// knob: log1p(mag · COMPRESS) on raw fft.js magnitudes (full-scale sine ≈ 128): bins above ~1e-3 are in the
// log regime (level-independent flux), a line-in's ~1e-4 noise floor stays linear, i.e. near 0.
const COMPRESS = 1000
const PEAK_HOPS = 3 // odf must be ≥ each of the previous 3 hops
const MAX_STRENGTH = 4

export function createDetector(opts?: Partial<DetectorOpts>) {
  const o = { ...DEFAULTS, ...opts }
  const { meanWindow, minGap } = o
  let { threshold, floor } = o
  const hist = new Float64Array(meanWindow) // ODF ring, oldest at `pos`
  let pos = 0
  let prev: Float64Array | null = null // last hop's log-compressed magnitudes
  let odf = 0
  let lastOnset = -Infinity
  let candidate = -Infinity

  return {
    /** The latest ODF value, for the (c) batch. */
    get odf() {
      return odf
    },
    /** The ODF floor, settable in place (drums.ts's per-preset floors): the flux history, mean and minGap stay. */
    get floor() {
      return floor
    },
    set floor(v: number) {
      floor = v
    },
    /** The threshold, settable in place as the floor (drums.ts's per-preset snare threshold). */
    get threshold() {
      return threshold
    },
    set threshold(v: number) {
      threshold = v
    },
    /** A peak admitted only by a reduced cutoff starts its gap once it clears the kick veto. */
    confirm() {
      lastOnset = candidate
    },
    /** `ok` false vetoes the hop (drums.ts: the snare's tilt): its ODF is 0, so it arms no minGap, wins no peak window
     *  and doesn't lift the mean, and the last hop that passed stays the reference (a snare right after a vetoed saw
     *  edge reads its flux against the hop before the edge). */
    detect(mag: Float32Array, t: number, ok = true, scale = 1): Onset | null {
      prev ??= new Float64Array(mag.length)
      odf = 0
      if (ok)
        for (let k = 0; k < mag.length; k++) {
          const v = Math.log1p(mag[k] * COMPRESS)
          if (v > prev[k]) odf += v - prev[k]
          prev[k] = v
        }
      let sum = 0
      for (const v of hist) sum += v
      const mean = sum / meanWindow
      let peak = true
      for (let i = 1; i <= PEAK_HOPS; i++) peak &&= odf >= hist[(pos - i + meanWindow) % meanWindow]
      hist[pos] = odf
      pos = (pos + 1) % meanWindow
      const cutoff = mean * threshold + floor
      if (!peak || odf <= cutoff * scale || t - lastOnset < minGap) return null
      candidate = t
      if (odf > cutoff) lastOnset = t
      return { t, strength: Math.min(MAX_STRENGTH, odf / mean) } // odf > floor, so mean = 0 gives the cap, never NaN
    },
  }
}
