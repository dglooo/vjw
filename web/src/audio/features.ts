// Hit sources (design C1): kick, snare and hats, each an envelope that jumps to 1 on a hit and decays by 1/e every τ.
// Sustained sources (plan S2.4, Variant B): sub, reese, wobble and wobbleDepth from the worklet's `feat` frames, worked
// out per hop in at(), so they don't depend on the frame rate. Each is a ratio to a running average: level independent.
// Body levels subBody, reeseBody (dsp_formula_review_2026-11-17 P1): the same held level against a 60 s mean, through
// knee(): .5 = the track's mean, so a drop's body holds above its breakdown where sub and reese (4 s) have decayed to 0.
// Custom bands u:<id> (plan S2.5): the band's e2 × gain, zeroed in the kick-gate gaps, one-poled at hop rate with the
// user's attack/release. The level, not a ratio to an average: the band filter's own response is the value.
// Pure, main thread: app.ts drains the worklet's hits (the T1 rule) into hit(), its `feat` batches into push(), then
// calls at(heard time) and fill()s `src` every frame.
import type { Sources } from '../bind'
import type { Drum, Hit } from './drums'
import type { WorkletMsg } from './onset.worklet'
import type { Preset } from './presets'
import type { AudioSettings } from './settings'

const TAU: Record<Drum, number> = { kick: 0.12, snare: 0.12, hats: 0.06 } // knobs: decay per drum, s (C1 defaults)
const DRUMS = Object.keys(TAU) as Drum[]
const FEAT_HOPS = 2 // hops per `feat` batch: analysis.ts's FEAT_HOPS
const AVG = 4 // knob: s, the running average the sustained sources are read against (energy.ts's long average ≈ 4.2 s)
const DEPTH = 1 // knob: s, wobbleDepth's EMA (C1)
// knob: s the three levels hold after a kick trips the reese band's gate. The kick body sweeps into 30–60 Hz over
// ≈40 ms, too slowly to trip the sub band's own gate (S2.1), and rings there and in the reese band's skirt to ≈200 ms.
// arrange.ts widens its drop window by it: a bass that returns on a kick reads this late.
export const HOLD = 0.2
const BODY = 60 // knob: s, the running mean subBody and reeseBody read against: a section, not a bar (P1)
const SUSTAINED = ['sub', 'reese', 'wobble', 'wobbleDepth', 'subBody', 'reeseBody'] as const

/** A ratio to a mean → 0..1: r / 2 up to the mean (.5), then a soft knee toward 1 with the same slope there, so the
 *  2–3× of a drop's first seconds reads .82–.93, not a flat 1 (P1; the sim's ÷ 2.5 saturated 25–95 % of them).
 *  arrange.ts's energy maps through it too. Ceiling: ≥ .98 past 4.2×, a track's first drop over its intro's mean. */
export const knee = (r: number) => (r <= 1 ? r / 2 : 1 - 0.5 * Math.exp(1 - r))

/** The preset's sens for `id` (missing = 1). The user's gain is bind.ts gain(), on every source after the fill. */
const sens = (p: Preset, id: string) => p.sens[id] ?? 1

/** x ÷ its running average. The average is the mean of every frame since the sound started, until an EMA with rate
 *  `k` is the slower: an EMA from 0 would read ≥ 2× for the first 0.7 AVG of every track. Digital silence (exactly 0,
 *  a paused file, a paused input: frame()'s `quiet`) restarts it. */
function relative() {
  let avg = 0
  let n = 0
  return (x: number, k: number) => {
    if (x > 0) avg += (x - avg) * Math.max(1 / ++n, k)
    else n = 0
    return avg > 0 ? x / avg : 0
  }
}

/** Worklet batches can straddle a change of input. Keep only hops from the new input. */
export function freshOdf(batch: Extract<WorkletMsg, { kind: 'odf' }>, epoch: number) {
  let skip = 0
  while (skip < batch.values.length && batch.t0 + skip * batch.hop <= epoch) skip++
  if (!skip) return batch
  if (skip < batch.values.length)
    return { values: batch.values.subarray(skip), t0: batch.t0 + skip * batch.hop, hop: batch.hop }
}

export function createFeatures(epoch = -Infinity) {
  // s since each drum's last hit. ponytail: counted in frame dt from the drain, not audioNow − t, so a file's hit reads
  // up to a frame young (bind.ts's onset age is within a frame of it); at()'s clock can supply it if that ever shows.
  const age: Record<Drum, number> = { kick: Infinity, snare: Infinity, hats: Infinity }
  const queue: Extract<WorkletMsg, { kind: 'feat' }>[] = []
  let hop = 0 // the head batch's next hop
  let until = -Infinity // worklet time: the levels hold until then
  let gated = false // the reese band's gate on the last hop
  let g = 0 // the wobble band's level
  const rel = { sub: relative(), reese: relative(), wobble: relative(), subBody: relative(), reeseBody: relative() }
  const uE2: number[] = [] // per band slot (3 + i): the latest gated e2, the kick latch (held ≠ e2) zeroing it
  const uY = new Map<string, number>() // per band id: the one-pole level
  let uIds: string[] = [] // the u:* ids the last fill wrote, so a removed band reads 0, not a stale value
  const v: Record<(typeof SUSTAINED)[number], number> = { sub: 0, reese: 0, wobble: 0, wobbleDepth: 0, subBody: 0, reeseBody: 0 } // before sens
  /** For the classifier and the arrangement: sub and reese are the kick-gated band levels (linear, not normalised);
   *  wobbleDepth is the source before sens and the 0..1 cap. */
  const raw = { sub: 0, reese: 0, wobbleDepth: 0 }

  /** One hop's frame, `x[i…]` = [e2, held] per band; bands 0–2 are sub, reese and wobble (each config sends them first).
   *  `quiet`: the input is paused (app.ts: ≥ 1 s at or under −60 dBFS RMS, a line-in's noise floor), so the three read
   *  0 as digital silence does, and their averages restart on the next sound (dsp_linein_2026-11-16 fix 2). */
  function frame(x: Float32Array, i: number, t: number, dt: number, quiet: boolean) {
    const k = 1 - Math.exp(-dt / AVG)
    // The cross-band kick trigger: the reese band's own gate (bands.ts holds `held` ≠ e2) catches every kick, the
    // FFT detector's misses too, on this frame's clock. ponytail: a bass note that starts on a kick shows HOLD late.
    const trip = x[i + 2] !== x[i + 3]
    if (trip && !gated) until = t + HOLD
    gated = trip
    if (t >= until) [raw.sub, raw.reese, g] = [x[i + 1], x[i + 3], x[i + 5]]
    // The rise above the running average, as wobble: a steady bed reads 0, twice its average 1 (design ruling 2026-11-05)
    v.sub = Math.max(0, rel.sub(quiet ? 0 : raw.sub, k) - 1)
    v.reese = Math.max(0, rel.reese(quiet ? 0 : raw.reese, k) - 1)
    const kb = 1 - Math.exp(-dt / BODY) // P1: the 60 s mean (relative()'s plain mean until then)
    v.subBody = knee(rel.subBody(quiet ? 0 : raw.sub, kb))
    v.reeseBody = knee(rel.reeseBody(quiet ? 0 : raw.reese, kb))
    const r = rel.wobble(quiet ? 0 : g, k)
    const d = r > 0 ? r - 1 : 0 // (g − ḡ)/ḡ of the gated wobble band; silence reads 0, not −1
    v.wobble = Math.max(0, d)
    raw.wobbleDepth += (Math.abs(d) - raw.wobbleDepth) * (1 - Math.exp(-dt / DEPTH))
    v.wobbleDepth = raw.wobbleDepth
    // Custom bands: the gated e2 (the kick latch, held ≠ e2, reads 0 in the gap). Slot 3 + j is the j-th custom band.
    for (let j = 0; j + 3 < x.length / (2 * FEAT_HOPS); j++) {
      const k = i + 2 * (3 + j)
      uE2[j] = x[k] === x[k + 1] ? x[k] : 0
    }
  }

  return {
    raw: raw as Readonly<typeof raw>,
    /** A drained hit restarts its drum's envelope. `strength` is unused: the band detectors cap it on every hit. */
    hit(h: Hit) {
      age[h.drum] = 0
    },
    /** Queues a worklet `feat` batch; at() reads it. */
    push(m: Extract<WorkletMsg, { kind: 'feat' }>) {
      queue.push(m)
    },
    /** Works through every queued hop up to `t`: the heard time for a file (audioNow), Infinity (the newest) for line-in.
     *  `quiet`: the input is paused (frame()). */
    at(t: number, quiet = false) {
      for (let m = queue[0]; m; m = queue[0]) {
        for (; hop < FEAT_HOPS; hop++) {
          const th = m.t0 + hop * m.hop
          if (th <= epoch) continue
          if (th > t) return
          frame(m.values, (hop * m.values.length) / FEAT_HOPS, th, m.hop, quiet)
        }
        queue.shift()
        hop = 0
      }
    },
    /** kick, snare, hats = e^(−age/τ); sub, reese, wobble, wobbleDepth, subBody, reeseBody as at() left them; reeseLevel = raw.reese.
     *  Each × the preset's sens (missing = 1), at most 1. The drums read before `dt` is added, so the frame
     *  a hit is drained on reads its peak and an `event` input (≥ 0.5, live.ts) fires on it. */
    fill(out: Sources, dt: number, s: AudioSettings, p: Preset) {
      for (const d of DRUMS) {
        out[d] = Math.min(1, sens(p, d) * Math.exp(-age[d] / TAU[d]))
        age[d] += dt
      }
      for (const id of SUSTAINED) out[id] = Math.min(1, sens(p, id) * v[id])
      // reeseLevel (W4 Serpent presence): raw.reese itself, the kick-gated reese-band amplitude (linear, ≈ .15–.30 on a
      // mastered DnB drop), not a ratio: a steady bass reads its level where `reese` reads 0. Ceiling: snare bodies and
      // rolls in the band pass (the gate catches kicks only).
      out.reeseLevel = Math.min(1, sens(p, 'reeseLevel') * raw.reese)
      // u:* — e2 × gain through a dt one-pole (bind.ts's evaluate() shape: attack up, release down, 0 = instant).
      // A renamed band keeps its id; a removed one drops from the settings and reads 0 here.
      for (const id of uIds)
        if (!s.custom.some((b) => b.id === id)) {
          out[id] = 0 // a removed band reads 0 (evaluate() would hold the stale value, as the key stays in out)
          uY.delete(id)
        }
      uIds = s.custom.map((b) => b.id)
      s.custom.forEach((b, j) => {
        const y = (uE2[j] ?? 0) * b.gain
        const l = uY.get(b.id) ?? 0
        const tau = y > l ? b.attack : b.release
        const n = l + (y - l) * (tau > 0 ? 1 - Math.exp(-dt / tau) : 1)
        uY.set(b.id, n)
        out[b.id] = Math.min(1, sens(p, b.id) * n)
      })
    },
  }
}
