// The scene library (design E4, contract CP6): the user's scenes in IndexedDB, the user's stars over the built-ins and
// the list's marks, view and group in localStorage, the autopilot's public pool, and JSON files out and in:
// every user scene in one, or one scene (GPU engine 8.2). The browser side is six seams (`Db`, `Kv`, `download`,
// `Disk`, `known`, `drop`), so the logic runs in Vitest without a browser.
import mixText from '../../docs/VJ-MIX-32.json?raw'
import { ring } from './aidb'
import { pointBits, SOURCE_IDS } from './bind'
import { checkScene } from './check'
import { parseCompositions, type Composition, type SourceScore } from './composition'
import { inFile, parseScene, type LibraryFile, type SceneDoc, type SceneId } from './doc'
import { dirty, docs } from './edit'
import { DRAW_REF, readsPoints, splitToy, type Issue } from './fx/toy'
import type { Value } from './fx/types'
import type { Preset } from './presets'
import { BUILTIN } from './scenes/builtin'
import { importSets, parseSets, type SetList } from './setlist'
import { hasWorld, safeName } from './shaderfile'
import { checkSize, codec, encodedLength, type Bundle, type Imported } from './world/portable'
import { createSceneDb, worldKeys, type WorldAssets } from './worldAssets'

export interface Db {
  all(): Promise<unknown[]>
  blob?(key: string): Promise<Blob | undefined>
  put(doc: SceneDoc, blobs?: WorldAssets): Promise<unknown>
  commit?(docs: readonly SceneDoc[], blobs?: WorldAssets): Promise<unknown>
  del(id: SceneId): Promise<unknown>
}
type Kv = Pick<Storage, 'getItem' | 'setItem'>
/** Dev only (vite.config.ts): web/scene-marks.json. `read` resolves to its JSON, or null when there is none, and
 *  rejects when it cannot be read. */
export interface Disk { read(): Promise<unknown>; write(text: string): void }

const STARS = 'vjw.stars' // { [built-in id]: boolean }: the user's stars over the built-ins' own
/** The list's marks on a scene (user 2026-11-19), apart from the stars, not exported: each a localStorage [scene id]
 *  (the favourites under the editor's old key), mirrored in dev to web/scene-marks.json with the stars, for the lead to
 *  act on and for a build's defaults (user 2026-11-20). */
export type Mark = 'favourite' | 'trash' | 'rework'
const MARKS: Record<Mark, string> = { favourite: 'vjw.favs', trash: 'vjw.trash', rework: 'vjw.rework' }
const MARK_IDS = Object.keys(MARKS) as Mark[]
/** What the list shows: every scene but the trashed, or one mark's scenes (the trash's; the others less the trashed). */
export type View = 'all' | Mark
const VIEW = 'vjw.view'
const PERSISTED = 'vjw.persisted' // set once navigator.storage.persist() is granted
const PRESETS = 'vjw.presets' // { [ref]: Preset[] }: the user's presets (presets.ts), kept and mirrored as the marks
const MIDI = 'vjw.midi' // the MIDI mappings (midi.ts parses them): kept, mirrored and baked as the presets
const COMPOSITIONS = 'vjw.compositions'
const SETS = 'vjw.sets' // the set lists (setlist.ts): kept, mirrored and baked as the presets
const PRESET_FAVS = 'vjw.presetFavs' // { [ref]: preset names }: the ☆ on a preset (ui/Presets.tsx), kept, mirrored and baked as the presets
/** The list's order, so the playlist's (user 2026-11-19: ←/→ as the list stands): by name, then id. */
export const byName = (a: SceneDoc, b: SceneDoc) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
/** The show's first scene (user 2026-11-21: «первая сцена должна быть у нас Флекс, и погнали по алфавиту»): a playlist
 *  it is in starts on it, the rest by name. */
export const OPENER: SceneId = 'builtin:milk-adam-eatit-fx-2-martin-disco-mix-lodus-geiss-ludicrous-speed-flexi-aderrasi-n-hexcollie'
/** The scene ids of a stored or filed mark; none from a corrupt value. */
const ids = (x: unknown): ReadonlySet<string> => new Set(Array.isArray(x) ? x.filter((s) => typeof s === 'string') : [])
const rec = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const value = (v: unknown): v is Value => typeof v === 'number' || typeof v === 'boolean' || (Array.isArray(v) && v.every((x) => typeof x === 'number'))
/** The user's presets of a stored or filed value: a corrupt preset (no name, a value that is no input value) is left out. */
const presetsOf = (x: unknown): Record<string, Preset[]> =>
  rec(x)
    ? Object.fromEntries(
        Object.entries(x)
          .map(([ref, ps]) => [ref, Array.isArray(ps) ? ps.filter((p): p is Preset => rec(p) && typeof p.name === 'string' && rec(p.values) && Object.values(p.values).every(value)) : []] as const)
          .filter(([, ps]) => ps.length),
      )
    : {}
/** The preset favourites of a stored or filed value: each ref's names, a name that is no string left out. */
const favsOf = (x: unknown): Record<string, string[]> =>
  rec(x)
    ? Object.fromEntries(
        Object.entries(x)
          .map(([ref, ns]) => [ref, Array.isArray(ns) ? ns.filter((n): n is string => typeof n === 'string') : []] as const)
          .filter(([, ns]) => ns.length),
      )
    : {}
const CAMERA = new Set(['native/camera', 'native/outline', 'native/face-cuts', 'native/the-choir'])
/** A camera node or a masked layer: with no camera its person layers fade out and it repeats its other layers. */
const needsCamera = (d: SceneDoc) => d.layers.some((l) => l.mask || [l.gen, ...l.fx].some((n) => CAMERA.has(n.ref)))
/** A points scene (tracking C10): a native that requires tracking, a toy reading `hands` or `face`, or a
 *  binding of a layer, a node or the post to a hand or face source. */
export const needsPoints = (d: SceneDoc) => {
  const nodes = [...d.layers.flatMap((l) => [l.gen, ...l.fx]), ...(d.post ? [d.post] : [])]
  const binds = [...d.layers.map((l) => l.bind), ...nodes.map((n) => n.bind)].flatMap((b) => Object.values(b ?? {}))
  return nodes.some((n) => n.ref === 'native/the-choir' || (n.ref.startsWith('toy/') && readsPoints(splitToy(n.code ?? '', new Map()).passes))) ||
    binds.some((b) => b && pointBits(b.source))
}
export const isBuiltin = (id: SceneId) => id.startsWith('builtin:')
const byCreated = (a: SceneDoc, b: SceneDoc) => (a.created ?? 0) - (b.created ?? 0)
const uses = (d: SceneDoc, prefix: string) => d.layers.some((l) => [l.gen, ...l.fx].some((n) => n.ref.startsWith(prefix)))
const vs2 = (d: SceneDoc) => uses(d, 'syn/')
const vs3 = (d: SceneDoc) => uses(d, 'native/vs3-')
/** The list's groups (user 2026-11-20), read off a scene's nodes, never tagged: a scene sits in each one it matches.
 *  vs2: the donor's synScenes; vs3: the friends' three.js scenes; ours: a generator of ours in a scene of neither. */
export const GROUPS = {
  milk: (d: SceneDoc) => uses(d, 'milk/'),
  ours: (d: SceneDoc) => !vs2(d) && !vs3(d) && d.layers.some((l) => /^(native|own|isf|toy)\//.test(l.gen.ref)),
  vs2,
  vs3,
  camera: (d: SceneDoc) => needsCamera(d) || d.layers.some(l => l.gen.ref === 'native/dead-signal' || l.gen.ref === 'native/alter-ego' || l.gen.ref === 'native/membrane' || l.gen.ref === 'native/black-gravity' || l.gen.ref === 'native/wall-of-eyes' || l.gen.ref === 'native/stereo-lenses' || l.gen.ref === 'native/split-flap' || l.gen.ref === 'native/unzip' || l.gen.ref === 'native/iris-core' || l.gen.ref === 'native/shadow' || l.gen.ref === 'native/short-circuit' || l.gen.ref === 'native/atletika-dj' || l.gen.ref === 'native/ridgeline' || l.gen.ref === 'native/canopy-cam' || l.gen.ref === 'native/escape-cam' || l.gen.ref === 'native/cinder' || l.gen.ref === 'native/latemirrors' || l.gen.ref === 'native/manyhands' || l.gen.ref === 'native/atletika-volt' || l.gen.ref === 'native/black-box-red-shift-three' || l.gen.ref === 'native/black-box-tesseract' || l.gen.ref === 'native/black-box-live' || l.gen.ref === 'native/black-box' || (l.gen.ref === 'native/negative-type' && !l.gen.values?.style) || l.gen.ref === 'native/echo-skin' || l.gen.ref === 'native/slit-vision' || l.gen.ref === 'native/facets'),
  mine: (d: SceneDoc) => !isBuiltin(d.id),
}
/** What the list shows of the view: every group, or one group's scenes. */
export type Group = 'all' | keyof typeof GROUPS
const GROUP = 'vjw.group'

/** Browser-only. An absent list stays selected and empty until the operator chooses another source. */
const ROTATION = 'vjw.rotation.v1'
export interface Rotation {
  readonly source: 'all' | 'favourite' | `group:${keyof typeof GROUPS}` | `list:${string}`
  readonly order: 'ordered' | 'shuffle'
  readonly privateIds: readonly SceneId[]
  readonly lists: readonly { readonly id: string; readonly name: string; readonly ids: readonly SceneId[] }[]
}
const defaultRotation = (view: View = 'all'): Rotation => ({
  source: view === 'favourite' ? view : 'all', order: 'ordered', privateIds: [], lists: [],
})

function rotationOf(x: unknown): Rotation {
  const validId = (id: unknown): id is string => typeof id === 'string' && !!id.trim()
  const unique = (a: unknown) => {
    if (!Array.isArray(a) || !a.every(validId)) throw Error('Проверьте идентификаторы сцен.')
    return [...new Set(a)]
  }
  const source = (s: unknown): s is Rotation['source'] =>
    s === 'all' || s === 'favourite' || (typeof s === 'string' && (
      (s.startsWith('group:') && Object.hasOwn(GROUPS, s.slice(6))) || (s.startsWith('list:') && validId(s.slice(5)))
    ))
  if (!rec(x) || !source(x.source) || (x.order !== 'ordered' && x.order !== 'shuffle') || !Array.isArray(x.lists))
    throw Error('Проверьте настройки ротации.')
  const keys = new Set<string>(), names = new Set<string>()
  const lists = x.lists.map((list) => {
    if (!rec(list) || !validId(list.id) || keys.has(list.id)) throw Error('Проверьте идентификаторы списков.')
    if (!validId(list.name)) throw Error('Введите название списка.')
    const name = list.name.trim()
    if (names.has(name.toLowerCase())) throw Error('Список с таким названием уже есть.')
    keys.add(list.id)
    names.add(name.toLowerCase())
    return { id: list.id, name, ids: unique(list.ids) }
  })
  return { source: x.source, order: x.order, privateIds: unique(x.privateIds), lists }
}

/** Saving a star or a title republishes a saved scene without changing the active render. */
export function sameRender(a: SceneDoc, b: SceneDoc) {
  return a === b || (a.id === b.id && a.genre === b.genre &&
    JSON.stringify(a.layers) === JSON.stringify(b.layers) && JSON.stringify(a.post) === JSON.stringify(b.post))
}

const LEGACY_FX = new Set(['isf/Mirror', 'isf/Kaleidoscope', 'own/feedback-zoom'])
/** The refs deleted with the user's trash built-ins (2026-11-21): a stored user scene on one is left out at load. */
const GONE = new Set(['own/fractal', 'own/liquid-chrome', 'own/sdf-shapes', 'own/tunnel-mesh', 'own/wave-landscape', 'isf/Worley Cells', 'milk/flexi-martin-geiss-painterly-rogue-wave-strike-color-emboss-mix'])
/** C8 (plan_vs3_engine S4.1): a vs3 copy saved before the post chain approximated the chain's fold and feedback with
 *  these layer fx. They stay; `trails: 0, mirror: 0` on the vs3 node turn the chain's feedback and fold off, so the two
 *  never run together. Per layer holding one of the fx: each `native/vs3-` node, the generator or a filter (Limitless),
 *  with neither knob in its values. In place.
 *  ponytail: a doc saved after the chain that adds one of the fx to a vs3 layer with both knobs untouched reads as legacy
 *  at its next save or load; one knob edit restores it. Upgrade path: a `v: 2` stamp at the next SceneDoc format change. */
export function chainOffForLegacy(d: SceneDoc) {
  for (const { gen, fx } of d.layers) {
    const nodes = [gen, ...fx]
    if (nodes.some((n) => LEGACY_FX.has(n.ref)))
      for (const n of nodes) if (n.ref.startsWith('native/vs3-') && n.values?.trails === undefined && n.values?.mirror === undefined) n.values = { ...n.values, trails: 0, mirror: 0 }
  }
  return d
}

/** A user scene, checked as an import is, so whatever is stored loads back; a legacy vs3 copy comes chain-off. A
 *  built-in's id is not a user scene's. */
function own(x: unknown) {
  const d = parseScene(x)
  if (isBuiltin(d.id)) throw new Error(`id: ${d.id} is a built-in, save it as a new scene`)
  return chainOffForLegacy(d)
}

/** What checkScene knows of the app: the defs, the binding sources, the reference draw size. */
type Known = Parameters<typeof checkScene>[1]
/** The app's, read at each Import (plan 8.1's note): the catalog and gl/finish's `finish` (no catalog entry), the
 *  sources with the user's custom bands, the reference draw size (DRAW_REF: the same at every window size, mode, scale
 *  and profile, so a verdict never moves with them; design_hw_profiles rule 4). Imported on use: a static import would
 *  load the natives (GL, Butterchurn) and app.ts into every module and test that imports the library. Also the AI's
 *  contract and scene.check (Shader.tsx, GPU engine 10.2). */
export async function appKnown(): Promise<Known> {
  const [{ catalog }, { finish }, { settings }] = await Promise.all([import('./fx/catalog'), import('./gl/finish'), import('./app')])
  return { refs: new Map([...catalog, [finish.id, finish]]), sources: [...SOURCE_IDS, ...settings.get().custom.map((b) => b.id)], size: DRAW_REF }
}
/** An issue as Import shows it: `<field path>: <problem>`, a code issue's pass and line (`B:12 `) before the problem. */
const said = (x: Issue) => `${x.at ? `${x.at}: ` : ''}${x.pass ? `${x.pass}${x.line ? `:${x.line}` : ''} ` : x.line ? `line ${x.line}: ` : ''}${x.msg}`

function portable(input: Blob): Promise<Imported>
function portable(input: Bundle): Promise<Blob>
async function portable(input: Blob | Bundle): Promise<Blob | Imported> {
  if (typeof Worker === 'undefined') return codec(input) // Vitest
  const worker = new Worker(new URL('./world/portable.worker.ts', import.meta.url), { type: 'module' })
  try {
    return await new Promise<Blob | Imported>((resolve, reject) => {
      worker.onmessage = ({ data }) => data.error ? reject(Error(data.error)) : resolve(data.result)
      worker.onerror = e => reject(Error(e.message || 'Could not process the library file.'))
      worker.onmessageerror = () => reject(Error('Could not read the library file.'))
      worker.postMessage(input)
    })
  } finally {
    worker.terminate()
  }
}

function legacyJSON(data: SceneDoc | LibraryFile) {
  if (('scenes' in data ? data.scenes : [data]).some(hasWorld)) throw Error('Use a World bundle to include the models.')
  const text = JSON.stringify(data, null, 2)
  checkSize(new Blob([text]).size)
  return text
}

/** `baked`: the build's defaults, web/scene-marks.json's marks and stars (vite.config.ts __VJW_MARKS__, user 2026-11-20):
 *  what a visitor with empty storage starts from. A stored mark or star beats them; they beat a built-in's own star.
 *  `known`: checkScene's facts at an Import. `drop`: a deleted scene's AI versions out (aidb.ts ring, plan 10.4). */
export function createLibrary(db: Db, kv: Kv, download: (name: string, text: string) => void, disk?: Disk, baked?: unknown, known: () => Promise<Known> = appKnown, drop: (id: SceneId) => Promise<unknown> = async () => {}) {
  const base = rec(baked) ? baked : {}
  const baseStars = rec(base.stars) ? base.stars : {}
  const user = new Map<SceneId, SceneDoc>()
  const subs = new Set<(invalid: readonly SceneId[]) => void>()
  const notify = (invalid: readonly SceneId[] = []) => subs.forEach((cb) => cb(invalid))
  let status: 'loading' | 'ready' | 'failed' = 'loading'
  let loadError: string | null = null
  let reloadMidi: (() => void) | undefined
  const ready = () => status === 'ready'
  const reason = (e: unknown) => e instanceof Error ? e.message : String(e)
  function persist(key: string, candidate: unknown): string | null {
    if (!ready()) return loadError ?? 'Библиотека загружается.'
    try {
      const text = JSON.stringify(candidate)
      if (text === undefined) return 'Некорректные данные.'
      kv.setItem(key, text)
      return null
    } catch (e) {
      return `Не удалось сохранить в браузере. ${reason(e)}`
    }
  }
  let stars: Record<string, unknown> = {}
  try {
    stars = { ...JSON.parse(kv.getItem(STARS) ?? '{}') }
  } catch {
    // no localStorage, or a corrupt value: the built-ins' own stars
  }
  const stored = (key: string): unknown => {
    try {
      const text = kv.getItem(key)
      // Only absent data may activate a default. Preserve explicit nulls and empty lists.
      if (key === MIDI && text === null) return base.midi
      if (key === SETS && text === null) return base.sets
      return JSON.parse(text ?? 'null')
    } catch (e) {
      if (key === SETS || key === MIDI) loadError = `Не удалось прочитать ${key}. ${reason(e)}`
      return null
    }
  }
  let marks = Object.fromEntries(MARK_IDS.map((m) => [m, ids(stored(MARKS[m]) ?? base[m])])) as Record<Mark, ReadonlySet<string>>
  const keep = (m: Mark) => kv.setItem(MARKS[m], JSON.stringify([...marks[m]]))
  let presets = presetsOf(stored(PRESETS) ?? base.presets)
  let midi = stored(MIDI)
  let preserveInvalidMidi = false
  /** The sets of a stored or filed value; a bad one or a bad cue (`has`: on a scene it says no to) is left out with a
   *  console warning. */
  const setsOf = (x: unknown, has?: (id: SceneId) => unknown) => {
    const { sets, dropped } = parseSets(x, has)
    for (const why of dropped) console.warn(`set list: ${why} (left out)`)
    return sets
  }
  // Optional collection faults must not disable ordinary Studio. Never mirror a partial library.
  let compositions: Composition[] | undefined
  const empty: readonly Composition[] = []
  const compositionSubs = new Set<() => void>()
  let compositionError: string | null = null
  const blockCompositions = (source: string, e: unknown) => {
    compositionError ??= `${source} · ${reason(e)}. Запись сцен и общего файла остановлена. Исправьте данные и перезагрузите страницу.`
  }
  function hydrate(source: string, raw: unknown, cache = false) {
    const parsed = parseCompositions(raw)
    if (typeof parsed === 'string') return blockCompositions(source, parsed)
    if (cache) {
      if (compositionError) return
      try { kv.setItem(COMPOSITIONS, JSON.stringify(parsed)) }
      catch (e) { return blockCompositions(source, e) }
    }
    compositions = parsed
  }
  if ('compositions' in base) hydrate('Сборка · compositions', base.compositions)
  try {
    const local = kv.getItem(COMPOSITIONS)
    if (local !== null) hydrate(COMPOSITIONS, JSON.parse(local))
  } catch (e) { blockCompositions(COMPOSITIONS, e) }
  // Keep the starter out of the mirror until the first successful Set edit.
  const source = stored(SETS)
  let sets = source === undefined ? undefined : setsOf(source)
  let starter: SetList[] = []
  let presetFavs = favsOf(stored(PRESET_FAVS) ?? base.presetFavs)
  /** web/scene-marks.json's text: each mark's ids, sorted, then the user's stars over the built-ins, by id, then the
   *  user's presets, MIDI mappings, sets and preset favourites when there are any. */
  const file = () => {
    const on = Object.entries(stars).filter(([, s]) => typeof s === 'boolean').sort(([a], [b]) => (a < b ? -1 : 1))
    const includeMidi = Array.isArray(midi) ? midi.length > 0 : preserveInvalidMidi
    const f = { ...Object.fromEntries(MARK_IDS.map((m) => [m, [...marks[m]].sort()])), stars: Object.fromEntries(on), ...(Object.keys(presets).length && { presets }), ...(includeMidi && { midi }), ...(sets?.length && { sets }), ...(compositions && { compositions }), ...(Object.keys(presetFavs).length && { presetFavs }) }
    return `${JSON.stringify(f, null, 2)}\n`
  }
  /** Dev: load() reads the file first, as it wins; a change before that is not written, so a hand edit survives. */
  const save = () => {
    if (!ready() || !disk || compositionError) return
    try { disk.write(file()) } catch (e) { console.error('marks', e) }
  }
  const compositionBlock = () => ready() ? compositionError : loadError ?? 'Библиотека загружается.'
  const stale = 'Сцена изменена или удалена. Откройте сцену заново или сохраните копию.'
  function writeCompositions(next: Composition[]) {
    const parsed = parseCompositions(next)
    if (typeof parsed === 'string') return parsed
    const error = persist(COMPOSITIONS, parsed)
    if (error) return error
    compositions = parsed
    save()
    compositionSubs.forEach(cb => cb())
    return null
  }
  const keepPresets = (next: Record<string, Preset[]>) => {
    presets = next
    kv.setItem(PRESETS, JSON.stringify(presets))
    save()
    notify()
  }
  const v = stored(VIEW)
  let view = (typeof v === 'string' && Object.hasOwn(MARKS, v) ? v : 'all') as View
  const g = stored(GROUP)
  let group = (typeof g === 'string' && Object.hasOwn(GROUPS, g) ? g : 'all') as Group
  let rotation = defaultRotation()
  let rotationError: string | null = null
  function readRotation() {
    try {
      const raw = kv.getItem(ROTATION)
      const next = raw === null ? defaultRotation(view) : rotationOf(JSON.parse(raw))
      // Migrate once. Browsing Favourites later must never change the live source on reload.
      if (raw === null) kv.setItem(ROTATION, JSON.stringify(next))
      rotation = next
      rotationError = null
    } catch (e) {
      rotationError = `Не удалось загрузить ротацию. ${reason(e)}`
    }
  }
  function writeRotation(next: Rotation) {
    const error = persist(ROTATION, next)
    if (error) return error
    rotation = next
    rotationError = null
    notify()
    return null
  }
  // The built-ins with their stars: our own shallow copies, so a star changes in place.
  const builtin = new Map<SceneId, SceneDoc>(BUILTIN.map((b) => [b.id, { ...b }]))
  /** Each built-in's star: the user's, else the build's default, else its own. */
  const restar = () => {
    for (const b of BUILTIN) {
      const s = [stars[b.id], baseStars[b.id]].find((x) => typeof x === 'boolean')
      builtin.get(b.id)!.star = typeof s === 'boolean' ? s : b.star
    }
  }
  restar()
  const all = () => [...user.values()].sort(byCreated)
  const get = (id: SceneId): SceneDoc | undefined => user.get(id) ?? builtin.get(id)
  /** The scenes view `w` lists of group `g`, built-in and user alike, in the list's order. */
  function listed(w: View = view, g: Group = group, visible?: (id: SceneId) => boolean) {
    const { trash } = marks
    const shows = (d: SceneDoc) => (w === 'trash' ? trash.has(d.id) : !trash.has(d.id) && (w === 'all' || marks[w].has(d.id)))
    return [...builtin.values(), ...user.values()].filter((d) =>
      (!visible || visible(d.id)) && shows(d) && (g === 'all' || GROUPS[g](d))).sort(byName)
  }
  // A deleted saved scene must never reappear as a New draft via the editor's in-memory copy.
  const removed = new Set<SceneId>()
  const quarantine = new class extends Set<SceneId> {
    override add(id: SceneId) {
      if (!this.has(id)) {
        super.add(id)
        notify([id])
      }
      return this
    }
  }()
  const visible = (id: SceneId) => ready() && !rotationError && !rotation.privateIds.includes(id)
  const isPublic = (id: SceneId) => visible(id) && !!get(id)
  // Editor, its thumbnails and Panel keep the original order, including public trash.
  const publicScenes = () => [...builtin.values(), ...all()].filter(d => isPublic(d.id))
  const publicListed = (w: View = view, g: Group = group) => listed(w, g, isPublic)
  const renderable = (id: SceneId) => !quarantine.has(id) &&
    (!!get(id) || (!isBuiltin(id) && !removed.has(id) && dirty.has(id) && docs.has(id)))
  // New drafts and offline camera scenes can be opened explicitly. Pools require stored documents.
  const canTake = (id: SceneId) => visible(id) && renderable(id)
  const available = (d: SceneDoc, camLive: boolean, ptsOn: boolean) =>
    (camLive || !needsCamera(d)) && ((camLive && ptsOn) || !needsPoints(d))
  const opened = (p: SceneId[]) => (p.includes(OPENER) ? [OPENER, ...p.filter((id) => id !== OPENER)] : p)
  function pool(camLive: boolean, ptsOn: boolean): SceneId[] {
    const { source, lists } = rotation
    const playable = (id: SceneId) => isPublic(id) && !quarantine.has(id) && !marks.trash.has(id) && !marks.rework.has(id) && available(get(id)!, camLive, ptsOn)
    if (source.startsWith('list:')) return lists.find(l => l.id === source.slice(5))?.ids.filter(playable) ?? []
    const g = source.startsWith('group:') ? source.slice(6) as Group : 'all'
    const scenes = publicListed(source === 'favourite' ? 'favourite' : 'all', g)
    return opened(scenes.filter(d => (source !== 'all' || d.star) && playable(d.id)).map(d => d.id))
  }
  /** Publish the entire batch only after the database commits. */
  async function store(batch: SceneDoc[], blobs?: WorldAssets) {
    if (db.commit) await db.commit(batch, blobs)
    else if (batch.length === 1) await db.put(batch[0], blobs)
    else throw Error('This library does not support atomic imports')
    const invalid: SceneId[] = []
    for (const d of batch) {
      const old = user.get(d.id), draft = docs.get(d.id)
      if (old && !sameRender(old, d) && !(draft && sameRender(draft, d))) invalid.push(d.id)
      user.set(d.id, d)
      removed.delete(d.id)
    }
    notify(invalid)
    try {
      if (!kv.getItem(PERSISTED)) void globalThis.navigator?.storage?.persist().then((ok) => ok && kv.setItem(PERSISTED, '1')).catch(() => {})
    } catch {
      // Optional persistence may be unavailable even after a successful IndexedDB commit.
    }
  }
  /** Every caller is a hand path (Save, Save as, Import; a star too), so the stored copy has no `ai` (design C5 rule 1).
   *  The relay's save has its own way in: putAi. */
  const putMany = async (batch: readonly SceneDoc[], blobs?: WorldAssets) =>
    store(batch.map(doc => own({ ...doc, ai: undefined, created: doc.created ?? user.get(doc.id)?.created ?? Date.now() })), blobs)
  const put = (doc: SceneDoc, blobs?: WorldAssets) => putMany([doc], blobs)
  function mark(m: Mark, id: SceneId, on: boolean) {
    const s = new Set(marks[m])
    if (on) s.add(id)
    else s.delete(id)
    marks = { ...marks, [m]: s }
    keep(m)
    save()
    notify()
  }

  return {
    status: () => status,
    ready,
    loadError: () => loadError,
    onMidiLoad(cb: () => void) { reloadMidi = cb },
    /** First run (no mirror) is valid. A failed read must never be overwritten by a later change. */
    async load() {
      let f: unknown
      try {
        f = await disk?.read()
        if (disk && f !== null && !rec(f)) throw Error('Неверный формат файла библиотеки.')
        if (rec(f) && !loadError) {
          const mirror = f
          if ('compositions' in mirror) hydrate('scene-marks.json · compositions', mirror.compositions, true)
          marks = Object.fromEntries(MARK_IDS.map((m) => [m, ids(mirror[m])])) as typeof marks
          MARK_IDS.forEach(keep)
          if (rec(f.stars)) {
            stars = { ...f.stars }
            kv.setItem(STARS, JSON.stringify(stars))
            restar()
          }
          if (rec(f.presets)) {
            presets = presetsOf(f.presets)
            kv.setItem(PRESETS, JSON.stringify(presets))
          }
          if (Array.isArray(f.midi)) {
            kv.setItem(MIDI, JSON.stringify(f.midi))
            midi = f.midi
          } else if (midi === undefined && 'midi' in f) {
            // Dropping an unreadable field on a Set edit would enable the default at the next load.
            midi = f.midi
            preserveInvalidMidi = true
          }
          if (Array.isArray(f.sets)) {
            const restored = setsOf(f.sets)
            kv.setItem(SETS, JSON.stringify(restored))
            sets = restored
          } else if ('sets' in f) sets ??= []
          if (rec(f.presetFavs)) kv.setItem(PRESET_FAVS, JSON.stringify((presetFavs = favsOf(f.presetFavs))))
        }
      } catch (e) {
        loadError = reason(e)
      }
      // Keep user documents available for recovery even when the dev mirror fails.
      try {
        for (const x of await db.all()) {
          try {
            const d = own(x)
            const gone = d.layers.flatMap((l) => [l.gen, ...l.fx]).find((n) => GONE.has(n.ref))
            if (gone) throw new Error(`${d.id} "${d.name}": ${gone.ref} was deleted with the trash scenes`)
            user.set(d.id, d)
          } catch (e) {
            console.error(`library: a stored scene skipped: ${(e as Error).message}`)
          }
        }
        if (sets) sets = setsOf(sets, get) // only legacy unlinked lists drop missing scenes. Linked lists keep their authored targets.
        if (loadError !== null) throw Error(loadError)
        reloadMidi?.()
        const { sets: mix, dropped } = importSets([], mixText)
        if (!dropped.length && mix.length === 1 && mix[0].cues.length === 337 &&
          mix[0].cues.every(c => c.bars === 32 && c.transition === 'own/crossfade' && get(c.scene))) starter = mix
        status = 'ready'
        readRotation()
        if (f === null || (rec(f) && !rec(f.stars))) save()
      } catch (e) {
        status = 'failed'
        loadError = `Не удалось загрузить библиотеку. ${reason(e)}`
        console.error('library', e)
      }
      compositionSubs.forEach(cb => cb())
      notify()
    },
    /** A user scene, or a built-in with the user's star. */
    get,
    /** The user scenes, oldest first. */
    all,
    /** Stores a user scene, new or over the one with its id. Rejects an invalid scene or a built-in's id. */
    put, putMany,
    /** The relay's save (design C5 rule 1, C10; plan 10.3): `doc` stored with `ai: true` and `star: false` (its `created`
     *  the stored copy's, or now), and the rework mark set, so it stays out of the rotation. Rejects an id a hand saved
     *  (a stored scene without `ai`) or a built-in's: no relay call changes a scene the user saved. */
    async putAi(doc: SceneDoc) {
      const was = user.get(doc.id)
      if (was && !was.ai) throw new Error(`${doc.id} "${was.name}" was saved by hand: an AI save never writes over it`)
      await store([own({ ...doc, ai: true, star: false, created: was?.created ?? Date.now() })])
      mark('rework', doc.id, true)
    },
    /** Deletes a user scene, then its AI versions (design §5.5). */
    async del(id: SceneId) {
      await db.del(id)
      if (user.delete(id)) {
        removed.add(id)
        notify([id])
      }
      await drop(id)
    },
    setStar(id: SceneId, on: boolean) {
      const copy = docs.get(id) // the panel's unsaved copy (edit.ts) stars along
      if (copy) copy.star = on
      const b = builtin.get(id)
      if (b) {
        b.star = on
        stars = { ...stars, [id]: on }
        kv.setItem(STARS, JSON.stringify(stars))
        save()
        notify()
        return
      }
      const d = user.get(id)
      if (d) void put({ ...d, star: on }).catch((e: unknown) => console.error('library', e))
    },
    /** The marks: a new Set per change, so each is its own snapshot. */
    marks: () => marks,
    mark,
    /** The user's presets of a ref (presets.ts), oldest first; a new array per change. */
    presets: (ref: string): readonly Preset[] => presets[ref] ?? [],
    /** Keeps `values` as the user's preset `name` of `ref`, over one of that name (which moves to the end). */
    savePreset(ref: string, name: string, values: Record<string, Value>) {
      keepPresets({ ...presets, [ref]: [...(presets[ref] ?? []).filter((p) => p.name !== name), { name, values }] })
    },
    deletePreset(ref: string, name: string) {
      const { [ref]: ps = [], ...rest } = presets
      const left = ps.filter((p) => p.name !== name)
      keepPresets(left.length ? { ...rest, [ref]: left } : rest)
    },
    /** The ☆ favourite presets (ui/Presets.tsx), factory and user ones alike: each ref's names; a new object per change. */
    presetFavs: (): Readonly<Record<string, readonly string[]>> => presetFavs,
    setPresetFav(ref: string, name: string, on: boolean) {
      const next = { ...presetFavs, [ref]: (presetFavs[ref] ?? []).filter((n) => n !== name).concat(on ? [name] : []) }
      if (!next[ref].length) delete next[ref]
      presetFavs = next
      kv.setItem(PRESET_FAVS, JSON.stringify(presetFavs))
      save()
      notify()
    },
    /** The MIDI mappings as stored, else the build's (midi.ts checks them). */
    midi: () => midi,
    setMidi(m: unknown) {
      const error = persist(MIDI, m)
      if (error) return error
      midi = m
      save()
      return null
    },
    compositions: (): readonly Composition[] => ready() && compositions ? compositions : empty,
    compositionError: () => compositionError,
    subscribeCompositions(cb: () => void) {
      compositionSubs.add(cb)
      return () => { compositionSubs.delete(cb) }
    },
    /** Null base means New or Save As. Keep other saved identities for concurrent drafts. */
    saveComposition(source: SourceScore, base: Composition | null): Composition | string {
      const blocked = compositionBlock()
      if (blocked) return blocked
      const current = compositions ?? []
      const i = base ? current.indexOf(base) : current.length
      if (i < 0) return stale
      const item = { ...source, id: base?.id ?? crypto.randomUUID() }
      const checked = parseCompositions([item])
      if (typeof checked === 'string') return checked
      const saved = structuredClone(item)
      return writeCompositions(current.toSpliced(i, base ? 1 : 0, saved)) ?? saved
    },
    deleteComposition(base: Composition): string | null {
      const blocked = compositionBlock()
      if (blocked) return blocked
      const current = compositions ?? []
      const i = current.indexOf(base)
      return i < 0 ? stale : writeCompositions(current.toSpliced(i, 1))
    },
    /** The set lists (setlist.ts), in the Set menu's order; a new array per change. */
    sets: (): readonly SetList[] => sets ?? starter,
    mixToAdd() {
      const mix = starter[0]
      return mix && sets && !sets.some(s => s.name === mix.name) ? mix : undefined
    },
    /** Studio checks a draft alone. Quick edits can still reference the stage's unsaved scene. */
    validateSet(candidate: SetList): string | null {
      const { sets: parsed, dropped } = parseSets([candidate], get)
      if (dropped.length) {
        const row = /^, cue (\d+): ([\s\S]*)$/.exec(dropped[0].slice(`set "${candidate.name}"`.length))
        if (!row) return 'Введите название сета и проверьте список строк.'
        const why = row[2].endsWith(': not in the library') ? `сцена ${candidate.cues[+row[1] - 1].scene} недоступна` : row[2]
        return `Строка ${row[1]} · ${why}`
      }
      for (const [i, cue] of candidate.cues.entries()) {
        const copy = parsed[0].cues[i]
        for (const [key, value] of Object.entries(cue)) {
          if (value === undefined) continue
          const restored = copy[key as keyof typeof copy]
          if (value !== restored && (typeof value !== 'object' || JSON.stringify(value) !== JSON.stringify(restored))) return `Строка ${i + 1} · поле ${key} не сохранится.`
        }
      }
      return null
    },
    setSets(next: readonly SetList[], beforeNotify?: () => void) {
      const candidate = [...next]
      for (const set of candidate) {
        if (!set.cues.some(c => c && 'composition' in c)) continue
        const { dropped } = parseSets([set])
        if (dropped.length) return dropped[0]
      }
      const error = persist(SETS, candidate)
      if (error) return error
      sets = candidate
      beforeNotify?.() // quick deletion adjusts the armed index before subscribers rearm
      save()
      notify()
      return null
    },
    rotation: () => rotation,
    rotationError: () => rotationError,
    setRotation(next: Rotation) {
      if (rotationError) return rotationError
      let checked: Rotation
      try { checked = rotationOf(next) } catch (e) { return reason(e) }
      return writeRotation(checked)
    },
    retryRotation() {
      if (!ready()) return loadError ?? 'Библиотека загружается.'
      readRotation()
      notify()
      return rotationError
    },
    /** Only after the operator confirms that all lists and exclusions will be lost. */
    resetRotation: () => writeRotation(defaultRotation()),
    isPublic, publicScenes, publicListed, canTake, renderable, pool,
    /** Only the restore view and Studio's explicit Set picker. A trashed scene must still be restorable. */
    privateScenes: () => ready() && !rotationError ? rotation.privateIds.flatMap(id => get(id) ?? []).sort(byName) : [],
    // A generated ID or relay copy may not have a document yet.
    canSaveCopy: (id: SceneId) => visible(id) && !quarantine.has(id),
    /** The browsing view and group are independent of playback. */
    view: () => view,
    setView(w: View) {
      view = w
      kv.setItem(VIEW, JSON.stringify(w))
      notify()
    },
    group: () => group,
    setGroup(g: Group) {
      group = g
      kv.setItem(GROUP, JSON.stringify(g))
      notify()
    },
    listed,
    quarantine,
    /** Existing dev fixtures (world3d-storage.mjs) assume both inputs. Live callers pass actual flags to pool. */
    playlist: (camLive = true, ptsOn = true) => pool(camLive, ptsOn),
    /** Where `id` stands in `pool(camLive, ptsOn)`, for director.cut: its index, or off the playlist the index of
     *  the first scene after it in the list (past the end: the first), so ←/→ go on from its place in the list.
     *  Undefined: not a library scene (New's draft). */
    slot(id: SceneId, camLive = true, ptsOn = true) {
      const d = get(id)
      if (!d) return undefined
      const p = pool(camLive, ptsOn)
      const i = p.findIndex((x) => x === id || (x !== OPENER && byName(get(x)!, d) >= 0)) // the opener stands first, out of the name order
      return i < 0 ? p.length : i
    },
    /** Downloads every user scene as one `veejay-library-<local date>.json`. */
    exportLibrary() {
      const date = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
      download(`veejay-library-${date}.json`, legacyJSON({ v: 1, scenes: all() }))
    },
    /** Downloads one scene as `<its name>.json` (plan 8.2); Import reads it back. */
    exportScene(doc: SceneDoc) {
      download(`${safeName(doc.name) || 'scene'}.json`, legacyJSON(doc))
    },
    /** Snapshot the draft before the first read. Unsaved models may override stored ones. */
    async bundle(doc?: SceneDoc, draft?: WorldAssets) {
      const scenes = (doc ? [doc] : all()).map(parseScene)
      const blobs = new Map<string, Blob>()
      let size = 0
      for (const key of worldKeys(scenes)) {
        const blob = draft?.get(key) ?? await db.blob?.(key)
        if (!blob) throw Error(`World model ${key} is missing. Relink the original GLB.`)
        checkSize(size += encodedLength(blob.size))
        blobs.set(key, blob)
      }
      return portable({ scenes, blobs })
    },
    /** A library file or a single scene, each through checkScene (design §5.4 steps 1-5): the first error refuses the
     *  file before anything is stored, as `<field path>: <problem>`, in a library file after `scenes[i] "<name>": `; a
     *  warning goes to the console only. Each scene overwrites the user scene with its id (a backup restores); one with
     *  a built-in's id comes in as a new scene. Resolves to an error message, or null once imported. */
    async importFile(f: File) {
      try {
        checkSize(f.size)
        const { scenes, blobs, multi } = await portable(f)
        const k = await known()
        const checked = scenes.map((d) => checkScene(d, k))
        const i = checked.findIndex((c) => c.errors.length)
        if (i >= 0) return (multi ? inFile(i, scenes[i]) : '') + said(checked[i].errors[0])
        for (const w of checked.flatMap((c) => c.warnings)) console.warn(`import: ${said(w)}`)
        if (scenes.length) await putMany(scenes.map(d => isBuiltin(d.id) ? { ...d, id: crypto.randomUUID() } : d), blobs)
        return null
      } catch (e) {
        return (e as Error).message
      }
    },
    onChange(cb: (invalid: readonly SceneId[]) => void) {
      subs.add(cb)
      return () => subs.delete(cb)
    },
  }
}

/** A file into the downloads, the recorder's way (recorder.ts); also the shader editor's Export. */
export function download(name: string, text: string | Blob, type = 'application/json') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 40_000)
}

/** The dev server's `/__marks` (vite.config.ts): `null` when the file is absent. A failed write leaves localStorage
 *  the marks' one copy until the next change. Absent outside dev. */
const disk: Disk | undefined = import.meta.env.DEV
  ? {
      read: () => fetch('/__marks').then((r) => (r.ok ? r.json() : Promise.reject(new Error(`marks: ${r.status}`)))),
      write: (text) => void fetch('/__marks', { method: 'POST', body: text }).catch((e: unknown) => console.error('marks', e)),
    }
  : undefined
/** The build's copy of web/scene-marks.json, or null without one (vite.config.ts `define`). Dev reads the file itself. */
declare const __VJW_MARKS__: unknown

export const sceneDb = createSceneDb()
export const library = createLibrary(sceneDb, globalThis.localStorage, download, disk, import.meta.env.DEV ? undefined : __VJW_MARKS__, appKnown, ring.drop)
