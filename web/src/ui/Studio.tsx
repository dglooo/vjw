import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type DragEvent, type ReactNode } from 'react'
import { director, mirrorStage, program, settings } from '../app'
import { clips } from '../clips'
import type { SceneDoc } from '../doc'
import { Still } from '../editor/Library'
import { hasMilk, tiles, visible } from '../editor/tiles'
import { catalog as effects } from '../fx/catalog'
import { fitStage } from '../gl/engine'
import { finish } from '../gl/finish'
import { byName, GROUPS, library } from '../library'
import { insertIndex } from '../editor/dnd'
import { cuePresetGuard, docs, panel } from '../gl/live'
import { ClipsFolder, ClipWarning } from './Clips'
import { CompositionStatus, SceneBuilder } from './SceneBuilder'
import { StudioTrack, type TrackSession } from './StudioTrack'
import { Pads } from './Midi'
import { CueFields } from './SetList'
import { appendScene, applySelectedBars, canApplyBars, deleteCue, editFields, fillGap, gapWarning, hasGaps, liveConflict, openDraft, prepareDraft, reviseRow, staleConflict, suggestName, type Cue, type Draft, type SetList } from '../setlist'
import { clock, store } from '../store'
import { Icon } from './Pop'
import { REASONS } from './bar'
import { studioDrop } from './studioDrop'
import './studio.css'

const tablet = matchMedia('(850px <= width < 1200px)')
const onTabletChange = (notify: () => void) => {
  tablet.addEventListener('change', notify)
  return () => tablet.removeEventListener('change', notify)
}

function readCatalog() {
  const publicScenes = library.publicListed('all', 'all')
  const byId = new Map([...publicScenes, ...library.privateScenes()].map(d => [d.id, d]))
  const scenes = [...byId.values()].sort(byName)
  const drops = new Set(scenes.filter(d => studioDrop(d, effects, finish)).map(d => d.id))
  return { publicScenes, byId, scenes, drops }
}
let catalog: ReturnType<typeof readCatalog> | undefined
library.onChange(() => { catalog = undefined })
const catalogSnapshot = () => catalog ??= readCatalog()
const number = (i: number) => String(i + 1).padStart(2, '0')
const name = (c: Cue) => library.get(c.scene)?.name ?? c.scene
const length = (c: Cue) => c.bars === 'hold' ? 'Удержание' : c.bars + ' такт.'

function Snapshot({ doc }: { doc: SceneDoc }) {
  const image = useSyncExternalStore(tiles.onChange, () => tiles.get(doc.id))
  const rec = useSyncExternalStore(store.subscribe, () => store.getSnapshot().recording)
  return image ? <Still key={doc.id} id={doc.id} observe={false} />
    : !tiles.allow(doc.id) ? 'Недоступно'
    : hasMilk(doc) ? 'Снимок MilkDrop отложен'
    : rec ? 'Пауза · REC' : 'Ждём снимок…'
}

function LiveOutput() {
  const scene = useSyncExternalStore(store.subscribe, () => store.getSnapshot().sceneName)
  return <>
    <div className="st-flex"><strong>Эфир</strong><span className="st-clip" title={scene}>{scene}</span></div>
    <canvas className="st-live" ref={mirrorStage} aria-label={'Эфир · ' + scene} />
  </>
}

const Catalog = memo(function Catalog({ scenes, set, selected, select, add, locked, children }: {
  scenes: SceneDoc[]; set?: SetList; selected?: string; select(id: string): void; add?(id: string): void; locked: boolean; children?: ReactNode
}) {
  const [text, search] = useState('')
  const [inSet, filterSet] = useState(false)
  const [personal, filterPrivate] = useState(false)
  const [rating, filterRating] = useState('all')
  const [group, filterGroup] = useState<'all' | 'vs2' | 'vs3'>('all')
  const { privateIds } = library.rotation()
  const { drops } = catalogSnapshot()
  const [shown, show] = useState(new Set<string>())
  const list = useRef<HTMLDivElement>(null)
  const matches = useMemo(() => {
    const q = text.trim().toLowerCase()
    const { favourite } = library.marks()
    const { byId } = catalogSnapshot()
    const docs = inSet && set ? Array.from(new Set(set.cues.map(c => c.scene)))
      .flatMap(id => byId.get(id) ?? []) : scenes
    return docs.filter(d => d.name.toLowerCase().includes(q)
      && (!personal || privateIds.includes(d.id))
      && (rating === 'all' || favourite.has(d.id) === (rating === 'liked'))
      && (group === 'all' || GROUPS[group](d)))
  }, [text, scenes, personal, privateIds, rating, group, inSet, set])
  useEffect(() => { list.current!.scrollTop = 0 }, [text, inSet, personal, rating, group])
  // Observe lightweight buttons. Allocate a canvas only for a visible, completed still.
  useEffect(() => {
    const root = list.current!

    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        const id = (e.target as HTMLElement).dataset.scene!
        if (e.isIntersecting) visible.add(id)
        else visible.delete(id)
      }
      show(new Set(visible))
    }, { root })
    root.querySelectorAll('[data-scene]').forEach(el => io.observe(el))
    return () => { io.disconnect(); visible.clear() }
  }, [matches])
  return <aside className="st-catalog" aria-label="Каталог сцен">
    {children}
    <div className="st-flex">
      <strong>{add ? 'Сцены' : 'Новый источник'}</strong><span>{matches.length}</span>
      {add && <button aria-pressed={personal} onClick={() => filterPrivate(!personal)}>
        <Icon name="lock" />Только для сетов
      </button>}
    </div>
    <div className="st-search">
      <input type="search" aria-label="Поиск сцен" placeholder="Поиск сцен" value={text} onChange={e => search(e.target.value)} />
      {(inSet || !!set?.cues.length) && <button aria-pressed={inSet} onClick={() => filterSet(!inSet)}>В сете</button>}
    </div>
    {add && <div className="st-filters">
      <select aria-label="Отметки сцен" value={rating} onChange={e => filterRating(e.target.value)}>
        <option value="all">Все отметки</option>
        <option value="liked">Избранные</option>
        <option value="unliked">Не избранные</option>
      </select>
      <select aria-label="Группа сцен" value={group} onChange={e => filterGroup(e.target.value as typeof group)}>
        <option value="all">Все группы</option>
        <option value="vs2">VS2</option>
        <option value="vs3">VS3</option>
      </select>
    </div>}
    <div ref={list} className="st-grid">
      {matches.map(d => {
        const isPrivate = privateIds.includes(d.id), drop = drops.has(d.id)
        const hint = [isPrivate && 'Только для сетов', drop && 'D — дроп в эфире'].filter(Boolean).join(' · ')
        return <div key={d.id}>
          <button data-scene={d.id} aria-label={d.name} title={hint ? d.name + ' · ' + hint : d.name}
            aria-description={hint || undefined}
            disabled={locked} aria-pressed={selected === d.id} onClick={() => select(d.id)}>
            <span className="st-still">
              {shown.has(d.id) && <Snapshot doc={d} />}
              {drop && <kbd className="st-drop-key" aria-hidden="true">D</kbd>}
            </span>
            <span className="st-clip">{isPrivate && <span title="Только для сетов"><Icon name="lock" /></span>}{d.name}</span>
          </button>
          {add && <button disabled={locked} className="st-add" title={'Добавить ' + d.name + ' в сет'}
            aria-label={'Добавить ' + d.name + ' в сет'} onClick={() => add(d.id)}>+</button>}
        </div>
      })}
      {!matches.length && <p>Нет подходящих сцен</p>}
    </div>
  </aside>
})

function Monitor({ set, report, blocked, builder, solo, track }: { track: TrackSession | null; builder: boolean; solo?: number; set?: SetList; blocked: boolean; report(error: string | null): void }) {
  const s = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const analyser = useSyncExternalStore(settings.onChange, () => settings.get().analyser)
  const running = program.running()
  const cue = director.cue()
  const status = director.cueStatus()
  const target = (t: NonNullable<typeof status>['next']) => number(t.row) + ' ' + name(t.of) + (t.restart ? ' · повтор' : '')
  const first = set?.cues.findIndex(program.playable) ?? -1
  const skipped = set?.cues.filter(c => !program.playable(c)).length
  const launch = !set || first < 0 ? 'Нет доступных строк'
    : (skipped ? 'Пропусков ' + skipped + ' · ' : '') + 'Старт с ' + number(first) + ' · ' + set.name
  const wait = !cue || !status ? s.hold ? 'Автопилот на паузе' : 'Автопилот'
    : status.phase === 'starting' ? 'Запуск…'
    : status.phase === 'waiting' ? 'Ждём первый бит'
    : s.rehearsal ? typeof cue.of.bars === 'number' && cue.at >= cue.of.bars
      ? 'Репетиция · удержание финала' : 'Репетиция в эфире'
    : status.queued ? 'В очереди → ' + target(status.queued)
    : status.timecode ? clock(status.timecode.of.time!) + (s.source?.kind === 'file' ? '' : ' · нужен файл') + ' → ' + target(status.timecode)
    : status.phase === 'hold' ? 'Автосмена на паузе'
    : status.phase === 'fade' ? 'Переход между сценами'
    : cue.of.bars === 'hold' ? 'Удержание'
    : 'Далее → ' + target(status.next)
  const drop = !status?.drop || status.timecode ? ''
    : status.drop === 'unavailable' ? 'Цель дропа недоступна'
    : analyser === 'off' ? 'Анализ выключен'
    : 'Дроп → ' + number(status.drop.row)
  const bars = cue?.effectiveBars ?? cue?.of.bars
  return <section className="st-program" aria-label="Программа">
    <div className="st-air st-flex">
      <b>● В эфире</b>
      {running && cue && <strong>{number(cue.authoredIndex)}/{cue.authoredCount}</strong>}
      <strong className="st-clip">{s.sceneName}</strong>
      {!builder && (running || s.rehearsal || s.camLive || s.camOverlay) && <small className="st-video">
        {!s.camLive ? 'Камера не подключена' : s.camVideo ? 'Камера подключена' : 'Видео камеры скрыто'}
      </small>}
      {cue && typeof bars === 'number' &&
        <span>{cue.sure ? '' : '≈ '}{Math.floor(cue.at)} / {Math.ceil(bars)} такт.</span>}
    </div>
    {cue && typeof bars === 'number' && <progress aria-label="Сыграно тактов" max={bars} value={cue.at} />}
    {(builder || cue?.of.composition || s.camOverlay) && <CompositionStatus solo={builder && s.rehearsal ? solo : undefined} />}
    <div className="st-transport st-flex">
      <div className="st-meta">
        <div title={wait} className="st-clip">{wait}</div>
        {running && cue && <div className="st-clip" title={running.name}>
          {cue.suspended ? 'Ручная сцена' : cue.reason && REASONS[cue.reason]}{drop && ' · ' + drop} · {running.name}
        </div>}
        {!running && !s.rehearsal && set && <div title={launch} className="st-clip">{launch}</div>}
        {s.rehearsal && <div>Автопилот продолжит с текущего кадра.</div>}
      </div>
      {track ? <button className="st-stop" onClick={() => track.stop()}>Вернуться к автопилоту · Esc</button>
        : s.rehearsal ? <button className="st-stop" onClick={() => report(program.returnToPlaylist())}>Вернуться к автопилоту · Esc</button>
        : running ? <>
          <button title="Назад" aria-label="Предыдущая строка" onClick={() => director.prev()}><Icon name="left" /></button>
          <button title="Вперёд" aria-label="Следующая строка" onClick={() => director.next()}><Icon name="right" /></button>
          <button className="st-stop" onClick={() => report(program.stop())}>■ Стоп</button>
        </> : set && <button disabled={blocked || first < 0} className="st-primary" onClick={() => report(program.start(set))}>▶ Запустить сет</button>}
    </div>
  </section>
}

// Retained across Studio unmounts only. No persistence or library notification on browse.
type Session = { draft: Draft; bars: string | null; time: string | null }
let retained: Session | undefined
function unload(e: BeforeUnloadEvent) {
  e.preventDefault()
  e.returnValue = true
}
function retain(session: Session) {
  retained = session
  if (session.draft.dirty || session.bars !== null || session.time !== null) window.addEventListener('beforeunload', unload)
  else window.removeEventListener('beforeunload', unload)
}

type Question = { open: SetList | null } | { remove: number; cleared: number } | { copy: string }

type ManualTake = { owner: Cue; key: number; source: Cue }
function ownsRehearsal(owner: Cue) {
  const live = store.getSnapshot()
  return live.rehearsal && !live.recording && !program.running() && !program.trackReserved() && owner === program.cues()?.[0]
}

export const Studio = memo(function Studio({ close }: { close(): void }) {
  const status = useSyncExternalStore(library.onChange, library.status)
  return <Workspace key={status} close={close} />
})

function StudioRate() {
  const bpm = useSyncExternalStore(store.subscribe, () => Math.round(store.getSnapshot().bpm))
  const quality = useSyncExternalStore(store.subscribe, () => store.getSnapshot().quality)
  return <span className="st-tech">{bpm > 0 && bpm + ' BPM · '}{quality === '30' ? '30' : '60'} кадр/с</span>
}

// Monitor owns elapsed time. Keep the editor idle until its controls or live row markers change.
const Workspace = memo(function Workspace({ close }: { close(): void }) {
  const rehearsal = useSyncExternalStore(store.subscribe, () => store.getSnapshot().rehearsal)
  const recording = useSyncExternalStore(store.subscribe, () => store.getSnapshot().recording)
  const setWarning = useSyncExternalStore(store.subscribe, () => store.getSnapshot().setWarning)
  useSyncExternalStore(clips.onChange, () => clips.rev)
  const { scenes, publicScenes, byId } = useSyncExternalStore(library.onChange, catalogSnapshot)
  const sets = library.sets()
  const [draft, update] = useState(() => library.ready() ?
    retained?.draft ?? openDraft(sets, program.running() ?? sets[0] ?? null) : undefined)
  const [bars, typeBars] = useState(retained?.bars ?? null)
  const [time, typeTime] = useState(retained?.time ?? null)
  const [durationResult, showDurationResult] = useState<{ draft: Draft; message: string }>()
  useLayoutEffect(() => {
    if (draft) retain({ draft, bars, time })
  }, [draft, bars, time])
  const pinned = useRef(false)
  const [browsed, browse] = useState('')
  const [gapTarget, armGap] = useState<number | null>(null)
  const browseScene = useCallback((id: string) => {
    pinned.current = true
    browse(id)
  }, [])
  const scene = byId.has(browsed) ? browsed : ''
  const [pads, setPads] = useState(false)
  const [builder, build] = useState(false)
  const [request, embed] = useState<{ key: number; cue: Cue }>()
  const [solo, setSolo] = useState<number>()
  const [pane, view] = useState('rows')
  const compact = useSyncExternalStore(onTabletChange, () => tablet.matches)
  const tab = compact && pane === 'rows' ? 'catalog' : pane
  const [error, report] = useState<string | null>(null)
  const [question, ask] = useState<Question | null>(null)
  const cell = useRef<HTMLDivElement>(null)
  const exit = useRef<HTMLButtonElement>(null)
  const rows = useRef<HTMLElement>(null)
  const inspector = useRef<HTMLElement>(null)
  const drag = useRef<number | null>(null)
  const follow = useRef<ManualTake | null>(null)
  const [taken, setTaken] = useState<ManualTake>()
  const manual = useRef<Cue | undefined>(undefined)
  const [track, bindTrack] = useState<TrackSession | null>(null)
  const jumpToRow = useRef<((key: number) => void) | null>(null)
  const [onAir, setOnAir] = useState<number | null>(null)
  const [line, mark] = useState(-1)
  const set = draft?.value
  const keys = draft?.keys
  const gaps = draft?.gaps
  const incomplete = !!draft && hasGaps(draft)
  const trackRows = useMemo(() => set && keys ? set.cues.map((cue, i) => ({
    cue, key: keys[i], gap: gaps?.[keys[i]], playable: program.playable(cue), name: byId.get(cue.scene)?.name ?? cue.scene,
  })) : [], [set, keys, gaps, byId])
  const base = draft?.base
  const index = base ? sets.indexOf(base) : -1
  const stale = !!base && index < 0
  const row = draft?.keys.indexOf(draft.selected ?? -1) ?? -1
  const selected = !scene && gapTarget === null ? set?.cues[row] : undefined
  const timed = selected && canApplyBars(selected)
  const missing = set?.cues.map(c => {
    const source = docs.get(c.scene) ?? library.get(c.scene)
    const target = c.preset && source ? panel.presetNode(source) : undefined
    return clips.unavailable(source, c.preset, target)
  }) ?? []
  const id = scene || selected?.scene || ''
  const doc = library.get(id)
  const running = useSyncExternalStore(store.subscribe, program.running)
  const showLive = !!running || rehearsal
  const current = useSyncExternalStore(store.subscribe, () => {
    const cue = director.cue()
    return cue && !cue.suspended ? cue.of : null
  })
  const starting = useSyncExternalStore(store.subscribe, () => director.cueStatus()?.phase === 'starting')
  const queuedCue = useSyncExternalStore(store.subscribe, () => director.cueStatus()?.queued?.of)
  const playable = selected && program.playable(selected)
  const pending = bars !== null || time !== null
  const dirty = draft?.dirty || pending
  const locked = !draft || !!track || rehearsal || !!question
  const frozen = locked || stale
  const owned = rehearsal && !track && !builder && !pads && taken && ownsRehearsal(taken.owner) ? taken : null
  const conflict = track ? recording || !!running || !track.status().linked : rehearsal && !owned
  const editLocked = !draft || !!question || conflict
  const readOnly = editLocked || stale
  const saved = !dirty && !stale ? base : null
  const replaceBlocked = !!base && base === running
  const canRehearse = !track && !running && !builder && !pads && !recording && !conflict && !stale && !question && !pending
  useLayoutEffect(() => {
    if (builder && rehearsal) manual.current = program.cues()?.[0]
  }, [builder, rehearsal])
  const rehearse = useCallback((key: number, source: Cue) => {
    follow.current = null
    if (rehearsal ? !owned || !ownsRehearsal(owned.owner) : store.getSnapshot().rehearsal) return
    const reason = program.rehearse(source)
    const owner = program.cues()?.[0]
    if (!reason && owner) {
      manual.current = owner
      setTaken({ owner, key, source })
    }
    report(reason)
  }, [rehearsal, owned])
  useLayoutEffect(() => {
    const request = follow.current
    if (!request) return
    if (!canRehearse || !owned || request.source !== selected || request.key !== draft?.selected) {
      follow.current = null
      return
    }
    if (!starting) queueMicrotask(() => {
      if (follow.current !== request) return
      follow.current = null
      if (ownsRehearsal(request.owner)) rehearse(request.key, request.source)
    })
  }, [canRehearse, owned, starting, selected, draft?.selected, rehearse])
  useLayoutEffect(() => {
    tiles.studio(library.get)
    const stop = fitStage(cell.current!)
    exit.current!.focus()
    return () => {
      follow.current = null
      if (manual.current && manual.current === program.cues()?.[0]) program.returnToPlaylist()
      tiles.studio(null)
      tiles.prune()
      stop()
    }
  }, [])
  useLayoutEffect(() => {
    if (!builder) tiles.selected = tiles.allow(id) ? id : ''
    inspector.current?.scrollTo(0, 0)
  }, [id, draft?.selected, builder])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat || e.defaultPrevented || document.querySelector(':modal, :popover-open')) return
      if (question) { ask(null); report(null) }
      else if (track) track.stop()
      else if (store.getSnapshot().rehearsal) {
        report(program.returnToPlaylist())
        exit.current?.focus()
      } else close()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [close, question, track])

  function open(next: SetList | null, position = 0) {
    ask(null)
    const all = library.sets()
    if (!library.ready() || (next && !all.includes(next))) return report(staleConflict)
    armGap(null)
    update(openDraft(all, next, position))
    typeBars(null)
    typeTime(null)
    browse('')
    report(null)
    if (!next) view('catalog')
  }
  function choose(next: SetList | null) {
    if (dirty) ask({ open: next })
    else open(next)
  }
  function save(copy?: string) {
    if (!draft || pending || incomplete || !library.ready()) return
    if (track ? !track.status().linked || store.getSnapshot().recording || copy !== undefined
      : rehearsal ? !owned || !ownsRehearsal(owned.owner) || copy !== undefined : store.getSnapshot().rehearsal) return
    const result = prepareDraft(draft, library.sets(), program.running(), copy)
    if (typeof result === 'string') return report(result)
    const message = library.validateSet(result.saved) ?? library.setSets(result.next)
    if (message) {
      if (question && 'open' in question) ask(null)
      return report(message)
    }
    if (track || owned) {
      follow.current = null
      update({ ...draft, base: result.saved, value: result.saved, dirty: false })
      report(null)
    } else if (question && 'open' in question && question.open !== base) open(question.open)
    else open(result.saved, row)
  }
  function change(next: Draft, focus = false) {
    follow.current = null
    if (owned && !ownsRehearsal(owned.owner)) return
    if (track) pinned.current = true
    armGap(null)
    update(next)
    browse('')
    ask(null)
    report(null)
    if (focus && next.selected !== null) requestAnimationFrame(() => {
      const el = rows.current?.querySelector<HTMLButtonElement>('[data-key="' + next.selected + '"]')
      el?.focus({ preventScroll: true })
      el?.scrollIntoView({ block: 'nearest' })
    })
  }
  function followRow(key: number) {
    armGap(null)
    browse('')
    report(null)
    update(d => d && d.value === set && d.selected !== key ? { ...d, selected: key } : d)
  }
  function selectRow(key: number, focus = false) {
    if (!draft || question || pending) return
    const target = draft.value.cues[draft.keys.indexOf(key)]
    if (!target) {
      follow.current = null
      return
    }
    change({ ...draft, selected: key }, focus)
    if (!canRehearse || !owned || !ownsRehearsal(owned.owner)) return
    if (owned.key === key && owned.source === target) return
    // Director protects the current entry. Only the last choice may follow that exact copy.
    if (director.pending()) follow.current = { owner: owned.owner, key, source: target }
    else rehearse(key, target)
  }
  const add = useCallback((scene: string) => {
    if (!draft || readOnly || pending || !catalogSnapshot().byId.has(scene)) return
    if (owned && !ownsRehearsal(owned.owner)) return
    follow.current = null
    const next = gapTarget === null ? appendScene(draft, scene) : fillGap(draft, gapTarget, scene)
    if (next === draft) return
    const added = next.value.cues[next.keys.indexOf(next.selected!)]
    if ((track || gapTarget !== null) && !program.trackEntry(added)) return report('Сцена недоступна.')
    if (track) pinned.current = true
    armGap(null)
    update(next)
    report(null)
    browse('')
    requestAnimationFrame(() => rows.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }))
  }, [draft, readOnly, pending, track, owned, gapTarget])
  function revise(key: number, action: number | 'copy' | 'delete') {
    if (!draft || readOnly || pending) return
    const next = reviseRow(draft, key, action)
    if (draft !== next) change(next, true)
  }
  function over(e: DragEvent) {
    if (drag.current === null || readOnly || pending || !e.dataTransfer.types.includes('application/x-vjw-studio')) return -1
    e.preventDefault()
    e.stopPropagation()
    e.dataTransfer.dropEffect = 'move'
    return insertIndex(e.clientY, Array.from(e.currentTarget.querySelectorAll('[data-key]'), el => {
      const box = el.getBoundingClientRect()
      return box.y + box.height / 2
    }))
  }
  function end() {
    drag.current = null
    mark(-1)
  }
  function queue() {
    if (!draft || !saved || saved !== program.running() || !library.ready()) return report(staleConflict)
    const cue = saved.cues[row]
    if (!cue || !program.playable(cue) || !cuePresetGuard(cue)()) return report('Проверьте сцену и пресет.')
    director.jump(cue)
    update({ ...draft }) // Show the queued row before the next program sample.
    report(null)
  }
  function switchView(next: boolean, target?: typeof request) {
    setPads(false)
    embed(target)
    build(next)
    view('rows')
    report(null)
    setSolo(undefined)
  }
  const warning = library.loadError() || error || (!builder && (library.compositionError() || (stale && staleConflict) || (replaceBlocked && dirty && liveConflict)))
    || (pending && 'Завершите ввод в настройках строки или нажмите «Отмена».') || setWarning
  return <main className={builder ? "studio sb" : "studio"} data-pane={pads ? 'pads' : pane} aria-label="Студия">
    <header className="st-flex">
      <h1>Студия</h1>
      {builder ? <b className="sb-title">Конструктор сцен</b> : <button className="sb-toggle" disabled={locked || pending} onClick={() => switchView(!builder)}>
        Конструктор сцен
      </button>}
      {builder && <>
        <button disabled={rehearsal} onClick={() => switchView(false)}>К сету</button>
        <span className="st-clip sb-dest" title={set?.name}>{dirty ? '● ' : ''}Сет · {set?.name}</span>
      </>}
      {!builder && !pads && draft && set && <>
        <select aria-label="Сохранённый сет" title={base?.name} value={index} disabled={locked || pending}
          onChange={e => choose(sets[Number(e.target.value)])}>
          {index < 0 && <option disabled value={-1}>{stale ? 'Открыть заново' : 'Открыть сет'}</option>}
          {sets.map((it, i) => <option key={i} value={i}>{number(i)} · {it.name}</option>)}
        </select>
        <button disabled={locked || pending} onClick={() => choose(null)}>+ Новый сет</button>
        <input aria-label="Название сета" value={set.name} title={set.name} placeholder="Название сета"
          disabled={frozen} onChange={e => {
            update({ ...draft, dirty: true, value: { ...set, name: e.target.value } })
            report(null)
          }} />
        <button className="st-primary" disabled={readOnly || pending || incomplete || replaceBlocked || (!dirty && !!base)}
          onClick={() => save()}>{dirty ? '● Сохранить' : base ? 'Сохранено' : 'Сохранить'}</button>
        <button disabled={locked || pending || incomplete} onClick={() => {
          report(null)
          const title = set.name.trim() || 'Новый сет'
          ask({ copy: suggestName(sets, title === base?.name.trim() ? title + ' · копия' : title) })
        }}>Сохранить копию</button>
        {dirty && !stale && <button disabled={locked || pending} onClick={() => choose(draft.base)}>Сбросить</button>}
      </>}
      {recording && <strong>● REC</strong>}
      <StudioRate />
      {!builder && <button aria-pressed={pads} disabled={locked || pending} onClick={() => { setPads(!pads); report(null) }}>
        <Icon name={pads ? 'list' : 'grid'} /> {pads ? 'К сету' : 'Пэды'}
      </button>}
      <button ref={exit} onClick={close}><Icon name="left" /> К шоу</button>
    </header>
    {!builder && (question || warning || incomplete) && <div className="st-warning">
      {question && draft && <div className="st-flex" role="group" aria-label="Подтверждение">
        {'open' in question ? <>
          <span>Сохранить изменения?</span>
          <button disabled={replaceBlocked || stale || incomplete} onClick={() => save()}>Сохранить</button>
          <button onClick={() => open(question.open)}>Не сохранять</button>
        </> : 'remove' in question ? <>
          <span>Удаление строки сбросит переходы по дропу ({question.cleared}).</span>
          <button disabled={conflict || stale || pending || draft.selected !== question.remove || row < 0}
            onClick={() => change(reviseRow(draft, question.remove, 'delete'), true)}>Удалить</button>
        </> : <>
          <input aria-label="Название копии" value={question.copy} onChange={e => ask({ copy: e.target.value })} />
          <button disabled={incomplete} onClick={() => save(question.copy)}>Сохранить как новый сет</button>
        </>}
        <button onClick={() => { ask(null); report(null) }}>Отмена</button>
      </div>}
      {incomplete && <span role="status">{gapTarget !== null
        ? 'Нажмите + у сцены, чтобы заполнить пустое место. '
        : 'Выберите «Пусто», затем нажмите + у сцены. '}{gapWarning} </span>}
      {warning && <span role="alert">{warning} {library.loadError() && <button onClick={() => location.reload()}>Перезагрузить</button>}</span>}
    </div>}
    {pads && <Pads />}
    {builder && draft ? <SceneBuilder destination={draft} request={request} compact={compact}
      pane={pane} view={view} solo={solo} setSolo={setSolo} report={report} notice={warning || null}
      accept={next => { switchView(false); change(next, true) }}
      catalog={(id, select, disabled, controls) =>
        <Catalog scenes={publicScenes} selected={id} select={select} locked={disabled}>{controls}</Catalog>} /> : <>
    <nav aria-label="Рабочая область">
      {Object.entries({ rows: 'Сет', catalog: 'Сцены', inspector: 'Выбрано' }).map(([key, label]) =>
        <button key={key} aria-pressed={key === tab} onClick={() => view(key)}>{label}</button>)}
    </nav>
    <Catalog scenes={scenes} set={set} selected={id} locked={readOnly || pending}
      select={browseScene} add={add} />
    </>}
    <div className="st-screen" ref={cell} />
    <Monitor track={track} builder={builder} solo={solo} set={builder ? undefined : saved ?? set} blocked={!saved || locked} report={report} />
    {!builder && !pads && <>
    <section ref={rows} className="st-rows" aria-label="Последовательность"
      onDragOver={e => mark(over(e))}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) mark(-1) }}
      onDrop={e => {
        const at = over(e)
        if (drag.current !== null && at >= 0) revise(drag.current, at)
        end()
      }} onDragEnd={end}>
      <div className="st-line"><span>№</span><span>Сцена</span><span>Вариант</span><span>Длина</span><span>Статус</span></div>
      {!set?.cues.length && <p>{library.ready() ? 'Нажмите «+» у сцены в каталоге. Новые строки переключаются вручную.' : 'Загрузка библиотеки…'}</p>}
      {draft && set?.cues.map((c, i) => {
        const key = draft.keys[i]
        const live = saved && saved === running && saved.cues[i]
        const on = track ? key === onAir : !!live && live === current && !starting
        const queued = live && live === queuedCue
        const insert = line === i ? ' st-before' : line === set.cues.length && i === line - 1 ? ' st-after' : ''
        const gap = draft.gaps[key]
        return <Fragment key={key}>
        <button data-key={key} className={'st-line' + insert} aria-pressed={selected === c}
          aria-current={on} disabled={!!question || pending}
          onClick={() => {
            armGap(null)
            if (compact) view('inspector')
            if (jumpToRow.current) jumpToRow.current(key)
            else selectRow(key)
          }}
          draggable={!readOnly && !pending} onDragStart={e => {
            if (readOnly || pending) return e.preventDefault()
            drag.current = key
            e.dataTransfer.setData('application/x-vjw-studio', String(key))
            e.dataTransfer.effectAllowed = 'move'
          }}>
          <span title="Перетащить строку"><i aria-hidden="true">⠿</i>{number(i)}</span>
          <strong className="st-clip" title={c.composition?.name ?? name(c)}>
            {missing[i].length > 0 && <b style={{ color: 'var(--alarm)' }}>⚠ Видео · </b>}
            {c.composition?.name ?? name(c)}
          </strong>
          <span className="st-clip" title={c.composition ? name(c) : c.preset}>{c.composition ? c.composition.fragments.length + ' фр. · ' + name(c) : c.preset ?? '—'}</span>
          <span className="st-clip" title={length(c)}>{length(c)}</span>
          <span>{!program.playable(c) ? 'Недоступно' : on ? 'В эфире' : queued ? '→ ' + number(i) : selected === c ? 'Выбрано' : ''}</span>
        </button>
        {gap && <button className="st-gap" aria-pressed={gapTarget === key} disabled={readOnly || pending}
          onClick={() => {
            follow.current = null
            pinned.current = true
            armGap(gapTarget === key ? null : key)
            report(null)
            browse('')
            if (compact) view('catalog')
          }}>Пусто · {gap} тактов · нажмите + у сцены</button>}
        </Fragment>
      })}
    </section>
    <aside ref={inspector} className="st-inspector" aria-label="Выбрано"
      onFocusCapture={() => { if (track) pinned.current = true }}>
      {showLive && <LiveOutput />}
      {(track || owned) && draft && set && <fieldset className="st-linked-edit" disabled={readOnly || pending}>
        <label>Редактировать строку
          <select aria-label="Редактировать строку" value={selected ? draft.selected! : ''}
            onChange={e => change({ ...draft, selected: Number(e.target.value) })}>
            <option disabled value="">Выберите строку</option>
            {set.cues.map((c, i) => <option key={draft.keys[i]} value={draft.keys[i]}>
              {number(i)} · {c.composition?.name ?? name(c)}{c.preset && ' · ' + c.preset}
            </option>)}
          </select>
        </label>
        {selected && !selected.composition && <label>Сцена строки
          <select aria-label="Сцена строки" value={selected.scene} onChange={e => {
            const cue = { ...selected, scene: e.target.value }
            delete cue.preset
            if (!catalogSnapshot().byId.has(cue.scene) || !program.trackEntry(cue)) return report('Сцена недоступна.')
            change(reviseRow(draft, draft.keys[row], set.cues.with(row, cue)))
          }}>
            {!byId.has(selected.scene) && <option disabled value={selected.scene}>{name(selected)} · недоступна</option>}
            {scenes.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>}
        <p>{track ? 'Клик по строке перематывает трек к её началу и выводит сцену в эфир. Для правок без перемотки выберите строку в списке выше.'
          : 'Правки здесь не меняют эфир. Чтобы показать сцену, нажмите на строку в сете.'}</p>
        {track && selected?.bars === 'hold' && <p>После удержания начало следующей строки неизвестно до метки.</p>}
      </fieldset>}
      <div className="st-flex">
        <strong>Выбрано{selected ? ' · ' + number(row) : ''}</strong>
        {id && <span>{library.rotation().privateIds.includes(id) ? 'Только для сетов' : !showLive && 'Снимок сцены'}</span>}
      </div>
      {id ? <>
        {!showLive && <div className="st-still">{doc ? <Snapshot doc={doc} /> : 'Снимок недоступен'}</div>}
        <h2 title={doc?.name ?? id} className="st-clip">{doc?.name ?? id}</h2>
      </> : <p>Выберите сцену и нажмите «+», чтобы добавить её в сет.</p>}
      {scene && doc && <button className="st-primary" disabled={readOnly || pending} onClick={() => add(scene)}>+ Добавить в сет</button>}
      {selected && draft && set && <>
        {missing[row].length > 0 && <div className="clips">
          {missing[row].map(name => <ClipWarning key={name} name={name} />)}
          <ClipsFolder repair />
        </div>}
        {selected.composition && <button disabled={frozen || pending} onClick={() =>
          switchView(true, { key: draft.keys[row], cue: selected })}>Открыть копию в конструкторе</button>}
        {!playable && <p role="alert">Строка недоступна</p>}
        {running && base === running && <>
          <button className="st-primary" disabled={!saved || locked || !playable || current === running.cues[row]}
            onClick={() => report(program.take(running, running.cues[row]))}>В эфир сейчас</button>
          <button disabled={!saved || locked || !playable || current === running.cues[row]}
            onClick={queue}>Со следующего такта</button>
        </>}
        {!running && !track && <>
          <p>{recording ? 'Сначала остановите запись.' : rehearsal
            ? 'Клик по строке выводит сцену и пресет в эфир. Esc — завершить репетицию.'
            : 'Репетиция изменит эфир и может сменить рабочий пресет.'}</p>
          <button disabled={!canRehearse || !playable || starting}
            onClick={() => rehearse(draft.keys[row], selected)}>
            {rehearsal ? 'Повторить репетицию' : 'Репетировать в эфире'}
          </button>
        </>}
        <fieldset className="st-order" disabled={readOnly || pending}>
          <button aria-label="Поднять строку" title="Поднять строку" disabled={!row} onClick={() => revise(draft.keys[row], row - 1)}>↑</button>
          <button aria-label="Опустить строку" title="Опустить строку" disabled={row === set.cues.length - 1}
            onClick={() => revise(draft.keys[row], row + 2)}>↓</button>
          <button onClick={() => revise(draft.keys[row], 'copy')}>Дублировать</button>
          <button disabled={!!draft.gaps[draft.keys[row]]} onClick={() => {
            const { cleared } = deleteCue(set.cues, row)
            if (!cleared) return revise(draft.keys[row], 'delete')
            if (track) pinned.current = true
            ask({ remove: draft.keys[row], cleared })
          }}>Удалить</button>
        </fieldset>
        <fieldset className="st-settings" disabled={editLocked || (stale && !pending)}>
          <button disabled={readOnly || pending || incomplete || !timed} aria-describedby="st-duration-note" onClick={() => {
            const next = applySelectedBars(draft)
            const changed = next.value.cues.filter((cue, i) => cue !== set.cues[i]).length
            const skipped = set.cues.filter(cue => cue.composition).length
            if (next !== draft) change(next)
            const result = changed ? `Изменено строк — ${changed}.` : 'Длительность уже применена.'
            showDurationResult({ draft: next, message: `${result} Пропущено композиций — ${skipped}.` })
          }}>Применить {timed ? length(selected) : 'длительность'} ко всему сету</button>
          <p id="st-duration-note" role="status">{bars !== null ? 'В поле «Свои такты» нажмите «Применить» или «Отмена».'
            : time !== null ? 'Завершите метку (м:сс) или нажмите «Отмена».'
            : incomplete ? gapWarning
            : durationResult?.draft === draft ? durationResult.message
            : timed ? 'Строки с удержанием тоже получат эту длительность. Композиции не изменятся.'
            : 'Выберите обычную строку с длительностью в тактах.'}</p>
          <CueFields set={set} k={row} studio={{ bars, typeBars, time, typeTime }} save={next => {
            if (track && !program.trackEntry(next.cues[row])) {
              report('Проверьте сцену и пресет.')
              return false
            }
            const edit = editFields(draft, next.cues, program.playable)
            if (typeof edit === 'string') {
              report(edit)
              return false
            }
            change(edit)
            return true
          }} />
          <p>Переход действует между разными сценами.</p>
        </fieldset>
      </>}
    </aside>
    </>}
    <StudioTrack active={!builder && !pads} rowsPane={pane === 'rows'} jumpRef={jumpToRow}
      rows={trackRows} selected={selected && draft ? draft.selected : null}
      blocked={!draft || stale || (!!question && !(track && 'remove' in question))}
      bind={session => {
        ask(q => q && 'remove' in q ? null : q)
        end()
        pinned.current = false
        setOnAir(null)
        bindTrack(session)
      }}
      prepare={() => {
        follow.current = null
        if (!store.getSnapshot().recording && manual.current && manual.current === program.cues()?.[0]) program.returnToPlaylist()
      }}
      confirm={key => {
        follow.current = null
        setOnAir(key)
        if (!pinned.current && !pending) followRow(key)
      }}
      rejoin={key => {
        if (pending) return
        armGap(null)
        pinned.current = false
        if (key === onAir) followRow(key)
      }}
      select={draft && !question && !pending ? key => track ? track.select(key) : selectRow(key, true) : undefined} />
  </main>
})
