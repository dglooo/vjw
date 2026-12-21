interface Pulse {
  now: number; dt: number; bpm: number; drop: number
  kick: number; bass: number; energy: number; hold: number; silent: boolean
}

// Latch a drop through the groove. Hold counts consecutive weak beats, never
// time since the trigger. Only the watchdog needs visual dt if audio stops.
export function musicTail() {
  let last = NaN, on = false, dropping = false, kicking = false
  let gap = 0, stopped = 0, quiet = 0, bassRef = 0, energyRef = 0, sample = 0
  return ({ now, dt, bpm, drop, kick, bass, energy, hold, silent }: Pulse) => {
    const elapsed = now - last
    last = now
    const skipped = elapsed < 0 || elapsed > .5
    const launch = !dropping && drop >= .5 && !skipped
    const attack = !kicking && kick > .42
    dropping = drop >= .5 || (dropping && drop > .15)
    kicking = kick > .42 || (kicking && kick > .22)
    if (skipped) on = false
    if (launch) {
      on = true
      gap = stopped = quiet = 0
      bassRef = sample = bass
      energyRef = energy
    }
    if (!on) return false
    const seconds = elapsed > 0 ? elapsed : 0
    stopped = seconds > 0 ? 0 : stopped + dt
    quiet = silent ? quiet + seconds : 0
    if (quiet > .72 || stopped > .35) {
      on = false
      return false
    }
    if (!seconds || launch) return true

    const decay = Math.exp(-seconds / 20)
    bassRef = Math.max(.42, bass, bassRef * decay)
    energyRef = Math.max(.36, energy, energyRef * decay)
    // A held kick or frozen level is not evidence. Accumulate small changes
    // between samples so the bass check is independent of the display rate.
    const moved = Math.abs(bass - sample) > .014
    if (moved) sample = bass
    const body = bass > .51 * bassRef && energy > .66 * energyRef
    const hit = attack && (bass > .43 * bassRef || energy > .77 * energyRef)
    const beats = seconds * Math.min(240, Math.max(60, bpm || 150)) / 60
    gap = !silent && (hit || (body && moved)) ? 0 : gap + beats
    if (gap >= hold) on = false
    return on
  }
}
