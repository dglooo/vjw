import { useRef, useState, useSyncExternalStore, type DragEvent } from 'react'
import type { SceneId } from '../doc'
import { rev } from '../edit'
import { stage } from '../gl/engine'
import { live, panel } from '../gl/live'
import { store } from '../store'
import { edits } from '../undo'
import { directionModeLabel } from '../ui/editorLabels'
import { duplicateInstance, type Vec3, type WorldFinish, type WorldInstance, type WorldPlace, type WorldSpec } from '../world/spec'
import { localModel } from '../worldAssets'
import { WorldDirection } from './WorldDirection'

const places = { city: 'Город', mountain: 'Горы', planet: 'Планета' } as const
const finishLabels: Record<WorldFinish['kind'], string> = { chrome: 'Хром', copper: 'Медь', obsidian: 'Обсидиан' }
const maxSeed = 0xffffffff

const finishes: WorldFinish[] = [
  { kind: 'chrome', roughness: .12, strength: .62 },
  { kind: 'copper', roughness: .30, strength: .64 },
  { kind: 'obsidian', roughness: .10, strength: 1.48 },
]

type Action = 'Add GLB' | 'Replace' | 'Relink'
const actionLabels: Record<Action, string> = { 'Add GLB': 'Добавить GLB', Replace: 'Заменить модель', Relink: 'Восстановить связь' }
const dropHints: Record<Action, string> = { 'Add GLB': 'добавить модель', Replace: 'заменить модель', Relink: 'восстановить связь с моделью' }

type Control = { label: string; value: number; min: number; max: number; step: number; change(n: number): void }

function NumberBox({ label, value, min, max, step, change }: Control) {
  // Allow intermediate text like a minus sign without sending it to the renderer.
  const [text, setText] = useState<string>()
  return <input type="number" aria-label={label} value={text ?? +value.toFixed(3)} min={min} max={max} step={step}
    onFocus={e => e.target.select()} onBlur={() => setText(undefined)}
    onKeyDown={e => {
      if (e.key === 'Backspace' || e.key === 'Delete') e.stopPropagation()
      if (e.key === 'Enter') e.currentTarget.blur()
    }}
    onChange={e => {
      const n = e.target.valueAsNumber
      setText(e.target.value)
      if (n >= min && n <= max) change(n)
    }} />
}

function Slider(props: Control & { span?: number; caption?: string }) {
  const { label, min, max, step, value, change, span = max } = props
  return <div className="world-slider">
    <span>{props.caption ?? label}</span>
    <input type="range" aria-label={label + ' · ползунок'} min={min} max={Math.max(value, span)} step={step}
      value={value} onChange={e => change(e.target.valueAsNumber)} />
    <NumberBox {...props} />
  </div>
}

function Vector({ label, value, angle, change }: {
  label: string; value: Vec3; angle?: boolean; change(v: Vec3, axis: number): void
}) {
  const limit = angle ? 360 : 10000
  return <div className="world-vector">
    <span>{label}</span>
    {value.map((v, i) => <label key={i}>
      {'XYZ'[i]}
      <NumberBox label={label + ' ' + 'XYZ'[i]} value={v} min={-limit} max={limit} step={angle ? 1 : .05}
        change={n => {
          const next: Vec3 = [...value]
          next[i] = n
          change(next, i)
        }} />
    </label>)}
  </div>
}

export function World({ id, layer, muted = false }: { id: SceneId; layer: number; muted?: boolean }) {
  useSyncExternalStore(store.subscribe, () => store.getSnapshot().worldRev)
  const control = live(id).world(layer)
  const rt = control?.runtime
  const spec = live(id).doc.layers[layer].world!
  const { instances, lights, shots, ground, place } = spec
  const picker = useRef<HTMLInputElement>(null)
  const action = useRef<Action>('Add GLB')
  const [selected, select] = useState('')
  const [error, fail] = useState('')
  const [loading, setLoading] = useState(false)
  const chosen = instances.findIndex(item => item.id === selected)
  const index = chosen >= 0 ? chosen : Math.max(0, instances.findIndex(i => control?.issues.has(i.id)))
  const item = instances[index]
  const clips = item && rt?.clips(item.id)
  const busy = control?.pending || loading
  const revision = useSyncExternalStore(store.subscribe, rev)
  const [seedDraft, setSeedDraft] = useState<{ text: string; revision: number; control: typeof control; rt: typeof rt }>()
  const seedText = seedDraft?.revision === revision && seedDraft.control === control && seedDraft.rt === rt
    ? seedDraft.text : undefined
  const gesture = useRef<symbol | undefined>(undefined)
  const status = useSyncExternalStore(store.subscribe, () => rt?.status)
  const active = useSyncExternalStore(store.subscribe, () => rt?.destination ?? 0)
  const moving = useSyncExternalStore(store.subscribe, () => rt?.traveling ?? false)
  const mode = useSyncExternalStore(store.subscribe, () => rt?.direction.mode ?? 'Manual')
  const directed = mode !== 'Manual' && mode !== 'Travel'
  if (!control) return <div className="err">Слой World недоступен. Проверьте сообщения об ошибках сцены.</div>
  const shot = shots[active]

  function update(write: (d: WorldSpec) => void, key?: string) {
    if (store.getSnapshot().edited !== id || live(id).world(layer) !== control) return
    try {
      const next = structuredClone(live(id).doc.layers[layer].world!)
      write(next)
      panel.setWorld(layer, next, key && (gesture.current ?? key))
      fail('')
    } catch (e) {
      fail(String(e))
    }
  }

  function placeReady() {
    return !!rt && !busy && !control!.pending && rt === control!.runtime && rev() === revision &&
      store.getSnapshot().edited === id && live(id).world(layer) === control
  }

  function changePlace(next?: WorldPlace) {
    if (!placeReady() || (next?.kind === place?.kind && next?.seed === place?.seed)) return
    update(d => {
      if (next) d.place = next
      else delete d.place
    })
  }

  async function load(mode: Action | 'Duplicate', file?: File) {
    if (busy) return fail('Дождитесь загрузки текущей модели.')
    setLoading(true)
    fail('')
    try {
      let model: WorldInstance
      let blob: Blob | undefined
      if (mode === 'Duplicate') model = duplicateInstance(item)
      else {
        if (!file) throw Error('Выберите один файл GLB со всеми ресурсами внутри.')
        const local = await localModel(file, mode === 'Relink' ? item.digest : undefined)
        // A layer move or undo during the file read must not target a different model.
        if (store.getSnapshot().edited !== id || live(id).world(layer) !== control) return
        const current = live(id).doc.layers[layer].world!
        if (mode !== 'Add GLB' && !current.instances.some(i => i.id === item.id && i.digest === item.digest)) return
        blob = local.blob
        if (mode === 'Add GLB') {
          model = { id: crypto.randomUUID(), digest: local.digest, visible: true, scale: 1,
            translation: [current.instances.length * 2, 0, 0], rotation: [0, 0, 0] }
        } else {
          model = { ...item, digest: local.digest }
          if (mode === 'Replace') delete model.clip
        }
      }
      if (await panel.loadWorld(layer, model, blob, file?.name)) select(model.id)
    } catch (e) {
      fail(String(e))
    } finally {
      setLoading(false)
    }
  }

  function dropFile(e: DragEvent, mode: Action) {
    if (!e.dataTransfer.files.length) return
    e.preventDefault()
    e.stopPropagation()
    void load(mode, e.dataTransfer.files.length === 1 ? e.dataTransfer.files[0] : undefined)
  }
  const missing = item && control.issues.has(item.id)
  const drop: Action = missing ? 'Relink' : instances.length === 2 ? 'Replace' : 'Add GLB'
  const actions: Action[] = []
  if (instances.length < 2) actions.push('Add GLB')
  if (item) actions.push('Replace')
  if (missing) actions.push('Relink')
  const name = spec.stage === 'night-shift' ? 'Night Shift' : 'World'
  return <div className="world" aria-label="Параметры World" role="group"
    onFocusCapture={() => { gesture.current = Symbol() }}
    onPointerDownCapture={() => { gesture.current = Symbol() }}
    onKeyDownCapture={e => {
      if (!e.repeat && e.target instanceof HTMLInputElement && e.target.type === 'range') gesture.current = Symbol()
    }}
    onDragOver={e => {
      if (e.dataTransfer.types.includes('Files')) {
        e.preventDefault()
        e.stopPropagation()
      }
    }}
    onDrop={e => dropFile(e, drop)}>
    <div className="world-title">
      <strong>{name}</strong>
      <span>{busy ? 'Загрузка…' : `Моделей: ${instances.length} из 2`}</span>
    </div>
    <input type="file" hidden accept=".glb,model/gltf-binary" ref={picker}
      onChange={e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) void load(action.current, file)
      }} />
    <div className="world-actions">
      {actions.map(mode => <button key={mode} disabled={busy} onDrop={e => dropFile(e, mode)} onClick={() => {
        action.current = mode
        picker.current!.click()
      }}>{actionLabels[mode]}</button>)}
    </div>
    <span>Перетащите GLB сюда, чтобы {dropHints[drop]}. До 8 МиБ.</span>
    {status && <div className="err" role="status">{status}</div>}
    {error && <div className="err" role="alert">{error}</div>}
    {control.issues.get('') && <div className="err">{control.issues.get('')}</div>}
    {missing && <div className="err" role="alert">{control.issues.get(item.id)}</div>}
    <label className="world-line">Окружение
      <select aria-label="Окружение" disabled={busy || !rt} value={place?.kind ?? ''} onChange={e => {
        const kind = e.currentTarget.value as WorldPlace['kind'] | ''
        changePlace(kind ? { kind, seed: place?.seed ?? 0 } : undefined)
      }}>
        <option value="">Выкл.</option>
        {Object.entries(places).map(([kind, name]) => <option key={kind} value={kind}>{name}</option>)}
      </select>
    </label>
    {place && <div className="world-actions">
      <label className="world-line">Зерно
        <input className="world-seed" type="text" inputMode="numeric" disabled={busy || !rt}
          value={seedText ?? place.seed}
          onFocus={e => e.currentTarget.select()}
          onChange={e => setSeedDraft({ text: e.currentTarget.value, revision, control, rt })}
          onKeyDown={e => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if ((e.metaKey || e.ctrlKey) && e.code === 'KeyZ') {
              e.preventDefault()
              e.stopPropagation()
              setSeedDraft(undefined)
              if (e.shiftKey) edits.redo()
              else edits.undo()
            }
          }}
          onBlur={e => {
            setSeedDraft(undefined)
            // The G navigation can switch owner or undo after the input loses focus.
            if (seedText === undefined || !placeReady() ||
              (e.relatedTarget instanceof Element && e.relatedTarget.closest('.world-nav'))) return
            const seed = Number(seedText)
            if (!/^\d+$/.test(seedText) || seed > maxSeed) {
              fail('Зерно должно быть целым числом от 0 до 4294967295.')
              return
            }
            fail('')
            changePlace({ ...place, seed })
          }} />
      </label>
      <button disabled={busy || !rt} onClick={() => changePlace({ ...place, seed: (place.seed + 1) >>> 0 })}>Сменить вариант</button>
    </div>}
    {item && <>
      <div className="world-actions">
        {instances.map((model, i) => <button key={model.id} aria-pressed={index === i} onClick={() => select(model.id)}>
          {model.role === 'lead' ? 'Ведущая' : model.role === 'runner' ? 'Бегущая' : `Модель ${i + 1}`}
          {control.issues.has(model.id) && ' · файл не найден'}
        </button>)}
        <button onClick={() => update(d => { d.instances[index].visible = !item.visible })}>
          {item.visible ? 'Скрыть' : 'Показать'}
        </button>
        <button disabled={busy || instances.length === 2 || !clips} onClick={() => load('Duplicate')}>Дублировать</button>
        <button disabled={loading} onClick={() => update(d => {
          d.instances.splice(index, 1)
          d.assets = d.instances.map(i => i.digest)
        })}>Удалить</button>
      </div>
      <label className="world-line">Анимация
        <select aria-label="Анимация модели" disabled={!clips?.length} value={item.clip ?? ''} onChange={e => update(d => {
          if (e.target.value) d.instances[index].clip = +e.target.value
          else delete d.instances[index].clip
        })}>
          <option value="">Без анимации</option>
          {clips?.map((clip, i) => <option key={i} value={i}>{clip || `Анимация ${i + 1}`}</option>)}
        </select>
      </label>
      <label className="world-line">Материал
        <select aria-label="Материал модели" value={item.finish?.kind ?? ''} onChange={e => update(d => {
          const preset = finishes.find(f => f.kind === e.target.value)
          if (preset) d.instances[index].finish = { ...preset }
          else delete d.instances[index].finish
        })}>
          <option value="">Исходный</option>
          {finishes.map(({ kind }) => <option key={kind} value={kind}>{finishLabels[kind]}</option>)}
        </select>
      </label>
      {item.finish && <>
        <Slider label="Шероховатость материала" caption="Шероховатость" min={.04} max={1} step={.01} value={item.finish.roughness}
          change={n => update(d => { d.instances[index].finish!.roughness = n }, item.id + '/roughness')} />
        <Slider label="Сила материала" caption="Сила" min={0} max={2} step={.01} value={item.finish.strength}
          change={n => update(d => { d.instances[index].finish!.strength = n }, item.id + '/strength')} />
      </>}
      <Vector label="Положение" value={item.translation} change={(v, i) =>
        update(d => { d.instances[index].translation = v }, item.id + '/position/' + i)} />
      <Vector label="Поворот, °" angle value={item.rotation} change={(v, i) =>
        update(d => { d.instances[index].rotation = v }, item.id + '/rotation/' + i)} />
      <Slider label="Масштаб" value={item.scale} min={.01} max={100} span={4} step={.01}
        change={n => update(d => { d.instances[index].scale = n }, item.id + '/scale')} />
    </>}

    <label className="world-line">Поверхность
      <select aria-label="Поверхность" value={ground?.mode ?? ''} onChange={e => update(d => {
        const mode = e.target.value
        if (mode === 'wet' || mode === 'reduced') d.ground = { roughness: .23, strength: .87, ...ground, mode }
        else delete d.ground
      })}>
        <option value="">Исходная</option>
        <option value="wet">Мокрая</option>
        <option value="reduced">Приглушённая</option>
      </select>
    </label>
    {ground?.mode === 'wet' && <>
      <Slider label="Шероховатость поверхности" caption="Шероховатость" min={0} max={1} step={.01} value={ground.roughness}
        change={n => update(d => { d.ground!.roughness = n }, 'ground/roughness')} />
      <Slider label="Сила отражения поверхности" caption="Отражение" min={0} max={1} step={.01} value={ground.strength}
        change={n => update(d => { d.ground!.strength = n }, 'ground/strength')} />
    </>}

    <div className="world-title">
      <strong>Камера</strong>
      <span>{directed ? directionModeLabel[mode] : (moving ? 'Переход к кадру ' : 'Правка кадра ') + 'AB'[active]}</span>
    </div>
    <div className="world-actions">
      <button className="travel" disabled={(moving && !directed) || !rt || muted} onClick={() => {
        if (!directed) rt?.direction.invalidate()
        rt?.manual()
      }}>
        К кадру {'AB'[1 - active]}
      </button>
      <select aria-label="Запуск перехода" disabled={directed} value={spec.trigger} onChange={e => update(d => {
        d.trigger = e.target.value === 'phrase' ? 'phrase' : 'manual'
      })}>
        <option value="manual">Вручную</option>
        <option value="phrase">Каждые 8 тактов</option>
      </select>
      <button disabled={!rt || busy || !item || moving || directed} onClick={() => update(d => {
        d.shots[active] = rt!.frame(stage.width / stage.height, shot)
      })}>Вписать в кадр</button>
    </div>
    <fieldset disabled={moving || directed}>
      {([
        ['Поворот, °', 'yaw', -180, 180, 1],
        ['Наклон, °', 'pitch', -89, 89, 1],
        ['Дистанция', 'radius', .01, 1e7, .01, 20],
        ['Угол обзора, °', 'fov', 10, 100, 1],
      ] as const).map(([label, k, min, max, step, span]) => (
        <Slider key={k} label={label} min={min} max={max} step={step} span={span} value={shot[k]}
          change={n => update(d => { d.shots[active][k] = n }, active + '/' + k)} />
      ))}
      <Vector label="Цель" value={shot.target} change={(v, i) =>
        update(d => { d.shots[active].target = v }, active + '/target/' + i)} />
    </fieldset>
    <div className="world-actions">
      {shots.map((_, i) => <button key={i} disabled={!rt || directed} title="Сохранить текущий ракурс камеры в этот кадр"
        onClick={() => update(d => { d.shots[i] = moving ? rt!.view : shot })}>Запомнить {'AB'[i]}</button>)}
    </div>

    <WorldDirection id={id} layer={layer} control={control} spec={spec} busy={busy} muted={muted} />

    <div className="world-title"><strong>Освещение</strong></div>
    {(['key', 'fill'] as const).map(k => {
      const label = k === 'key' ? 'Основной свет' : 'Заполняющий свет'
      return <div key={k} className="world-light">
        <Slider label={label} value={lights[k].intensity} min={0} max={100} span={20} step={.01}
          change={n => update(d => { d.lights[k].intensity = n }, k + '/intensity')} />
        <input type="color" aria-label={label + ' · цвет'} value={lights[k].color}
          onChange={e => update(d => { d.lights[k].color = e.target.value }, k + '/color')} />
      </div>
    })}
    <Vector label="Ось основного света" value={lights.key.direction} change={(v, i) =>
      update(d => { d.lights.key.direction = v }, 'key/direction/' + i)} />
  </div>
}
