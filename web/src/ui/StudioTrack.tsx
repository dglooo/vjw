import { memo, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type DragEvent, type PointerEvent, type Ref } from 'react'
import { director, program, studioTrackLink } from '../app'
import { player } from '../audio/input'
import { store } from '../store'
import { matchesDuration, MAX_BINS, type PeakPacket, type PeakRange } from '../studioPeaks'
import { alignGrid, clampSeek, editGrid, followTrack, initialGrid, mediaStart, preRoll, projectTrack, type Grid, type Span, type TrackRow } from '../studioTrack'
import { openTrack, type TrackStatus } from '../studioTrackSession'

export type TrackSession = ReturnType<typeof openTrack>
type Peaks = (PeakRange & { count: number }) | { reason: string } | null
type Selection = { name: string; session: TrackSession; status: TrackStatus; peaks: Peaks }
type View = { start: number; end: number }

const narrow = matchMedia('(width < 850px)')
function watchWidth(notify: () => void) {
  narrow.addEventListener('change', notify)
  return () => narrow.removeEventListener('change', notify)
}

// A worker belongs to the individual file, never to a render or a new duration estimate.
function load(file: File, changed: (next: Selection) => void, bind: Editor['bind']) {
  let linked = false
  let worker: Worker | null = null
  let peaks: Peaks = null
  const session = openTrack(file, store, player, status => {
    if (status.phase === 'error') peaks = null
    if (peaks && 'pairs' in peaks && !matchesDuration(peaks, status.duration)) mismatch()
    else if (status.duration && !worker && !peaks) read()
    if (linked !== status.linked) {
      linked = status.linked
      bind(linked ? session : null)
    }
    publish(status)
  }, studioTrackLink)
  function publish(status = session.status()) {
    changed({ name: file.name, session, status, peaks })
  }
  function stop() {
    worker?.terminate()
    worker = null
  }
  function mismatch() {
    stop()
    peaks = { reason: 'Длительность звука не совпала с проигрывателем' }
  }
  function read() {
    function fail() {
      stop()
      peaks = { reason: 'Не удалось построить волну' }
      publish()
    }
    try {
      const source = new Worker(new URL('../studioPeaks.worker.ts', import.meta.url), { type: 'module' })
      worker = source
      source.onerror = source.onmessageerror = () => { if (worker === source) fail() }
      source.onmessage = ({ data }: MessageEvent<PeakPacket>) => {
        if (worker !== source) return
        if ('reason' in data) {
          stop()
          peaks = data
        } else if (!matchesDuration(data, session.status().duration)) mismatch()
        else {
          // Retain one contiguous view for progressive WAV. Completed MP3 already owns its buffer.
          const pairs = peaks && 'pairs' in peaks ? peaks.pairs : data.complete ? data.pairs
            : new Int16Array(2 * Math.min(MAX_BINS, Math.ceil(data.rate * (data.duration + 0.1))))
          if (pairs !== data.pairs) pairs.set(data.pairs, data.firstBin * 2)
          peaks = { ...data, pairs, count: data.firstBin + data.pairs.length / 2 }
          if (data.complete) stop()
          else source.postMessage({ ack: true })
        }
        publish()
      }
      source.postMessage({ file, duration: session.status().duration })
    } catch { fail() }
  }
  session.signal.addEventListener('abort', () => {
    stop()
    if (linked) bind(null)
  }, { once: true })
  publish()
  return session
}

function stamp(time: number, precise = true) {
  const ms = Math.round(time * 1000)
  const pad = (n: number) => String(Math.floor(n) % 60).padStart(2, '0')
  const hour = ms >= 3600000 ? Math.floor(ms / 3600000) + ':' : ''
  return hour + pad(ms / 60000) + ':' + pad(ms / 1000) + (precise ? '.' + String(ms % 1000).padStart(3, '0') : '')
}

function detail(s: Span) {
  const bars = s.bars === 'hold' ? 'Удержание' : s.bars + ' такт.'
  const mark = s.mark === null ? '' : 'Метка файла в эфире ' + stamp(s.mark)
  const length = s.start !== null && s.end !== null ? stamp((s.gapStart ?? s.end) - s.start) : ''
  return [bars, length, mark, s.reason, s.drop].filter(Boolean).join(' · ')
}

function pct(t: number, view: View) {
  return 100 * (t - view.start) / (view.end - view.start) + '%'
}

// Keep peaks independent of row selection, tempo and playhead updates.
const Wave = memo(function Wave({ peaks, start, end }: View & { peaks: Peaks }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const canvas = ref.current!
    function draw() {
      const { clientWidth: width, clientHeight: height } = canvas
      const ctx = canvas.getContext('2d')
      if (!ctx || !width || !height) return
      const scale = window.devicePixelRatio
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      ctx.scale(scale, scale)
      const step = (end - start) / width
      const mid = (height - 17) / 2
      if (peaks && 'pairs' in peaks) {
        const { pairs, rate } = peaks
        ctx.fillStyle = '#85d3c4'
        for (let x = 0; x < width; x++) {
          const bin = Math.floor((start + x * step) * rate)
          const limit = Math.min(peaks.count, Math.ceil((start + (x + 1) * step) * rate))
          if (bin >= limit) break
          let lo = 32767, hi = -32768
          for (let i = bin; i < limit; i++) {
            lo = Math.min(lo, pairs[2 * i])
            hi = Math.max(hi, pairs[2 * i + 1])
          }
          const top = Math.floor(mid - mid * hi / 32768)
          ctx.fillRect(x, top, 1, Math.max(1, Math.ceil(mid - mid * lo / 32768) - top))
        }
      }
      if (!peaks || ('pairs' in peaks && !peaks.complete)) {
        const from = peaks ? (peaks.count / peaks.rate - start) / step : 0
        ctx.save()
        ctx.beginPath()
        ctx.rect(Math.max(0, from), 0, width, mid * 2)
        ctx.clip()
        ctx.strokeStyle = '#ffffff18'
        ctx.beginPath()
        for (let x = Math.max(0, from); x < width + height; x += 8) {
          ctx.moveTo(x, 0)
          ctx.lineTo(x - height, height)
        }
        ctx.stroke()
        ctx.restore()
      }
      const tick = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600].find(t => t >= 90 * step)
        ?? Math.ceil(90 * step / 3600) * 3600
      ctx.font = '11px system-ui'
      for (let t = Math.ceil(start / tick) * tick; t < end; t += tick) {
        const x = Math.round((t - start) / step)
        ctx.fillStyle = '#ffffff23'
        ctx.fillRect(x, 0, 1, height - 11)
        ctx.fillStyle = '#b6c1c6'
        if (x + 54 < width) ctx.fillText(stamp(t, false), x + 3, height - 3)
      }
    }
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [peaks, start, end])
  return <canvas ref={ref} aria-hidden="true" />
})

function band(s: Span, view: View) {
  const from = Math.max(view.start, s.start!)
  const to = Math.min(view.end, s.end ?? s.start!)
  if (to < view.start || from >= view.end || to === view.start && s.start !== to) return
  return { left: pct(from, view), width: 100 * (to - from) / (view.end - view.start) + '%' }
}

const Strip = memo(function Strip({ spans, selected, start, end }: View & { spans: Span[]; selected: number | null }) {
  const view = { start, end }
  return <>{spans.map(s => {
    const style = s.start === null ? null : band(s.gapStart === undefined ? s : { ...s, end: s.gapStart }, view)
    const gap = s.gapStart === undefined ? null : band({ ...s, start: s.gapStart }, view)
    const pin = s.mark !== null && s.mark >= start && s.mark < end
    if (!style && !gap && !pin) return null
    const title = '№' + (s.row + 1) + ' ' + s.name + ' · ' + detail(s)
    return <div key={s.key} title={title}>
      {style && <div className="st-segment" style={style} data-selected={selected === s.key}
        data-uncertain={s.conditional || s.end === null} data-open={s.end === null}>
        <span className="st-clip">{s.row + 1}<span> · {s.name} · {detail(s)}</span></span>
      </div>}
      {gap && <div className="st-segment st-empty" style={gap} title="Пусто · сохраняется предыдущая сцена">
        <span className="st-clip">Пусто</span>
      </div>}
      {pin && <i style={{ left: pct(s.mark!, view) }} className="st-pin">◆</i>}
    </div>
  })}</>
})

interface Editor {
  rows: TrackRow[]
  selected: number | null
  jumpRef: Ref<(key: number) => void>
  select?: (key: number) => void
  confirm(key: number): void
  rejoin(key?: number): void
  bind(session: TrackSession | null): void
  prepare(): void
  blocked: boolean
}

function Timeline({ rows, selected, select, jumpRef, confirm, rejoin, prepare, blocked, track, visible, ref }:
  Editor & { track: Selection; visible: boolean; ref: Ref<() => void> }) {
  const { status, session, peaks } = track
  const { duration, phase, linked } = status
  const [grid, setGrid] = useState(initialGrid)
  const [bpm, setBpm] = useState(String(grid.bpm))
  const [offset, setOffset] = useState(String(grid.downbeatSec))
  const [entry, typeTime] = useState<string | null>(null)
  const [frozenTime, freezeTime] = useState<string | null>(null)
  const [viewport, pan] = useState({ at: 0, length: Infinity })
  const length = Math.min(duration, viewport.length)
  const start = clampSeek(viewport.at, duration - length)
  const view = { start, end: start + length }
  const head = useRef<HTMLElement>(null)
  const [moving, setMoving] = useState(status.time)
  const time = phase === 'playing' && !status.seeking ? moving : status.time
  const projection = useMemo(() => projectTrack(rows, grid, duration), [rows, grid, duration])
  const choices = useMemo(() =>
    <select value={selected ?? ''} aria-label="Разметка сцен" disabled={!select || !projection.spans.length}
      onChange={e => select?.(Number(e.target.value))}>
      <option value="" disabled>Выбрать сцену</option>
      {projection.spans.map(s => <option key={s.key} value={s.key} title={detail(s)}>
        {s.row + 1} · {s.name}{s.start === null && ' · ' + s.reason}
      </option>)}
    </select>, [projection, selected, select])
  const picked = useMemo(() => projection.spans.find(s => s.key === selected), [projection, selected])
  const here = projection.at(time)
  const highlight = here && band(here, view)
  const align = picked && alignGrid(grid, picked, time)
  const canSeek = picked?.start != null && picked.start < duration
  const invalidBpm = !editGrid(grid, 'bpm', bpm, duration)
  const invalidOffset = !editGrid(grid, 'downbeatSec', offset, duration)

  useLayoutEffect(() => {
    if (!visible) return
    let id = 0, last = -Infinity
    function paint(now: number) {
      const t = session.currentTime()
      const el = head.current!
      el.style.visibility = t < start || t > start + length ? 'hidden' : 'visible'
      el.style.transform = 'translateX(' + (100 * (t - start) / length) + '%)'
      if (phase === 'playing') {
        if (now - last >= 100) {
          setMoving(t)
          last = now
        }
        id = requestAnimationFrame(paint)
      }
    }
    paint(performance.now())
    return () => cancelAnimationFrame(id)
  }, [session, phase, status.time, status.seeking, visible, start, length])

  // Only committed edits reach the media clock. Incomplete fields block entry, not playback.
  const snapshot = { projection, rows, grid, duration, session, confirm, select, rejoin, blocked: blocked || invalidBpm || invalidOffset }
  const revision = useRef(snapshot)
  useLayoutEffect(() => {
    revision.current = snapshot
  })

  function seek(seconds: number) {
    if (!session.seek(seconds)) return false
    const latest = revision.current
    if (session.status().linked && latest.select) latest.rejoin(latest.projection.at(seconds)?.key)
    return true
  }

  function jump(key: number) {
    const { projection, rows, duration } = revision.current
    const span = projection.spans.find(s => s.key === key)
    if (span?.start == null || span.start >= duration || !program.trackEntry(rows[span.row].cue))
      return session.explain('Начало неизвестно, вне файла или сцена недоступна.')
    link(mediaStart(span.start))
  }

  function link(preview?: number) {
    if (session.status().linked) {
      if (preview !== undefined) seek(preview)
      return
    }
    if (invalidBpm || invalidOffset) return session.explain('Проверьте BPM и первую долю.')
    if (blocked || !select) return session.explain('Завершите правку или откройте сет заново.')
    if (!projection.intervals.some(s => s.start! < duration && program.trackEntry(rows[s.row].cue)))
      return session.explain('Нет доступных сцен в пределах трека.')
    if (preview !== undefined) prepare()
    const follow = followTrack(grid.bpm, program, director, key => revision.current.confirm(key), session.explain, session.stop)
    void session.link({
      frame: (owner, seconds, origin) => follow.frame(owner, seconds, origin, revision.current),
      after: follow.after,
      check() {
        const latest = revision.current
        return !latest.blocked && latest.grid === grid && latest.duration === duration && latest.session === session
          ? '' : 'Разметка изменилась. Запустите репетицию заново.'
      },
      select: jump,
    }, preview)
  }
  useImperativeHandle(ref, () => link)
  useImperativeHandle(visible ? jumpRef : null, () => jump)

  function zoom(size: number) {
    const next = Math.min(duration, Math.max(5, size))
    pan({ at: clampSeek(session.currentTime() - next / 2, duration - next), length: next })
  }
  function scrub(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    link(start + clampSeek((e.clientX - box.left) / box.width, 1) * length)
  }
  function moveGrid(next: Grid | null) {
    if (!next) return
    setGrid(next)
    setOffset(String(next.downbeatSec))
  }
  function exact() {
    freezeTime(null)
    if (entry === null) return
    const seconds = Number(entry.replace(',', '.'))
    if (entry.trim() && seek(seconds)) typeTime(null)
  }
  const seekReason = !picked ? 'Сначала выберите строку' : !canSeek ? 'Начало неизвестно или вне файла' : ''
  const alignReason = !picked || picked.gridBars === null ? 'Можно двигать только начало до первой метки'
    : !align ? 'Первая доля окажется до начала файла или за меткой' : ''
  const atCursor = !select ? 'Завершите ввод в строке' : !here ? 'Под курсором нет известной сцены' : ''

  return <>
    <div className="st-track-line">
      <strong data-track="clock">{stamp(time)} / {stamp(duration)}</strong>
      <input data-track="seek" type="range" aria-label="Позиция в треке" min="0" max={duration} step="0.001"
        value={status.seeking ? session.currentTime() : time} aria-valuetext={stamp(time)} onChange={e => seek(e.target.valueAsNumber)} />
      <button data-track="back" onClick={() => seek(session.currentTime() - .1)}>−0,1 с</button>
      <label>Сек.
        <input data-track="time" inputMode="decimal" value={entry ?? frozenTime ?? time.toFixed(3)} aria-label="Позиция в секундах"
          aria-invalid={entry !== null && (!entry.trim() || !Number.isFinite(Number(entry.replace(',', '.'))))}
          onFocus={e => freezeTime(e.currentTarget.value)}
          onSelect={e => {
            const input = e.currentTarget
            if (input.selectionStart !== input.selectionEnd) freezeTime(input.value)
          }}
          onChange={e => typeTime(e.target.value)} onBlur={exact} onKeyDown={e => { if (e.key === 'Enter') exact() }} />
      </label>
      <button data-track="forward" onClick={() => seek(session.currentTime() + .1)}>+0,1 с</button>
      <div className="st-track-zoom">
        <button data-track="out" aria-label="Отдалить" disabled={length >= duration} onClick={() => zoom(length * 2)}>−</button>
        <button data-track="in" aria-label="Приблизить" disabled={length <= 5} onClick={() => zoom(length / 2)}>+</button>
        <input data-track="pan" type="range" aria-label="Начало видимого окна" min="0" max={duration - length}
          value={start} step="0.001" disabled={length >= duration} aria-valuetext={stamp(start)}
          onChange={e => pan({ at: e.target.valueAsNumber, length })} />
        <button data-track="center" onClick={() => zoom(length)}>К курсору</button>
        <button data-track="fit" onClick={() => zoom(duration)}>Весь трек</button>
      </div>
    </div>
    <div data-track="wave" data-start={start} data-end={view.end} className="st-wave"
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        scrub(e)
      }} onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e) }}>
      <Wave peaks={peaks} {...view} />
      {highlight && <i className="st-now" style={highlight} />}
      <Strip spans={projection.spans} selected={selected} {...view} />
      <i ref={head} className="st-track-head"><i data-track="head" /></i>
    </div>
    <div className="st-track-line st-track-settings">
      <label>BPM
        <input data-track="bpm" disabled={linked} inputMode="decimal" value={bpm} aria-invalid={invalidBpm} onChange={e => {
          const raw = e.target.value
          setBpm(raw)
          setGrid(editGrid(grid, 'bpm', raw, duration) ?? grid)
        }} />
      </label>
      <label>Первая доля, с
        <input data-track="offset" disabled={linked} inputMode="decimal" value={offset} aria-invalid={invalidOffset} onChange={e => {
          const raw = e.target.value
          setOffset(raw)
          setGrid(editGrid(grid, 'downbeatSec', raw, duration) ?? grid)
        }} />
      </label>
      <button data-track="first" disabled={linked} onClick={() => moveGrid({ ...grid, downbeatSec: session.currentTime() })}>Первая доля здесь</button>
      <button data-track="align" disabled={linked || !align} title={alignReason || 'Совместить начало выбранной с курсором. Метки файла останутся на месте.'}
        onClick={() => moveGrid(picked ? alignGrid(grid, picked, session.currentTime()) : null)}>Совместить начало</button>
      {invalidBpm || invalidOffset ? <span className="st-track-error" role="alert">Проверьте ввод · действует прежняя сетка</span>
        : <span title="В эфире сет ждёт первую долю. Ручное переключение и дроп могут изменить порядок. Метки привязаны к файлу в эфире.">
          Черновик · 4/4<span className="st-track-limit"> · без ранних переходов</span></span>}
      <span className="st-clip" title={here?.name}>{here ? 'Курсор · ' + (here.row + 1) + ' ' + here.name : 'Вне разметки'}</span>
    </div>
    <div className="st-track-line st-track-selection">
      {choices}
      <span data-track="bounds" data-start={picked?.start} data-end={picked?.end}>
        {picked && (picked.start === null ? '—' : stamp(picked.start) + ' → ' + (picked.end === null ? '?' : stamp(picked.end)))}
      </span>
      <span className="st-clip" title={picked && detail(picked)}>{picked && detail(picked)}</span>
      <button data-track="goto" title={seekReason} disabled={!canSeek}
        onClick={() => seek(mediaStart(picked!.start!))}>К выбранной</button>
      <button data-track="preroll" title={seekReason} disabled={!canSeek}
        onClick={() => seek(preRoll(picked!)!)}>За 2 с до перехода</button>
      <button data-track="select" title={atCursor} disabled={!!atCursor}
        onClick={() => {
          const at = projection.at(session.currentTime())
          if (at) {
            if (linked) rejoin(at.key)
            else select?.(at.key)
          }
        }}>К сцене под курсором</button>
    </div>
  </>
}

export function StudioTrack({ active, rowsPane, ...editor }: Editor & { active: boolean; rowsPane: boolean }) {
  const small = useSyncExternalStore(watchWidth, () => narrow.matches)
  const [expanded, expand] = useState(false)
  const [track, update] = useState<Selection>()
  const [hint, showHint] = useState(false)
  const owner = useRef<TrackSession | null>(null)
  const start = useRef<() => void>(null)
  const picker = useRef<HTMLInputElement>(null)
  const hidden = !active || small && !rowsPane && !track?.status.linked
  const visible = !hidden && expanded
  const session = track?.session
  const status = track?.status
  const linked = status?.linked
  const listening = status?.phase === 'playing' || status?.phase === 'pending'
  const peaks = track?.peaks
  const mode = status?.phase === 'error' || peaks && 'reason' in peaks ? 'unavailable' : peaks?.complete ? 'ready' : 'pending'
  const wave = peaks && 'reason' in peaks ? 'Без волны · ' + peaks.reason
    : !status?.duration ? '' : mode === 'pending' ? 'Строим волну…' : peaks?.kind === 'wav' ? 'WAV' : 'MP3 · волна приблизительная'
  const message = status?.reason === 'Прослушивание скрыто' ? 'Пауза после скрытия дорожки' : status?.reason || (status?.phase === 'loading' ? 'Загрузка…' : status?.phase === 'ended' ? 'Трек закончился'
    : status?.phase === 'pending' ? 'Запуск…' : status?.seeking ? 'Перемотка…' : '')
  useLayoutEffect(() => { session?.setVisible(visible) }, [session, visible])
  useLayoutEffect(() => () => owner.current?.dispose(), [])

  function choose(file?: File) {
    owner.current?.dispose()
    owner.current = file ? load(file, update, editor.bind) : null
    if (!file) update(undefined)
    showHint(false)
  }
  function block(e: DragEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'drop' && e.dataTransfer.files.length) showHint(true)
  }
  return <section className="st-track" aria-label="Трек для разметки" hidden={hidden}
    data-link={linked ? status.phase : 'off'} data-peaks={track && mode} onDragOver={block} onDrop={block}
    onKeyDown={e => {
      if (e.key !== 'Escape' && (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement ||
        e.key === ' ' || e.key === 'Enter' || e.key.startsWith('Arrow'))) e.stopPropagation()
    }}>
    <div className="st-track-line st-track-bar">
      <button aria-expanded={expanded} onClick={() => {
        if (expanded) session?.setVisible(false)
        expand(!expanded)
      }}><span aria-hidden="true">{expanded ? '▾' : '▸'}</span> Трек для разметки</button>
      {expanded && <>
        <input ref={picker} hidden type="file" accept="audio/*" onChange={e => {
          const file = e.target.files?.[0]
          if (file) choose(file)
          e.target.value = ''
        }} />
        {track && <>
          <button data-track="link" className="st-primary" disabled={!status?.duration || status.phase === 'pending'}
            onClick={() => {
              if (!linked) start.current?.()
              else if (listening) session?.pause()
              else void session?.resume()
            }}>{!linked ? '▶ Трек + сцены · в эфир' : listening ? 'Пауза' : '▶ Продолжить'}</button>
          {linked && <button data-track="stop" className="st-stop" onClick={() => session?.stop()}>■ Стоп · Esc</button>}
          <button data-track="play" disabled={!status?.duration || linked}
            onClick={() => listening ? session?.pause() : void session?.play()}>{!linked && listening ? 'Пауза' : 'Слушать трек'}</button>
        </>}
        <button onClick={() => picker.current?.click()}>{track ? 'Заменить' : 'Выбрать файл'}</button>
        {track && <button data-track="remove" onClick={() => choose()}>Убрать</button>}
      </>}
      {track && <strong className="st-clip" title={track.name}>{track.name}</strong>}
      {hint && <span className="st-track-error" role="alert">Откройте трек кнопкой выбора файла</span>}
    </div>
    <div hidden={!expanded} className="st-track-body">
      <div className="st-track-notice">
        <span>{track && <b>Клик по волне или строке сета перематывает трек и выводит сцену в эфир. </b>}Системный выход · используйте наушники. Микрофон или петля могут вернуть звук в эфир.</span>
        <span role="status" data-track="status" className={message || mode === 'unavailable' ? 'st-track-error' : ''}>
          {message || (track ? wave : 'Волна для WAV и MP3 CBR')}
        </span>
      </div>
      {!!status?.duration && track && <Timeline ref={start} {...editor} track={track} visible={visible} />}
    </div>
  </section>
}
