import { useRef, useState, useSyncExternalStore } from 'react'
import { AUTO_BARS, AUTO_PRESETS, AUTO_SECONDS, parseAutopilot, SECONDS_RANGE, type Autopilot } from '../director'
import { store } from '../store'
import { BarLength } from './BarLength'
import { Icon, Pop } from './Pop'
import { Seg } from './SourcesTab'

const KEY = 'vjw.autopilot'
try {
  store.patch({ autopilot: parseAutopilot(JSON.parse(localStorage.getItem(KEY) ?? 'null')) })
} catch {
  // no localStorage, or a corrupt value: the default
}
/** Puts `p` in force, repaired, and keeps it in vjw.autopilot (a refused write: this session only). */
function pick(p: Partial<Autopilot>) {
  const a = parseAutopilot({ ...store.getSnapshot().autopilot, ...p })
  store.patch({ autopilot: a })
  try {
    localStorage.setItem(KEY, JSON.stringify(a))
  } catch {
    // this session keeps it
  }
}

const BARS_HINT = 'Такты идут по сетке ритма. Пока темп неизвестен, расчёт идёт по 174 BPM. Удержание отключает смену по таймеру.'
const SECONDS_HINT = `При уверенной сетке смена ждёт начала такта. Диапазон ${SECONDS_RANGE[0]}–${SECONDS_RANGE[1]} с, шаг 5 с.`
const PRESETS_HINT = 'Следующий пресет текущей сцены по сетке фраз. Стрелки ↑ ↓ переключают пресеты вручную.'
const PRESETS = [['0', 'Выкл.'], ...AUTO_PRESETS.map((b) => [String(b), String(b)] as const)] as const

/** The top bar's ⟳ chip (user 2026-11-21 «вынести на UI управление временем смены сцены»): how long the autopilot plays
 *  a playlist scene before it cuts, in bars or seconds, or off (director.ts Autopilot), and the preset autopilot's
 *  phrase (user 2026-12-16, off by default); the popover picks them, the current ones lit. The chip reads the length
 *  (`hold` while held), its title the countdown. Kept in vjw.autopilot.
 *  The seconds field commits on Enter or blur, as Bpm.tsx's: untouched it changes nothing, Esc keeps the old value. */
export function AutoChip() {
  const s = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const a = s.autopilot
  const [text, setText] = useState<string | null>(null) // the seconds field's edit; null: untouched
  const esc = useRef(false) // Esc: the blur that follows commits nothing
  const badge = s.hold || a.mode === 'off' ? 'Удерж.' : a.mode === 'bars' ? `${a.bars}` : `${a.seconds} с`
  const title = s.hold ? 'Автопилот на паузе · пробел' : s.armedSet !== null ? 'Сейчас идут такты запущенного сета'
    : a.mode === 'off' ? 'Смена сцен по таймеру выключена' : `Автопилот · ${!s.confident && a.mode === 'bars' ? '≈ ' : ''}${s.due} ${a.mode === 'bars' ? 'такт.' : 'с'} до смены`
  return (
    <Pop
      id="pop-auto"
      className="chip auto"
      title={title}
      label={
        <>
          <Icon name="cycle" />
          <span>{badge}</span>
        </>
      }
    >
      <Seg
        label="Смена сцены по тактам"
        hint={BARS_HINT}
        value={a.mode === 'bars' ? String(a.bars) : a.mode}
        options={[['off', 'Удержание'], ...AUTO_BARS.map((b) => [String(b), String(b)] as const)]}
        set={(v) => pick(v === 'off' ? { mode: 'off' } : { mode: 'bars', bars: Number(v) })}
      />
      <BarLength key={a.bars} bars={a.bars} save={(bars) => pick({ mode: 'bars', bars })} />
      <Seg label="Или смена сцены по секундам" hint={SECONDS_HINT} value={a.mode === 'seconds' ? String(a.seconds) : ''} options={AUTO_SECONDS.map((x) => [String(x), String(x)] as const)} set={(v) => pick({ mode: 'seconds', seconds: Number(v) })} />
      <form
        className="line"
        title={SECONDS_HINT}
        noValidate // min / max / step drive the arrows; a typed 47 or 7 commits too and parseAutopilot snaps it (45, 10)
        onSubmit={(e) => {
          e.preventDefault()
          ;(document.activeElement as HTMLElement | null)?.blur() // commits (onBlur), and the hotkeys work again
        }}
      >
        <input
          type="number"
          aria-label="Секунды"
          className={a.mode === 'seconds' ? 'on' : undefined}
          min={SECONDS_RANGE[0]}
          max={SECONDS_RANGE[1]}
          step={5}
          value={text ?? a.seconds}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.code !== 'Escape') return
            e.preventDefault() // the popover stays open: the next Esc closes it
            esc.current = true
            e.currentTarget.blur()
          }}
          onBlur={() => {
            if (!esc.current && text?.trim() && Number.isFinite(Number(text))) pick({ mode: 'seconds', seconds: Number(text) }) // empty or junk: nothing changes
            esc.current = false
            setText(null)
          }}
        />
        с
      </form>
      <Seg label="Смена пресета по тактам" hint={PRESETS_HINT} value={String(a.presets)} options={PRESETS} set={(v) => pick({ presets: Number(v) })} />
      <p className="hint">← → переключают сцены, пробел удерживает текущую. У запущенного сета свои длительности.</p>
    </Pop>
  )
}
