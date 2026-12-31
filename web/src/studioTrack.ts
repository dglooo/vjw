import { span, validBars } from './composition'
import type { Cue } from './setlist'

export interface Grid { bpm: number; downbeatSec: number }
export const initialGrid: Grid = { bpm: 174, downbeatSec: 0 }
export interface TrackRow { key: number; cue: Cue; name: string; playable: boolean }
export interface Span {
  key: number
  row: number // authored, zero-based
  name: string
  bars: Cue['bars']
  start: number | null
  end: number | null
  mark: number | null
  reason: string
  drop: string
  conditional: boolean
  gridBars: number | null // only the initial grid moves with the downbeat
  before: number
}

export function editGrid(grid: Grid, field: keyof Grid, text: string, duration: number): Grid | null {
  const value = Number(text.trim().replace(',', '.'))
  if (!/^(?:\d+|\d*[.,]\d+)$/.test(text.trim()) || !Number.isFinite(value)) return null
  if (field === 'bpm' ? value <= 0 : value > duration) return null
  return { ...grid, [field]: value }
}

export function alignGrid(grid: Grid, selected: Span, at: number): Grid | null {
  if (selected.gridBars === null || !(at < selected.before)) return null
  const downbeatSec = at - selected.gridBars * 240 / grid.bpm
  return downbeatSec >= 0 ? { ...grid, downbeatSec } : null
}

export const clampSeek = (seconds: number, duration: number) => Math.min(duration, Math.max(0, seconds))
export const preRoll = (selected: Span) => selected.start === null ? null : Math.max(0, selected.start - 2)

export function projectTrack(rows: readonly TrackRow[], grid: Grid, duration: number) {
  const targets = new Map<string, number>()
  const marks = new Map<number, number>()
  const spans = rows.map(({ key, cue, name, playable }, row): Span => {
    const mark = cue.time ?? null
    if (cue.id) targets.set(cue.id, row)
    if (playable && mark !== null) marks.set(mark, (marks.get(mark) ?? 0) + 1)
    return {
      key, row, name: cue.composition?.name ?? (cue.preset ? name + ' · ' + cue.preset : name),
      bars: cue.composition ? span(cue.composition).total : cue.bars, mark,
      start: null, end: null, reason: playable ? '' : 'Недоступно · пропуск',
      drop: '', conditional: false, gridBars: null, before: duration,
    }
  })
  const order = spans.filter(s => rows[s.row].playable)
  // A file crossing can interrupt any earlier cue. Never reorder conflicting pins.
  let earliest = Infinity
  for (let i = order.length - 1; i >= 0; i--) {
    const s = order[i]
    s.before = earliest
    if (s.mark !== null) {
      if (s.mark >= 0 && s.mark < duration) earliest = Math.min(earliest, s.mark)
      else s.reason = 'Метка вне файла'
    }
  }

  let anchor = grid.downbeatSec, bars = 0, initial = true, conditional = false
  let start: number | null = anchor
  let latest = -Infinity
  const intervals: Span[] = []
  for (const [i, s] of order.entries()) {
    const next = order[i + 1]
    const waiting = next && next.mark !== null
    const route = rows[s.row].cue.onDrop
    let canDrop = false
    if (route) {
      const target = route === 'next' ? next?.row : targets.get(route.cueId)
      s.drop = 'Дроп → ' + (route === 'next' ? 'следующая' : target === undefined ? 'цель удалена' : '№' + (target + 1))
      if (target !== undefined && !rows[target].playable) s.drop += ' · цель недоступна'
      else if (route === 'next' && !next) s.drop += ' · возврат в эфире'
      else canDrop = target !== undefined && !waiting
      if (waiting) s.drop += ' · отключён до метки'
    }

    if (s.mark !== null) {
      const t = s.mark
      if (!s.reason) {
        if (marks.get(t)! > 1) s.reason = 'Метка повторяется'
        else if (t < latest || t > s.before) s.reason = 'Нарушен порядок меток'
        else if (i && t < grid.downbeatSec && order[0].mark === null) s.reason = 'Метка уже пройдена'
        latest = Math.max(latest, t)
      }
      initial = false
      if (s.reason) {
        start = null
        continue
      }
      start = anchor = t
      bars = 0
      conditional = false
    }
    if (start === null || start >= s.before) {
      s.reason = start === null ? 'Начало неизвестно' : 'Пропущено из-за метки'
      continue
    }
    s.start = start
    conditional ||= canDrop
    s.conditional = conditional
    if (initial) s.gridBars = bars
    intervals.push(s)
    if (s.bars === 'hold' || waiting) {
      if (Number.isFinite(s.before)) s.end = s.before
      else s.reason = waiting ? 'Ожидание метки вне файла' : 'Вручную'
    } else {
      bars += s.bars
      const end = anchor + bars * 240 / grid.bpm
      if (!validBars(s.bars) || !Number.isSafeInteger(bars) || !Number.isFinite(end) || end <= start)
        s.reason = 'Длительность вне точного диапазона'
      else s.end = Math.min(end, s.before)
    }
    if (s.end === s.before) s.reason = 'До метки'
    if (!next && order[0].mark !== null) s.reason += (s.reason ? ' · ' : '') + 'Возврат к первой метке только в эфире'
    s.before = Math.min(s.before, duration)
    start = s.end
  }

  // Unknown exits contribute a single selectable entrance, never an inferred range.
  function at(seconds: number): Span | null {
    if (!(seconds >= 0 && seconds < duration)) return null
    let lo = 0, hi = intervals.length
    while (lo < hi) {
      const mid = (lo + hi) >>> 1
      if (intervals[mid].start! <= seconds) lo = mid + 1
      else hi = mid
    }
    const s = intervals[lo - 1]
    return s && (seconds === s.start || (s.end !== null && seconds < s.end)) ? s : null
  }
  return { spans, intervals, at }
}
