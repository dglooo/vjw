import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type DragEvent, type ReactNode } from 'react'
import { mapsError } from '../automation'
import { director, program, programStatus } from '../app'
import { setCamOverlay } from '../camera/overlay'
import { builderDraft, openScore, prepareScore, reviseClip, SLIT_LOOP_SCENE, span, type Fragment, type ScoreDraft } from '../composition'
import { adjustForSource, insertIndex } from '../editor/dnd'
import { tiles } from '../editor/tiles'
import { cuePresetGuard, panel } from '../gl/live'
import { library } from '../library'
import { fragmentPresets } from '../presetNode'
import { maskModes } from '../scenes/stageMask'
import { appendComposition, compositionCue, readBars, recipeKey, replaceComposition, staleConflict, type Cue, type Draft } from '../setlist'
import { store } from '../store'
import { SceneAutomation } from './SceneAutomation'
import { maskStatus, programMaskName } from './bar'

type Target = { key: number; cue: Cue }
type Session = ScoreDraft & { target?: Target; pending?: string }
type Prompt = { open: Session } | { copy: string } | 'delete'
let retained: Session | undefined
const example = () => builderDraft(library.canTake)
const mime = 'application/x-vjw-clip'
const num = (n: number) => String(n + 1).padStart(2, '0')
const look = (f: Fragment) => f.portrait === 'photo' ? 'Фото' : f.portrait ? 'Phaser' : f.preset ?? 'Исходный вид'
const fx = { scanlines: 'Строки развёртки', vignette: 'Виньетка' }

function unload(e: BeforeUnloadEvent) {
  e.preventDefault()
  e.returnValue = true
}

function retain(draft: Session) {
  retained = draft
  if (draft.dirty || draft.pending != null) window.addEventListener('beforeunload', unload)
  else window.removeEventListener('beforeunload', unload)
}

export function CompositionStatus({ solo }: { solo?: number }) {
  const { active, fading, portrait, camera, mask } = programStatus()
  const cue = director.cue()
  const f = active?.fragment
  return <div className="sb-output">
    {cue?.of.composition && <strong className="st-clip" title={cue.of.composition.name}>
      {cue.suspended ? 'Оформление приостановлено' : f && active ? num(solo ?? active.ordinal) + ' · ' + look(f) : 'Исходный вид'}
      {' · '}{cue.of.composition.name}
    </strong>}
    <span className="st-clip">
      {fading && 'Переход · '}
      {portrait && portrait !== 'ready' && (portrait === 'failed' ? 'Ошибка фото · ' : 'Загрузка фото · ')}
      Общая маска · {maskStatus(mask)}
      {' · Слой камеры '}{camera.visible ? Math.round(100 * camera.opacity) + '%' : !camera.manual ? 'выкл.' : camera.suppressed ? 'скрыт' : camera.ready ? '0%' : 'нет сигнала'}
    </span>
    {camera.manual && <button onClick={() => setCamOverlay(false)}>Выключить слой камеры</button>}
  </div>
}

function Playhead({ start, total }: { start: number; total: number }) {
  const at = useSyncExternalStore(store.subscribe, () => director.cue()?.at ?? 0)
  return <i className="sb-head" style={{ left: Math.min(100, (start + at) / total * 100) + '%' }} />
}

function choicesFor(scene: string) {
  const doc = library.get(scene), node = doc && panel.presetNode(doc)
  const bank = node ? fragmentPresets(node) : []
  const choices: { label: string; portrait?: Fragment['portrait']; preset?: string }[] = [{ label: 'Исходный вид' }]
  if (scene === SLIT_LOOP_SCENE) {
    choices.push({ label: 'Фото · без движения', portrait: 'photo' })
    if (bank.some(p => p.name === 'Phaser')) choices.push({ label: 'Phaser · с начала', portrait: 'phrase', preset: 'Phaser' })
  }
  for (const p of bank) choices.push({ label: p.name, preset: p.name })
  return choices
}

export function SceneBuilder({ destination, request, accept, catalog, setSolo, solo, report, compact, pane, view, notice }: {
  pane: string; view(pane: string): void; notice: string | null
  destination: Draft; request?: Target; accept(next: Draft): void
  catalog(id: string, select: (id: string) => void, locked: boolean, controls: ReactNode): ReactNode
  setSolo(index?: number): void; solo?: number; report(error: string | null): void; compact: boolean
}) {
  const [embedded] = useState<Session | undefined>(() => request?.cue.composition && ({
    ...openScore({ ...request.cue.composition, scene: request.cue.scene }), target: request,
  }))
  const [draft, update] = useState<Session>(() => retained?.dirty || retained?.pending != null
    ? retained : embedded ?? (retained?.target ? retained : builderDraft(library.canTake, retained)))
  const [prompt, ask] = useState<Prompt | null>(() => embedded && draft !== embedded ? { open: embedded } : null)
  const [error, warn] = useState<string | null>(null)
  const [zoom, scale] = useState(1)
  const [line, mark] = useState(-1)
  const dialog = useRef<HTMLDialogElement>(null)
  const drag = useRef<number | null>(null)
  const track = useRef<HTMLDivElement>(null)
  const { value, keys, selected, base, target, dirty, pending } = draft
  const { scene, fragments } = value
  const allowed = !!base || !!target || library.canTake(scene)
  const preview = tiles.allow(scene) ? scene : ''
  const i = keys.indexOf(selected), f = fragments[i]
  const total = span(value).total
  const starts: number[] = []
  let elapsed = 0
  for (const clip of fragments) { starts.push(elapsed); elapsed += clip.bars }
  const range = (j: number) => (starts[j] + 1) + '–' + (starts[j] + fragments[j].bars)
  const all = useSyncExternalStore(library.subscribeCompositions, library.compositions)
  const rehearsal = useSyncExternalStore(store.subscribe, () => store.getSnapshot().rehearsal)
  const recording = useSyncExternalStore(store.subscribe, () => store.getSnapshot().recording)
  const running = useSyncExternalStore(store.subscribe, program.running)
  const active = useSyncExternalStore(store.subscribe, () => programStatus().active?.cue)
  const ordinal = useSyncExternalStore(store.subscribe, () => programStatus().active?.ordinal)
  const stale = !!base && !all.includes(base)
  const locked = rehearsal || stale
  const blocked = locked || pending != null
  const dest = destination.value
  const destStale = !!destination.base && !library.sets().includes(destination.base)
  const source = prepareScore(draft, all, undefined, true)
  const cue = useMemo(() => compositionCue(value), [value])
  const match = useMemo(() => active && active.scene === scene && active.composition &&
    recipeKey([cue], []) === recipeKey([compositionCue({ ...active.composition, scene })], []), [active, cue, scene])
  const live = rehearsal && active ? solo ?? ordinal : match ? ordinal : undefined
  const choices = choicesFor(scene)
  const choice = choices.findIndex(c => c.portrait === f.portrait && c.preset === f.preset)
  const unavailable = !allowed || !program.playable(cue) ? 'Источник недоступен.'
    : choice < 0 ? 'Пресет недоступен. Выберите другой вид.'
    : value.name.trim() && !cuePresetGuard({ ...cue, composition: { name: value.name.trim(), fragments } })()
      ? 'Проверьте источник и пресеты фрагментов. Для портрета нужен исходный SLIT VISION II.' : null
  const step = Math.max(1, 2 ** Math.ceil(Math.log2(total / (8 * zoom))))
  const storage = library.compositionError()
  const warning = error || storage || notice || (pending != null && 'Введите целое число тактов от 1 или отмените ввод.')
    || (scene && (typeof source === 'string' ? source : unavailable)) || (destStale && staleConflict)
  const audition = blocked || !!running || recording || !!unavailable || typeof source === 'string'
  useLayoutEffect(() => {
    retain(draft)
    tiles.selected = preview
  }, [draft, preview])
  useLayoutEffect(() => {
    if (prompt) dialog.current!.showModal()
    else dialog.current!.close()
  }, [prompt])
  useLayoutEffect(() => {
    track.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [selected, zoom])

  function reset(next: Session) {
    ask(null)
    warn(null)
    report(null)
    if (next.base && !library.compositions().includes(next.base)) return warn('Откройте актуальную версию сцены.')
    update(next)
    scale(1)
  }
  function choose(next: Session) {
    if (dirty || pending != null) ask({ open: next })
    else reset(next)
  }
  function save(copy?: string) {
    const next = prepareScore(draft, library.compositions(), copy)
    if (typeof next === 'string') return warn(next)
    const saved = library.saveComposition(next, copy === undefined ? base : null)
    if (typeof saved === 'string') return warn(saved)
    const after = prompt && prompt !== 'delete' && 'open' in prompt ? prompt.open : undefined
    reset(after && (!after.base || after.base !== base) ? after : { ...openScore(saved, saved, i), target })
  }
  function insert(replace: boolean) {
    if (destination.base && !library.sets().includes(destination.base)) return warn(staleConflict)
    if (!dest.name.trim()) return warn('Сначала укажите название сета.')
    if (store.getSnapshot().rehearsal || pending != null) return
    if (base && !library.compositions().includes(base)) return warn('Сцена изменилась. Откройте её заново.')
    const next = source
    if (typeof next === 'string') return warn(next)
    if (replace && target) {
      const changed = replaceComposition(destination, target.key, target.cue, next, program.running())
      if (typeof changed === 'string') return warn(changed)
      // accept unmounts this view before a state update could reach the retention effect.
      retain({ ...draft, target: undefined, dirty: !!base && dirty })
      accept(changed)
    } else if (base && !dirty) accept(appendComposition(destination, base))
  }
  function revise(action: Parameters<typeof reviseClip>[2], key = selected) {
    if (locked) return
    if (typeof action === 'object' && action.maps && mapsError({ ...action }, action.bars))
      return warn('Сначала перенесите или удалите точки, которым не подходит новый вид, эффект или длина.')
    update({ ...reviseClip(draft, key, action), target, pending: undefined })
    warn(null)
    report(null)
  }
  function pick(j: number) {
    update({ ...draft, selected: keys[j] })
    if (compact && fragments.length > 1) view('inspector')
  }
  function play(index?: number) {
    if (audition || typeof source === 'string') return
    if (!base && !target && !library.canTake(scene)) return
    setSolo(index)
    report(program.rehearse(compositionCue(source), index ?? 'all'))
  }
  function over(e: DragEvent) {
    if (blocked || drag.current === null || !e.dataTransfer.types.includes(mime)) return -1
    e.preventDefault()
    e.stopPropagation()
    return insertIndex(e.clientX, Array.from(e.currentTarget.querySelectorAll('[data-clip]'), el => {
      const box = el.getBoundingClientRect()
      return box.left + box.width / 2
    }))
  }
  function end() { drag.current = null; mark(-1) }
  const controls = <>
    <div className="st-flex"><strong>Мои сцены</strong><button disabled={blocked || !scene} onClick={() =>
      choose(library.canTake(scene) ? openScore({ name: 'Новая сцена', scene, fragments: [{ bars: 8 }] }) : example())}>+ Новая</button></div>
    <select aria-label="Открыть сцену" value={base ? all.indexOf(base) : -1} disabled={rehearsal || pending != null}
      onChange={e => {
        const item = all[Number(e.target.value)]
        choose(openScore(item, item))
      }}>
      <option disabled value={-1}>{stale ? 'Открыть заново' : 'Открыть сцену'}</option>
      {all.map((item, j) => <option value={j} key={item.id}>{num(j)} · {item.name}</option>)}
    </select>
    {library.canTake(SLIT_LOOP_SCENE) && <button className="sb-demo" disabled={blocked} onClick={() => choose(example())}>Глаза · 32 такта</button>}
    {scene && <>
    {target && <p>Отдельная копия из сета. Для сохранения в «Мои сцены» укажите свободное имя.</p>}
    <label>Название сцены
      <input aria-label="Название сцены" value={value.name} disabled={locked} onChange={e => {
        update({ ...draft, value: { ...value, name: e.target.value }, dirty: true })
        warn(null)
      }} />
    </label>
    <div className="sb-save">
      <button className="st-primary" disabled={blocked || !!storage || !!base && !dirty} onClick={() => save()}>
        {dirty ? '● Сохранить' : base ? 'Сохранено' : 'Сохранить'}
      </button>
      <button disabled={rehearsal || pending != null || !!storage}
        onClick={() => { warn(null); ask({ copy: value.name.trim() + ' · копия' }) }}>Сохранить как…</button>
    </div>
    {base && <div className="sb-save">
      {(dirty || stale) && <button disabled={rehearsal} onClick={() => {
        const item = all.find(c => c.id === base.id)
        choose(item ? openScore(item, item) : example())
      }}>Открыть заново</button>}
      <button disabled={blocked || !!storage} onClick={() => ask('delete')}>Удалить сцену</button>
    </div>}
    <button disabled={blocked || dirty || !base || destStale || !!unavailable} onClick={() => insert(false)}>
      <span className="st-clip" title={dest.name}>Вставить копию в сет «{dest.name}»</span>
    </button>
    {target && <button disabled={blocked || !!running || destStale || !!unavailable} onClick={() => insert(true)}>
      Заменить строку в сете
    </button>}
    <p>Одна копия занимает один пэд. При запуске используются текущие пресеты и источник.</p>
    </>}
  </>
  return <>
    <nav aria-label="Конструктор">
      {Object.entries({ rows: 'Такты', catalog: 'Сцена', inspector: 'Фрагмент' }).map(([key, label]) =>
        <button key={key} aria-pressed={key === (compact && pane === 'rows' ? 'catalog' : pane)} onClick={() => view(key)}>{label}</button>)}
    </nav>
    {catalog(scene, id => {
      if (id !== scene && library.canTake(id)) choose(openScore({ scene: id, name: library.get(id)?.name ?? 'Новая сцена', fragments: [{ bars: 8 }] }))
    }, blocked, controls)}
    {!scene ? <section className="st-rows sb-timeline"><p>Выберите источник в каталоге или откройте сохранённую сцену.</p></section> : <>
    <section className="st-rows sb-timeline" aria-label="Шкала тактов" data-mapped={!!f.maps}>
      <div className="st-flex sb-summary">
        <strong className="st-clip" title={value.name}>{value.name || 'Без названия'}</strong>
        <b>{total} такт.</b>
        <button onClick={() => scale(1)} aria-pressed={zoom === 1}>Вписать</button>
        <button aria-label="Уменьшить" disabled={zoom === 1} onClick={() => scale(zoom / 2)}>−</button>
        <span>×{zoom}</span>
        <button aria-label="Увеличить" disabled={zoom === 16} onClick={() => scale(zoom * 2)}>+</button>
      </div>
      <div className="sb-scroll" ref={track}>
        <div style={{ width: zoom * 100 + '%' }}>
          <div className="sb-ruler" aria-hidden="true">
            {Array.from({ length: Math.ceil(total / step) }, (_, n) =>
              <span key={n} style={{ left: 100 * n * step / total + '%' }}>{n * step + 1}</span>)}
          </div>
          <div className="sb-track" onDragOver={e => mark(over(e))} onDragEnd={end} onDrop={e => {
            const at = over(e)
            if (drag.current !== null && at >= 0) revise(adjustForSource(at, keys.indexOf(drag.current)), drag.current)
            end()
          }}>
            {fragments.map((clip, j) => {
              const label = look(clip) + (clip.mask ? ' · ' + programMaskName[clip.mask] : '')
              const full = 'Такты ' + range(j) + ' · ' + label
              return <button key={keys[j]} data-clip={j} title={full} aria-label={full}
                className={line === j ? 'st-before' : line === fragments.length && j === line - 1 ? 'st-after' : ''}
                aria-current={live === j} aria-pressed={i === j} style={{ width: clip.bars / total * 100 + '%' }}
                disabled={blocked} draggable={!blocked} onDragStart={e => {
                  drag.current = keys[j]
                  e.dataTransfer.setData(mime, String(keys[j]))
                  e.dataTransfer.effectAllowed = 'move'
                }} onClick={() => pick(j)}>
                <span>{range(j)} · {clip.bars} т.</span>
                <b>{label}</b>
                <small>{live === j ? '● В эфире' : i === j ? 'Выбрано' : num(j)}</small>
              </button>
            })}
            {live != null && <Playhead start={rehearsal && solo != null ? starts[solo] : 0} total={total} />}
          </div>
        </div>
      </div>
      <div className="st-flex sb-list">
        <select aria-label="Выбрать фрагмент" value={i} disabled={blocked} onChange={e => pick(+e.target.value)}>
          {fragments.map((clip, j) => <option key={keys[j]} value={j}>{num(j)} · {range(j)} · {look(clip)}{live === j && ' · В эфире'}</option>)}
        </select>
        <button disabled={blocked} onClick={() => revise('add')}>+ Фрагмент</button>
      </div>
      <SceneAutomation key={selected} fragment={f} locked={blocked} live={live === i} revise={revise} />
    </section>
    <aside className="st-inspector sb-settings" aria-label="Настройки фрагмента">
      <div className="st-flex"><strong>Фрагмент {num(i)}</strong><span>Такты {range(i)}</span></div>
      <h2 className="st-clip" title={library.get(scene)?.name}>{library.get(scene)?.name ?? scene}</h2>
      <div className="sb-audition">
        <strong>Репетиция</strong>
        <p>{running ? 'Сначала остановите сет.' : recording ? 'Сначала остановите запись.' : rehearsal ?
          'После последнего такта показ продолжится на последнем фрагменте.' : 'Обе кнопки меняют эфир. Возврат к автопилоту — под монитором.'}</p>
        <button disabled={audition} onClick={() => play(i)}>В эфир — фрагмент</button>
        <button disabled={audition} onClick={() => play()}>В эфир — вся сцена</button>
      </div>
      <fieldset className="st-order" disabled={blocked}>
        <button aria-label="Переместить влево" disabled={!i} onClick={() => revise(i - 1)}>←</button>
        <button aria-label="Переместить вправо" disabled={i === fragments.length - 1} onClick={() => revise(i + 1)}>→</button>
        <button onClick={() => revise('copy')}>Повторить</button>
        <button disabled={fragments.length === 1} onClick={() => revise('delete')}>Удалить</button>
      </fieldset>
      <fieldset disabled={locked}>
        <label>Тактов<input inputMode="numeric" aria-invalid={pending != null} value={pending ?? f.bars}
          onChange={e => {
            const bars = readBars(e.target.value)
            if (bars) revise({ ...f, bars })
            else update({ ...draft, pending: e.target.value })
          }}
          onKeyDown={e => {
            if (e.key !== 'Escape' || pending == null) return
            e.preventDefault()
            update({ ...draft, pending: undefined })
          }} /></label>
        {pending != null && <button onClick={() => update({ ...draft, pending: undefined })}>Отмена</button>}
        <div className="sb-length">{[1, 2, 4, 8, 16, 32].map(n =>
          <button key={n} aria-pressed={n === f.bars && pending == null} onClick={() => revise({ ...f, bars: n })}>{n}</button>)}</div>
      </fieldset>
      <fieldset disabled={blocked}>
        {choices.length > 1 || choice < 0 ? <label>Вид<select value={choice} onChange={e => {
          const next = { ...f }
          delete next.portrait
          delete next.preset
          const c = choices[+e.target.value]
          if (c.portrait) next.portrait = c.portrait
          if (c.preset) next.preset = c.preset
          revise(next)
        }}>
          {choice < 0 && <option disabled value={-1}>{look(f)} · недоступен</option>}
          {choices.map((c, j) => <option key={j} value={j}>{c.label}</option>)}
        </select></label> : <p>Исходный вид · нет доступных пресетов</p>}
        <label>Маска в сете<select value={f.mask === 'Scene' ? '' : f.mask ?? ''} onChange={e => {
          const next = { ...f }, mask = maskModes.find(m => m === e.target.value)
          if (mask) next.mask = mask
          else delete next.mask
          revise(next)
        }}>
          <option value="">{programMaskName.Scene}</option>
          {maskModes.filter(m => m !== 'Scene').map(m => <option key={m} value={m}>{programMaskName[m]}</option>)}
        </select></label>
        <label>Эффект<select value={f.stageFx ?? ''} onChange={e => {
          const next = { ...f }, mode = e.target.value
          if (mode === 'scanlines' || mode === 'vignette') next.stageFx = mode
          else delete next.stageFx
          revise(next)
        }}>
          <option value="">Без эффекта</option>
          {Object.entries(fx).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
        </select></label>
        <label>Слой камеры<select value={f.camera ?? ''} onChange={e => {
          const next = { ...f }
          if (e.target.value) next.camera = 'hide'
          else delete next.camera
          revise(next)
        }}>
          <option value="">Как в шоу</option>
          <option value="hide">Скрыть</option>
        </select></label>
      </fieldset>
      <p>Слой виден, только если камера уже включена в шоу.</p>
    </aside>
    </>}
    {warning && !prompt && <div className="st-warning" role="alert">{warning}</div>}
    <dialog ref={dialog} className="sb-prompt" onCancel={() => { ask(null); warn(null) }}>
      {prompt && (prompt === 'delete' ? <>
        <h2>Удалить «{base?.name}»?</h2>
        <p>Изменения черновика пропадут. Копии в сетах останутся.</p>
        <button onClick={() => {
          if (!base) return
          const message = library.deleteComposition(base)
          if (message) warn(message)
          else reset(example())
        }}>Да, удалить</button>
      </> : 'copy' in prompt ? <>
        <label>Название копии<input value={prompt.copy} onChange={e => { ask({ copy: e.target.value }); warn(null) }} /></label>
        <button onClick={() => save(prompt.copy)}>Сохранить копию</button>
      </> : <>
        <h2>Сохранить изменения сцены?</h2>
        <button disabled={blocked || !!storage} onClick={() => save()}>Сохранить</button>
        <button onClick={() => reset(prompt.open)}>Не сохранять</button>
      </>)}
      <button onClick={() => { ask(null); warn(null) }}>Отмена</button>
      {prompt && error && <p role="alert">{error}</p>}
    </dialog>
  </>
}
