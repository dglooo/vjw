// A real Director entry owns the incoming branch. Only the previous entry may
// keep its last node values on the other side of a crossfade.
import type { Drum, Hit } from './audio/drums'
import { lastPoint, targets, type Point, type Target } from './automation'
import type { Sources } from './bind'
import type { FrameInput } from './frame'
import { span, type Fragment } from './composition'
import type { Director, Shot } from './director'
import { rev } from './edit'
import type { Treatment } from './program'
import type { Cue } from './setlist'

export interface ProgramClip extends Pick<FrameInput, 'portraitLook' | 'portraitPitch' | 'phaserDepth'> {
  entry: Treatment
  fragment: Fragment
  ordinal: number
  local: number
}

interface Signal { point: Point & { speed?: number }; level: number; value: number; available: boolean }
interface Active extends ProgramClip {
  seconds: number
  held: boolean
  signals: Partial<Record<Target, Signal>>
  available: boolean
}

// Delivery uses heard time, but the new input starts on the worklet clock.
export function programDrums() {
  let epoch = Infinity
  const fresh = new Set<Drum>()
  return {
    reset(now: number) {
      epoch = now
      fresh.clear()
    },
    hit({ drum, t }: Pick<Hit, 'drum' | 't'>) {
      if (t >= epoch) fresh.add(drum)
    },
    level(drum: Drum, src: Sources) {
      const value = src[drum]
      return fresh.has(drum) && Number.isFinite(value) ? Math.max(0, Math.min(value, 1)) : 0
    },
  }
}

export function programFrame() {
  let active: Active | undefined, outgoing: ProgramClip | undefined
  let origin = 0, phase = 0
  let delta: number | undefined
  const drums = programDrums()
  let lastSwitch = -1, revision = -1
  return {
    drums,
    clear() { active = outgoing = undefined },
    get active() { return active },
    get outgoing() { return outgoing },
    invalidate() { revision = -1 },
    sample(src: Sources, available: boolean, mute: readonly string[], wallDt: number) {
      if (!active) return
      active.available = available
      const { signals } = active
      if (!active.fragment.maps) return
      for (const target of targets) {
        const signal = signals[target]
        if (!signal) continue
        const { source, amount } = signal.point
        const audio = source !== 'fixed' && source !== 'off'
        signal.available = !audio || (available && !mute.includes(source) && Number.isFinite(src[source]))
        signal.level = !signal.available || source === 'off' ? 0 : source === 'fixed' ? 1 : drums.level(source, src)
        signal.value = amount * signal.level
      }
      const eye = signals.eyeOrbit
      if (eye) {
        const { source, speed, amount } = eye.point
        const moving = source !== 'off' && !!amount
        const radius = moving ? .15 * amount + .85 * eye.value : 0
        const dt = Math.min(.1, Math.max(0, delta ?? wallDt))
        if (moving) phase = (phase + dt * speed! * (.12 + .88 * eye.level)) % 1
        active.portraitLook = radius * Math.cos(2 * Math.PI * phase)
        active.portraitPitch = .92 * radius * Math.sin(2 * Math.PI * phase)
      }
      active.phaserDepth = signals.phaserDepth?.value
      return signals.scanlines?.value ?? signals.vignette?.value
    },
    step(shot: Shot, cue: ReturnType<Director['cue']>, switches: number,
      entry: Treatment | null, previous: Treatment | null, cues: readonly Cue[] | null) {
      if (lastSwitch !== switches) {
        outgoing = active?.entry === previous ? active : undefined
        lastSwitch = switches
        revision = -1
      }
      if (outgoing) {
        if (!shot.to || shot.from !== outgoing.entry.cue.scene || !cue || cue.suspended ||
          (revision !== rev() && (!cues?.includes(outgoing.entry.cue) || !outgoing.entry.check()))) outgoing = undefined
        revision = rev()
      }
      if (!entry || !cue?.of.composition || cue.suspended || cue.of !== entry.cue ||
        entry.switches !== switches || cue.of.scene !== (shot.to ?? shot.from)) return active = undefined
      const { ordinal, local, total } = span(cue.of.composition, cue.at)
      const entering = active?.entry !== entry || active.ordinal !== ordinal
      if (!active || entering) {
        origin = cue.seconds
        phase = 0
        active = { entry, fragment: cue.of.composition.fragments[ordinal], ordinal, local,
          seconds: 0, held: false, signals: {}, available: false }
      }
      active.local = local
      active.held = cue.at >= total
      // Hold keeps the last winners, including none. An unseen final fragment starts at zero.
      delta = undefined
      if (entering || !active.held || cue.trackBpm) {
        const seconds = cue.trackBpm ? local * 240 / cue.trackBpm : cue.seconds - origin
        delta = seconds - active.seconds
        active.seconds = seconds
        const { maps } = active.fragment
        if (maps) for (const target of targets) {
          const point = lastPoint(maps[target], active.held && !cue.trackBpm ? 0 : local, seconds)
          if (!point && active.signals[target]) {
            delete active.signals[target]
            if (target === 'eyeOrbit') active.portraitLook = active.portraitPitch = undefined
          } else if (point && active.signals[target]?.point !== point) {
            active.signals[target] = { point, level: 0, value: 0, available: false }
          }
        }
      }
      return active
    },
  }
}

// A fire during Photo cannot leave a hidden white pulse on Take, Stop or Return.
export function postEpoch(previous: number, now: number, fired: boolean, photo: boolean) {
  return photo ? -Infinity : fired ? now : previous
}
