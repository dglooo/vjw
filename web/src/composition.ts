// One authored source. Fragments carry only choices, never routing or renderer state.
import { mapsError, type Maps } from './automation'
import type { SceneId } from './doc'
import { maskModes } from './scenes/stageMask'
import type { Cue } from './setlist'

export interface Fragment {
  bars: number
  preset?: string
  portrait?: 'photo' | 'phrase'
  mask?: Cue['mask'] | 'Grid'
  stageFx?: Cue['stageFx']
  camera?: 'hide'
  maps?: Maps
}
export interface Score { name: string; fragments: readonly Fragment[] }
export type SourceScore = Score & { scene: SceneId }
export type Composition = SourceScore & { id: string }

export const SLIT_LOOP_SCENE = 'builtin:slit-vision-ii'
export function eyesExample(): SourceScore {
  return {
    scene: SLIT_LOOP_SCENE, name: 'Глаза · 32 такта',
    fragments: [{
      bars: 32, portrait: 'phrase', preset: 'Phaser', mask: 'Off', camera: 'hide',
      maps: {
        eyeOrbit: { unit: 'ms', points: [
          { at: 0, source: 'hats', amount: 1, speed: 1.5 },
          { at: 4000, source: 'kick', amount: .9, speed: 1.2 },
        ] },
        phaserDepth: { unit: 'tick', points: [{ at: 0, source: 'fixed', amount: .65 }] },
      },
    }],
  }
}

/** Validated score, zero-based fragment. A held last fragment stays at its end. */
export function span({ fragments }: Score, at = 0) {
  let total = 0, ordinal = 0, start = 0
  for (let i = 0; i < fragments.length; i++) {
    if (at >= total) {
      ordinal = i
      start = total
    }
    total += fragments[i].bars
  }
  const end = start + fragments[ordinal].bars
  return { total, ordinal, start, end, local: Math.max(0, Math.min(at, end) - start) }
}

const MAX_BARS = Math.floor(Number.MAX_SAFE_INTEGER / 4)
export const validBars = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 && value <= MAX_BARS

const rec = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const nonblank = (x: unknown): x is string => typeof x === 'string' && !!x.trim()
const extra = (x: Record<string, unknown>, fields: string[]) => Object.keys(x).find(k => !fields.includes(k))
export const scoreFields = ['name', 'fragments']
export const fragmentFields = ['bars', 'preset', 'portrait', 'mask', 'stageFx', 'camera', 'maps']

function fragmentError(scene: SceneId, x: Record<string, unknown>) {
  const key = extra(x, fragmentFields)
  if (key !== undefined) return 'недопустимое поле ' + key
  if (!validBars(x.bars)) return 'нужно целое число тактов ≥ 1'
  if ('preset' in x && !nonblank(x.preset)) return 'нужно название пресета'
  if ('portrait' in x) {
    if (scene !== SLIT_LOOP_SCENE) return 'портрет доступен только в SLIT VISION II'
    if (x.portrait === 'photo') {
      if ('preset' in x) return 'фото исключает пресет'
    } else if (x.portrait !== 'phrase' || x.preset !== 'Phaser') return 'нужен портрет photo или phrase с Phaser'
  }
  if ('camera' in x && x.camera !== 'hide') return 'камера допускает только hide'
  if ('mask' in x && x.mask !== 'Grid' && !maskModes.some(m => m === x.mask)) return 'неизвестная маска'
  if ('stageFx' in x && x.stageFx !== 'scanlines' && x.stageFx !== 'vignette') return 'неизвестный эффект'
  return 'maps' in x ? mapsError(x, x.bars) : null
}

export function scoreError(scene: SceneId, score: unknown, expectedBars?: number): string | null {
  if (!nonblank(scene)) return 'нужна исходная сцена'
  if (!rec(score) || !nonblank(score.name) || score.name !== score.name.trim()) return 'проверьте название сцены'
  const key = extra(score, scoreFields)
  if (key !== undefined) return 'недопустимое поле ' + key
  if (!Array.isArray(score.fragments) || !score.fragments.length) return 'добавьте фрагмент'
  let total = 0
  for (const [i, f] of score.fragments.entries()) {
    const error = rec(f) ? fragmentError(scene, f) : 'нет данных'
    if (error) return `Фрагмент ${i + 1} · ${error}`
    total += f.bars
    if (!validBars(total)) return `Фрагмент ${i + 1} · слишком много тактов`
  }
  return expectedBars !== undefined && expectedBars !== total ? `нужно ${total} тактов` : null
}

/** A single bad item rejects the entire collection. */
export function parseCompositions(raw: unknown): Composition[] | string {
  if (!Array.isArray(raw)) return 'ожидался список сцен'
  const ids = new Set<string>()
  for (const [i, item] of raw.entries()) {
    const where = `Сцена ${i + 1} · `
    if (!rec(item)) return where + 'нужен идентификатор'
    const { scene, id, ...score } = item
    if (!nonblank(id)) return where + 'нужен идентификатор'
    if (ids.has(id)) return where + 'повтор идентификатора'
    ids.add(id)
    if (!nonblank(scene)) return where + 'нужна исходная сцена'
    const error = scoreError(scene, score)
    if (error) return where + error
  }
  return raw
}

// Session keys survive edits and reordering. Only value crosses the storage boundary.
let serial = 0
export function openScore({ name, scene, fragments }: SourceScore, base: Composition | null = null, index = 0) {
  const keys = fragments.map(() => ++serial)
  return {
    value: { name, scene, fragments: structuredClone(fragments) },
    keys, selected: keys[index] ?? keys[0], base, dirty: false,
  }
}
export type ScoreDraft = ReturnType<typeof openScore>

/** A fresh Builder may suggest the example, but never a private source or a substitute take. */
export function builderDraft(canTake: (id: SceneId) => boolean, previous?: ScoreDraft): ScoreDraft {
  if (previous && (previous.base || previous.dirty || canTake(previous.value.scene))) return previous
  return openScore(canTake(SLIT_LOOP_SCENE) ? eyesExample() : { scene: '', name: 'Новая сцена', fragments: [{ bars: 8 }] })
}

export function reviseClip(draft: ScoreDraft, key: number, action: 'add' | 'copy' | 'delete' | number | Fragment): ScoreDraft {
  const keys = draft.keys.slice(), fragments = draft.value.fragments.slice()
  const from = keys.indexOf(key)
  if (from < 0) return draft
  let selected = key
  if (action === 'add' || action === 'copy') {
    selected = ++serial
    keys.splice(from + 1, 0, selected)
    fragments.splice(from + 1, 0, action === 'copy' ? structuredClone(fragments[from]) : { bars: 8 })
  } else if (action === 'delete') {
    if (keys.length === 1) return draft
    keys.splice(from, 1)
    fragments.splice(from, 1)
    selected = keys[from] ?? keys[from - 1]
  } else if (typeof action === 'number') {
    if (action === from || action < 0 || action >= keys.length) return draft
    keys.splice(action, 0, ...keys.splice(from, 1))
    fragments.splice(action, 0, ...fragments.splice(from, 1))
  } else fragments[from] = action
  return { ...draft, value: { ...draft.value, fragments }, keys, selected, dirty: true }
}

export function prepareScore(draft: ScoreDraft, all: readonly Composition[], copy?: string, detached = false): SourceScore | string {
  const name = (copy ?? draft.value.name).trim()
  const base = copy === undefined ? draft.base : null
  if (base && !all.includes(base)) return 'Сцена изменилась. Откройте её заново или сохраните копию.'
  if (!detached && name !== base?.name && all.some(item => item.name === name)) return 'Сцена с таким именем уже есть.'
  const { scene, fragments } = draft.value
  return scoreError(scene, { name, fragments }) ?? { scene, name, fragments }
}
