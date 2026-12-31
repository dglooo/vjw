// The MIDI controller (user 2026-11-20, backlog 7: basic, no extras). Web MIDI in; a learn mode maps a CC (knob, fader)
// onto a layer input of one scene, or a note-on (pad) onto a hotkey's action. Pure: the MIDIAccess, the app's panel and
// keys come in, so Vitest runs it without a browser. ui/Midi.tsx wires it to the app.
import type { SceneId } from './doc'
import SMC_PAD from './smc-pad.json'
import LOOK from './vs3/look.json'

export interface Control { kind: 'cc' | 'note'; ch: number; num: number } // ch 1–16
/** A layer input of `scene` (gl/live.ts panel.setValue's path); a CC 0–127 maps onto [lo, hi]. `'*'` (plan_vs3_engine
 *  S7.2, C7): a vs3 look input (vs3/look.json's keys) on the first vs3 native of the scene on stage, wherever that is;
 *  `layer` / `node` only say where it was learnt. No other node is ever written. */
export interface ParamTarget { kind: 'param'; scene: SceneId | '*'; layer: number; node: 'gen' | 'layer' | 'post' | number; input: string; lo: number; hi: number; label: string }
/** An app.ts hotkey (e.code) or a MIDI-only action. */
export interface KeyTarget { kind: 'key'; code: string }
export interface PadTarget { kind: 'pad' | 'bank'; index: number }
export type Target = ParamTarget | KeyTarget | PadTarget
export interface Mapping { ctl: Control; target: Target }
export interface MidiState {
  on: boolean; inputs: string[]; smc: boolean; profile: 'none' | 'preset' | 'saved' | 'cleared' | 'invalid'
  primary: number; trial: boolean
  learn: boolean; armed: Target | null; maps: Mapping[]; disabled: Set<Mapping>; conflict: Mapping[]; bank: number; error: string | null
}
/** A MIDIAccess as far as we use it (the tests' fake is one; DOM types only). Setting an input's onmidimessage opens it. */
export interface Access { inputs: { forEach(cb: (i: MidiIn) => void): void }; onstatechange: ((e: MIDIConnectionEvent) => void) | null }
interface MidiIn { name: string | null; state: string; onmidimessage: ((e: MIDIMessageEvent) => void) | null; close?(): unknown }

/** The pad actions, by hotkey (app.ts). MidiStrobe only requests the gated post effect (I-FL1). The camera
 *  overlay's pad (C) is no strobe pad: a hit only flips the overlay's switch, and its light is k under I-OV1
 *  (camera/overlay.ts: whole ramps started ≥ GAP apart, so 8 hits/s start ≤ 2 per s; T-OV7b). The eight reaction pads
 *  (Digit1–4, Backquote, Digit8–0) are no strobe pads: a hit changes a `want` or a pick, and the light follows I-RK1 and
 *  I-LG1 (reactions.ts, lightGate.ts). */
export const KEYS: Readonly<Record<string, string>> = {
  ArrowLeft: 'scene ←', ArrowRight: 'scene →', ArrowUp: 'preset ↑', ArrowDown: 'preset ↓', KeyT: 'tap', BracketLeft: 'BPM ½', BracketRight: 'BPM ×2', KeyB: 'downbeat',
  KeyX: 'text on/off', KeyC: 'camera overlay on/off', KeyA: 'analysis on/off', KeyD: 'Дроп сцены · D (В)',
  KeyM: 'Закрепить маску · M (Ь)',
  KeyH: 'Скрыть или показать маску · H (Р)', KeyN: 'Следующая фигура · N (Т)',
  MidiCamNext: 'Следующий ракурс камеры', MidiCamPosition: 'Положение кадра камеры',
  MidiCamCutout: 'Камера · силуэт или полный кадр', MidiCamFrame: 'Рамка камеры · убрать или вернуть',
  MidiCamShape: 'Форма кадра камеры', MidiCamTreatment: 'Обработка камеры',
  MidiCamBackground: 'Фон камеры внутри фигуры',
  MidiVs3PresetTurn: 'Пресет VS3 · влево назад, вправо вперёд',
  MidiMaskTurn: 'Фигура маски · влево назад, вправо вперёд',
  MidiMaskPrev: 'Предыдущая фигура маски', MidiMaskNext: 'Следующая фигура маски',
  MidiMaskTransition: 'Переход маски · сразу или через чёрный', MidiStrobe: 'Стробоскоп вкл./выкл.',
  MidiGlitch: 'Glitch вкл./выкл.', MidiInvert: 'Invert вкл./выкл.',
  MidiLookSave: 'Снимок · сохранить', MidiLookRecall: 'Снимок · вернуть',
  MidiPlay: 'Воспроизведение файла / пауза', MidiPause: 'Пауза без перемотки',
  MidiStop: 'Остановить файл и вернуть в начало', KeyR: 'Начать или остановить запись · R (К)',
  Digit1: 'kick reaction on/off', Digit2: 'bass reaction on/off', Digit3: 'snare reaction on/off', Digit4: 'lead (mids + highs) on/off',
  Backquote: 'reactions default', Digit8: 'analyser ours', Digit9: 'analyser vs2', Digit0: 'analyser vs3',
}

const turnKeys = new Set(['MidiCamShape', 'MidiCamTreatment', 'MidiCamBackground', 'MidiMaskTurn', 'MidiMaskPrev', 'MidiMaskNext', 'MidiVs3PresetTurn'])
export const isTurn = (t: Target) => t.kind === 'key' && turnKeys.has(t.code)
const liveKeys = new Set(['ArrowLeft', 'ArrowRight', 'KeyD', 'KeyC', 'KeyH', 'KeyN', 'MidiPlay', 'MidiStop', 'KeyR',
  'MidiGlitch', 'MidiInvert', 'MidiLookSave', 'MidiLookRecall',
  'MidiMaskTransition', 'MidiStrobe', 'MidiPause', 'MidiCamNext', 'MidiCamPosition', 'MidiCamCutout', 'MidiCamFrame', ...turnKeys])

export async function midiFileAction(code: 'MidiPlay' | 'MidiPause' | 'MidiStop', source: 'file' | 'device' | undefined,
  player: Pick<HTMLMediaElement, 'paused' | 'currentTime' | 'play' | 'pause'>) {
  if (source !== 'file') return
  if (code === 'MidiPlay' && player.paused) return player.play().catch(() => {}) // a quick pause can interrupt play
  if (!player.paused) player.pause()
  if (code === 'MidiStop' && player.currentTime !== 0) player.currentTime = 0
}

/** A message's control and value: a CC (0xBn), a note-on (0x9n) at velocity > 0. A note-off (0x8n, or 0x9n at 0) and
 *  everything else: null. */
export function parse(d: ArrayLike<number>): (Control & { val: number }) | null {
  if (d.length !== 3 || !int(d[0], 0, 255) || !int(d[1], 0, 127) || !int(d[2], 0, 127)) return null
  const type = d[0] & 0xf0
  const ch = (d[0] & 0x0f) + 1
  if (type === 0xb0) return { kind: 'cc', ch, num: d[1], val: d[2] }
  if (type === 0x90 && d[2] > 0) return { kind: 'note', ch, num: d[1], val: d[2] }
  return null
}

/** A CC value 0–127 onto [lo, hi]. */
export const scale = (val: number, lo: number, hi: number) => lo + ((hi - lo) * val) / 127
/** A layer input's place, as Panel.tsx tags its slider (data-midi). */
export const paramId = (t: { layer: number; node: ParamTarget['node']; input: string }) => `${t.layer}/${t.node}/${t.input}`
const isPad = (t: Target): t is PadTarget => t.kind === 'bank' || t.kind === 'pad'
const targetId = (t: Target) => (isPad(t) ? t.kind + t.index : t.kind === 'key' ? t.code : t.scene === '*' ? `* ${t.input}` : `${t.scene} ${paramId(t)}`)
const same = (a: Control, b: Control) => a.kind === b.kind && a.ch === b.ch && a.num === b.num

const ENABLED = 'vjw.midi.enabled'

// Prefer one wired port over Bluetooth. Master and Private mirror each other, MIDIIN3 is MCP.
function smcPriority(name: string | null) {
  if (!name) return 0
  const label = name.trim().toUpperCase().replace(/\s*-\s*/g, '-')
  const win = /^MIDIIN(2?)\s*\(\s*(.*?)\s*\)$/.exec(label)
  const model = (win?.[2] ?? label).replace(/(?:-BT|\s+\(\s*BLUETOOTH\s+MIDI\s+IN\s*\))$/, '-BLUETOOTH')
  const device = /^(?:2-)?(?:M-?VAVE\s+)?SMC(?:-|\s+)PAD(?:(?:-|\s+)(MASTER|PRIVATE|BLUETOOTH))?$/.exec(model)
  if (!device) return 0
  if (device[1] === 'BLUETOOTH') return 1
  if (device[1]) return device[1] === 'MASTER' ? 5 : 2
  return win?.[1] ? 4 : 3
}

export function canTryPreset(s: MidiState, index: number) {
  const name = s.inputs[index]
  if (!name || !s.on || s.learn || s.profile === 'preset') return false
  if (s.smc) return index === s.primary
  // An unknown bridge may carry the pads. Don't offer MCP, outputs or unsupported numbered SMC ports.
  return !/\b(?:MCP|MIDI\s*OUT)\d*\b/i.test(name) && !(/SMC[-\s]+PAD/i.test(name) && /\d/.test(name))
}

function compatible(c: Control, t: Target, allowButton: boolean) {
  if (t.kind === 'param') return c.kind === 'cc'
  const button = c.ch === 1 && c.num >= 25 && c.num <= 29
  if (isTurn(t)) return c.kind === 'cc' && !button
  return c.kind === 'note' || (allowButton && t.kind !== 'pad' && button)
}
const requiresUnbind = ({ ctl, target }: Mapping) => isPad(target) || (ctl.kind === 'cc' && target.kind === 'key')

const rec = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const int = (x: unknown, lo: number, hi: number) => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi
const finite = (x: unknown) => typeof x === 'number' && Number.isFinite(x)
const control = (c: unknown) => rec(c) && (c.kind === 'cc' || c.kind === 'note') && int(c.ch, 1, 16) && int(c.num, 0, 127)
const target = (t: unknown) =>
  rec(t) &&
  (t.kind === 'pad' || t.kind === 'bank' ? int(t.index, 0, t.kind === 'pad' ? 15 : 3)
    : t.kind === 'key'
    ? typeof t.code === 'string' && Object.hasOwn(KEYS, t.code)
    : t.kind === 'param' && typeof t.scene === 'string' && int(t.layer, 0, 3) && (t.node === 'gen' || t.node === 'layer' || t.node === 'post' || int(t.node, 0, 99)) &&
      typeof t.input === 'string' && (t.scene !== '*' || Object.hasOwn(LOOK.base, t.input)) && finite(t.lo) && finite(t.hi) && typeof t.label === 'string')
/** Stored and baked mappings are untrusted. Discard malformed rows and incompatible control / target pairs. */
export function mappingsOf(x: unknown): Mapping[] {
  if (!Array.isArray(x)) return []
  const seen = new Set<string>()
  return x.filter((m): m is Mapping => {
    if (!rec(m) || !control(m.ctl) || !target(m.target)) return false
    const c = m.ctl as Control, t = m.target as Target
    if (!compatible(c, t, true)) return false
    if (!requiresUnbind({ ctl: c, target: t })) return true
    const id = `${c.kind}/${c.ch}/${c.num}/${targetId(t)}`
    if (seen.has(id)) return false
    seen.add(id)
    return true
  })
}

function overlaps(a: Mapping, b: Mapping) {
  return same(a.ctl, b.ctl) || targetId(a.target) === targetId(b.target)
}

function hasAlias({ ctl, target }: Mapping, maps: Mapping[]) {
  return ctl.kind === 'note' && target.kind === 'key' && maps.some(m =>
    m.ctl.kind === 'note' && !same(ctl, m.ctl) && m.target.kind === 'key' && m.target.code === target.code)
}

// Evaluate the full collection before excluding anything, even for chains of conflicts.
function bindings(maps: Mapping[]) {
  const disabled = new Set(maps.filter(m => requiresUnbind(m) && maps.some(n => m !== n && overlaps(m, n))))
  return { maps, disabled, conflict: [] }
}

// Match the entire saved layout before validation can discard extra rows.
const previousSmc = JSON.stringify(SMC_PAD.map(row => {
  const { ctl } = row
  if (ctl.kind !== 'note' || ctl.ch !== 10 || (ctl.num !== 38 && ctl.num !== 39)) return row
  return { ctl, target: { kind: 'key', code: ctl.num === 38 ? 'MidiCamNext' : 'KeyC' } }
}))

function profile(raw: unknown, smc: boolean) {
  const preset = raw === undefined && smc
  const previous = Array.isArray(raw) && raw.length === SMC_PAD.length && JSON.stringify(raw) === previousSmc
  const maps = mappingsOf(preset || previous ? SMC_PAD : raw)
  const profile: MidiState['profile'] = preset ? 'preset' : raw === undefined ? 'none' : maps.length ? 'saved'
    : Array.isArray(raw) && !raw.length ? 'cleared' : 'invalid'
  return { smc, profile, ...bindings(maps) }
}

// A Set rehearsal owns one cue, its transport and its presets. Allow the live visual controls.
export type PadAction = 'live' | 'program' | 'pad'
const visualKeys = new Set(['KeyD', 'KeyF', 'KeyQ', 'KeyC', 'KeyM', 'KeyH', 'KeyN',
  'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Backquote', 'MidiStrobe', 'MidiGlitch', 'MidiInvert', 'MidiLookSave', 'MidiLookRecall'])
export function padAction(code: string): PadAction {
  return visualKeys.has(code) || code.startsWith('MidiCam') || code.startsWith('MidiMask') ? 'live' : 'program'
}

export function padMode(s: { rehearsal: boolean; editor: boolean; shader: boolean; panel: boolean; browse: boolean; analysisView: boolean },
  surface: 'show' | 'set' | 'pads' | 'builder', blocked: boolean, action: PadAction) {
  if (blocked || s.editor || s.shader || s.panel || s.browse || s.analysisView || surface === 'builder') return false
  if (s.rehearsal) return surface === 'set' && action === 'live'
  return surface !== 'set' || action !== 'pad'
}

interface Turn { low: number; high: number; direction?: 'up' | 'down' }
const TURN_STEP = 4

/** `store`: where the mappings live (library.ts: vjw.midi, mirrored and baked with the marks). `app`: the scene on
 *  stage and its layers (none before Start), its input set, a hotkey pressed. */
export function createMidi(
  store: { load(): unknown; save(maps: Mapping[]): string | null | void; ready?(): boolean },
  app: { scene(): SceneId; layers(): readonly { gen: { ref: string }; fx: readonly { ref: string }[] }[]; param(t: ParamTarget, v: number): void; key(code: string, live: boolean): void; padMode?(action: PadAction): boolean; take?(position: number): string | null; stopStrobe?(): void },
  preferences?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
) {
  let state: MidiState = { on: false, inputs: [], primary: -1, trial: false, learn: false, armed: null, bank: 0, ...profile(store.load(), false), error: null }
  let attempt = 0
  let access: Access | null = null
  let primary: MidiIn | undefined
  let trial: MidiIn | undefined
  const turns = new Map<MidiIn | undefined, Map<KeyTarget, Turn>>()
  const subs = new Set<() => void>()
  function resetLive() {
    turns.clear()
    app.stopStrobe?.()
  }
  const set = (p: Partial<MidiState>) => {
    if (p.maps || p.learn !== undefined) resetLive()
    state = { ...state, ...p }
    subs.forEach((cb) => cb())
  }

  const ready = () => store.ready?.() ?? true
  function save(maps: Mapping[]) {
    if (!ready() || trial) return
    const error = store.save(maps)
    if (error) set({ learn: false, armed: null, error })
    else set({ ...profile(maps, state.smc), armed: null, error: null })
  }

  function press(t: PadTarget) {
    if (!ready() || state.learn || !app.padMode?.('pad')) return resetLive()
    if (!target(t)) return
    if (t.kind === 'bank') return set({ bank: t.index, error: null })
    const error = app.take?.(state.bank * 16 + t.index) ?? null
    if (error !== state.error) set({ error })
  }

  // Measure continued travel from the last step and a reversal from the furthest point reached.
  function turnAction(port: MidiIn | undefined, key: KeyTarget, value: number, smcKnob: boolean) {
    let knobs = turns.get(port)
    if (!knobs) turns.set(port, knobs = new Map())
    const turn = knobs.get(key)
    if (!turn) {
      knobs.set(key, { low: value, high: value })
      return
    }
    const up = value - turn.low >= TURN_STEP
    if (!up && turn.high - value < TURN_STEP) {
      if (turn.direction === 'up') turn.high = Math.max(turn.high, value)
      if (turn.direction === 'down') turn.low = Math.min(turn.low, value)
      return
    }
    turn.low = turn.high = value
    turn.direction = up ? 'up' : 'down'
    // Older SMC bindings named one direction even though the knob reports both.
    if (key.code === 'MidiMaskTurn' || (smcKnob && (key.code === 'MidiMaskPrev' || key.code === 'MidiMaskNext')))
      return up ? 'MidiMaskNext' : 'MidiMaskPrev'
    if (key.code === 'MidiVs3PresetTurn') return up ? 'MidiVs3PresetNext' : 'MidiVs3PresetPrev'
    if (!up && key.code === 'MidiCamShape') return 'MidiCamShapePrev'
    if (!up && key.code === 'MidiCamTreatment') return 'MidiCamTreatmentPrev'
    if (!up && key.code === 'MidiCamBackground') return 'MidiCamBackgroundPrev'
    return key.code
  }

  function dispatch(d: ArrayLike<number>, smc: boolean, port?: MidiIn) {
    if (!ready()) return resetLive()
    const m = parse(d)
    if (!m) return
    const ctl: Control = { kind: m.kind, ch: m.ch, num: m.num }
    const button = smc && m.val === 127
    const { armed } = state
    if (armed) {
      if (!compatible(ctl, armed, button)) return
      const next = { ctl, target: armed }
      const shared = state.maps.filter(x => overlaps(x, next))
      const strict = requiresUnbind(next) || shared.some(requiresUnbind)
      if (strict || shared.some(m => hasAlias(m, state.maps))) {
        const different = shared.filter(x => !same(x.ctl, ctl) || targetId(x.target) !== targetId(armed))
        // Re-learning a note already in an explicit multi-note assignment keeps its siblings.
        if (!strict && different.length < shared.length) return set({ armed: null })
        if (different.length) return set({ armed: null, conflict: [next, ...different] })
        if (shared.length) return set({ armed: null })
      }
      // one target per control and one control per target: learning either again moves it
      const maps = [...state.maps.filter((x) => !same(x.ctl, ctl) && targetId(x.target) !== targetId(armed)), { ctl, target: armed }]
      return save(maps)
    }
    if (state.learn || (state.profile === 'preset' && !smc)) return
    const t = state.maps.find((x) => !state.disabled.has(x) && same(x.ctl, ctl))?.target
    if (!t || !compatible(ctl, t, button)) return
    if (isPad(t)) return press(t)
    if (t.kind === 'key') {
      const live = liveKeys.has(t.code)
      if (live && app.padMode?.(padAction(t.code)) === false) return resetLive()
      const smcKnob = smc && m.ch === 1 && m.num >= 30 && m.num <= 45
      const code = isTurn(t) ? turnAction(port, t, m.val, smcKnob) : t.code
      if (code) app.key(code, live)
    } else if (t.scene === '*') look(t, m.val)
    else if (t.scene === app.scene()) app.param(t, scale(m.val, t.lo, t.hi)) // ponytail: another scene's knob waits
  }
  /** A '*' CC (C7): onto the first vs3 native of the scene on stage, layer by layer, its gen, then its fx; none there:
   *  dropped (no write, no undo step). mirror (the fold count) and lensStyle are longs: a whole number in the range. */
  function look(t: ParamTarget, val: number) {
    for (const [layer, l] of app.layers().entries()) {
      const node = l.gen.ref.startsWith('native/vs3-') ? 'gen' : l.fx.findIndex((n) => n.ref.startsWith('native/vs3-'))
      if (node === -1) continue
      // ponytail: the long look inputs by name (vs3/host.ts SELECTS); a new one joins this test
      const v = scale(val, t.lo, t.hi), r = t.input === 'mirror' || t.input === 'lensStyle' ? LOOK.ranges[t.input] : null
      return app.param({ ...t, layer, node }, r ? Math.min(r[1], Math.max(r[0], Math.round(v))) : v)
    }
  }
  // Recheck the live ports on each message too. A mirror can take over before statechange.
  function selectInput(sender?: MidiIn) {
    let present = false, trialPresent = false, best = 0, selected: MidiIn | undefined
    access?.inputs.forEach(port => {
      if (port.state !== 'connected') return
      if (sender === port) present = true
      if (trial === port) trialPresent = true
      const rank = smcPriority(port.name)
      if (rank > best) { best = rank; selected = port }
    })
    if (!trialPresent || (selected && selected !== trial)) trial = undefined
    selected ??= trial
    if (primary && primary !== selected) {
      turns.delete(primary)
      app.stopStrobe?.()
    }
    primary = selected
    return sender && present && (sender === primary || !smcPriority(sender.name))
  }

  /** The connected inputs, listed and heard: on start and on every hot-plug. */
  let ports = new Set<MidiIn>()
  function scan() {
    if (!access) return
    const current = new Set<MidiIn>()
    selectInput()
    const smc = !!primary && smcPriority(primary.name) > 0
    const changed = smc !== state.smc || !!trial !== state.trial
    access.inputs.forEach(i => {
      if (i.state !== 'connected') return
      current.add(i)
      if (ports.has(i)) return
      const handle = (e: MIDIMessageEvent) => {
        if (!e.data || i.onmidimessage !== handle) return
        const active = selectInput(i)
        if (state.trial && !trial) scan() // restore the library before dispatch, even ahead of statechange
        if (active) dispatch(e.data, primary === i, i)
      }
      i.onmidimessage = handle
    })
    let lost = false
    for (const port of ports) if (!current.has(port)) {
      port.onmidimessage = null
      lost = true
    }
    ports = current
    const ordered = [...ports]
    set({ on: true, inputs: ordered.map(i => i.name || 'MIDI input'), error: null,
      ...(changed && (trial ? profile(undefined, true) : profile(store.load(), smc))),
      smc, primary: primary ? ordered.indexOf(primary) : -1, trial: !!trial,
      ...((lost || changed) && { learn: false, armed: null, conflict: [] }) })
  }

  return {
    /** A snapshot, replaced by every change (useSyncExternalStore). */
    get: () => state,
    onChange(cb: () => void) {
      subs.add(cb)
      return () => void subs.delete(cb)
    },
    /** Only an explicit click may request a new grant. A previous opt-in belongs to this browser, never the library. */
    async start(request: () => Promise<Access>, restore?: { safeStart: boolean; permission(): Promise<PermissionState> }) {
      if (access) return
      const id = ++attempt
      if (restore) {
        try {
          if (restore.safeStart || preferences?.getItem(ENABLED) !== '1' || await restore.permission() !== 'granted' || id !== attempt) return
        } catch { return } // unavailable permission query or storage: wait for an explicit click
      }
      try {
        const next = await request()
        if (id !== attempt) return
        access = next
      } catch (e) {
        if (id !== attempt) return
        return set({ error: (e as Error)?.name === 'NotAllowedError' ? 'MIDI blocked: allow it in the address bar' : 'no Web MIDI in this browser' })
      }
      access.onstatechange = scan
      scan()
      if (!restore && id === attempt) {
        try { preferences?.setItem(ENABLED, '1') } catch { set({ error: 'Не удалось запомнить подключение MIDI.' }) }
      }
    },
    stop() {
      attempt++
      if (access) access.onstatechange = null
      ports.forEach((i) => {
        i.onmidimessage = null
        void i.close?.() // frees the device for other apps (a Windows port is exclusive)
      })
      ports.clear()
      primary = undefined
      trial = undefined
      access = null
      set({ ...profile(store.load(), false), error: null, on: false, inputs: [], primary: -1, trial: false, learn: false, armed: null })
      try { preferences?.removeItem(ENABLED) } catch { set({ error: 'Не удалось отключить автоподключение MIDI.' }) }
    },
    tryPreset(snapshot: MidiState, index: number) {
      // A rescan can put an identically named replacement at the same index.
      if (snapshot !== state || !ready() || !canTryPreset(state, index)) return
      trial = [...ports][index]
      scan()
    },
    /** Return to the current library on request or when the dev mirror reloads. */
    load() {
      if (trial) {
        trial = undefined
        return scan()
      }
      set({ ...profile(store.load(), state.smc), learn: false, armed: null })
    },
    setLearn(learn: boolean, copyPreset = false) {
      if (learn && (!ready() || trial || (state.profile === 'preset' && !copyPreset))) return
      set({ learn, armed: null, error: null, conflict: [] })
    },
    /** Learn mode: `t` waits for the next control; the armed one again cancels. */
    arm(t: Target) {
      if (ready() && state.learn && target(t)) set({ conflict: [], error: null, armed: state.armed && targetId(state.armed) === targetId(t) ? null : t })
    },
    remove(i: number, copyPreset = false) {
      if (state.profile === 'preset' && !copyPreset && !state.learn) return
      save(state.maps.filter((_, j) => j !== i))
    },
    clear() {
      save([])
    },
    message: (bytes: ArrayLike<number>) => dispatch(bytes, false), press,
  }
}
