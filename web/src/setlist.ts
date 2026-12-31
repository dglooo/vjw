// The set list (user 2026-11-20, backlog 9: the groundwork only): a named, ordered list of cues. A cue is a scene, an
// optional preset of it (presets.ts, by name), its length in bars or a hold (it stays until the next →), an optional
// transition into it (fx/catalog.ts `transitions`, by id), the switches it sets as it starts (step 2, user
// 2026-11-21): the text layers (X) and the analysis (A) on or off, absent: as they are, and an optional track time: a
// playing file crossing it starts the cue at once, the cue before holding until then (app.ts). An armed set's cues play
// on the bar lines in place of the playlist (director.ts arm). The sets are kept beside the marks (library.ts: vjw.sets, the
// dev mirror, the build's bake) and travel as set files (setFile / importSets). Pure.
import { mapFields } from './automation'
import { eyesExample, fragmentFields, scoreError, scoreFields, SLIT_LOOP_SCENE, span, validBars, type Score, type SourceScore } from './composition'
import type { SceneId } from './doc'
import { move } from './edit'
import { adjustForSource } from './editor/dnd'
import { maskModes } from './scenes/stageMask'

export interface Cue {
  scene: SceneId; preset?: string; bars: number | 'hold'; transition?: string; text?: boolean; analysis?: boolean; time?: number
  composition?: Score
  id?: string
  onDrop?: 'next' | { cueId: string }
  mask?: typeof maskModes[number]
  stageFx?: 'scanlines' | 'vignette'
}
export interface SetList { name: string; cues: Cue[] }
/** The lengths the Set menu offers, in bars (a file may hold any whole number). */
export const BARS = [1, 2, 4, 8, 16, 32, 48, 64, 128, 256]

export { SLIT_LOOP_SCENE, validBars }

export function readBars(text: string): number | null {
  const value = Number(text)
  return /^\d+$/.test(text) && validBars(value) ? value : null
}

const rec = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const name = (x: unknown) => x === undefined || (typeof x === 'string' && x !== '')
const validId = (x: unknown) => typeof x === 'string' && x.trim() !== ''
const fields = ['scene', 'bars', 'preset', 'transition', 'text', 'analysis', 'time', 'id', 'onDrop', 'mask', 'stageFx', 'composition'] as const

/** Canonical even after a save changes key order. Only called on arm or library notifications. */
export const recipeKey = (authored: readonly Cue[], rows: number[]) => JSON.stringify([authored, rows], [...fields, 'cueId', ...scoreFields, ...fragmentFields, ...mapFields])

export function cueError(x: unknown, has?: (id: SceneId) => unknown) {
  if (!rec(x)) return 'not a cue'
  if (typeof x.scene !== 'string' || !x.scene) return 'no scene id'
  if (has && !has(x.scene)) return `scene ${x.scene}: not in the library`
  if (x.bars !== 'hold' && !validBars(x.bars)) return `bars ${JSON.stringify(x.bars)}: a whole number ≥ 1 or "hold"`
  if ('composition' in x) {
    if (x.bars === 'hold') return 'для составной сцены нужна длина в тактах'
    for (const key of ['preset', 'mask', 'stageFx', 'onDrop']) if (key in x) return 'недопустимое поле ' + key
    const error = scoreError(x.scene, x.composition, x.bars)
    if (error) return error
  }
  if (!name(x.preset)) return 'preset: not a name'
  if (!name(x.transition)) return 'transition: not an id'
  for (const k of ['text', 'analysis']) if (x[k] !== undefined && typeof x[k] !== 'boolean') return `${k} ${JSON.stringify(x[k])}: true, false or absent`
  if (x.time !== undefined && !(typeof x.time === 'number' && x.time >= 0 && x.time < Infinity)) return `time ${JSON.stringify(x.time)}: seconds ≥ 0 or absent`
  if ('id' in x && !validId(x.id)) return 'id: expected a nonempty string'
  const action = x.onDrop
  if ('onDrop' in x && action !== 'next' && !(rec(action) && Object.keys(action).length === 1 && validId(action.cueId))) return 'onDrop: expected next or { cueId }'
  if ('mask' in x && !maskModes.some((m) => m === x.mask)) return 'mask: unknown mode'
  if ('stageFx' in x && x.stageFx !== 'scanlines' && x.stageFx !== 'vignette') return 'stageFx: expected scanlines or vignette'
  return null
}

/** Linked recipes are atomic. Keep missing scenes for rearm and resolve their links at playback only.
 *  Legacy lists still drop individual bad or absent rows. */
export function parseSets(x: unknown, has: (id: SceneId) => unknown = () => true): { sets: SetList[]; dropped: string[] } {
  const dropped: string[] = []
  const sets = (Array.isArray(x) ? x : []).flatMap((s: unknown, i): SetList[] => {
    if (!rec(s) || typeof s.name !== 'string' || !s.name.trim()) {
      dropped.push(`set ${i + 1}: no name`)
      return []
    }
    if (!Array.isArray(s.cues)) {
      dropped.push(`set "${s.name}": no cue list`)
      return []
    }
    const linked = s.cues.some((c: unknown) => rec(c) && ('id' in c || 'onDrop' in c || 'composition' in c))
    const ids = new Set<string>()
    const cues: Cue[] = []
    const reject = (k: number, why: string) => dropped.push(`set "${s.name}", cue ${k + 1}: ${why}`)
    for (const [k, c] of (s.cues as Cue[]).entries()) {
      const why = cueError(c, linked ? undefined : has)
      if (why) {
        reject(k, why)
        if (linked) return []
        continue
      }
      if (c.id) {
        if (ids.has(c.id)) {
          reject(k, 'id: duplicate')
          return []
        }
        ids.add(c.id)
      }
      const cue: Cue = { scene: c.scene, bars: c.bars }
      for (const f of fields) if (c[f] !== undefined) Object.assign(cue, { [f]: c[f] })
      if (c.composition) cue.composition = structuredClone(c.composition)
      if (typeof c.onDrop === 'object') cue.onDrop = { cueId: c.onDrop.cueId }
      cues.push(cue)
    }
    if (linked) for (const [k, c] of cues.entries()) {
      const dest = c.onDrop
      if (typeof dest === 'object' && (c.id === dest.cueId || !ids.has(dest.cueId))) {
        reject(k, c.id === dest.cueId ? 'onDrop: self reference' : 'onDrop: missing cueId')
        return []
      }
    }
    return [{ name: s.name, cues }]
  })
  return { sets, dropped }
}

/** The seconds of a cue's track time as the Set menu takes it, `m:ss` (store.ts clock's form); null: not that. */
export function seconds(text: string) {
  const m = /^(\d+):([0-5]\d)$/.exec(text.trim())
  return m ? +m[1] * 60 + +m[2] : null
}

/** A set file's text (the Set menu's export): `{ v: 1, sets }`; importSets reads it back. */
export const setFile = (sets: readonly SetList[]) => `${JSON.stringify({ v: 1, sets }, null, 2)}\n`

/** The sets of a set file's `text` (a bare list too, as vjw.sets holds), through the trust boundary (parseSets), to add
 *  after `have`: a name `have` or an earlier one of the file already takes gets ` (2)`, ` (3)`… (both kept). `dropped`:
 *  each left-out set or cue with its reason, or why the text is no set file. */
export function importSets(have: readonly SetList[], text: string): { sets: SetList[]; dropped: string[] } {
  let x: unknown
  try {
    x = JSON.parse(text)
  } catch (e) {
    return { sets: [], dropped: [`not a set file: ${(e as Error).message}`] }
  }
  const { sets, dropped } = parseSets(rec(x) ? x.sets : x)
  const taken = new Set(have.map((s) => s.name))
  return {
    sets: sets.map((s) => {
      let name = s.name
      for (let n = 2; taken.has(name); n++) name = `${s.name} (${n})`
      taken.add(name)
      return { ...s, name }
    }),
    dropped,
  }
}

/** `cues` with the one at `from` moved to a drop's insert index `at`, counted in the list as it stands (0: before the
 *  first, the length: past the last; editor/dnd.ts insertIndex). */
export function reorder(cues: readonly Cue[], from: number, at: number) {
  const out = [...cues]
  move(out, from, adjustForSource(at, from))
  return out
}

function freshId(cues: readonly Cue[]) {
  const taken = new Set(cues.map((c) => c.id))
  let n = 1
  while (taken.has(String(n))) n++
  return String(n)
}

/** Row indices are authored, zero-based. Off removes the field. */
export function targetDrop(cues: readonly Cue[], from: number, to: number | 'next' | null) {
  const out = [...cues]
  const cue = { ...out[from] }
  if (cue.composition && to !== null) throw new RangeError('A composition cannot route drops')
  if (to === null) delete cue.onDrop
  else if (to === 'next') cue.onDrop = to
  else {
    if (from === to || !out[to]) throw new RangeError('Invalid drop destination')
    if (!out[to].id) out[to] = { ...out[to], id: freshId(cues) }
    cue.onDrop = { cueId: out[to].id! }
  }
  out[from] = cue
  return out
}

export function duplicateCue(cues: readonly Cue[], index: number) {
  const copy = structuredClone(cues[index])
  if (copy.composition) delete copy.id
  else copy.id = freshId(cues)
  return cues.toSpliced(index + 1, 0, copy)
}

export function deleteCue(cues: readonly Cue[], index: number) {
  const { id } = cues[index]
  let cleared = 0
  const rest = cues.toSpliced(index, 1).map((c) => {
    if (typeof c.onDrop !== 'object' || c.onDrop.cueId !== id) return c
    const copy = { ...c }
    delete copy.onDrop
    cleared++
    return copy
  })
  return { cues: rest, cleared }
}

export const SLIT_LOOP_NODE = 'native/slit-vision-ii'
const slitLoopName = 'SLIT VISION II loop'
const slitRows = [
  { preset: 'Clean Drop', bars: 8, mask: 'Scene', target: 3 },
  { preset: 'Original', bars: 16, mask: 'Fine slits', stageFx: 'scanlines', target: 3 },
  { preset: 'Phaser', bars: 16, mask: 'Scene', target: 4 },
  { preset: 'Clean Drop', bars: 16, mask: 'Scene', stageFx: 'vignette', target: 3 },
  { preset: 'Original', bars: 8, mask: 'Vertical', target: 3 },
] as const satisfies readonly (Omit<Cue, 'scene'> & { target: number })[]

export function slitLoop(have: readonly SetList[], ref: string | undefined, presets: readonly string[]): SetList | undefined {
  if (ref !== SLIT_LOOP_NODE || !slitRows.every(({ preset }) => presets.includes(preset))) return
  let name = slitLoopName
  for (let n = 2; have.some((s) => s.name === name); n++) name = `${slitLoopName} (${n})`
  return {
    name,
    cues: slitRows.map(({ target, ...row }, i) => ({
      ...row, scene: SLIT_LOOP_SCENE, id: String(i + 1), onDrop: { cueId: String(target) },
    })),
  }
}

/** The bar's line for the armed set's cue `i` (from 0) of `n`: `cue 3 / 12 · 7 bars left`, `left` Infinity: a hold;
 *  not `sure`: timed, not on the bar lines (director.ts cueBpm). */
export const readout = (i: number, n: number, left: number, sure: boolean) =>
  `cue ${i + 1} / ${n} · ${left === Infinity ? 'hold' : `${sure ? '' : '≈ '}${left} bar${left === 1 ? '' : 's'} left`}`

// Studio keys exist only in this tab. Persisting an id would opt even a manual Set into automation.
let serial = 0
export interface Draft {
  base: SetList | null
  value: SetList
  keys: number[]
  gaps: Record<number, number> // Empty bars after each shortened Studio row, by session key.
  selected: number | null
  dirty: boolean
}

export function suggestName(sets: readonly SetList[], stem = 'Новый сет') {
  let name = stem
  for (let n = 2; sets.some(s => s.name.trim() === name); n++) name = stem + ' (' + n + ')'
  return name
}

export function openDraft(sets: readonly SetList[], base: SetList | null, row = 0): Draft {
  const value = base ? structuredClone(base) : { name: suggestName(sets), cues: [] }
  const keys = value.cues.map(() => ++serial)
  return { base, value, keys, gaps: {}, selected: keys[row] ?? keys[0] ?? null, dirty: false }
}

export function eyesStarter(have: readonly SetList[], ref: string | undefined, presets: readonly string[]): SetList | undefined {
  if (ref !== SLIT_LOOP_NODE || !presets.includes('Phaser')) return
  const source = eyesExample()
  return { name: suggestName(have, source.name), cues: [compositionCue(source)] }
}

export function compositionCue(source: SourceScore): Cue {
  const { scene, name, fragments } = source
  return { scene, bars: span(source).total, composition: structuredClone({ name, fragments }) }
}

export function appendComposition(draft: Draft, source: SourceScore): Draft {
  return appendRow(draft, compositionCue(source))
}

export function replaceComposition(draft: Draft, key: number, expected: Cue, source: SourceScore, running: SetList | null): Draft | string {
  if (running) return liveConflict
  const i = draft.keys.indexOf(key)
  if (i < 0 || draft.value.cues[i] !== expected || !expected.composition) return staleConflict
  const row = { ...expected, ...compositionCue(source) }
  const cues = draft.value.cues.toSpliced(i, 1, row)
  return { ...draft, value: { ...draft.value, cues }, selected: key, dirty: true }
}

export function appendScene(draft: Draft, scene: SceneId): Draft {
  return appendRow(draft, { scene, bars: 'hold' })
}

function appendRow(draft: Draft, cue: Cue): Draft {
  const selected = ++serial
  const value: SetList = { ...draft.value, cues: [...draft.value.cues, cue] }
  return { ...draft, value, keys: [...draft.keys, selected], selected, dirty: true }
}

export function reviseRow(draft: Draft, key: number, action: number | 'copy' | 'delete' | Cue[]): Draft {
  const from = draft.keys.indexOf(key)
  if (from < 0) return draft
  let { keys, value: { cues } } = draft
  let selected: number | null = key
  if (typeof action === 'number') {
    const to = adjustForSource(action, from)
    if (to === from || to < 0 || to >= keys.length) return draft
    keys = keys.toSpliced(from, 1).toSpliced(to, 0, key)
    cues = reorder(cues, from, action)
  } else if (action === 'copy') {
    selected = ++serial
    keys = keys.toSpliced(from + 1, 0, selected)
    cues = duplicateCue(cues, from)
  } else if (action === 'delete') {
    if (draft.gaps[key]) return draft
    keys = keys.toSpliced(from, 1)
    selected = keys[from] ?? keys.at(-1) ?? null
    cues = deleteCue(cues, from).cues
  } else {
    if (key !== draft.selected) return draft
    cues = action
  }
  return { ...draft, value: { ...draft.value, cues }, keys, selected, dirty: true }
}

export const canApplyBars = (cue: Cue) => !cue.composition && validBars(cue.bars)

export const gapWarning = 'Заполните пустые места перед сохранением.'
export const hasGaps = (draft: Draft) => Object.keys(draft.gaps).length > 0

export function editFields(draft: Draft, cues: Cue[], playable: (cue: Cue) => boolean): Draft | string {
  const key = draft.selected
  if (key === null) return draft
  const row = draft.keys.indexOf(key)
  const before = draft.value.cues[row]
  const edited = cues[row]
  if (!before || !edited) return draft
  const next = reviseRow(draft, key, cues)
  if (before.bars === edited.bars || before.composition || edited.composition || !validBars(before.bars)) return next
  const gap = draft.gaps[key] ?? 0
  if (!validBars(edited.bars)) return gap ? gapWarning : next
  if (!gap && !playable(edited)) return next
  const budget = before.bars + gap
  if (gap && edited.bars > budget && row < cues.length - 1) return 'До следующей строки доступно тактов — ' + budget
  if (!gap && edited.bars >= budget) return next
  const gaps = { ...draft.gaps }
  if (edited.bars < budget) gaps[key] = budget - edited.bars
  else delete gaps[key]
  return { ...next, gaps }
}

export function fillGap(draft: Draft, key: number, scene: SceneId): Draft {
  const bars = draft.gaps[key]
  const row = draft.keys.indexOf(key)
  if (!bars || row < 0) return draft
  const gaps = { ...draft.gaps }
  delete gaps[key]
  const selected = ++serial
  const keys = draft.keys.toSpliced(row + 1, 0, selected)
  const cues = draft.value.cues.toSpliced(row + 1, 0, { scene, bars })
  return { ...draft, gaps, keys, selected, value: { ...draft.value, cues }, dirty: true }
}

export function applySelectedBars(draft: Draft): Draft {
  if (hasGaps(draft)) return draft
  const { selected, keys, value } = draft
  if (selected === null) return draft
  const source = value.cues[keys.indexOf(selected)]
  if (!source || !canApplyBars(source)) return draft
  let changed = false
  const cues = value.cues.map(cue => {
    if (cue.composition || cue.bars === source.bars) return cue
    changed = true
    return { ...cue, bars: source.bars }
  })
  return changed ? reviseRow(draft, selected, cues) : draft
}

export const liveConflict = 'Сначала остановите сет или сохраните копию.'
export const staleConflict = 'Сет изменён или удалён. Откройте сет заново или сохраните копию.'

export function prepareDraft(draft: Draft, sets: readonly SetList[], running: SetList | null, copy?: string) {
  if (hasGaps(draft)) return gapWarning
  const { base, value } = draft
  const overwrite = base && copy === undefined
  const index = overwrite ? sets.indexOf(base) : sets.length
  if (index < 0) return staleConflict
  if (overwrite && base === running) return liveConflict
  const name = (copy ?? value.name).trim()
  if (!name) return 'Введите название сета.'
  const unchanged = overwrite && name === base.name.trim()
  if (!unchanged && sets.some(s => s.name.trim() === name)) return 'Такой сет уже есть. Выберите другое название.'
  const saved = { ...value, name: unchanged ? base.name : name }
  return { saved, next: sets.toSpliced(index, overwrite ? 1 : 0, saved) }
}
