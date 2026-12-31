import { Banks } from './Midi'
import { useEffect, useReducer, useRef, useState, useSyncExternalStore, type DragEvent } from 'react'
import { armSet, director, setEditor, setPanel, setShader, settings } from '../app'
import { FALLBACK_BPM } from '../director'
import { docs } from '../edit'
import { adjustForSource, insertIndex } from '../editor/dnd'
import { transitions } from '../fx/catalog'
import { panel } from '../gl/live'
import { download, library } from '../library'
import { maskModes } from '../scenes/stageMask'
import { BARS, SLIT_LOOP_SCENE, deleteCue, duplicateCue, eyesStarter, importSets, reorder, seconds, setFile, slitLoop, targetDrop, type Cue, type SetList } from '../setlist'
import { clock, store } from '../store'
import { press, programMaskName, REASONS } from './bar'
import { BarLength } from './BarLength'
import { Icon, Pop } from './Pop'
import './setList.css'

const sceneDoc = (id: string) => docs.get(id) ?? library.get(id)
const sceneName = (id: string) => sceneDoc(id)?.name
const available = (id: string) => !library.quarantine.has(id) && !!sceneDoc(id)
const presetsFor = (id: string) => {
  const doc = sceneDoc(id)
  return doc && panel.presetNode(doc)
}
const fxNames = { scanlines: 'Строки развёртки', vignette: 'Виньетка' } as const
const cueLabel = (c: Cue, i: number) => `#${i + 1} ${c.composition?.name ?? c.preset ?? sceneName(c.scene) ?? c.scene}`
function destination(c: Cue, cues: readonly Cue[]) {
  const action = c.onDrop
  return typeof action === 'object' ? cues.findIndex((row) => row.id === action.cueId) : -1
}
const short = (id: string) => id.slice(id.indexOf('/') + 1) // gl/Swirl → Swirl
const mid = (el: Element, across: boolean) => {
  const r = el.getBoundingClientRect()
  return across ? r.left + r.width / 2 : r.top + r.height / 2
}
const length = (bars: Cue['bars']) => bars === 'hold' ? 'Удержание' : `${bars} такт.`
const estimate = (bars: number, bpm: number) => `≈ ${Math.round(bars * 240 / bpm)} с при ${bpm} BPM`
const describeTarget = ({ of, row, restart }: { of: Cue; row: number; restart: boolean }) =>
  `${cueLabel(of, row)}${restart ? ' · повтор' : ''}`
/** A cue's switches (setlist.ts): the select's label and title. */
const SWITCHES = {
  text: 'Показ текста при входе в строку · X',
  analysis: 'Анализ звука при входе в строку · A',
} as const

/** The top bar's Set menu (setlist.ts, user 2026-11-20: the groundwork; a popover since 2026-11-21): pick, make, rename
 *  or delete a set; add the scene on stage with its preset as a cue; drag the cues into order by their names; give each
 *  its bars or a hold and a transition into it; delete one; arm / disarm the set (app.ts armSet). Armed, its button
 *  reads the cue on stage.
 *  Step 2 (user 2026-11-21): export the set or all sets as a .json file, import one (the button, or a drop on the menu);
 *  a timeline strip, the cues as blocks sized by their bars: armed, the cue on stage lit with a playhead through it on
 *  the bar clock, a click plays a block's cue from the next bar line (director.jump); the blocks drag into order too;
 *  each cue's switches: the text layers and the analysis on, off or as they are as it starts (app.ts frame), and its
 *  track time, m:ss: a playing file starts it there, the cue before holding until then. */
export function SetMenu() {
  const hydration = useSyncExternalStore(library.onChange, library.status)
  const hydrated = hydration === 'ready'
  const sets = useSyncExternalStore(library.onChange, library.sets)
  const [writeError, setWriteError] = useState<string | null>(null)
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const { armedSet: armed, setWarning: warning } = snap
  const [expanded, setExpanded] = useState(-1)
  const [pick, setPick] = useState(() => armed ?? 0)
  const [naming, setNaming] = useState(false)
  const [sure, setSure] = useState(false) // delete set: the second click deletes
  const [line, setLine] = useState(-1) // a drag's insert line: above cue `line` (the cue count: the end)
  const [open, setOpen] = useState(false)
  const [, rerender] = useReducer((n: number) => n + 1, 0) // a jump's block outlined at once
  const drag = useRef<number | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLElement>(null)
  const [note, setNote] = useState<{ text: string; dropped: string[] } | null>(null) // the last import's report
  const i = Math.min(pick, sets.length - 1) // -1: no set yet
  const set = hydrated ? sets[i] : undefined
  const running = armed === null ? undefined : sets[armed]
  const current = running ? director.cue() : null
  const status = current && director.cueStatus()
  const playing = armed === i ? current : null
  const on = playing?.authoredIndex ?? -1
  const first = open ? set?.cues.find((c) => available(c.scene)) : undefined
  const analyser = useSyncExternalStore(settings.onChange, () => settings.get().analyser)
  const canStartExample = useSyncExternalStore(library.onChange, () => library.canTake(SLIT_LOOP_SCENE))
  const starterNode = open && canStartExample ? presetsFor(SLIT_LOOP_SCENE) : undefined
  const starter = open && slitLoop(sets, starterNode?.ref, starterNode?.list.map((p) => p.name) ?? [])
  const eyes = open && eyesStarter(sets, starterNode?.ref, starterNode?.list.map((p) => p.name) ?? [])
  const mix = open && hydrated && library.mixToAdd()
  const lock = snap.panel ? { label: 'Закрыть эффекты', action: () => setPanel(false), reason: 'открыта панель эффектов' }
    : snap.editor ? { label: 'Закрыть редактор', action: () => setEditor(false), reason: 'открыт редактор' }
    : snap.shader ? { label: 'Закрыть редактор шейдера', action: () => setShader(false), reason: 'открыт редактор шейдера' }
    : { label: 'Снять блокировку', action: () => press('Space'), reason: 'включена блокировка · пробел' }
  const badge = current && running ? `${running.name} · ${current.authoredIndex + 1}/${current.authoredCount}` : ''
  const activePreset = open && current ? panel.presetNode()?.now?.name : undefined
  const bars = current?.effectiveBars ?? current?.of.bars
  const total = typeof bars === 'number' ? bars : undefined
  const elapsed = Math.max(0, Math.floor(current?.at ?? 0))
  const remaining = current?.effectiveBars !== undefined ? current.left : Math.max(0, (total ?? 0) - elapsed)
  const dropLabel = status?.drop && status.drop !== 'unavailable' ? describeTarget(status.drop) : null
  const ready = dropLabel && analyser !== 'off'
  const nextCondition = status?.phase === 'starting' ? 'Первый кадр сета…'
    : status?.phase === 'waiting' ? 'Ждём первый бит'
    : status?.queued ? `В очереди · ${describeTarget(status.queued)} · с начала следующего такта`
    : status?.timecode ? `Ждём ${clock(status.timecode.of.time!)} в аудиофайле · ${describeTarget(status.timecode)}${snap.source?.kind === 'file' ? '' : ' · загрузите аудиофайл или переключите вручную'}`
    : status?.phase === 'hold' ? `Автосмена приостановлена · ${lock.reason}. Такты продолжают идти.`
    : status?.phase === 'fade' ? 'Идёт переход между сценами'
    : bars === 'hold' ? `Удержание · ${ready ? `ждём дроп → ${dropLabel}` : 'переключение вручную'}`
    : `Следом по таймеру${remaining === 0 && current?.sure ? ' на начале такта' : ''} · ${status?.favourites ? 'Избранное · вразброс' : status ? describeTarget(status.next) : ''}`

  // The playhead, open and armed: through the cue on stage's block by its bars played, round a hold's each bar. One rAF
  // loop writes its transform, no React state (as the input meter).
  useEffect(() => {
    if (!open || armed !== i || !set) return
    let raf = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const c = director.cue()
      const el = c && (strip.current?.children[c.authoredIndex] as HTMLElement | undefined)
      if (!c || !el || !head.current) return
      const at = Math.max(0, c.at)
      const f = c.of.bars === 'hold' ? at % 1 : Math.min(1, at / (c.effectiveBars ?? c.of.bars))
      head.current.style.transform = `translateX(${el.offsetLeft + el.offsetWidth * f}px)`
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [open, armed, i, set])
  function write(next: readonly SetList[], beforeNotify?: () => void) {
    const error = library.setSets(next, beforeNotify)
    setWriteError(error)
    return !error
  }
  const save = (next: SetList) => write(sets.with(i, next))
  const choose = (k: number) => {
    setWriteError(null)
    setPick(k)
    setExpanded(-1)
    setNote(null)
    setSure(false)
    setNaming(false)
  }
  function create() {
    let n = sets.length + 1
    while (sets.some((s) => s.name === `Сет ${n}`)) n++
    if (write([...sets, { name: `Сет ${n}`, cues: [] }])) choose(sets.length)
  }
  function remove() {
    const a = store.getSnapshot().armedSet
    const deleted = write(sets.toSpliced(i, 1), () => {
      if (a !== null && a >= i) store.patch({ armedSet: a > i ? a - 1 : null })
    })
    if (deleted) choose(Math.max(0, i - 1))
  }
  function add() {
    const { edited } = store.getSnapshot()
    const preset = panel.presetNode()?.now?.name
    if (edited) save({ ...set!, cues: [...set!.cues, { scene: edited, bars: 16, ...(preset && { preset }) }] })
  }
  /** A set file's sets after the user's, the first picked (setlist.ts importSets: a taken name gets a suffix), and the
   *  report: what came in, each left-out set or cue with its reason. */
  async function load(f: File) {
    if (!library.ready()) return
    const text = await f.text()
    const have = library.sets()
    const { sets: got, dropped } = importSets(have, text)
    if (got.length) {
      if (!write([...have, ...got])) return
      choose(have.length)
    }
    setNote({ text: got.length ? `Импортировано: ${got.map((s) => `«${s.name}»`).join(', ')}` : `В файле ${f.name} нет доступных для импорта сетов.`, dropped })
  }
  /** The drop's insert index under the pointer (the strip's blocks across, the list's rows down), or null for a drag
   *  that is not a cue's (a file: this menu imports a set file, the document plays the rest). */
  const over = (e: DragEvent<HTMLElement>) => {
    if (drag.current === null) return null
    e.preventDefault()
    const across = e.currentTarget === strip.current
    return insertIndex(across ? e.clientX : e.clientY, Array.from(e.currentTarget.querySelectorAll(':scope > :is(.cue, .blk)'), (el) => mid(el, across)))
  }
  const end = () => {
    drag.current = null
    setLine(-1)
  }
  const dragOver = (e: DragEvent<HTMLElement>) => {
    const at = over(e)
    if (at !== null) setLine(at)
  }
  const drop = (e: DragEvent<HTMLElement>) => {
    const at = over(e)
    const from = drag.current
    end()
    if (at === null || from === null || adjustForSource(at, from) === from) return
    const cues = reorder(set!.cues, from, at)
    if (save({ ...set!, cues })) setExpanded(cues.indexOf(set!.cues[expanded]))
  }
  const dragStart = (e: DragEvent<HTMLElement>, k: number) => {
    e.dataTransfer.effectAllowed = 'move'
    drag.current = k
  }
  return (
    // A set file dropped on the button or the menu comes in; audio: the document's drop plays it
    <span
      className="drop"
      onDrop={(e) => {
        const f = e.dataTransfer.files[0]
        if (!f?.name.toLowerCase().endsWith('.json')) return
        e.preventDefault()
        e.stopPropagation()
        void load(f)
      }}
    >
      <Pop
        id="pop-set"
        aria-label={badge ? `Сет · ${badge}` : 'Сет'}
        className={armed === null ? 'tool set-tool' : 'tool set-tool on'}
        title={badge ? `Сет · ${badge} · ${nextCondition}` : 'Сет · выбор, запуск и управление'}
        label={
          <>
            <Icon name="list" />
            <span>Сет</span>
            {badge && <span className="set-badge">{badge}</span>}
            {current && <span className="set-badge-compact" aria-hidden="true">{current.authoredIndex + 1}/{current.authoredCount}</span>}
          </>
        }
        onToggle={(e) => {
          setOpen(e.newState === 'open')
          if (e.newState !== 'open') setNote(null)
        }}
      >
        {hydration === 'loading' && <p className="hint">Библиотека загружается…</p>}
        {hydration === 'failed' && <p className="err" role="alert">{library.loadError()} <button onClick={() => location.reload()}>Перезагрузить</button></p>}
        {writeError && <p className="err" role="alert">{writeError}</p>}
        {naming && set ? (
          // Not a prompt(): it blocks the main thread and the picture freezes (PresetSelect's naming). app.ts skips keys typed here.
          <form
            className="line"
            onKeyDown={(e) => {
              if (e.code !== 'Escape') return
              e.preventDefault() // the menu stays open: the next Esc closes it
              setNaming(false)
            }}
            onSubmit={(e) => {
              e.preventDefault()
              const name = String(new FormData(e.currentTarget).get('name')).trim()
              if (name && save({ ...set, name })) setNaming(false)
            }}
          >
            <input name="name" aria-label="Название сета" defaultValue={set.name} required autoFocus autoComplete="off" spellCheck={false} />
            <button>Сохранить</button>
            <button type="button" onClick={() => setNaming(false)}>
              Отмена
            </button>
          </form>
        ) : (
          <div className="set-launch">
            {set && (
              <label>Выбранный сет<select
                data-control="set-select"
                value={i}
                onChange={(e) => {
                  e.currentTarget.blur() // a focused select would eat hotkeys as type-ahead
                  choose(+e.currentTarget.value)
                }}
              >
                {sets.map((s, k) => (
                  <option key={k} value={k}>
                    {s.name}
                  </option>
                ))}
              </select></label>
            )}
            {armed !== i && <button className="set-start" data-control="set-start" disabled={!first}
              title={first ? 'Поставить первую доступную сцену выбранного сета' : 'Добавьте доступную сцену в выбранный сет'}
              onClick={() => armSet(i)}><Icon name="play" />Запустить сет</button>}
            {set && !first && open && <p className="hint">{set.cues.length ? 'Сцены этого сета недоступны. Добавьте сцену или выберите другой сет.' : 'Добавьте сцену в сет, чтобы запустить его.'}</p>}
            {hydrated && !set && <p className="hint">Создайте сет или импортируйте файл сета.</p>}
            {armed !== i && first && <p className="hint" data-control="set-preview">Старт · {cueLabel(first, set!.cues.indexOf(first))} · {length(first.bars)}{typeof first.bars === 'number' && ` · ${estimate(first.bars, FALLBACK_BPM)}`}</p>}
          </div>
        )}
        {running && current && status && <section className="set-live" data-control="set-live" data-phase={status.phase} data-row={current.authoredIndex + 1}>
          <header>
            <div><small>ИДЁТ СЕТ</small><strong>{running.name}</strong></div>
            <button className="set-stop" data-control="set-stop" onClick={() => armSet(null)}>Остановить сет</button>
          </header>
          <Banks compact />
          <div className="set-current"><b>{current.authoredIndex + 1} из {current.authoredCount}</b> {snap.sceneName || sceneName(current.of.scene) || current.of.scene}{activePreset && ` · ${activePreset}`}</div>
          <div className="set-clock">
            <span>{total === undefined ? `${elapsed} такт. · удержание` : `${Math.min(elapsed, Math.ceil(total))} / ${Math.ceil(total)} такт. · осталось ${remaining}`}</span>
            <span>{current.sure ? `По сетке · ${snap.bpm} BPM` : `По времени · ${FALLBACK_BPM} BPM`}</span>
          </div>
          {total !== undefined && <>
            <progress aria-label="Прогресс строки" value={Math.min(total, Math.max(0, current.at))} max={total} />
            <span className="hint">{estimate(total, current.sure && snap.bpm > 0 ? snap.bpm : FALLBACK_BPM)}{current.reason && ` · ${REASONS[current.reason]}`}</span>
          </>}
          <strong className="set-condition">{nextCondition}</strong>
          {snap.hold && status.phase !== 'hold' && <span>Автосмена приостановлена · {lock.reason}.</span>}
          {snap.setMask && <span>Общая маска · {snap.setMask}</span>}
          {current.suspended && <span>Ручная сцена · оформление строки вернётся при следующем входе.</span>}
          {status.skipped.length > 0 && <span>Пропуск недоступных строк · {status.skipped.map((row) => `#${row + 1}`).join(', ')}</span>}
          {status.drop === 'unavailable' ? <span>Цель дропа недоступна. Переход по дропу пропускается.</span>
            : dropLabel ? <span>{status.timecode ? `Метка файла блокирует переход по дропу → ${dropLabel}` : `По дропу → ${dropLabel}`}</span>
            : <span>Действие по дропу не задано.</span>}
          {analyser === 'off' && <span>Анализ выключен · переходы по дропу приостановлены.</span>}
          {snap.muted.includes('drop') && <span>Эффект дропа приглушён. Переходы по дропу доступны при включённом анализе.</span>}
          <div className="line set-recovery">
            {snap.hold && <button onClick={lock.action}>{lock.label}</button>}
            {analyser === 'off' && <button onClick={() => press('KeyA')}>Включить анализ</button>}
            <button data-control="set-next" title={`Следом вручную · ${describeTarget(status.next)}`} onClick={() => director.next()}>Следующая строка · →</button>
          </div>
        </section>}
        <div className="line set-manage">
          {mix && <button className="set-start" onClick={() => {
            const have = library.sets()
            const next = library.mixToAdd()
            if (next && write([...have, next])) choose(have.length)
          }}>Добавить «{mix.name}»</button>}
          <button disabled={!hydrated} onClick={create}>Новый сет</button>
          {set && !naming && <button onClick={() => setNaming(true)}>Переименовать</button>}
          {set && !naming && <button data-confirm={sure || undefined} onClick={() => (sure ? remove() : setSure(true))}>{sure ? 'Да, удалить сет' : 'Удалить сет'}</button>}
          {canStartExample && <><button className="set-start" disabled={!hydrated || !eyes} title="Создать редактируемый сет: хэты → бочка" onClick={() => {
            if (eyes && library.canTake(SLIT_LOOP_SCENE) && write([...sets, eyes])) choose(sets.length)
          }}>Добавить «Глаза · 32 такта»</button>
          <button disabled={!hydrated || !starter} title={starter ? 'Создать редактируемую копию сета' : 'Нужна сцена SLIT VISION II с пресетами Clean Drop, Original и Phaser'} onClick={() => {
            if (!starter || !library.canTake(SLIT_LOOP_SCENE)) return
            if (write([...sets, starter])) choose(sets.length)
          }}>Добавить цикл SLIT VISION II</button></>}
        </div>
        {set && (
          <>
            {set.cues.length > 0 && (
              <div className="strip" ref={strip} onDragOver={dragOver} onDrop={drop} onDragEnd={end}>
                {set.cues.map((c, k) => (
                  <button
                    key={k}
                    className={`blk${k === on ? ' on' : ''}${c === playing?.jump ? ' next' : ''}${available(c.scene) ? '' : ' gone'}${line === k ? ' ins' : ''}${line === set.cues.length && k === line - 1 ? ' end' : ''}`}
                    style={{ flex: c.bars === 'hold' ? 'none' : `${c.bars} 1 0` }}
                    draggable
                    title={`${k + 1}. ${c.preset ? `${c.preset} · ` : ''}${sceneName(c.scene) ?? 'сцена недоступна'} · ${length(c.bars)}${c.time === undefined ? '' : ` · метка ${clock(c.time)}`}${armed === i ? ' · переход с начала следующего такта' : ''} · перетащите для перестановки`}
                    onDragStart={(e) => dragStart(e, k)}
                    onClick={() => {
                      if (armed !== i || !available(c.scene)) return
                      director.jump(c)
                      rerender()
                    }}
                  >
                    {k + 1}
                    {c.bars === 'hold' ? ' ∞' : ''} {c.composition?.name ?? c.preset ?? sceneName(c.scene) ?? ''}
                  </button>
                ))}
                <i ref={head} className="head" hidden={armed !== i} />
              </div>
            )}
            <div onDragOver={dragOver} onDrop={drop} onDragEnd={end}>
              {set.cues.map((c, k) => {
                const active = k === on
                const expandedHere = k === expanded
                const dropTo = destination(c, set.cues)
                const action = c.onDrop === 'next' ? 'Следующая' : dropTo >= 0 ? cueLabel(set.cues[dropTo], dropTo) : ''
                return (
                  <div key={k} className={`cue${active ? ' active' : ''}${line === k ? ' ins' : ''}`}>
                    <button
                      className="cue-summary"
                      aria-expanded={expandedHere}
                      aria-current={active ? 'step' : undefined}
                      draggable
                      onDragStart={(e) => dragStart(e, k)}
                      onClick={() => setExpanded(expandedHere ? -1 : k)}
                      title={c.composition ? `${c.composition.name} · ${sceneName(c.scene) ?? c.scene} · ${c.composition.fragments.length} фрагм. · ${length(c.bars)}` : `${sceneName(c.scene) ?? c.scene} · ${c.preset ?? 'Как сейчас'} · Маска в сете · ${programMaskName[c.mask ?? 'Scene']} · Эффект ${c.stageFx ? fxNames[c.stageFx] : 'текущий'} · перетащите для перестановки`}
                    >
                      <span className="cue-number">#{k + 1}</span>
                      <span className="cue-name">{c.composition?.name ?? c.preset ?? sceneName(c.scene) ?? c.scene}{!available(c.scene) && ' · недоступна'}</span>
                      <span className="cue-detail">{c.composition && `${c.composition.fragments.length} фр. · `}{length(c.bars)}{action && ` · ↯ ${action}`}</span>
                      <span aria-hidden="true">{expandedHere ? '−' : '+'}</span>
                    </button>
                    {expandedHere && <div className="cue-fields">
                      <CueFields set={set} k={k} save={save} />
                      <p className="hint cue-note">Переход применяется между разными сценами.</p>
                      <div className="line cue-actions">
                        <button onClick={() => {
                          if (!save({ ...set, cues: duplicateCue(set.cues, k) })) return
                          setExpanded(k + 1)
                          setNote(null)
                        }}>Копировать строку</button>
                        <button onClick={() => {
                          const { cues, cleared } = deleteCue(set.cues, k)
                          if (!save({ ...set, cues })) return
                          setExpanded(-1)
                          setNote(cleared ? { text: `Удалено переходов по дропу на эту строку: ${cleared}.`, dropped: [] } : null)
                        }}>Удалить строку</button>
                      </div>
                    </div>}
                  </div>
                )
              })}
              <button className={line === set.cues.length ? 'ins' : undefined} onClick={add}>
                + Добавить текущую сцену
              </button>
            </div>
          </>
        )}
        <span className="line">
          {set && (
            <button title="Скачать выбранный сет в .json" onClick={() => download(`veejay-set-${set.name}.json`, setFile([set]))}>
              Экспорт сета
            </button>
          )}
          {hydrated && sets.length > 1 && (
            <button title="Скачать все сеты в один .json" onClick={() => download('veejay-sets.json', setFile(sets))}>
              Экспорт всех
            </button>
          )}
          <button disabled={!hydrated} title="Выберите .json или перетащите файл в меню" onClick={() => file.current!.click()}>
            Импорт…
          </button>
          <input
            ref={file}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = '' // the same file can come in again
              if (f) void load(f)
            }}
          />
        </span>
        {warning && <p role="status">{warning}</p>}
        {note && <p role="status">{note.text}</p>}
        {!!note?.dropped.length && <p className="err">Пропущено записей при импорте: {note.dropped.length}.</p>}
      </Pop>
    </span>
  )
}

export function CueFields({ set, k, save, studio }: {
  set: SetList; k: number; save(next: SetList): boolean
  studio?: { bars: string | null; typeBars(text: string | null): void; time: string | null; typeTime(text: string | null): void }
}) {
  const c = set.cues[k]
  const source = studio ? library.get(c.scene) : sceneDoc(c.scene)
  const node = source && panel.presetNode(source)
  const names = [...new Set(node?.list.map(p => p.name))]
  const missingPreset = c.preset && !names.includes(c.preset)
  const dropTo = destination(c, set.cues)
  const edit = (i: number, cue: Cue) => save({ ...set, cues: set.cues.with(i, cue) })
  return <>
      {c.composition ? <p className="cue-note">{c.composition.name} · {source?.name ?? c.scene} · {c.composition.fragments.length} фрагм. · {length(c.bars)}</p> : <>
      <label>Пресет<select value={c.preset ?? ''} onChange={(e) => edit(k, { ...c, preset: e.target.value || undefined })}>
        <option value="">{studio ? 'Без смены' : 'Как сейчас'}</option>
        {missingPreset && <option value={c.preset}>{c.preset} (недоступен)</option>}
        {names.map((name) => <option key={name}>{name}</option>)}
      </select></label>
      <label>Длительность<select data-control="cue-bars" value={c.bars} disabled={studio?.bars != null} onChange={(e) => {
        const v = e.target.value
        edit(k, { ...c, bars: v === 'hold' ? 'hold' : +v })
      }}>
        {typeof c.bars === 'number' && !BARS.includes(c.bars) && <option value={c.bars}>{length(c.bars)}</option>}
        {[...BARS, 'hold' as const].map((b) => <option key={b} value={b}>{studio && b === 'hold' ? 'Вручную · удержание' : length(b)}</option>)}
      </select></label>
      <BarLength key={c.bars} input={studio && {
        text: studio.bars, change: studio.typeBars,
      }} bars={c.bars} save={(bars) => edit(k, { ...c, bars })} />
      <label>По дропу<select value={c.onDrop === 'next' ? 'next' : dropTo < 0 ? '' : dropTo} onChange={(e) => {
        const v = e.target.value
        save({ ...set, cues: targetDrop(set.cues, k, v === 'next' ? 'next' : v === '' ? null : +v) })
      }}>
        <option value="">Выкл.</option>
        <option value="next">Следующая строка</option>
        {set.cues.map((row, j) => j !== k && <option key={j} value={j}>{studio ? '#' + (j + 1) + ' ' + (row.composition?.name ?? library.get(row.scene)?.name ?? row.scene) + (row.preset ? ' · ' + row.preset : '') : cueLabel(row, j)}{!available(row.scene) && ' (недоступна)'}</option>)}
      </select></label>
      <label>Маска в сете<select value={c.mask === 'Scene' ? '' : c.mask ?? ''} onChange={(e) => {
        const next = { ...c }
        const mode = maskModes.find((m) => m === e.target.value)
        if (mode) next.mask = mode
        else delete next.mask
        edit(k, next)
      }}>
        <option value="">{programMaskName.Scene}</option>
        {maskModes.filter(mode => mode !== 'Scene').map(mode => <option key={mode} value={mode}>{programMaskName[mode]}</option>)}
      </select></label>
      <label>Эффект сцены<select value={c.stageFx ?? ''} onChange={(e) => {
        const next = { ...c }
        const v = e.target.value
        if (v === 'scanlines' || v === 'vignette') next.stageFx = v
        else delete next.stageFx
        edit(k, next)
      }}>
        <option value="">Текущий эффект</option>
        {Object.entries(fxNames).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select></label>
      </>}
      <label title="Переход применяется при смене сцены">Переход при входе<select value={c.transition ?? ''} onChange={(e) => edit(k, { ...c, transition: e.target.value || undefined })}>
        <option value="">Случайный</option>
        {c.transition && !transitions.includes(c.transition) && <option value={c.transition}>{c.transition} (недоступен)</option>}
        {transitions.map((id) => <option key={id} value={id}>{short(id)}</option>)}
      </select></label>
      {(['text', 'analysis'] as const).map((key) => (
        <label key={key} title={SWITCHES[key]}>{key === 'text' ? 'Текст' : 'Анализ'}
          <select value={c[key] === undefined ? '' : c[key] ? 'on' : 'off'} onChange={(e) => {
            const v = e.target.value
            edit(k, { ...c, [key]: v ? v === 'on' : undefined })
          }}>
            <option value="">Как сейчас</option>
            <option value="on">Вкл.</option>
            <option value="off">Выкл.</option>
          </select>
        </label>
      ))}
      <label title="Воспроизведение аудиофайла запускает строку при прохождении метки">
        Метка в файле{studio ? <input value={studio.time ?? (c.time === undefined ? '' : clock(c.time))}
          placeholder="м:сс" autoComplete="off" aria-invalid={studio.time !== null || undefined}
          onChange={e => {
            const raw = e.target.value
            const time = raw.trim() ? seconds(raw) : undefined
            if (time === null || (time !== undefined && !Number.isFinite(time))) studio.typeTime(raw)
            else {
              studio.typeTime(null)
              edit(k, { ...c, time })
            }
          }}
          onKeyDown={e => {
            if (e.key !== 'Escape' || studio.time === null) return
            e.preventDefault()
            studio.typeTime(null)
          }} /> : <input
          key={c.time ?? ''}
          placeholder="м:сс"
          defaultValue={c.time === undefined ? '' : clock(c.time)}
          autoComplete="off"
          spellCheck={false}
          onKeyDown={(e) => e.code === 'Enter' && e.currentTarget.blur()}
          onBlur={(e) => {
            const v = e.currentTarget.value.trim()
            const t = v ? seconds(v) : undefined
            if (t === null || (t !== c.time && !edit(k, { ...c, time: t }))) e.currentTarget.value = c.time === undefined ? '' : clock(c.time)
          }}
        />}
      </label>
      {studio && studio.time !== null && <p role="alert">Введите метку в формате м:сс. <button onClick={() => studio.typeTime(null)}>Отмена</button></p>}
  </>
}
