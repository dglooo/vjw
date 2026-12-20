import { useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type MouseEvent } from 'react'
import { programStatus } from '../app'
import { compatible, MAX_MS, MAX_POINTS, MAX_SPEED, MIN_SPEED, sources, targets, TICKS_PER_BAR, type Target, type Track } from '../automation'
import type { Fragment } from '../composition'
import { store } from '../store'
import { editPoint, type EditablePoint } from './automationEdit'

const mapName = {
  eyeOrbit: 'Вращение глаз', phaserDepth: 'Искажение Phaser', scanlines: 'Строки развёртки', vignette: 'Виньетка',
}
const sourceName = { hats: 'Хэты', kick: 'Бочка', snare: 'Малый барабан', fixed: 'Постоянно', off: 'Выкл.' }
const percent = (n: number) => Math.round(n * 100) + '%'
const seconds = (ms: number) => (ms / 1000).toFixed(3)
const position = (unit: Track['unit'], at: number) => unit === 'ms' ? seconds(at) + ' с' : at + ' тик.'

function NumberEdit({ label, value, step, min, max, change }: {
  label: string; value: number; step: number; min: number; max: number; change(value: number): void
}) {
  return <label>{label}<input key={value} type="number" inputMode={step === 1 ? 'numeric' : 'decimal'}
    defaultValue={value} step={step} min={min} max={max} onFocus={e => e.target.select()}
    onBlur={e => {
      const input = e.currentTarget
      if (input.valueAsNumber !== value) change(input.valueAsNumber)
      input.value = String(value)
    }}
    onKeyDown={e => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.currentTarget.value = String(value)
      }
      if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur()
    }} /></label>
}

export function SceneAutomation({ fragment, locked, live, revise }: {
  fragment: Fragment; locked: boolean; live: boolean; revise(fragment: Fragment): void
}) {
  const eligible = targets.filter(target => compatible(target, fragment))
  const [selected, pick] = useState<Target>()
  const [selectedAt, pickAt] = useState<number>()
  const [newUnit, setUnit] = useState<Track['unit']>('ms')
  const [error, warn] = useState('')
  const drag = useRef<number | null>(null)
  const moved = useRef(false)
  const focusAt = useRef<number | null>(null)
  const editor = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (focusAt.current === null) return
    editor.current?.querySelector<HTMLButtonElement>('[data-ap-target="' + selected + '"] [data-ap-point="' + focusAt.current + '"]')?.focus()
    focusAt.current = null
  }, [selected, selectedAt])
  useSyncExternalStore(store.subscribe, store.getSnapshot)
  const status = live ? programStatus() : null
  const active = status?.active
  if (!eligible.length) return null
  const target = selected && eligible.includes(selected) ? selected : eligible[0]
  const track = fragment.maps?.[target]
  const unit = track?.unit ?? newUnit
  const point: EditablePoint | undefined = track?.points.find(p => p.at === selectedAt) ?? track?.points[0]
  const tickMax = fragment.bars * TICKS_PER_BAR - 1
  const range = (u: Track['unit']) => u === 'ms' ? MAX_MS : Math.min(tickMax, Number.MAX_SAFE_INTEGER)
  const last = Math.max(0, ...eligible.map(t => fragment.maps?.[t]?.unit === 'ms' ? fragment.maps[t]!.points.at(-1)?.at ?? 0 : 0))
  const secondsSpan = Math.max(8000, 1000 * Math.ceil((last + 1) / 1000 / 8) * 8)
  const ticksSpan = fragment.bars * TICKS_PER_BAR
  const width = (u: Track['unit']) => u === 'ms' ? secondsSpan : ticksSpan

  function select(row: Target, at?: number) {
    pick(row)
    pickAt(at)
    warn('')
  }

  function inspect(row: Target, at?: number) {
    select(row, at)
    if (locked) return
    requestAnimationFrame(() => {
      const fields = editor.current?.querySelector('.ap-fields')
      const timeline = editor.current?.closest('.sb-timeline')
      if (!fields || !timeline) return
      const overflow = fields.getBoundingClientRect().bottom - timeline.getBoundingClientRect().bottom
      if (overflow > 0) timeline.scrollBy(0, overflow + 6)
    })
  }

  function save(row: Target, u: Track['unit'], old?: number, next?: EditablePoint, focus = false) {
    if (locked) return
    if (next && (!Number.isSafeInteger(next.at) || next.at < 0 || next.at > range(u))) {
      warn(u === 'ms' ? 'Укажите время от 0 до 3599.999 с.' : 'Укажите целый тик в пределах фрагмента.')
      return
    }
    const changed = editPoint(fragment, row, u, old, next)
    if (typeof changed === 'string') {
      warn(changed)
      return
    }
    if (focus && next) focusAt.current = next.at
    revise(changed)
    select(row, next?.at)
  }

  function add(row: Target, u: Track['unit'], at: number) {
    save(row, u, undefined, { at, source: 'fixed', amount: 1, ...(row === 'eyeOrbit' ? { speed: 1 } : {}) })
  }

  function positionAt(e: MouseEvent, lane: HTMLElement, u: Track['unit']) {
    const { left, width: pixels } = lane.getBoundingClientRect()
    return Math.max(0, Math.min(range(u), Math.round((e.clientX - left) / pixels * width(u))))
  }

  const signal = active?.signals[target]
  const ramp = (target === 'scanlines' || target === 'vignette') && status && signal &&
    Math.abs(status.weights[target] - signal.value) > .01
  const length = track?.points.length ?? 0
  return <div ref={editor} className="ap-editor" data-ap-monitor={!!active && locked} aria-label="Автоматизация фрагмента">
    <div className="ap-title"><strong>Автоматизация</strong>
      {active && <span data-ap-clock>{seconds(active.seconds * 1000)} с{active.held && ' · Конец · удержание'}</span>}
    </div>
    {(['ms', 'tick'] as const).map(u => {
      const rows = eligible.filter(row => (fragment.maps?.[row]?.unit ?? newUnit) === u)
      if (!rows.length) return null
      return <div className="ap-group" key={u} data-ap-unit={u}>
        <div className="ap-axis"><span>{u === 'ms' ? 'Секунды' : 'Такты · 16 тиков'}</span>
          <div>{[0, .25, .5, .75].map(fraction => {
            const at = fraction * width(u)
            return <span key={fraction} style={{ left: fraction * 100 + '%' }}>
              {u === 'ms' ? at / 1000 : Math.floor(at / TICKS_PER_BAR) + 1}
            </span>
          })}</div>
        </div>
        {rows.map(row => <div className="ap-row" key={row}>
          <button className="ap-track-name" aria-pressed={target === row} onClick={() => inspect(row)}>{mapName[row]}</button>
          <div className="ap-lane" data-ap-target={row} onClick={e => {
            if (e.target === e.currentTarget) add(row, u, positionAt(e, e.currentTarget, u))
          }}>
            {fragment.maps?.[row]?.points.map(p => {
              const label = position(u, p.at) + ' · ' + sourceName[p.source]
              return <button key={p.at} data-ap-point={p.at} title={label} aria-label={mapName[row] + ' · ' + label}
                className="ap-point" data-ap-end={p.at / width(u) > .8} aria-pressed={row === target && p.at === point?.at}
                aria-current={active?.signals[row]?.point.at === p.at}
                style={{ '--position': Math.min(99, p.at / width(u) * 100) + '%' } as CSSProperties}
                onClick={e => { if (e.detail === 0 || !moved.current) inspect(row, p.at) }}
                onPointerDown={e => {
                  moved.current = false
                  if (locked || e.button !== 0) return
                  drag.current = e.clientX
                  e.currentTarget.setPointerCapture(e.pointerId)
                }}
                onPointerCancel={() => { drag.current = null }}
                onPointerUp={e => {
                  const start = drag.current
                  drag.current = null
                  if (start === null || Math.abs(start - e.clientX) < 5) return
                  moved.current = true
                  const lane = e.currentTarget.parentElement!
                  const rect = lane.getBoundingClientRect()
                  const at = Math.max(0, Math.min(range(u), p.at + Math.round((e.clientX - start) / rect.width * width(u))))
                  save(row, u, p.at, { ...p, at })
                }}
                onKeyDown={e => {
                  if (locked) return
                  if (e.key === 'Delete') save(row, u, p.at)
                  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                    e.preventDefault()
                    const step = u === 'tick' ? 1 : e.shiftKey ? 100 : 1
                    save(row, u, p.at, { ...p, at: p.at + (e.key === 'ArrowLeft' ? -step : step) }, true)
                  }
                }}>{sourceName[p.source]}</button>
            })}
          </div>
        </div>)}
      </div>
    })}
    {active && <div className="ap-state" data-ap-state>
      <span>По программе · {signal ? sourceName[signal.point.source] + ' · ' + percent(signal.point.amount) : 'Исходное значение'}</span>
      <strong>В эфире · {signal ? (signal.available ? sourceName[signal.point.source] + ' ' + percent(signal.level) + ' · отклик ' + percent(signal.value)
        : sourceName[signal.point.source] + ' · нет сигнала') : active.available ? 'Исходное значение' : 'Нет аудио · исходное значение'}</strong>
      {ramp && <span>Плавный переход эффекта · {percent(status.weights[target])}</span>}
    </div>}
    <div className="ap-tools">
      {!track && <select aria-label="Единица времени" disabled={locked} value={newUnit}
        onChange={e => setUnit(e.target.value === 'tick' ? 'tick' : 'ms')}>
        <option value="ms">Секунды</option><option value="tick">Тики</option>
      </select>}
      <button disabled={locked || length >= MAX_POINTS} onClick={() => {
        let at = point ? point.at + (unit === 'ms' ? 1000 : 4) : 0
        const busy = new Set(track?.points.map(p => p.at))
        if (at > range(unit)) at = 0
        while (busy.has(at)) at++
        add(target, unit, at)
      }}>+ Точка</button>
      {point && <select aria-label="Выбрать точку" value={point.at} onChange={e => select(target, Number(e.target.value))}>
        {track?.points.map(p => <option key={p.at} value={p.at}>{position(unit, p.at)} · {sourceName[p.source]}</option>)}
      </select>}
      {length > 1 && <button disabled={locked} onClick={() => save(target, unit)}>Очистить дорожку</button>}
    </div>
    {point && <fieldset className="ap-fields" disabled={locked}>
      <NumberEdit label={unit === 'ms' ? 'Позиция, с' : 'Позиция, тик'} min={0} max={range(unit) / (unit === 'ms' ? 1000 : 1)}
        step={unit === 'ms' ? .001 : 1} value={unit === 'ms' ? point.at / 1000 : point.at}
        change={at => {
          const ms = Math.round(at * 1000)
          save(target, unit, point.at, { ...point, at: unit === 'ms' ? ms / 1000 === at ? ms : NaN : at })
        }} />
      <label>Источник<select value={point.source} onChange={e => {
        const source = sources.find(s => s === e.target.value)
        if (source) save(target, unit, point.at, { ...point, source })
      }}>{sources.map(source => <option value={source} key={source}>{sourceName[source]}</option>)}</select></label>
      <NumberEdit label="Сила, %" min={0} max={100} step={1} value={Number((point.amount * 100).toFixed(6))}
        change={amount => save(target, unit, point.at, { ...point, amount: amount / 100 })} />
      {typeof point.speed === 'number' && <NumberEdit label="Скорость, об/с" value={point.speed} min={MIN_SPEED} max={MAX_SPEED} step={.01}
        change={speed => save(target, unit, point.at, { ...point, speed })} />}
      <button onClick={() => save(target, unit, point.at)}>Удалить точку</button>
    </fieldset>}
    {error && <p className="ap-error" role="alert">{error}</p>}
    {(unit === 'ms' || eligible.some(row => fragment.maps?.[row]?.unit === 'ms')) &&
      <p>Фрагмент может закончиться раньше точки в секундах.</p>}
  </div>
}
