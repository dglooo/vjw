import type { AdtofEvent } from './adtofEvents'
import type { Drum, Hit } from './drums'
import { DRUMS, drumEnvelope } from './features'
import type { Preset } from './presets'

type Table = readonly AdtofEvent[] | null
type Clock = { media: number; context: number; audioNow: number; rate: number; dt: number }
type Source = 'native' | 'model'
type Observer = (drum: Drum, source: Source, time: number, decision: 'accepted' | 'suppressed' | 'collision') => void

function after(table: Table, t: number) {
  if (!table) return 0
  let lo = 0, hi = table.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (table[mid].frame / 100 <= t) lo = mid + 1
    else hi = mid
  }
  return lo
}

const voice = () => ({ model: false, time: -Infinity, age: 0, fired: false })

export function createAdtofFusion(observe?: Observer) {
  const voices = { kick: voice(), snare: voice(), hats: voice() }
  const out: Partial<Record<Drum, number>> = {}
  let epoch = Infinity
  let lastMedia = 0
  let cursor = -Infinity
  let table: Table = null
  let next = 0

  function reset() {
    epoch = Infinity
    table = null
    for (const d of DRUMS) {
      voices[d].model = false
      voices[d].time = -Infinity
      delete out[d]
    }
  }

  /** Call on each playing epoch. Only a fresh start or replay passes null for position to include zero. */
  function start(context: number, position: number | null, ready: Table) {
    reset()
    epoch = context
    lastMedia = position ?? 0
    cursor = position ?? -Infinity
    table = ready
    next = after(table, cursor)
  }

  function hit(drum: Drum, source: Source, time: number) {
    const v = voices[drum]
    const model = source === 'model'
    if (model !== v.model && Math.abs(time - v.time) <= 0.040 + 1e-9) {
      observe?.(drum, source, time, 'suppressed')
    } else if (v.fired) {
      observe?.(drum, source, time, 'collision')
    } else {
      v.fired = true
      v.model = model
      v.time = time
      v.age = 0
      if (!model) delete out[drum]
      observe?.(drum, source, time, 'accepted')
    }
  }

  /** Borrowed overrides for this frame only. Pass the drained hits and dt from before heat scaling. */
  function frame(ready: Table, clock: Clock, hits: readonly Hit[], preset: Preset) {
    if (epoch === Infinity) return out
    const { media, context, audioNow, rate, dt } = clock
    const t = media - (context - audioNow) * rate
    if (dt > 0.1 || Math.abs(media - lastMedia) > 0.1 * rate + 1e-9 || (table && table !== ready)) {
      start(context, t, ready) // gap or changed job: discard the backlog and all old pairs
    }
    lastMedia = media
    cursor = Math.max(cursor, t)
    if (table !== ready) {
      table = ready
      next = after(table, cursor) // late coverage: keep pairs seeded during preparation
    }

    for (const d of DRUMS) voices[d].fired = false
    for (const h of hits) {
      if (h.t >= epoch) hit(h.drum, 'native', t - (audioNow - h.t) * rate)
    }
    if (table) {
      while (next < table.length && table[next].frame / 100 <= cursor) {
        const e = table[next++]
        hit(e.drum, 'model', e.frame / 100)
      }
    }
    for (const d of DRUMS) {
      const v = voices[d]
      if (v.model) {
        out[d] = drumEnvelope(preset, d, v.age)
        v.age += dt
      }
    }
    return out
  }

  return { start, reset, frame }
}
