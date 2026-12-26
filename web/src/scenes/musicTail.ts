import type { Sources } from '../bind'
import type { FrameInput, ManualDrop } from '../frame'

export const weakHold = { name: 'hold', label: 'weak beats to close', type: 'float' as const, min: 1, max: 16, default: 3 }

export interface MusicFrame {
  now: number; dt: number; kick: number; bass: number; energy: number; silent: boolean
  manualDrop?: ManualDrop
}

interface Pulse extends MusicFrame { bpm: number; drop: number; hold: number }

// A slider or an idle animation may move the same pose. Only continue a
// gesture reported by the latch, until this local return reaches rest.
export function visibleReturn() {
  let pending = false
  return (hand: ManualDrop | undefined, visible: boolean) => {
    pending = !!hand && !hand.reset && (!!hand.busy || (pending && visible))
    if (pending && hand) hand.busy = true
  }
}

// Read the analyser independently of the scene's saved knob mappings. Only
// the caller's bound drop can start the motion, never these level sources.
export function frameMusic(f: FrameInput, s?: Readonly<Sources>, manualDrop = f.manualDrop): MusicFrame {
  const { level, att } = f.energy
  return {
    now: Number.isFinite(f.audioNow) ? f.audioNow : f.layerTime ?? f.time,
    dt: f.maskDt ?? f.dt, kick: s?.kick ?? 0,
    bass: s?.bass ?? att.bass / 2, energy: s?.energy ?? 0,
    silent: level.bass + level.mid + level.treb === 0,
    manualDrop,
  }
}

// Latch a drop through the groove. Hold counts consecutive weak beats, never
// time since the trigger. Only the watchdog needs visual dt if audio stops.
export function musicTail() {
  let last = NaN, on = false, manual = false, dropping = false, kicking = false
  let gap = 0, stopped = 0, quiet = 0, bassRef = 0, energyRef = 0, sample = 0
  return ({ now, dt, bpm, drop, kick, bass, energy, hold, silent, manualDrop }: Pulse) => {
    const elapsed = now - last
    last = now
    const skipped = manualDrop?.reset || elapsed < 0 || elapsed > .5
    const restart = !on && manualDrop?.action === 'start'
    const launch = (!dropping || restart) && drop >= .5 && !skipped
    const attack = !kicking && kick > .42
    dropping = drop >= .5 || (dropping && drop > .15)
    kicking = kick > .42 || (kicking && kick > .22)
    if (manualDrop) manualDrop.reversible = true
    if (skipped) {
      manual = on = false
      return false
    }
    if (manual && manualDrop?.owned && manualDrop.action === 'release') {
      manual = on = dropping = false
      return false
    }
    if (launch) {
      if (restart) manual = true
      on = true
      gap = stopped = quiet = 0
      bassRef = sample = bass
      energyRef = energy
    }
    if (!on) return false
    if (manual) {
      if (manualDrop) manualDrop.active = manualDrop.busy = true
      return true
    }
    const seconds = elapsed > 0 ? elapsed : 0
    stopped = seconds > 0 ? 0 : stopped + dt
    quiet = silent ? quiet + seconds : 0
    if (quiet > .72 || stopped > .35) {
      on = false
      return false
    }
    if (!seconds || launch) {
      if (manualDrop) manualDrop.busy = true
      return true
    }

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
    if (manualDrop && on) manualDrop.busy = true
    return on
  }
}
