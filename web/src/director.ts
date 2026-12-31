// The autopilot (design S3), pure: while the (c) phase is confident it switches on bar lines, otherwise on time.
// `now` is seconds. `update` returns the same Shot object every frame. An armed set (setlist.ts) plays its cues in
// place of the playlist, each for its own bars; ←/→ step through them, a timeline click jumps on the next bar line.
// The playlist's shot length is the user's (Autopilot, the top bar's ⟳ chip), as is the preset autopilot's (its presets).
import { SILENT_RMS } from './audio/arrange'
import type { Sync } from './audio/sync'
import type { SceneId } from './doc'
import type { Rotation } from './library'
import { recipeKey, validBars, type Cue } from './setlist'

/** The playlist's shot length (user 2026-11-21: «очень быстро щёлкается … два раза по 64 такта»): `bars` on the grid
 *  (while unsure, timed at cueBpm), `seconds` on the clock (while confident, on the next bar line), `off`: no timed
 *  switch (←/→, a cut, a drop still switch). Both lengths stay stored, whichever the mode. `presets`: the preset
 *  autopilot's phrase, bars (one of AUTO_PRESETS; 0: off, the default), user 2026-12-16 («автоматизации на
 *  переключение этих кастомных сцен в рамках VS3»): the scene on stage steps to its next preset as ↓ does. */
export interface Autopilot { mode: 'bars' | 'seconds' | 'off'; bars: number; seconds: number; presets: number }
export const AUTO_BARS = [8, 16, 32, 64, 128, 256]
export const FALLBACK_BPM = 174
export const AUTO_PRESETS = [8, 16]
export const AUTO_SECONDS = [30, 60, 90, 120, 180] // the quick picks; any of SECONDS_RANGE in steps of 5 is typed
export const SECONDS_RANGE = [10, 600] as const
export const AUTOPILOT: Autopilot = { mode: 'bars', bars: 128, seconds: 180, presets: 0 } // 128 bars: two 64s, ≈ 2:57 at 174 BPM

/** A stored or typed setting, repaired (the trust boundary): an unknown mode or invalid bar count (presets: off
 *  AUTO_PRESETS) takes the default's; seconds are rounded to a step of 5 inside SECONDS_RANGE (not a number: the
 *  default's). */
export function parseAutopilot(x: unknown): Autopilot {
  const o = typeof x === 'object' && x !== null ? (x as Record<string, unknown>) : {}
  const s = o.seconds
  return {
    mode: o.mode === 'bars' || o.mode === 'seconds' || o.mode === 'off' ? o.mode : AUTOPILOT.mode,
    bars: validBars(o.bars) ? o.bars : AUTOPILOT.bars,
    seconds: typeof s === 'number' && Number.isFinite(s) ? Math.min(SECONDS_RANGE[1], Math.max(SECONDS_RANGE[0], Math.round(s / 5) * 5)) : AUTOPILOT.seconds,
    presets: AUTO_PRESETS.includes(o.presets as number) ? (o.presets as number) : AUTOPILOT.presets,
  }
}

export interface Shot { from: SceneId; to: SceneId | null; mix: number }
type Source = Pick<Rotation, 'order' | 'source'>
export type EntryReason = 'arm' | 'manual' | 'jump' | 'timecode' | 'timer' | 'drop'
interface CueDestination { of: Cue; row: number; restart: boolean }
interface CueStatus {
  phase: 'starting' | 'waiting' | 'queued' | 'timecode' | 'hold' | 'fade' | 'ready'
  next: CueDestination
  favourites: boolean
  timecode: CueDestination | null
  queued: CueDestination | null
  drop: CueDestination | 'unavailable' | null
  skipped: readonly number[]
}
export interface Director {
  /** Place bar zero here, keeping the completed bars in the current shot. */
  rebase(now: number, previousBar: number, manual: boolean): void
  /** Discard the fractional beat anchor on a file seek or grid restart. */
  resetClock(): void
  /** Only this frame's eligible drop and heard attack. The attack and waitAfter use the worklet clock. */
  update(now: number, sync: Sync, eligibleFire?: boolean, onset?: number): Shot | null; next(): void; prev(): void; setHold(on: boolean): void
  /** Excluded scenes may finish. Only a removed or unsafe render goes in invalid. */
  setPlaylist(ids: readonly SceneId[], source?: Source, invalid?: readonly SceneId[]): void
  peek(): SceneId | undefined
  /** To `id` at once, no fade (the panel's Save as, a drop); an armed set keeps its place. The shot counts from `at` (s:
   *  a drop's kick, R2 of dsp_phrase_grid_2026-12-13; while sure, from the bar line nearest it), else from the next update.
   *  It ends the intro. */
  cut(id: SceneId, at?: number): boolean
  /** A confirmed drop's cut (app.ts): cut(peek(), at). A fade begun within the last bar (at cueBpm) lands on its incoming
   *  scene instead: one change on the drop, not a fade on its line and then the cut 0.6 bar on. */
  drop(at?: number): void
  /** The music starts at `at` (s: createIntro's first loud frame): the playlist's next timed switch waits for a cut (the
   *  first drop's) or INTRO_BARS at cueBpm on, then comes on time, in place of the drop the detector missed. ←/→ end the
   *  wait too. Null: none (a seek). Off: no switch at its end. */
  intro(at: number | null): void
  /** A set's cues in place of the playlist, faded to from the first at the next update; the armed set again (an edit:
   *  the same cue objects) keeps the cue on stage. Null or none: back to the playlist, the scene on stage playing on. */
  arm(cues: readonly Cue[] | null, authored?: readonly Cue[], beforeEntry?: () => boolean, mode?: 'rehearsal' | { waitAfter: number; finish?: (cue: Cue) => boolean }): void
  waitingForBeat(): boolean
  /** A manual Take by playable object identity. Null accepts it for the next update. Check again before entry. */
  take(of: Cue, check?: () => boolean): 'missing' | 'pending' | 'active' | 'invalid' | null
  pending(): boolean
  positionTrack(of: Cue, seconds: number, bpm: number, jump?: boolean): void
  /** The armed set's cue `of` from its next bar line (the Set menu's timeline), or `now` at once (a time-code cue's
   *  track time, app.ts): a fade into it, as a step's. Its own cue on stage: none. ←/→ or an arm drop it; a cue gone from
   *  the set by then is skipped. */
  jump(of: Cue, now?: boolean): void
  /** The armed set's cue on stage (the incoming one during a fade), its index, the bars left in it (Infinity: a hold)
   *  and the bars played, fractional; not `sure`, timed at cueBpm. `effectiveBars`: this visit's total after early NEXT.
   *  `jump`: the cue a jump waits to play. Null: no set armed. */
  cue(): {
    index: number; of: Cue; effectiveBars?: number; left: number; at: number; seconds: number; trackBpm?: number; trackJump?: boolean; sure: boolean; jump: Cue | null
    authoredIndex: number; authoredCount: number; reason: EntryReason | null; suspended: boolean; automated: boolean; waitsForTime: boolean
  } | null
  /** Operator readout, sampled by the overlay. Destinations use authored row indices. */
  cueStatus(): CueStatus | null
  /** The switches so far (←/→, a cue, a jump, the autopilot; not a cut): each a fade, or none to the scene on stage.
   *  A new count is a new cue (app.ts: its preset and switches). */
  switches(): number
  /** The playlist's next timed switch as of the last update, whole: the bars left (bars: the grid's while confident,
   *  else at cueBpm) or the seconds left (seconds: on the clock, then the bar line while confident). Infinity: none
   *  (off, a hold, an armed set: cue() counts its cue). */
  due(): number
  /** A drop fired at `at` (s, the arrangement's `fired`, cut or not): the preset autopilot gives it the bar after. */
  fired(at: number): void
  /** A preset picked by hand (↑/↓, the browser, E): the preset autopilot counts its phrase again from this bar line. */
  handPreset(): void
}
export interface DirectorOpts {
  marked?: () => boolean // explicit first beat still active when a new shot starts
  auto: () => Autopilot // the playlist's shot length, read every update; confident, on a bar line, …
  barsTransition: number // … fading over this many bars (←/→ too)
  confidentTheta: number // knob (Q4 default ⚠️): confident = sync.confidence ≥ θ …
  confidentBars: number // … held for this many bars
  fallbackTransition: number // otherwise on time, fading over this many seconds (←/→ too)
  /** A scene cut to off the playlist holds this slot (its place in the list, library.slot), so one step on lands on
   *  playlist[slot]. Used only in ordered All. */
  slot?: (id: SceneId) => number | undefined
  canTake?: (id: SceneId) => boolean
  onCut?: (shot: Shot) => void // A new visit without a counted switch. Finishing a recent fade keeps its visit.
  random: () => number
  cueBpm: number // knob: while unsure, a bar lasts 4 beats at this tempo (the user's DnB): an armed set's cue, a bars shot
  /** The preset autopilot (Autopilot.presets): the scene on stage's preset count, read on a phrase line only (2 or more:
   *  it steps), and its step to the next preset (app.ts: the ↓ path, the glide). */
  presetCount: () => number
  stepPreset: () => void
}

const DEFAULTS: DirectorOpts = {
  auto: () => AUTOPILOT, barsTransition: 1, confidentTheta: 0.6, confidentBars: 2, fallbackTransition: 2, cueBpm: FALLBACK_BPM,
  presetCount: () => 0, stepPreset: () => {}, random: Math.random,
}
/** knob (dsp_phrase_grid_2026-12-13 Rec 4): the intro's longest hold, bars. The 6 marked DnB intros run 32–48 bars (2–3
 *  squares of 16); a missed first drop at bar 49 lands on time. A bet on the genre's convention, not a detection. */
const INTRO_BARS = 48
const LOUD = 0.1 // the first frame above −20 dBFS RMS (Rec 4): bar 1 of the music on 5 of the 6 tracks
const QUIET = 1 // s at or under SILENT_RMS: a pause (app.ts PAUSE), after which line-in starts a set

/** The intro hold's start (Rec 4), per frame: true on the first frame above −20 dBFS RMS of a start. A start is a file
 *  played from its start (a new source; a seek disarms it), or line-in after ≥ 1 s at or under −60 dBFS on that source
 *  (the first track of a set, and after each pause). Line-in that is loud from its first second (a mix joined mid-track)
 *  never starts one, nor does the silence before Start (no source).
 *  ponytail: a DJ's ≥ 1 s full stop mid-track holds the next 48 bars as an intro; a longer QUIET if a real set shows it. */
export function createIntro() {
  let source: object | null = null
  let armed = false
  let quiet = 0
  return {
    frame(src: { kind: 'file' | 'device' } | null, rms: number, dt: number) {
      if (src !== source) [source, armed, quiet] = [src, src?.kind === 'file', 0]
      quiet = rms <= SILENT_RMS ? quiet + dt : 0
      if (src?.kind === 'device' && quiet >= QUIET) armed = true
      if (!armed || rms <= LOUD) return false
      armed = false
      return true
    },
    seek() {
      armed = false
    },
  }
}

/** Null waits for the first loaded projection. [] starts deliberately empty, including GPU recovery. */
export function createDirector(initial: readonly SceneId[] | null, opts?: Partial<DirectorOpts>): Director {
  const o = { ...DEFAULTS, ...opts }
  let loaded = false
  let playlist: readonly SceneId[] = []
  let source: Source = { source: 'all', order: 'ordered' }
  let shot: Shot | null = null
  let cur = 0 // playlist index of the current scene (the incoming one during a fade), or the slot it left (setPlaylist)
  let hold = false
  let rehearsal = false // private arm blocks navigation and automation independently of the operator’s Hold
  let trackJump = false
  let position: { seconds: number; bpm: number } | undefined
  let waitAfter: number | undefined
  let finish: ((cue: Cue) => boolean) | undefined
  let step = 0 // ←/→ presses, applied on the next update
  let presses = 0 // several presses can add up to +1 without being a single NEXT
  let last: { now: number; bar: number } | null = null // the previous update
  let switchedAt = 0 // time of the last switch (the time rule) …
  let fallbackAt = 0 // separate from the real switch time used by seconds mode and drop suppression
  let translated = false // preserve progress when crossing clocks after a manual CUE
  let switchedBar = 0 // … and its bar (the bar rule)
  let sureSince: number | null = null // the bar where confidence ≥ θ began
  let sure = false // the bar rule holds (as of the last update)
  let cues: readonly Cue[] | null = null // the armed set's: `playlist` holds their scenes and `cur` the cue on stage
  let rows: number[] = [] // playable → authored indices, for the badge
  let skipped: number[] = []
  let authoredCount = 0
  let recipe = ''
  let automated = false // the Set owns the preset choices
  let reason: EntryReason | null = null
  let veto = false // one update only, even if a lock or a jump wins that update
  let suspended = false // a hand cut releases the cue visuals until a true entry
  let saved = playlist // the library's playlist while a set plays
  let enter = false // arm(): fade to cue `cur` at the next update
  let guard: (() => boolean) | undefined // guarded Studio Start or rehearsal only
  let take: { of: Cue; check: () => boolean } | null = null
  let stand = false // a cut scene stands in for the armed set's cue on stage: one step on is the next cue
  let jumpTo: Cue | null = null // jump(): the cue to fade to on the next bar line …
  let jumpNow = false // … or at the next update
  let switches = 0 // begin() calls
  let cutAt: number | undefined // cut(id, at): the next update counts the shot from `at`
  let introEnd: number | null = null // intro(): the playlist's timed switch waits until then, unless a cut or a step comes first
  let presetFrom = 0 // the preset autopilot's count starts here, in the shot's bars: 0, or a hand pick's bar line …
  let presetQ = 0 // … and stood at this many bars on the last update
  let firedAt = -Infinity // fired(): the last drop's
  const barS = 240 / o.cueBpm // s: a bar while unsure (4 beats of 60 / bpm s): an armed set's cue, a bars shot
  // Attack, compound and early NEXT entries can start partway through a grid bar.
  let clock: { compound: boolean; effectiveBars?: number; started: number; at: number; base: number; origin: number; beat: number; now: number; sure: boolean; reset: boolean } | null = null

  function tick(now: number, beat: number) {
    if (!clock || (clock.compound && shot?.to)) return
    const c = clock
    if (c.reset || c.sure !== sure || (sure && beat < c.beat)) {
      c.at += Math.max(0, now - c.now) / barS
      c.base = c.at
      c.origin = sure ? beat : now
      c.sure = sure
      c.reset = false
    } else {
      const delta = sure ? (beat - c.origin) / 4 : (now - c.origin) / barS
      c.at = Math.max(c.at, c.base + delta)
    }
    c.beat = beat
    c.now = now
  }

  /** The playlist index `by` steps from the current scene. If it left the playlist, the scene that followed it now
   *  holds its slot `cur`, so one step on lands there. */
  function away(by: number) {
    const n = playlist.length
    if (!n) return -1
    const gone = by > 0 && !stand && playlist[cur] !== (shot?.to ?? shot?.from)
    return (((cur + by - (gone ? 1 : 0)) % n) + n) % n
  }

  /** Fades to playlist[to]. Mid-fade, the incoming scene becomes current at once. To the scene on stage then (a cue of
   *  it, a one-scene playlist): no fade, its one cached Live would draw twice a frame (skeptic C5); the shot counts
   *  afresh all the same. */
  function begin(to: number, mix: number, at: number, bar: number, why: EntryReason = 'timer') {
    if (to < 0) return
    shot ??= { from: playlist[to], to: null, mix: 0 }
    if (shot.to) shot.from = shot.to
    cur = to
    stand = false
    suspended = false
    reason = why
    clock = null
    shot.to = playlist[cur] === shot.from ? null : playlist[cur]
    shot.mix = shot.to ? Math.min(1, mix) : 0
    translated = !!o.marked?.()
    switchedAt = fallbackAt = at
    switchedBar = bar
    switches++
    introEnd = null
    presetFrom = presetQ = 0
  }

  const finalTimer = (index = cur, list = cues) =>
    !!(finish && list && index === list.length - 1 && list[index].bars !== 'hold')
  const waitsForTime = (index = cur, list = cues) =>
    list && !finalTimer(index, list) && list[(index + 1) % list.length].time !== undefined

  function timer(mix: number, at: number, bar: number) {
    // The Program disarms and projects the public pool synchronously, before this draw.
    if (!suspended && finalTimer() && !finish!(cues![cur])) return
    begin(advance(1), mix, at, bar)
  }
  /** The shot's length in bars: the cue's (a hold never ends; nor does the cue before a time-code one, which its track
   *  time starts), else the playlist's (Infinity: off, or seconds, which update times itself). */
  function length() {
    const b = cues?.[cur].bars
    const a = o.auto()
    return b === undefined ? (a.mode === 'bars' ? a.bars : Infinity) : b === 'hold' || waitsForTime() ? Infinity : clock?.effectiveBars ?? b
  }

  function dropTarget() {
    if (!cues) return -1
    const action = cues[cur].onDrop
    if (!action) return -1
    return action === 'next' ? away(1) : cues.findIndex((c) => c.id === action.cueId)
  }
  /** The bars played since the switch, fractional: the grid's while sure, else at cueBpm from its time. */
  const progress = (now: number, bar: number) =>
    waitAfter !== undefined ? 0 : clock?.at ?? (sure ? bar - switchedBar : (now - fallbackAt) / barS)
  const played = () => last ? progress(last.now, last.bar) : 0
  /** The bars left of a shot `n` bars long, whole (the bar under way counts while sure). */
  const left = (n: number, at = played()) => Math.max(0, Math.ceil(n - at))

  // Keep the next boundary fixed only for a direct step between two authored, timed rows.
  function extendedBars(to: number, now: number, bar: number) {
    if (!cues || enter || step !== 1 || presses !== 1 || hold || rehearsal || suspended || stand || waitAfter !== undefined ||
        rows[to] !== rows[cur] + 1 || waitsForTime(to)) return
    const from = cues[cur], next = cues[to]
    if (from.composition || next.composition || from.time !== undefined || next.time !== undefined ||
        from.bars === 'hold' || next.bars === 'hold') return
    const remaining = length() - progress(now, bar)
    if (remaining > 0) return next.bars + remaining
  }

  // Indices belong to one ordered pool. The top of each stack is its last item.
  const history: number[] = [], forward: number[] = []
  let bag: number[] = []
  const shuffled = () => !cues && source.order === 'shuffle'
  function refill(current: number, first: boolean) {
    bag = playlist.map((_, i) => i)
    if (first && current >= 0 && bag.length > 1) bag.splice(current, 1)
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(o.random() * (i + 1))
      ;[bag[i], bag[j]] = [bag[j], bag[i]]
    }
    // On refill the last choice belongs to this cycle too, just never at its start.
    const top = bag.length - 1
    if (top > 0 && bag[top] === current) {
      const j = Math.floor(o.random() * top)
      ;[bag[top], bag[j]] = [bag[j], bag[top]]
    }
  }

  function anchor(previousSlot = 0) {
    const id = shot?.to ?? shot?.from
    const i = id === undefined ? -1 : playlist.indexOf(id)
    const relative = id !== undefined && source.source === 'all' && !shuffled()
    cur = i >= 0 ? i : relative ? o.slot?.(id) ?? Math.min(previousSlot, playlist.length) : 0
    history.length = forward.length = 0
    if (shuffled()) refill(i, true)
    else bag = []
  }

  function advance(by: number) {
    if (!shuffled()) return away(by)
    let at = playlist[cur] === (shot?.to ?? shot?.from) ? cur : -1
    let target = -1
    for (let n = 0; n < Math.abs(by); n++) {
      const next = by < 0 ? history.pop() : forward.pop() ?? bag.pop()
      if (next === undefined) break
      if (at >= 0 && at !== next) {
        if (by < 0) forward.push(at)
        else {
          history.push(at)
          if (history.length > 256) history.shift()
        }
      }
      target = at = next
      if (!bag.length) refill(at, false)
    }
    return target
  }

  function land(id: SceneId, at?: number, newVisit = true) {
    clock = null
    // A confirmed drop can land after update() and before render() on this same frame.
    shot ??= { from: id, to: null, mix: 0 }
    shot.from = id
    shot.to = null
    shot.mix = 0
    translated = !!o.marked?.()
    last = null
    cutAt = at
    introEnd = null
    if (newVisit) o.onCut?.(shot)
  }

  function translate(now: number, bar: number, progress: number) {
    switchedBar = bar - progress
    fallbackAt = now - progress * barS
    presetQ = progress - presetFrom
    last = { now, bar } // a new origin is neither a crossed line nor a fade delta
  }

  const self: Director = {
    resetClock() {
      if (clock) clock.reset = true
    },
    rebase(now, previousBar, manual) {
      self.resetClock()
      translated = true
      if (last) {
        const p = sure ? previousBar - switchedBar : (now - fallbackAt) / barS
        const whole = Math.max(0, Math.floor(p))
        presetFrom += whole - p
        translate(now, 0, whole)
      }
      if (sureSince !== null) sureSince -= previousBar
      if (manual && !sure) {
        sureSince = -o.confidentBars
        sure = true
      }
    },
    update(now, sync, eligibleFire = false, onset) {
      if (!shot && !enter && !step && !take && !jumpTo) return null
      const { bar } = sync
      const fire = eligibleFire && !veto
      veto = false
      if (!last) {
        last = { now, bar }
        switchedAt = fallbackAt = cutAt ?? now
        switchedBar = cutAt === undefined ? Math.floor(bar) : Math.round(bar - ((now - cutAt) * sync.bpm) / 240) // R2: the kick's bar line (R1 put it there)
        cutAt = undefined
        presetFrom = presetQ = 0
      }
      sureSince = sync.confidence < o.confidentTheta ? null : (sureSince ?? bar)
      const trusted = sureSince !== null && bar - sureSince >= o.confidentBars
      if (translated && sure !== trusted) {
        // The incoming clock may have counted many bars before it became usable.
        translate(now, bar, sure ? played() : (now - fallbackAt) / barS)
      }
      sure = trusted
      const line = Math.floor(bar)
      if (!translated || switchedBar > bar + 1) switchedBar = Math.min(switchedBar, line) // the bar count jumped back (a sync reset): count from here

      if (shot?.to) {
        // Bars while confident (locked to the grid), seconds otherwise: a backward bar jump never rewinds the fade,
        // and a fade begun on bars still finishes if the confidence drops.
        shot.mix += sure ? Math.max(0, bar - last.bar) / o.barsTransition : (now - last.now) / o.fallbackTransition
        if (shot.mix >= 1) {
          shot.from = shot.to
          shot.to = null
          shot.mix = 0
          if (clock?.compound) {
            clock.started = clock.now = now
            clock.reset = true
          }
        }
      }

      tick(now, sync.beat)
      const before = switches
      let rejected = false
      let effectiveBars: number | undefined
      if (step || enter) {
        if (enter && guard && !guard()) {
          self.arm(null)
          rejected = true
        } else {
          const to = enter ? cur : advance(step)
          effectiveBars = extendedBars(to, now, bar)
          begin(to, 0, now, line, enter ? 'arm' : 'manual')
        }
        guard = undefined
        step = 0
        enter = false
        jumpTo = null
      } else if (take && cues) {
        const j = cues.indexOf(take.of)
        if (j >= 0 && (j !== cur || suspended) && take.check()) begin(j, 0, now, line, 'manual')
        else rejected = true
        take = null
      } else if (jumpTo && cues) {
        // On the first frame past the cue's next bar line as its bars count (sure: the grid's, else every barS from the
        // switch), already faded by the part of it that has passed; the lock (hold) does not stop it, as ←/→.
        const k = Math.floor((now - fallbackAt) / barS)
        if (jumpNow || (sure ? line > Math.floor(last.bar) : k > Math.floor((last.now - fallbackAt) / barS))) {
          const j = cues.indexOf(jumpTo)
          const at = jumpNow ? now : fallbackAt + k * barS
          jumpTo = null
          if (j >= 0 && (j !== cur || stand)) {
            if (sure && !jumpNow) begin(j, (bar - line) / o.barsTransition, now, line, 'jump')
            else begin(j, (now - at) / o.fallbackTransition, at, line, jumpNow ? 'timecode' : 'jump')
          }
        }
      } else if (shot && playlist.length && !shot.to && !hold && !rehearsal && waitAfter === undefined) {
        const a = o.auto()
        const timed = !cues && a.mode === 'seconds' // the playlist on the clock
        const n = length()
        const secs = timed ? a.seconds : n * barS
        const start = timed ? switchedAt : fallbackAt
        const target = fire && !waitsForTime() ? dropTarget() : -1
        if (target >= 0) begin(target, 0, now, line, 'drop')
        else if (introEnd !== null && !cues) {
          // The intro: on time at its end, sure or not (the bar phase is a guess before the first drop's R1)
          if (a.mode !== 'off' && now >= introEnd) {
            const at = Math.max(introEnd, last.now)
            begin(advance(1), (now - at) / o.fallbackTransition, at, line)
          }
        } else if (clock) {
          if (clock.at >= n) timer(0, now, line)
        } else if (sure) {
          // On the first frame past the bar line (the n-th; timed, the first once the seconds are up), already faded by
          // the part of the bar that has passed. ponytail: timed on frame times, so seconds that are a whole number of
          // bars (120 s at 174 BPM: 87) land on that bar line or the next by the frames' phase; time the bar line itself
          // (now − (bar − line) × 240 / bpm) if a bar's drift ever shows.
          if (line > Math.floor(last.bar) && (timed ? now - switchedAt >= secs : line - switchedBar >= n)) timer((bar - line) / o.barsTransition, now, line)
        } else if (now - start >= secs) {
          const at = Math.max(start + secs, last.now) // on time; when overdue (after a lock), from now
          timer((now - at) / o.fallbackTransition, at, line)
        }
      }

      presses = 0
      // A deliberate scrub must show the destination immediately, including during a fade.
      if (trackJump && shot?.to && shot.to === cues?.[cur].scene) {
        shot.from = shot.to
        shot.to = null
        shot.mix = 0
      }
      const firstBeat = waitAfter !== undefined && onset !== undefined && onset > waitAfter
      if (firstBeat) {
        waitAfter = undefined
        switchedAt = fallbackAt = now
        switchedBar = bar
        presetFrom = presetQ = 0
      }
      if (firstBeat || effectiveBars !== undefined || (waitAfter === undefined && before !== switches && cues?.[cur].composition)) {
        clock = { compound: !!cues?.[cur].composition, effectiveBars, started: now, at: 0, base: 0, origin: sure ? sync.beat : now, beat: sync.beat, now, sure, reset: false }
      }

      // The preset autopilot: a step on each phrase line, every `presets` bars of the shot (as its count: the grid's while
      // sure, else at cueBpm) from its start or the last hand pick, unless a fade, the intro hold, a hold, the next timed
      // switch or a fired drop is within a bar. Past lines count while off or skipped: never a step off its line.
      // ponytail: a drop that fires just after a step (its kick on the step's line) cuts the step's glide 0.5 s on; defer
      // steps while arrange.ts has a return armed if that shows.
      const p = progress(now, bar)
      const q = p - presetFrom
      const { presets: n, mode, seconds } = o.auto()
      if (shot && !rejected && !automated && !clock?.compound && waitAfter === undefined && n && q >= n && Math.floor(q / n) > Math.floor(presetQ / n)) {
        const len = sure ? 240 / sync.bpm : barS // s: a bar
        const near = !cues && mode === 'seconds' ? seconds - (now - switchedAt) <= len : length() - p <= 1
        if (!shot.to && !hold && !rehearsal && !(introEnd !== null && !cues && now < introEnd) && !near && now - firedAt > len && o.presetCount() > 1) o.stepPreset()
      }
      presetQ = q
      last.now = now
      last.bar = bar
      return shot
    },
    next() {
      if (rehearsal || !playlist.length) return
      take = null
      presses++
      step++
    },
    prev() {
      if (rehearsal || !playlist.length) return
      take = null
      presses++
      step--
    },
    setHold(on) {
      hold = on
    },
    setPlaylist(ids, next = { source: 'all', order: 'ordered' }, invalid = []) {
      const first = !loaded
      loaded = true
      const unsafe = shot && (invalid.includes(shot.from) || (shot.to && invalid.includes(shot.to)))
      if (shot && unsafe) {
        const validTo = shot.to && !invalid.includes(shot.to)
        const survivor = validTo ? shot.to : invalid.includes(shot.from) ? null : shot.from
        shot = survivor ? { from: survivor, to: null, mix: 0 } : null
        if (!validTo) {
          clock = null
          if (cues && !enter) suspended = true
        }
        if (!shot) last = null
      }
      const identical = source.source === next.source && source.order === next.order
      if (!first && !unsafe && !invalid.some(id => saved.includes(id)) && identical &&
        saved.length === ids.length && saved.every((id, i) => id === ids[i])) return
      saved = ids
      source = next
      if (cues) return // the public pool waits for the disarm
      playlist = ids
      step = 0
      anchor(identical ? cur : 0)
      if (first && !shot && playlist.length) {
        cur = advance(1)
        shot = { from: playlist[cur], to: null, mix: 0 }
      }
    },
    peek() {
      if (!playlist.length) return undefined
      return playlist[shuffled() ? forward.at(-1) ?? bag[bag.length - 1] : away(1)]
    },
    cut(id, at) {
      if (!id || rehearsal || !loaded || (o.canTake && !o.canTake(id))) return false
      land(id, at)
      if (cues) stand = suspended = veto = true // an armed set keeps its place
      else {
        step = 0
        anchor()
      }
      return true
    },
    drop(at) {
      if (cues || !shot || !playlist.length) return
      const incoming = shot.to && last && last.now - switchedAt <= barS && playlist[cur] === shot.to
      if (!incoming) cur = advance(1)
      land(playlist[cur], at, !incoming)
    },
    intro(at) {
      introEnd = at === null ? null : at + INTRO_BARS * barS
    },
    arm(next, authored, beforeEntry, mode) {
      position = undefined
      trackJump = false
      rehearsal = mode === 'rehearsal'
      if (!next?.length || !cues) {
        waitAfter = next?.length && typeof mode === 'object' ? mode.waitAfter : undefined
        finish = next?.length && typeof mode === 'object' ? mode.finish : undefined
        presses = step = 0
        take = jumpTo = null
        guard = next?.length ? beforeEntry : undefined
      }
      if (!next?.length) {
        clock = null
        if (cues) {
          cues = null
          playlist = saved
          anchor()
        }
        enter = stand = suspended = veto = automated = false
        reason = null
        recipe = ''
        return
      }
      const all = authored ?? next
      authoredCount = all.length
      const playable = new Set(next)
      if (jumpTo && !playable.has(jumpTo)) jumpTo = null
      if (take && !playable.has(take.of)) take = null
      if (step && cues && !playable.has(cues[away(step)])) presses = step = 0
      if (guard && cues && !playable.has(cues[cur])) guard = () => false
      rows = all.flatMap((c, i) => playable.has(c) ? [i] : [])
      skipped = all.flatMap((c, i) => playable.has(c) ? [] : [i])
      automated = all.some((c) => c.id !== undefined || c.onDrop !== undefined || c.mask !== undefined || c.stageFx !== undefined)
      const key = recipeKey(all, rows)
      if (cues && recipe !== key) veto = true
      recipe = key
      if (cues) {
        // An edit of the armed set: the cue on stage by identity; gone (an edit makes a new one), its place: the edited
        // one, else the cue after a deleted one, which one step on then lands on (away), past the end the first
        const i = next.indexOf(cues[cur])
        cur = i < 0 ? cur % next.length : i
        if (clock?.effectiveBars !== undefined && (i < 0 || rehearsal || waitsForTime(cur, next))) clock = null
        if (i < 0 && !enter && (clock?.compound || next[cur].composition)) {
          clock = null
          suspended = true
        }
        if (i < 0) stand = false // a scene standing in for a deleted cue: one step on is the cue after it
      } else {
        saved = playlist
        cur = 0
        enter = true
      }
      cues = next
      playlist = next.map((c) => c.scene)
    },
    jump(of, now = false) {
      if (rehearsal || (now && waitAfter !== undefined)) return
      if (take) return // app still consumes this frame's file crossing
      jumpTo = of
      jumpNow = now
    },
    waitingForBeat: () => waitAfter !== undefined,
    take(of, check = () => true) {
      if (rehearsal || !cues?.includes(of)) return 'missing'
      if (step || enter || take) return 'pending'
      if (cues[cur] === of && !suspended) return 'active'
      if (!check()) return 'invalid'
      jumpTo = null
      take = { of, check }
      return null
    },
    pending() {
      return !!(step || enter || take || jumpTo)
    },
    positionTrack(of, seconds, bpm, jump = false) {
      if (!rehearsal || cues?.[cur] !== of) return
      trackJump = jump
      if (of.composition) position = { seconds, bpm }
    },
    cue() {
      if (!cues) return null
      const at = position ? position.seconds * position.bpm / 240 : enter && cues[cur].composition ? 0 : played()
      const bars = cues[cur].bars
      const remaining = left(clock?.compound && bars !== 'hold' ? bars : length(), at)
      return { index: cur, of: cues[cur], effectiveBars: clock?.effectiveBars, left: remaining, at,
        seconds: position?.seconds ?? (clock ? clock.now - clock.started : 0),
        trackBpm: position?.bpm, trackJump, sure: !!position || sure, jump: take?.of ?? jumpTo,
        authoredIndex: rows[cur], authoredCount, reason, suspended, automated, waitsForTime: !!waitsForTime() }
    },
    cueStatus() {
      if (!cues) return null
      const target = (index: number): CueDestination => ({ of: cues![index], row: rows[index], restart: index === cur })
      const drop = dropTarget()
      const queued = take ? cues.indexOf(take.of) : jumpTo ? cues.indexOf(jumpTo) : -1
      const timecode = waitsForTime() ? target((cur + 1) % cues.length) : null
      return {
        phase: enter ? 'starting' : waitAfter !== undefined ? 'waiting' : queued >= 0 ? 'queued' : timecode ? 'timecode' : hold || rehearsal ? 'hold' : shot?.to ? 'fade' : 'ready',
        next: target(away(1)), favourites: !suspended && finalTimer(), timecode, queued: queued < 0 ? null : target(queued),
        drop: drop >= 0 ? target(drop) : cues[cur].onDrop ? 'unavailable' : null,
        skipped,
      }
    },
    switches() {
      return switches
    },
    due() {
      const a = o.auto()
      if (cues || hold || !shot || !playlist.length) return Infinity
      if (introEnd !== null && a.mode !== 'off') {
        const s = introEnd - (last?.now ?? 0)
        return Math.max(0, Math.ceil(a.mode === 'seconds' ? s : s / barS))
      }
      return a.mode === 'seconds' ? Math.max(0, Math.ceil(a.seconds - (last ? last.now - switchedAt : 0))) : left(length())
    },
    fired(at) {
      firedAt = at
    },
    handPreset() {
      const p = played()
      presetFrom = sure ? Math.floor(p) : p
      presetQ = p - presetFrom
    },
  }
  if (initial !== null) self.setPlaylist(initial)
  return self
}
