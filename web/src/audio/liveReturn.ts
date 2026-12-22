import type { ArrangeOut } from './arrange'

export type DropMode = boolean | 'fx' | 'manual'
interface LiveDrop { event: 'native' | 'return' | null; permit: boolean; level: number }

// Four-bin calibration in agents/audio-dsp/audio_mixes_trial.md §1. FX uses audio_live_drop_v2.md §2.
// Each slot stores 100 ms. Compare bin means so a slow frame doesn't skew a bar.
export function createLiveReturn(mode: true | 'fx' = true) {
  const fx = mode === 'fx'
  const low = new Float64Array(80), body = new Float64Array(80), high = new Float64Array(80)
  const count = new Uint16Array(80), occupied = new Uint8Array(80)
  let music = 0, bin = -1, last = -Infinity, accepted = -Infinity, other = -Infinity, armed = -Infinity
  let refLow: number, refBody: number, refHigh: number
  let early: number, late: number, postBody: number, postHigh: number, a: number, b: number
  let strict = false, restarted = false, tail = false, tailLow = 0, tailBody = 0, samples = 0

  function reset() {
    occupied.fill(0); count.fill(0); low.fill(0); body.fill(0); high.fill(0)
    music = 0; bin = -1
    last = accepted = other = armed = -Infinity
  }

  function update(t: number, kick: boolean, otherHit: boolean, fftLow: number,
    rms: number, treble: number, nativeFire: boolean): boolean {
    if (fx && t === last) return false
    if (fx ? t < last || t > last + .25 : t <= last || t - last > .11) reset()
    if (fx && t > last + .11) armed = other = -Infinity
    else if (rms > .001 && Number.isFinite(last)) music += t - last
    last = t
    const k = Math.floor(10 * t + 1e-6), p = k % 80
    if (k !== bin) {
      if (fx && bin >= 0) {
        for (let i = bin + 1; i < k; i++) count[i % 80] = 0
      }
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
      let attacks = 0, pre = 0, old = 0, m = 0, h = 0, recent = 0, prior = 0
      for (let i = 2; i < 77; i++) {
        const j = (p + 80 - i) % 80
        if (!count[j]) continue
        if (i < 27) {
          recent++
          attacks += occupied[j]
          pre += low[j] / count[j]; m += body[j] / count[j]; h += high[j] / count[j]
        } else {
          prior++
          old += low[j] / count[j]
        }
      }
      if (recent < 23 || prior < 48) return false
      strict = attacks > 4 || music < 20 || recent < 25 || prior < 50
      if (strict && (!fx || attacks > 7 || music < 8)) return false
      refLow = pre / recent; refBody = m / recent; refHigh = h / recent
      if (refBody > .005 && refLow < .75 * old / prior && refLow < .18 * refBody) {
        restarted = tail = false
        armed = t
        early = late = postBody = postHigh = a = b = 0
      }
    }

    if (armed === -Infinity) return false
    // A stronger paired kick may replace a weak pickup once, keeping the frozen reference.
    if (fx && !strict && !restarted && kick && t > armed && t <= armed + .11 && t - other <= .1 + 1e-6 &&
      early <= 1.6 * a * refLow && fftLow > 2 * refLow && rms > 1.25 * refBody) {
      armed = t
      restarted = true
      early = late = postBody = postHigh = a = b = 0
    }
    if (tail) {
      tailLow += fftLow; tailBody += rms; samples++
      if (t - armed < .29 - 1e-6) return false
      const ok = t <= armed + .35 && samples >= 2 &&
        tailLow / samples > Math.max(4 * refLow, .65 * early / a) &&
        tailLow > .35 * tailBody && tailBody / samples > 1.25 * refBody
      armed = -Infinity
      if (ok) accepted = t
      return ok
    }
    if (t - armed > .25) {
      armed = -Infinity
      return false
    }
    if (t - armed < .1 - 1e-6) { early += fftLow; a++ }
    else { late += fftLow; b++ }
    postBody += rms; postHigh += treble
    if (t - armed < .19 - 1e-6) return false
    const m = postBody / (a + b), h = postHigh / (a + b), lift = m / refBody
    const strong = !strict || (Math.min(early / a, late / b) > 4 * refLow && early + late > .34 * postBody && h > .9 * refHigh)
    if (strong && early / a > 1.6 * refLow && late / b > 1.6 * refLow && (early + late) > postBody * .29 &&
      late / b > .65 * early / a &&
      lift > .95 && (lift > 1.25 && h > 1.1 * refHigh || lift > 1.6 && refLow > .08 * refBody || h > 1.4 * refHigh)) {
      accepted = t
      armed = -Infinity
      return true
    }
    // Only a restarted candidate can wait for a second bass pulse after the normal decision.
    if (restarted && early / a > 4 * refLow && lift > 1.25 && early + late > .29 * postBody) {
      tail = true
      tailLow = tailBody = samples = 0
    } else armed = -Infinity
    return false
  }
  return { reset, update, get time() { return last } }
}

// One owner across scene, preset and Set changes. The frame spends the permit,
// including when no eligible layer draws. Only legacy Return can add a Set advance.
export function createLiveRoute(mode: true | 'fx' = true) {
  const detector = createLiveReturn(mode)
  const frame: LiveDrop = { event: null, permit: false, level: 0 }
  let accent = -Infinity, lastPermit = -Infinity, above = true

  function reset() {
    detector.reset()
    accent = lastPermit = -Infinity
    above = true // enabling on a held native envelope must not replay its attack
  }

  function update(t: number, kick: boolean, otherHit: boolean, fftLow: number, rms: number,
    high: number, nativeFire: boolean, drop: number) {
    if (mode === 'fx') {
      if (t === detector.time) {
        frame.event = null
        frame.permit = false
        return frame
      }
      if (t < detector.time || t > detector.time + .25) reset()
    }
    const edge = detector.update(t, kick, otherHit, fftLow, rms, high, nativeFire)
    frame.event = edge ? nativeFire ? 'native' : 'return' : null
    if (frame.event === 'return') accent = t
    frame.level = Math.max(drop, .56 * Math.exp(accent - t))
    const visual = !above && frame.level > .25 && !nativeFire
    above = frame.level > .25
    frame.permit = (edge || visual) && t - lastPermit >= 2
    if (frame.permit) lastPermit = t
    return frame
  }
  return { mode, reset, update }
}

// Keep the measurement intact for history and the grid. A hand gesture is local to the incoming scene.
export function createDropOutput() {
  const out = {
    clearFlash: false, muteBang: false, fired: false, eligibleFire: false, confirmed: null as number | null,
    level: 0, permit: undefined as boolean | undefined,
  }
  let held = 0
  return (mode: DropMode, off: boolean, a: Pick<ArrangeOut, 'fired' | 'confirmed' | 'drop'>, live?: LiveDrop) => {
    const manual = mode === 'manual'
    out.clearFlash = manual
    out.fired = !manual && a.fired !== null
    // Only a fresh native fire can own a delayed cut or donor bang after Manual.
    if (manual || out.fired) out.muteBang = manual
    out.confirmed = out.muteBang ? null : a.confirmed
    out.eligibleFire = !off && (mode === true ? !!live?.event : out.fired)
    // Both native and visual-only envelopes decay. Avoid reintroducing even a weak tail before gain.
    const suppress = manual || (held > 0 && a.drop <= held && !out.fired && !live?.event)
    held = suppress ? a.drop : 0
    out.level = suppress ? 0 : live?.level ?? a.drop
    out.permit = suppress ? false : mode === false ? undefined : !!live?.permit
    return out
  }
}
