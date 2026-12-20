// Frozen four-bin calibration in agents/audio-dsp/audio_mixes_trial.md §1.
// Each slot stores 100 ms. Compare bin means so a slow frame doesn't skew a bar.
export function createLiveReturn() {
  const low = new Float64Array(80), body = new Float64Array(80), high = new Float64Array(80)
  const count = new Uint16Array(80), occupied = new Uint8Array(80)
  let music = 0, bin = -1, last = -Infinity, accepted = -Infinity, other = -Infinity, armed = -Infinity
  let refLow: number, refBody: number, refHigh: number
  let early: number, late: number, postBody: number, postHigh: number, a: number, b: number

  function reset() {
    occupied.fill(0); count.fill(0); low.fill(0); body.fill(0); high.fill(0)
    music = 0; bin = -1
    last = accepted = other = armed = -Infinity
  }

  function update(t: number, kick: boolean, otherHit: boolean, fftLow: number,
    rms: number, treble: number, nativeFire: boolean): boolean {
    if (t <= last || t - last > .11) reset()
    if (rms > .001 && Number.isFinite(last)) music += t - last
    last = t
    const k = Math.floor(10 * t + 1e-6), p = k % 80
    if (k !== bin) {
      bin = k
      occupied[p] = count[p] = low[p] = body[p] = high[p] = 0
    }
    count[p]++; low[p] += fftLow; body[p] += rms; high[p] += treble
    if (kick || otherHit) occupied[p] = 1
    if (otherHit) other = t
    if (nativeFire) {
      armed = -Infinity
      if (t - accepted >= 2) {
        accepted = t
        return true
      }
    }
    if (t - accepted < 12 || rms < .001) {
      armed = -Infinity
      return false
    }

    // Skip this bin and the preceding bin. Freeze the depleted 2.5 s against the prior 5 s.
    if (kick && t - other <= .1 + 1e-6 && armed === -Infinity) {
      let attacks = 0, pre = 0, old = 0, m = 0, h = 0
      for (let i = 2; i < 77; i++) {
        const j = (p + 80 - i) % 80
        if (!count[j]) return false
        if (i < 27) {
          attacks += occupied[j]
          pre += low[j] / count[j]; m += body[j] / count[j]; h += high[j] / count[j]
        } else old += low[j] / count[j]
      }
      refLow = pre / 25; refBody = m / 25; refHigh = h / 25
      if (attacks <= 4 && music >= 20 && refBody > .005 && refLow < .75 * old / 50 && refLow < .18 * refBody) {
        armed = t
        early = late = postBody = postHigh = a = b = 0
      }
    }

    if (armed === -Infinity) return false
    if (t - armed > .25) {
      armed = -Infinity
      return false
    }
    if (t - armed < .1 - 1e-6) { early += fftLow; a++ }
    else { late += fftLow; b++ }
    postBody += rms; postHigh += treble
    if (t - armed < .19 - 1e-6) return false
    armed = -Infinity
    const m = postBody / (a + b), h = postHigh / (a + b), lift = m / refBody
    if (early / a > 1.6 * refLow && late / b > 1.6 * refLow && (early + late) > postBody * .29 &&
      late / b > .65 * early / a &&
      lift > .95 && (lift > 1.25 && h > 1.1 * refHigh || lift > 1.6 && refLow > .08 * refBody || h > 1.4 * refHigh)) {
      accepted = t
      return true
    }
    return false
  }
  return { reset, update }
}
