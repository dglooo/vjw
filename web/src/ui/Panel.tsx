import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react'
import { director, settings } from '../app'
import { activePreset } from '../audio/settings'
import { PRESETS, type PresetId } from '../audio/presets'
import { BAND_COUNT } from '../audio/energy'
import { BIND_DEFAULTS, bindable, PHASES, pointBits, sourceGroups, type Binding, type Shape } from '../bind'
import { defaults, LAYERS_MAX, TEXT_MAX, type Blend, type Clip, type LayerDoc, type MaskMode, type NodeDoc, type SceneId } from '../doc'
import { POST } from '../edit'
import { catalog, toyDef } from '../fx/catalog'
import { donorChain } from '../fx/syn'
import type { Input, Kind, Value } from '../fx/types'
import { finish } from '../gl/finish'
import { live, panel, type NodePath } from '../gl/live'
import { download, library } from '../library'
import { paramId } from '../midi'
import { factory, presetOf } from '../presets'
import { ClipRow } from './Clips'
import { paramLabel, sourceGroupsRu, sourceLabel } from './editorLabels'
import { pickList, type Cat } from './pick'
import { Pop } from './Pop'
import { SourcesTab } from './SourcesTab'
import { DJ, dj } from '../scenes/text'
import { CLIP } from '../scenes/video'
import { store, type UiSnapshot } from '../store'
import { edits } from '../undo'
import './panel.css'

const GPU_BUDGET = 5 // ms per scene (CP4's bench gate): the hint turns amber above 80 % of it, red above it
const BLENDS: readonly Blend[] = ['normal', 'add', 'screen', 'multiply', 'max', 'difference', 'dodge', 'mask']
/** A layer's xf sliders (GPU engine 4.5): key, doc.ts's range. */
const BLEND_LABELS: Record<Blend, string> = { normal: 'Обычное', add: 'Сложение', screen: 'Экран', multiply: 'Умножение', max: 'Максимум', difference: 'Разница', dodge: 'Осветление', mask: 'Маска' }
const XF = [['x', 0, 1], ['y', 0, 1], ['scale', 0.1, 4], ['rot', -180, 180]] as const
const BIND_LABELS = { amount: 'Сила', attack: 'Атака', release: 'Спад', min: 'Мин.', max: 'Макс.', rate: 'Частота', base: 'База', k: 'Усиление' }
const SHAPE_LABELS: Record<Shape, string> = { sine: 'Синус', tri: 'Треугольник', saw: 'Пила', square: 'Меандр', random: 'Случайная' }
const SHAPES: readonly Shape[] = ['sine', 'tri', 'saw', 'square', 'random']
/** A float input whose range is one turn (a hue, an angle, a phase): a clock bound to it wraps; any other clamps. */
const TURN = /hue$|angle$|^rotation$|^phase$|^yaw$/i
const PASTE = 'toy/' // the "+ layer" entry that opens the Shadertoy paste
const byName = (k: Kind) => [...catalog.values()].filter((d) => d.kind === k).sort((a, b) => a.name.localeCompare(b.name))
const CATS: Record<Cat, string> = { background: 'Фон', camera: 'Камера', text: 'Текст', frame: 'Рамка', video: 'Видео' }
const PICK_GROUPS: Readonly<Record<string, string>> = { Ours: 'Свои', 'vs2 (donor)': 'vs2', 'vs3 (new)': 'vs3' }
const FILTER_LABELS = { feedback: 'Обратная связь', geometry: 'Геометрия', liquid: 'Жидкость', retro: 'Ретро', other: 'Прочее' }
const FILTERS = (['feedback', 'geometry', 'liquid', 'retro', undefined] as const)
  .map((c) => [c ?? 'other', byName('filter').filter((d) => d.category === c)] as const)
  .filter(([, ds]) => ds.length)
/** Band i's lower edge, as energy.ts spaces the bands (log 30 Hz–16 kHz). */
const hz = (i: number) => {
  const f = 30 * (16000 / 30) ** (i / BAND_COUNT)
  return f < 1000 ? `${Math.round(f)} Гц` : `${(f / 1000).toFixed(1)} кГц`
}
const defOf = (n: NodeDoc) => (n.ref.startsWith('toy/') ? toyDef(n) : n.ref === finish.id ? finish : catalog.get(n.ref)) // as live.ts finds it
const hex = (c: readonly number[]) =>
  `#${c.slice(0, 3).map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('')}`
/** A color row's value, read back from its two inputs (the swatch and the alpha slider). */
function rgba(el: HTMLElement) {
  const [c, a] = el.parentElement!.querySelectorAll('input')
  return [1, 3, 5].map((j) => parseInt(c.value.slice(j, j + 2), 16) / 255).concat(a.valueAsNumber)
}
/** A binding moved to another source: a phase source needs a shape (saw: 1 on the beat, falling), a level has none. */
function withSource({ shape, rate, ...b }: Binding, source: string): Binding {
  if (!PHASES.includes(source)) return { ...b, source }
  return { ...b, source, shape: shape ?? (source === 'lfo' ? 'sine' : 'saw'), rate: rate ?? 1 }
}
/** A binding switched to a clock (`wrap` given: its default) or back to a level (none). A clock reads a level as it is:
 *  a phase source becomes bass and the shape goes; base 0, so the clock stops while its source is silent or muted. */
function withClock(b: Binding, wrap?: boolean): Binding {
  const level = { ...b }
  delete level.clock
  return wrap === undefined ? level : { ...withSource(level, PHASES.includes(b.source) ? 'bass' : b.source), clock: { base: 0, k: 0.5, wrap } }
}
/** A binding as the edited scene's doc holds it now. */
function bindingAt({ layer, node }: NodePath, k: string): Binding {
  const d = live(store.getSnapshot().edited).doc, l = d.layers[layer]
  const o: { bind?: Record<string, Binding> } = node === 'post' ? d.post! : node === 'layer' ? l : node === 'gen' ? l.gen : l.fx[node]
  return o.bind![k]
}
const useSnap = <K extends keyof UiSnapshot>(k: K) => useSyncExternalStore(store.subscribe, () => store.getSnapshot()[k])
let libRev = 0 // +1 per library change (subscribed first, so React reads the new count): stars and lists re-render
library.onChange(() => libRev++)
// A file dragged in wakes the idle overlay as a mouse move does, so the panel is there to take a dropped library.
addEventListener('dragover', () => dispatchEvent(new MouseEvent('mousemove')))

/** Uncontrolled: dragging calls `set` and nothing re-renders. `midi`: a layer input's paramId, so MIDI learn can arm it
 *  and a knob moves it (ui/Midi.tsx). */
const slider = (lo: number, hi: number, v: number, set: (v: number) => void, step = (hi - lo) / 100, midi?: string) => (
  <input type="range" min={lo} max={hi} step={step} defaultValue={v} data-midi={midi} onInput={(e) => set(e.currentTarget.valueAsNumber)} />
)

/** `gate`: a bool or event, on at .5 (bind.ts `level`): its block has amount, release and invert, no attack/min/max.
 *  `wrap` (a float only): the block offers a clock, and this is whether it wraps (TURN). */
interface Bindable { path: NodePath; k: string; lo: number; hi: number; init?: Binding; gate?: boolean; wrap?: boolean }
/** The bound rows' meters, written from `Live.read` by `Meters`' one rAF loop: nothing re-renders per frame. */
const meters = new Map<HTMLMeterElement, Bindable>()

/** S6.3's dim hint: a built-in row whose source the active preset's map rewrites while Auto-style is on. Its own
 * component, so only a bound row's select subscribes to the settings and the classifier's 4×/s update. */
function AutoHint({ source }: { source: string }) {
  const s = useSyncExternalStore(settings.onChange, settings.get)
  const detected = useSyncExternalStore(store.subscribe, () => store.getSnapshot().style.detected)
  const id = useSnap('edited')
  const genre = useSnap('sceneGenre')
  const target = s.auto && id.startsWith('builtin:') ? PRESETS[activePreset(s, detected, genre)].map[source] : undefined
  return target ? <span className="hint">→ {sourceLabel(target)} (автостиль)</span> : null
}

/** One parameter row. A numeric one gets a bind dot that opens its binding's controls (design E3) under it. */
export function Param({ label, bind, children }: { label: string; bind?: Bindable; children: ReactNode }) {
  const [b, show] = useState(bind?.init) // what is drawn: bound or not, and whether the source takes a shape
  const s = useSyncExternalStore(settings.onChange, settings.get) // the custom bands in the select
  const pts = useSnap('camPoints') // tracking L11: the hands / face groups while the points switch is on
  const send = (x: Binding | undefined, redraw = false) => {
    panel.setBinding(bind!.path, bind!.k, x ?? null)
    if (redraw) show(x)
  }
  const now = () => bindingAt(bind!.path, bind!.k) // the sliders' edits are in the doc, not in `b`
  const knob = (f: 'amount' | 'attack' | 'release' | 'min' | 'max' | 'rate', lo: number, hi: number, step?: number) => (
    <label>
      <span>{BIND_LABELS[f]}</span>
      {slider(lo, hi, b![f] ?? 1, (y) => send({ ...now(), [f]: y }), step)}
    </label>
  )
  /** A clock's base or k, in ranges per s (bind.ts evaluate). */
  const clockKnob = (f: 'base' | 'k', lo: number, hi: number) => (
    <label>
      <span>{BIND_LABELS[f]}</span>
      {slider(lo, hi, b!.clock![f], (y) => send({ ...now(), clock: { ...now().clock!, [f]: y } }), 0.01)}
    </label>
  )
  return (
    <>
      <label className="row">
        <span>{label}</span>
        {children}
        {bind && (
          <button
            className={b ? 'dot on' : 'dot'}
            aria-pressed={!!b}
            title={b ? `Отвязать «${label}»` : `Привязать «${label}» к музыке`}
            onClick={() => send(b ? undefined : { source: 'bass', ...BIND_DEFAULTS, min: bind.lo, max: bind.hi }, true)}
          />
        )}
      </label>
      {b && bind && (
        <div className="bind">
          <div className="src">
            {/* keyed by the mode: a clock lists no phase source, and turning one on may move the source to bass */}
            <select key={b.clock ? 'clock' : 'level'} aria-label="Источник привязки" defaultValue={b.source} onChange={(e) => send(withSource(now(), e.target.value), true)}>
              {/* a binding already on a point id keeps its groups, so the select shows its real source */}
              {sourceGroups(s.custom, pts || pointBits(b.source) > 0).map((g) => (
                <optgroup key={g.label} label={sourceGroupsRu[g.label] ?? g.label}>
                  {g.ids.map((sid, i) =>
                    b.clock && PHASES.includes(sid) ? null : (
                      <option key={sid} value={sid}>
                        {g.label === 'band' ? `${i} · ${hz(i)}` : g.label === 'custom' ? s.custom.find((c) => c.id === sid)?.name ?? sid : sourceLabel(sid)}
                      </option>
                    ),
                  )}
                </optgroup>
              ))}
            </select>
            <AutoHint source={b.source} />
            {/* S3.3: in donor mode this input reads the donor core's value through this binding (live.ts, same test) */}
            {s.analyser === 'donor' && donorChain(bind.k, b) && <span className="hint">Анализ vs2</span>}
            {b.shape && !b.clock && (
              <select aria-label="Форма сигнала" defaultValue={b.shape} onChange={(e) => send({ ...now(), shape: e.target.value as Shape })}>
                {SHAPES.map((s) => <option key={s} value={s}>{SHAPE_LABELS[s]}</option>)}
              </select>
            )}
            <meter
              aria-label={`Текущее значение «${label}»`}
              min={bind.lo}
              max={bind.hi}
              ref={(el) => {
                meters.set(el!, bind)
                return () => void meters.delete(el!)
              }}
            />
          </div>
          {bind.wrap !== undefined && (
            <label>
              <span>Накопление</span>
              <input type="checkbox" defaultChecked={!!b.clock} onChange={(e) => send(withClock(now(), e.target.checked ? bind.wrap : undefined), true)} />
            </label>
          )}
          {b.clock ? (
            <>
              {clockKnob('base', -1, 1)}
              {clockKnob('k', -2, 2)}
              <label>
                <span>По кругу</span>
                <input type="checkbox" defaultChecked={b.clock.wrap} onChange={(e) => send({ ...now(), clock: { ...now().clock!, wrap: e.target.checked } })} />
              </label>
            </>
          ) : (
            <>
              {knob('amount', 0, 4)}
              {!bind.gate && knob('attack', 0, 1)}
              {knob('release', 0, 1)}
            </>
          )}
          {bind.gate ? (
            <label>
              <span>Инверсия</span>
              <input type="checkbox" defaultChecked={b.min > b.max} onChange={(e) => send({ ...now(), min: e.target.checked ? 1 : 0, max: e.target.checked ? 0 : 1 })} />
            </label>
          ) : (
            <>
              {knob('min', bind.lo, bind.hi)}
              {knob('max', bind.lo, bind.hi)}
            </>
          )}
          {b.shape && !b.clock && knob('rate', 0.05, 4, 0.05)}
        </div>
      )}
    </>
  )
}

/** The inputs' rows in order; a run of inputs with one `group` (native/calib: a tile's controls) folds under its name,
 *  closed, in a native <details>. */
function fold(inputs: readonly Input[], row: (x: Input) => ReactNode, own: boolean) {
  const out: ReactNode[] = []
  for (let i = 0; i < inputs.length; ) {
    const g = inputs[i].group
    let j = i + 1
    while (g && inputs[j]?.group === g) j++
    const rows = inputs.slice(i, j).map(row)
    out.push(g ? <details key={g} className="group"><summary>{own ? paramLabel(g) : g}</summary>{rows}</details> : rows[0])
    i = j
  }
  return out
}

/** A node's inputs as controls by their type (design E3); images and audio have none. */
export function Fx({ path, n, onRemove }: { path: NodePath; n: NodeDoc; onRemove?: () => void }) {
  const def = defOf(n)
  const own = n.ref.startsWith('native/') || n.ref.startsWith('own/') || n.ref === finish.id
  const v: Record<string, Value> = def ? { ...defaults(def), ...n.values } : {}
  return (
    <div className="node">
      {onRemove && (
        <div className="head">
          <span>{def?.name ?? n.ref}</span>
          <button className="x" aria-label="Удалить эффект" onClick={onRemove}>
            ×
          </button>
        </div>
      )}
      {fold(def?.inputs ?? [], (x) => {
        const rawLabel = x.label ?? x.name
        const label = own ? paramLabel(rawLabel) : rawLabel
        const set = (y: Value) => panel.setValue(path, x.name, y)
        const bind = (k: string, lo: number, hi: number, wrap?: boolean): Bindable | undefined =>
          bindable(x) ? { path, k, lo, hi, init: n.bind?.[k], gate: x.type === 'bool' || x.type === 'event', wrap } : undefined
        const val = v[x.name]
        switch (x.type) {
          case 'float': {
            const lo = (x.min as number | undefined) ?? 0
            const hi = (x.max as number | undefined) ?? 1
            return (
              <Param key={x.name} label={label} bind={bind(x.name, lo, hi, TURN.test(x.name))}>
                {slider(lo, hi, val as number, set, undefined, paramId({ ...path, input: x.name }))}
              </Param>
            )
          }
          case 'long': {
            const vals = x.values ?? []
            return (
              <Param key={x.name} label={label} bind={bind(x.name, Math.min(...vals), Math.max(...vals))}>
                <select defaultValue={String(val)} onChange={(e) => set(Number(e.target.value))}>
                  {vals.map((y, j) => (
                    <option key={y} value={y}>
                      {n.ref === 'native/video' && x.name === 'fit' ? (j === 0 ? 'На всю сцену' : 'Целиком') : x.labels?.[j] ?? y}
                    </option>
                  ))}
                </select>
              </Param>
            )
          }
          case 'bool':
            return (
              <Param key={x.name} label={label} bind={bind(x.name, 0, 1)}>
                <input type="checkbox" defaultChecked={val as boolean} onChange={(e) => set(e.target.checked)} />
              </Param>
            )
          case 'event':
            return (
              <Param key={x.name} label={label} bind={bind(x.name, 0, 1)}>
                <button onClick={() => panel.pulse(path, x.name)}>Запустить</button>
              </Param>
            )
          case 'color':
            return (
              <Param key={x.name} label={label}>
                <span className="pair">
                  <input type="color" aria-label={`${label} · цвет`} defaultValue={hex(val as number[])} onInput={(e) => set(rgba(e.currentTarget))} />
                  <input type="range" aria-label={`${label} · непрозрачность`} min={0} max={1} step={0.01} defaultValue={(val as number[])[3]} onInput={(e) => set(rgba(e.currentTarget))} />
                </span>
              </Param>
            )
          case 'point2D': {
            const xy = [...(val as number[])] // both sliders' value, each writes its own component
            return ['x', 'y'].map((c, j) => {
              const lo = (x.min as number[] | undefined)?.[j] ?? 0
              const hi = (x.max as number[] | undefined)?.[j] ?? 1
              return (
                <Param key={`${x.name}.${j}`} label={`${label} ${c}`} bind={bind(`${x.name}.${j}`, lo, hi, false)}>
                  {slider(lo, hi, xy[j], (y) => {
                    xy[j] = y
                    set([...xy])
                  })}
                </Param>
              )
            })
          }
          case 'text': {
            if (x === CLIP) return <ClipRow key={x.name} value={String(val)} set={set} /> // native/video's: the clip library
            const app = x === DJ // the DJ name: one app-wide setting, not the node's
            return (
              <Param key={x.name} label={label}>
                <input type="text" maxLength={TEXT_MAX} defaultValue={app ? dj.name : String(val)} onChange={(e) => (app ? dj.set(e.target.value) : set(e.target.value))} />
              </Param>
            )
          }
          default:
            return null // images and audio: the engine wires them
        }
      }, own)}
    </div>
  )
}

/** The preset picker (presets.ts) of the edited scene's preset node, in the bar and in E: the preset its values match,
 *  else "custom"; the factory's, then the user's; Browse (the thumbs, ui/Presets.tsx), Save as preset… and, on a user
 *  one, Delete. Hidden without presets.
 *  It re-reads on every store change (the bar's 4×/s too), so a moved slider shows "custom" within 250 ms. */
export function PresetSelect() {
  useSyncExternalStore(library.onChange, () => libRev)
  useSyncExternalStore(store.subscribe, () => panel.presetNode()?.now)
  const [naming, setNaming] = useState(false)
  const t = panel.presetNode()
  if (!t) return null
  const i = t.now ? t.list.indexOf(t.now) : -1
  if (naming)
    return (
      // Not a prompt(): it blocks the main thread and the picture freezes (SceneHead's Save as). app.ts skips keys typed here.
      <form
        className="preset"
        onKeyDown={(e) => e.code === 'Escape' && setNaming(false)}
        onSubmit={(e) => {
          e.preventDefault()
          const name = String(new FormData(e.currentTarget).get('name')).trim()
          if (name) panel.savePreset(name)
          setNaming(false)
        }}
      >
        <input name="name" aria-label="Имя пресета" placeholder="Имя пресета" required autoFocus autoComplete="off" spellCheck={false} />
        <button>ОК</button>
        <button type="button" onClick={() => setNaming(false)}>
          Отмена
        </button>
      </form>
    )
  return (
    <select
      aria-label="Пресет"
      title="Пресет (↑ / ↓)"
      value={i}
      onChange={(e) => {
        const v = e.currentTarget.value
        e.currentTarget.blur() // a focused select would eat hotkeys as type-ahead
        if (v === 'save') setNaming(true)
        else if (v === 'browse') store.patch({ browse: true })
        else if (v === 'delete') library.deletePreset(t.ref, t.now!.name)
        else {
          panel.setValues(t.path, t.list[+v].values, true)
          director.handPreset() // the preset autopilot counts its phrase again from here
        }
      }}
    >
      <option value={-1} disabled>
        Свой пресет
      </option>
      {t.list.map((p, j) => (
        <option key={j} value={j}>
          {p.name}
        </option>
      ))}
      <option value="browse">Пресеты… · W</option>
      <option value="save">Сохранить пресет…</option>
      {i >= t.factory && <option value="delete">Удалить «{t.now!.name}»</option>}
    </select>
  )
}

/** The Look block's picker (GPU engine 6.3): the finish's looks (presets.ts), the one its values match, else "custom";
 *  a pick glides there (panel.setValues, MORPH_S), one undo step. It re-reads on every store change, as PresetSelect. */
function Looks({ id }: { id: SceneId }) {
  const list = factory(finish.id)
  const now = useSyncExternalStore(store.subscribe, () => presetOf(list, { ...defaults(finish), ...live(id).doc.post?.values }))
  return (
    <Param label="Обработка">
      <select aria-label="Обработка" value={now ? list.indexOf(now) : -1} onChange={(e) => panel.setValues(POST, list[+e.currentTarget.value].values, true)}>
        <option value={-1} disabled>
          Своя
        </option>
        {list.map((p, j) => (
          <option key={p.name} value={j}>
            {p.name}
          </option>
        ))}
      </select>
    </Param>
  )
}

/** The GPU hint: the edited scene's median against the budget. Its 4×/s update re-renders only this. */
export function Gpu() {
  const ms = useSnap('gpuMs')
  if (ms === null) return null // no GPU timer
  return <span className={ms > GPU_BUDGET ? 'gpu over' : ms > 0.8 * GPU_BUDGET ? 'gpu near' : 'gpu'}>GPU {ms.toFixed(1)} мс</span>
}

/** The one rAF loop that writes every bound row's meter (`meters`) from `Live.read`: nothing re-renders per frame. */
export function Meters({ id }: { id: SceneId }) {
  useEffect(() => {
    let raf = 0
    const loop = () => {
      const l = live(id)
      for (const [el, b] of meters) el.value = l.read(b.path, b.k) ?? 0
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [id])
  return null
}

/** A layer's head row: its number, name (GPU engine 4.5) and generator, its blend and camera mask, `children` (the
 *  editor's buttons), remove. */
export function LayerHead({ i, l, n, children }: { i: number; l: LayerDoc; n: number; children?: ReactNode }) {
  return (
    <div className="head">
      <span>
        {i + 1} · {l.name && `${l.name} · `}
        {defOf(l.gen)?.name ?? l.gen.ref}
      </span>
      <div className="layer-pickers">
        <select aria-label="Смешивание слоя" defaultValue={l.blend} onChange={(e) => panel.setBlend(i, e.target.value as Blend)}>
          {BLENDS.map((b) => <option key={b} value={b}>{BLEND_LABELS[b]}</option>)}
        </select>
        <select aria-label="Маска слоя" defaultValue={l.mask ?? ''} onChange={(e) => panel.setMask(i, (e.target.value || undefined) as MaskMode | undefined)}>
          <option value="">Без маски</option>
          <option value="person">Человек</option>
          <option value="background">Фон</option>
        </select>
      </div>
      {(children || n > 1) && (
        <div className="layer-actions">
          {children}
          {n > 1 && <button className="x" aria-label="Удалить слой" onClick={() => panel.removeLayer(i)}>×</button>}
        </div>
      )}
    </div>
  )
}

/** A layer's name, opacity and speed (both bindable), res and frame clip (the scene's first Frame layer's inside or
 *  outside); its transform (GPU engine 4.5): on, the xf sliders, each bindable. The name is set on Enter or leaving the
 *  field, one undo step; empty removes it. The xf sliders write all four keys at once (panel.setXf); no MIDI tag, since
 *  MIDI moves a value through panel.setValue. */
export function LayerParams({ i, l }: { i: number; l: LayerDoc }) {
  const at: NodePath = { layer: i, node: 'layer' }
  const set = (k: string) => (y: number) => panel.setValue(at, k, y)
  const tag = (k: string) => paramId({ ...at, input: k })
  const xf = (k: (typeof XF)[number][0]) => (y: number) => panel.setXf(i, { ...live(store.getSnapshot().edited).doc.layers[i].xf!, [k]: y }, `${i}/layer/${k}`)
  return (
    <>
      <Param label="Имя">
        <input
          type="text"
          aria-label="Имя слоя"
          placeholder="Без имени"
          title="Имя для канала шейдера layer:<name>. Допустимы a-z, 0-9, _ и -"
          maxLength={32}
          defaultValue={l.name}
          autoComplete="off"
          spellCheck={false}
          onInput={(e) => (e.currentTarget.value = e.currentTarget.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))} // LAYER_NAME's characters only
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          onPointerUp={(e) => e.stopPropagation()} // the panel's blur-on-pointer-up would unfocus it
          onBlur={(e) => e.currentTarget.value !== (l.name ?? '') && panel.setName(i, e.currentTarget.value || undefined)}
        />
      </Param>
      <Param label="Прозрачность" bind={{ path: at, k: 'opacity', lo: 0, hi: 1, init: l.bind?.opacity, wrap: false }}>
        {slider(0, 1, l.opacity, set('opacity'), undefined, tag('opacity'))}
      </Param>
      <Param label="Скорость слоя" bind={{ path: at, k: 'speed', lo: 0, hi: 4, init: l.bind?.speed, wrap: false }}>
        {slider(0, 4, l.speed, set('speed'), undefined, tag('speed'))}
      </Param>
      <Param label="Разрешение">{slider(0.25, 1, l.res, set('res'), 0.05, tag('res'))}</Param>
      <Param label="Обрезка слоем рамки">
        <select defaultValue={l.clip ?? ''} onChange={(e) => panel.setClip(i, (e.target.value || undefined) as Clip | undefined)}>
          <option value="">Без обрезки</option>
          <option value="inside">Внутри рамки</option>
          <option value="outside">Снаружи рамки</option>
        </select>
      </Param>
      <Param label="Поворот и масштаб">
        <input type="checkbox" title="Перемещение, масштаб и поворот слоя. При отключении слой занимает всю сцену" defaultChecked={!!l.xf} onChange={(e) => panel.setXf(i, e.target.checked ? { x: 0.5, y: 0.5, scale: 1, rot: 0 } : undefined)} />
      </Param>
      {l.xf &&
        XF.map(([k, lo, hi]) => (
          <Param key={k} label={paramLabel(k)} bind={{ path: at, k, lo, hi, init: l.bind?.[k], wrap: k === 'rot' }}>
            {slider(lo, hi, l.xf![k], xf(k), k === 'rot' ? 1 : 0.01)}
          </Param>
        ))}
    </>
  )
}

/** The "+ effect" picker's entries: every filter, by category. */
export function FxOptions() {
  return FILTERS.map(([c, ds]) => (
    <optgroup key={c} label={FILTER_LABELS[c]}>
      {ds.map((d) => (
        <option key={d.id} value={d.id}>
          {d.name}
        </option>
      ))}
    </optgroup>
  ))
}

const PICK = 'pop-layer' // one at a time: the editor closes the panel
/** The "+ layer" picker (user 2026-11-21: by category, not one list): a category, a search by name, then its generators
 *  (a background's under its source, ui/pick.ts). A popover (Pop.tsx): an outside click or Esc closes it. Its keys stay
 *  in it, as Paste's (no hotkeys while it is open): ↑/↓ walk the search and the list, Enter in the search adds the first
 *  match. `onPick` gets the generator's ref, as the select's onChange did; `paste`: the Shadertoy paste (PASTE) after
 *  the backgrounds. */
export function LayerPick({ n, className = 'add', paste, onPick }: { n: number; className?: string; paste?: boolean; onPick: (ref: string) => void }) {
  const [cat, setCat] = useState<Cat>('background')
  const [text, setText] = useState('')
  const search = useRef<HTMLInputElement>(null)
  const items = pickList(catalog.values(), cat, text)
  const pick = (ref: string) => {
    document.getElementById(PICK)!.hidePopover()
    onPick(ref)
  }
  const full = n >= LAYERS_MAX
  return (
    <Pop
      id={PICK}
      className={className}
      disabled={full}
      title="Добавить слой: фон, камера, текст, рамка или видео"
      label={full ? `Предел слоёв: ${LAYERS_MAX}` : '+ Слой'}
      onToggle={(e) => (e.newState === 'open' ? search.current!.focus() : setText(''))}
    >
      <div
        className="pick"
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
          e.preventDefault()
          const walk = [search.current!, ...e.currentTarget.querySelectorAll<HTMLElement>('.opt')]
          const i = walk.indexOf(document.activeElement as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1)
          walk[Math.max(0, Math.min(walk.length - 1, i))].focus()
        }}
        onPointerUp={(e) => e.stopPropagation()} // the panel's blur-on-pointer-up would unfocus the search
      >
        <div className="seg" role="group" aria-label="Категория слоя">
          {(Object.entries(CATS) as [Cat, string][]).map(([c, label]) => (
            <button
              key={c}
              aria-pressed={c === cat}
              onClick={() => {
                setCat(c)
                search.current!.focus()
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          ref={search}
          type="search"
          aria-label={`Поиск в категории «${CATS[cat]}»`}
          placeholder="Поиск по имени"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && items[0] && pick(items[0].id)}
        />
        <div className="list">
          {items.flatMap((d, i) => [
            cat === 'background' && d.group !== items[i - 1]?.group && <h3 key={d.group}>{PICK_GROUPS[d.group] ?? d.group}</h3>,
            <button key={d.id} className="opt" title={d.name} onClick={() => pick(d.id)}>
              {d.name}
            </button>,
          ])}
          {!items.length && <p className="hint">В категории «{CATS[cat]}» ничего не найдено по запросу «{text.trim()}».</p>}
          {paste && cat === 'background' && (
            <button className="opt" onClick={() => pick(PASTE)}>
              Вставить код Shadertoy…
            </button>
          )}
        </div>
      </div>
    </Pop>
  )
}

const GENRE = 'Профиль анализа для этой сцены: бочка, малый барабан и полосы. Темп и дропы следуют верхней панели. Жанр, выбранный на панели, имеет приоритет.'
/** The scene's genre profile (doc.ts `genre`, user 2026-11-21): one undo step, saved with the scene. */
function GenreRow({ id }: { id: SceneId }) {
  return (
    <Param label="Жанр">
      <select aria-label="Жанр сцены" title={GENRE} value={live(id).doc.genre ?? ''} onChange={(e) => panel.setGenre((e.target.value || undefined) as PresetId | undefined)}>
        <option value="">Как на панели</option>
        {(Object.keys(PRESETS) as PresetId[]).map((g) => (
          <option key={g} value={g}>{g === 'default' ? 'Обычный' : PRESETS[g].name}</option>
        ))}
      </select>
    </Param>
  )
}

/** A file op's result, for the note under the header: its error, or what it did. */
export type Say = (err: string | null, what: string, done: string) => void

/** The edited scene's file row (design E4), the panel's and the editor's: its star, Save, Save as… and `children`.
 *  Save as… swaps the row for its name field, then cuts to the new scene. A scene not in the library yet (the editor's
 *  New) has no star to keep until it is saved. */
export function SceneHead({ id, say, children }: { id: SceneId; say: Say; children?: ReactNode }) {
  useSyncExternalStore(library.onChange, () => libRev) // the star
  const [naming, setNaming] = useState(false)
  const { name } = live(id).doc
  const star = !!library.get(id)?.star
  const builtin = id.startsWith('builtin:')
  return (
    <header>
      {naming ? (
        // Not a prompt(): it blocks the main thread, so the picture froze while the name was typed. Keys stay in the
        // field as in Paste (no hotkeys while typing; Esc closes the field only), and so does pointer-up (the panel's
        // blur would unfocus it).
        <form
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.code === 'Escape') setNaming(false)
          }}
          onPointerUp={(e) => e.stopPropagation()}
          onSubmit={async (e) => {
            e.preventDefault()
            const as = String(new FormData(e.currentTarget).get('as')).trim()
            if (!as) return
            setNaming(false)
            const to = crypto.randomUUID()
            if (!library.canSaveCopy(to)) return say('Сцена недоступна.', 'Сохранение копии', '')
            const err = await panel.saveAs(as, to)
            if (!err) director.cut(to) // on screen at once: the panel edits the new scene
            say(err, 'Сохранение копии', `Сохранено как «${as}»`)
          }}
        >
          <input
            name="as"
            aria-label="Имя новой сцены"
            defaultValue={name}
            required
            autoFocus
            autoComplete="off"
            spellCheck={false}
            onFocus={(e) => e.currentTarget.select()} // as prompt() did: typing replaces the old name
          />
          <button>ОК</button>
          <button type="button" onClick={() => setNaming(false)}>
            Отмена
          </button>
        </form>
      ) : (
        <>
          <button
            className={star ? 'star on' : 'star'}
            aria-pressed={star}
            aria-label={`Избранное · ${name}`}
            title={star ? 'В автопилоте' : 'Добавить в автопилот'}
            disabled={!library.get(id)}
            onClick={() => panel.toggleStar()}
          >
            {star ? '★' : '☆'}
          </button>
          <button disabled={builtin} title={builtin ? 'Чтобы сохранить встроенную сцену, создайте копию' : undefined} onClick={async () => say(await panel.save(), 'Сохранение', 'Сохранено')}>
            Сохранить
          </button>
          <button onClick={() => setNaming(true)}>Сохранить как…</button>
          {children}
        </>
      )}
    </header>
  )
}

/** Export saved scenes with optional model bytes and import either JSON format through one picker. */
export function LibraryIo({ say }: { say: Say }) {
  const file = useRef<HTMLInputElement>(null)
  const empty = library.all().length === 0
  async function exportLibrary(bundle: boolean) {
    const action = bundle ? 'Экспорт с моделями' : 'Экспорт'
    try {
      if (bundle) {
        download('veejay-library-bundle.json', await library.bundle())
        say(null, action, 'Библиотека с моделями скачана')
      } else library.exportLibrary()
    } catch (e) {
      say(e instanceof Error ? e.message : String(e), action, '')
    }
  }
  return (
    <>
      <button disabled={empty} onClick={() => void exportLibrary(false)}>
        Экспорт
      </button>
      <button disabled={empty} title="Включить сохранённые сцены и локальные модели World" onClick={() => void exportLibrary(true)}>
        С моделями
      </button>
      <button onClick={() => file.current!.click()}>Импорт</button>
      <input
        ref={file}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = '' // the same file can come in again
          if (f) say(await library.importFile(f), 'Импорт', `Загружено «${f.name}»`)
        }}
      />
    </>
  )
}

/** The Shadertoy paste (spec §4.4, design E5): a single-pass `mainImage` becomes a new top layer, or its compile log
 *  shows under the code. A modal: keys stay in it (no hotkeys while typing; Esc closes the dialog only). */
function Paste({ ref }: { ref: RefObject<HTMLDialogElement | null> }) {
  const [log, setLog] = useState('')
  return (
    <dialog
      ref={ref}
      className="paste"
      aria-label="Вставка шейдера Shadertoy"
      onKeyDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()} // the panel's blur-on-pointer-up would unfocus the credit field
      onClose={() => {
        setLog('')
        ;(document.activeElement as HTMLElement | null)?.blur() // focus came back to "+ layer": no type-ahead
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          const err = panel.pasteToy(String(f.get('code')), String(f.get('credit')).trim())
          setLog(err ?? '')
          if (err) return
          e.currentTarget.reset()
          ref.current!.close()
        }}
      >
        <p>
          Однопроходный шейдер Shadertoy станет новым слоем. В iChannel0 спектр музыки идёт в строке 0, а форма волны в строке 1.
        </p>
        <textarea name="code" aria-label="Код GLSL" required spellCheck={false} placeholder="void mainImage(out vec4 fragColor, in vec2 fragCoord) { … }" />
        <input name="credit" autoComplete="off" aria-label="Авторство" placeholder="Автор · URL · лицензия" />
        {log && <pre className="err">{log}</pre>}
        <div className="buttons">
          <button type="button" onClick={() => ref.current!.close()}>
            Отмена
          </button>
          <button>Добавить слой</button>
        </div>
      </form>
    </dialog>
  )
}

/** The effects panel (spec §2.4, design E6) over the output: the edited scene's layers, their nodes' controls and
 *  bindings, add/remove; the scene's star and saving, and the library (E4). It renders on a structural edit (editRev),
 *  another scene or a library change, never while a slider moves: the controls are uncontrolled and call `panel`,
 *  which edits the running scene in place. It fades out with the bar. */
export function Panel() {
  const open = useSnap('panel')
  const id = useSnap('edited')
  return open && id ? <Open id={id} /> : null
}

/** The open panel. Its state (the last library note) goes when it closes. */
function Open({ id }: { id: SceneId }) {
  const rev = useSnap('editRev')
  const errors = useSnap('nodeErrors')
  useSyncExternalStore(library.onChange, () => libRev)
  const paste = useRef<HTMLDialogElement>(null)
  const [note, setNote] = useState<{ text: string; err: boolean }>()
  const [tab, setTab] = useState<'scene' | 'sources'>('scene') // a view concern, not a store field (S6.1)
  const say: Say = (err, what, done) => setNote(err ? { text: `${what}: ${err}`, err: true } : { text: done, err: false })
  useEffect(() => {
    // Cmd/Ctrl+Z undoes, with Shift redoes, as in L (backlog L72; app.ts lets no Cmd chord through). A focused text field
    // keeps its own undo (editor/Editor.tsx's rule).
    const keys = (e: KeyboardEvent) => {
      const t = e.target
      if (!(e.metaKey || e.ctrlKey) || e.code !== 'KeyZ' || t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && t.selectionStart !== null)) return
      if (e.shiftKey) edits.redo()
      else edits.undo()
      e.preventDefault()
    }
    addEventListener('keydown', keys)
    return () => removeEventListener('keydown', keys)
  }, [])
  const { layers, post } = live(id).doc // its name is the bar's, right above
  return (
    <div
      className="panel"
      role="region"
      aria-label="Редактор сцены"
      onKeyDown={(e) => {
        // app.ts skips keys in a focused field, Esc too: hand it a fresh one, it closes and restores the hold.
        if (e.code === 'Escape') dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }))
      }}
      onPointerUp={(e) => {
        // Mouse use leaves no focus behind, so the hotkeys stay live: Space would press a focused button again.
        const t = e.target
        if (t instanceof HTMLButtonElement || (t instanceof HTMLInputElement && t.type !== 'color')) t.blur()
      }}
      onChange={(e) => {
        if (e.target instanceof HTMLSelectElement) e.target.blur() // a focused select picks by type-ahead
      }}
      onDrop={(e) => {
        const f = e.dataTransfer.files[0]
        if (!f?.name.toLowerCase().endsWith('.json')) return // audio: the document's drop plays it
        e.preventDefault()
        e.stopPropagation()
        void library.importFile(f).then((err) => say(err, 'Импорт', `Загружено «${f.name}»`))
      }}
    >
      <div className="tabs">
        {(['scene', 'sources'] as const).map((t) => (
          <button key={t} className={tab === t ? 'on' : undefined} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t === 'scene' ? 'Сцена' : 'Источники'}
          </button>
        ))}
      </div>
      <SceneHead id={id} say={say}>
        <Gpu />
      </SceneHead>
      <GenreRow id={id} />
      {note && (
        <p key={note.text} className={note.err ? 'err' : 'note'} onAnimationEnd={() => setNote(undefined)}>
          {note.text}
        </p>
      )}
      <details className="lib">
        <summary>Библиотека</summary>
        <div className="io">
          <LibraryIo say={say} />
        </div>
        <ul>
          {library.publicScenes().map((d) => (
            <li key={d.id} className={d.id === id ? 'on' : undefined}>
              <button className={d.star ? 'star on' : 'star'} aria-pressed={d.star} aria-label={`Избранное · ${d.name}`} onClick={() => library.setStar(d.id, !d.star)}>
                {d.star ? '★' : '☆'}
              </button>
              {d.name}
            </li>
          ))}
        </ul>
      </details>
      {tab === 'scene' && (
        <>
      {errors.map((e) => (
        <pre key={e} className="err">
          {e}
        </pre>
      ))}
      <PresetSelect />
      {/* Keyed by the edit: after a structural one, every control starts again from the doc. */}
      <div key={`${id} ${rev}`}>
        {layers.map((l, i) => (
          <section key={i} className="layer">
            <LayerHead i={i} l={l} n={layers.length} />
            <LayerParams i={i} l={l} />
            <Fx path={{ layer: i, node: 'gen' }} n={l.gen} />
            {l.fx.map((n, k) => (
              <Fx key={k} path={{ layer: i, node: k }} n={n} onRemove={() => panel.removeFx(i, k)} />
            ))}
            <select className="add" aria-label="Добавить эффект" value="" onChange={(e) => panel.addFx(i, e.target.value)}>
              <option value="" disabled>
                + Эффект
              </option>
              <FxOptions />
            </select>
          </section>
        ))}
        <LayerPick n={layers.length} paste onPick={(ref) => (ref === PASTE ? paste.current!.showModal() : panel.addLayer(ref))} />
        {/* The Look block (GPU engine 2.8): the scene's finish (doc.post) on or off, one undo step; its sliders from its
            def (exposure and bloom take no binding). */}
        <section className="layer">
          <div className="head">
            <span>Обработка</span>
          </div>
          <Param label="Обработка HDR">
            <input type="checkbox" title="Смешать слои в HDR и применить экспозицию, свечение и тоновую кривую" defaultChecked={!!post} onChange={(e) => panel.setPost(e.target.checked)} />
          </Param>
          {post && <Looks id={id} />}
          {post && <Fx path={POST} n={post} />}
        </section>
      </div>
        </>
      )}
      {tab === 'sources' && <SourcesTab />}
      <Paste ref={paste} />
      <Meters id={id} />
    </div>
  )
}
