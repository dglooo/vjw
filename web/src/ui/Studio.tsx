import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { director, program, settings } from '../app'
import type { SceneDoc } from '../doc'
import { Still } from '../editor/Library'
import { hasMilk, tiles, visible } from '../editor/tiles'
import { fitStage } from '../gl/engine'
import { library } from '../library'
import type { Cue, SetList } from '../setlist'
import { clock, store } from '../store'
import { Icon } from './Pop'
import { REASONS } from './bar'
import './studio.css'

const tablet = matchMedia('(850px <= width < 1200px)')
const onTabletChange = (notify: () => void) => {
  tablet.addEventListener('change', notify)
  return () => tablet.removeEventListener('change', notify)
}

let catalog: SceneDoc[] | undefined
library.onChange(() => { catalog = undefined })
const catalogSnapshot = () => catalog ??= library.listed('all', 'all')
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

const Catalog = memo(function Catalog({ scenes, set, selected, select }: {
  scenes: SceneDoc[]; set?: SetList; selected?: string; select(id: string): void
}) {
  const [text, search] = useState('')
  const [onlySet, filter] = useState(false)
  const [shown, show] = useState(new Set<string>())
  const list = useRef<HTMLDivElement>(null)
  const matches = useMemo(() => {
    const q = text.trim().toLowerCase()
    const docs = onlySet && set ? Array.from(new Set(set.cues.map(c => c.scene)))
      .flatMap(id => scenes.find(s => s.id === id) ?? []) : scenes
    return docs.filter(d => d.name.toLowerCase().includes(q))
  }, [text, scenes, onlySet, set])
  // Observe lightweight buttons. Allocate a canvas only for a visible, completed still.
  useEffect(() => {
    const root = list.current!
    root.scrollTop = 0
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        const id = (e.target as HTMLElement).dataset.scene!
        if (e.isIntersecting) visible.add(id)
        else visible.delete(id)
      }
      show(new Set(visible))
    }, { root })
    root.querySelectorAll('button').forEach(el => io.observe(el))
    return () => { io.disconnect(); visible.clear() }
  }, [matches])
  return <aside className="st-catalog" aria-label="Каталог сцен">
    <div className="st-flex">
      <strong>Сцены</strong><span>{matches.length}</span>
      {set && <button aria-pressed={onlySet} onClick={() => filter(!onlySet)}>В сете</button>}
    </div>
    <input type="search" aria-label="Поиск сцен" placeholder="Поиск сцен" value={text} onChange={e => search(e.target.value)} />
    <div ref={list} className="st-grid">
      {matches.map(d => <button key={d.id} data-scene={d.id} aria-label={d.name} title={d.name}
        aria-pressed={selected === d.id} onClick={() => select(d.id)}>
        <span className="st-still">{shown.has(d.id) && <Snapshot doc={d} />}</span>
        <span className="st-clip">{d.name}</span>
      </button>)}
      {!matches.length && <p>Нет подходящих сцен</p>}
    </div>
  </aside>
})

function Monitor({ set, report }: { set?: SetList; report(error: string | null): void }) {
  const s = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const analyser = useSyncExternalStore(settings.onChange, () => settings.get().analyser)
  const running = program.running()
  const cue = director.cue()
  const status = director.cueStatus()
  const target = (t: NonNullable<typeof status>['next']) => number(t.row) + ' ' + name(t.of) + (t.restart ? ' · повтор' : '')
  const first = set?.cues.findIndex(program.playable) ?? -1
  const skipped = set?.cues.filter(c => !program.playable(c)).length
  const wait = !cue || !status ? s.hold ? 'Автопилот на паузе' : 'Автопилот'
    : status.phase === 'starting' ? 'Запуск…'
    : s.rehearsal ? 'Репетиция в эфире'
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
  const bars = cue?.of.bars
  return <section className="st-program" aria-label="Программа">
    <div className="st-air st-flex">
      <b>● В эфире</b>
      {running && cue && <strong>{number(cue.authoredIndex)}/{cue.authoredCount}</strong>}
      <strong className="st-clip">{s.sceneName}</strong>
      {cue && typeof bars === 'number' &&
        <span>{cue.sure ? '' : '≈ '}{Math.floor(cue.at)} / {bars} такт.</span>}
    </div>
    {cue && typeof bars === 'number' && <progress aria-label="Сыграно тактов" max={bars} value={cue.at} />}
    <div className="st-transport st-flex">
      <div className="st-meta">
        <div title={wait} className="st-clip">{wait}</div>
        {running && cue && <div className="st-clip" title={running.name}>
          {cue.suspended ? 'Ручная сцена' : cue.reason && REASONS[cue.reason]}{drop && ' · ' + drop} · {running.name}
        </div>}
        {!running && !s.rehearsal && set && <div className="st-clip">
          {first < 0 ? 'Нет доступных строк' : 'Старт с ' + number(first) + ' ' + name(set.cues[first])}
          {!!skipped && ' · пропусков ' + skipped}
        </div>}
      </div>
      {s.rehearsal ? <button onClick={() => report(program.returnToPlaylist())}>Вернуться к автопилоту</button>
        : running ? <>
          <button aria-label="Предыдущая строка" onClick={() => director.prev()}><Icon name="left" /></button>
          <button aria-label="Следующая строка" onClick={() => director.next()}><Icon name="right" /></button>
          <button className="st-stop" onClick={() => report(program.stop())}>■ Стоп</button>
        </> : set && <button disabled={first < 0} className="st-primary" onClick={() => report(program.start(set))}>▶ Запустить сет</button>}
    </div>
  </section>
}

export function Studio({ close }: { close(): void }) {
  const s = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const scenes = useSyncExternalStore(library.onChange, catalogSnapshot)
  const sets = library.sets()
  const [index, pick] = useState(s.armedSet ?? 0)
  const set = library.ready() ? sets[index] : undefined
  const [row, selectRow] = useState(0)
  const [scene, browse] = useState('')
  const [pane, view] = useState('rows')
  const compact = useSyncExternalStore(onTabletChange, () => tablet.matches)
  const tab = compact && pane === 'rows' ? 'catalog' : pane
  const [error, report] = useState<string | null>(null)
  const cell = useRef<HTMLDivElement>(null)
  const exit = useRef<HTMLButtonElement>(null)
  const selected = !scene && set ? set.cues[row] : undefined
  const id = scene || selected?.scene || ''
  const doc = library.get(id)
  const running = program.running()
  const current = director.cue()
  const status = director.cueStatus()
  const playable = selected && program.playable(selected)
  useLayoutEffect(() => {
    tiles.studio(library.get)
    const stop = fitStage(cell.current!)
    exit.current!.focus()
    return () => {
      program.returnToPlaylist()
      tiles.studio(null)
      stop()
    }
  }, [])
  useLayoutEffect(() => { tiles.selected = id }, [id])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat || e.defaultPrevented || document.querySelector(':modal, :popover-open')) return
      if (store.getSnapshot().rehearsal) {
        report(program.returnToPlaylist())
        exit.current?.focus()
      } else close()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [close])
  const warning = library.loadError() || error || s.setWarning
  return <main className="studio" data-pane={pane} aria-label="Студия">
    <header className="st-flex">
      <h1>Студия</h1>
      {set && <select aria-label="Сохранённый сет" title={set.name} value={index} disabled={s.rehearsal} onChange={e => {
        pick(Number(e.target.value))
        selectRow(0)
        browse('')
        report(null)
      }}>
        {sets.map((it, i) => <option key={i} value={i}>{it.name}</option>)}
      </select>}
      {s.recording && <strong>● REC</strong>}
      <span className="st-tech">{s.bpm > 0 && Math.round(s.bpm) + ' BPM · '}{s.quality === '30' ? '30' : '60'} кадр/с</span>
      <button ref={exit} onClick={close}><Icon name="left" /> К шоу</button>
    </header>
    {warning && <div className="st-warning" role="alert">{warning}</div>}
    <nav aria-label="Рабочая область">
      {Object.entries({ rows: 'Сет', catalog: 'Сцены', inspector: 'Выбрано' }).map(([key, label]) =>
        <button key={key} aria-pressed={key === tab} onClick={() => view(key)}>{label}</button>)}
    </nav>
    <Catalog scenes={scenes} set={set} selected={id} select={browse} />
    <div className="st-screen" ref={cell} />
    <Monitor set={set} report={report} />
    <section className="st-rows" aria-label="Последовательность">
      <div className="st-line"><span>№</span><span>Сцена</span><span>Пресет</span><span>Длина</span><span>Статус</span></div>
      {!set?.cues.length && <p>{library.ready() ? 'Пока нет строк. Выберите сцену в каталоге.' : 'Загрузка библиотеки…'}</p>}
      {set?.cues.map((c, i) => {
        const on = set === running && c === current?.of && !current.suspended && status?.phase !== 'starting'
        const queued = set === running && c === status?.queued?.of
        return <button key={i} className="st-line" aria-pressed={selected === c} aria-current={on}
          onClick={() => { browse(''); selectRow(i); report(null) }}>
          <span>{number(i)}</span>
          <strong className="st-clip" title={name(c)}>{name(c)}</strong>
          <span className="st-clip" title={c.preset}>{c.preset ?? '—'}</span>
          <span>{length(c)}</span>
          <span>{!program.playable(c) ? 'Недоступно' : on ? 'В эфире' : queued ? '→ ' + number(i) : selected === c ? 'Выбрано' : ''}</span>
        </button>
      })}
    </section>
    <aside className="st-inspector" aria-label="Выбрано">
      <div className="st-flex">
        <strong>Выбрано{selected ? ' · ' + number(row) : ''}</strong>
        {id && <span>Снимок сцены</span>}
      </div>
      {id ? <>
        <div className="st-still">{doc ? <Snapshot doc={doc} /> : 'Снимок недоступен'}</div>
        <h2>{doc?.name ?? id}</h2>
      </> : <p>Выберите сцену или строку сета.</p>}
      {selected && set && <>
        <dl>
          <dt>Пресет</dt><dd>{selected.preset ?? 'Без смены'}</dd>
          <dt>Длина</dt><dd>{length(selected)}</dd>
          {selected.time !== undefined && <><dt>Метка файла</dt><dd>{clock(selected.time)}</dd></>}
          {selected.onDrop && <><dt>По дропу</dt><dd>{selected.onDrop === 'next' ? 'Следующая' : 'По ссылке'}</dd></>}
        </dl>
        {!playable && <p role="alert">Строка недоступна</p>}
        {running === set && <button className="st-primary" disabled={!playable || (current?.of === selected && !current.suspended)}
          onClick={() => report(program.take(set, selected))}>В эфир сейчас</button>}
        {!running && !s.rehearsal && <>
          <p>{s.recording ? 'Сначала остановите запись.' : 'Репетиция изменит эфир и может сменить рабочий пресет.'}</p>
          <button disabled={!playable || s.recording} onClick={() => report(program.rehearse(selected))}>Репетировать в эфире</button>
        </>}
      </>}
    </aside>
  </main>
}
