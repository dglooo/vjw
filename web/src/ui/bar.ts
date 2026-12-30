import type { Genre, PresetId } from '../audio/presets'
import type { AudioSettings } from '../audio/settings'
import type { Autopilot, EntryReason } from '../director'
import type { Reaction } from '../reactions'
import type { stageMask } from '../scenes/stageMask'
import type { UiSnapshot } from '../store'

// The top bar's text (Overlay.tsx), pure so it tests without a browser, and its key press.

const reactionNames = { kick: 'Бочка', bass: 'Бас', snare: 'Малый', lead: 'Мелодия' } satisfies Record<Reaction, string>
export const analyserNames = { ours: 'Основной', donor: 'vs2', vs3: 'vs3', off: 'Выкл.' } as const
export const sensitivityNames = { low: 'Низкая', mid: 'Средняя', high: 'Высокая' } as const
export const maskModeName = { Scene: 'По сету', 'Chevron Auto': 'Шевроны в ритм', 'Chevron On': 'Шевроны', Vertical: 'Полосы', 'Fine slits': 'Частые щели', Grid: 'Сетка', 'Fine chevrons': 'Мелкие шевроны', Off: 'Открыть' } as const
export const programMaskName = { ...maskModeName, Scene: 'Наследовать' }

/** Only the effective request can be pending. A cue cannot replace a pin or a manual choice. */
export function maskStatus({ admitted, requested, pinned, held, frame, black, saved }: typeof stageMask.status) {
  const owner = pinned ? 'Закреплено' : held ? 'Вручную' : 'По сету'
  const auto = admitted === 'Chevron Auto' && !pinned
  const figure = frame.opacity ? maskModeName[admitted === 'Chevron Auto' ? 'Chevron On' : admitted] : 'Открыто'
  const visible = auto ? maskModeName[admitted] + (frame.opacity ? '' : ' · Открыто') : figure
  const level = frame.opacity > 0 && frame.opacity < 1 ? ` · ${Math.round(frame.opacity * 100)}%` : ''
  const target = requested === 'Scene' ? 'Off' : requested
  const change = !frame.opacity && (pinned || (!auto && target === 'Off')) ? ' · H — ' + maskModeName[saved]
    : requested !== admitted ? ' → ' + maskModeName[target] : ''
  const fade = black === 1 ? ' · Чёрный экран' : black ? ' · Переход' : ''
  return owner + ' · ' + visible + level + change + fade
}

/** The audio chip's summary, e.g. `Основной · Авто dnb · Средняя`: the analyser, the genre profile (a hand pick, else the
 *  on-stage scene's `Сцена · psy`, else auto naming the detected one), the sensitivity. Off: only that, as no scene
 *  hears the genre or the sensitivity then. `off`: the reactions the user muted (reactions.off, key order), named last
 *  as ` · −Бочка −Мелодия` (U+2212, the design's minus sign), on Off too: the mute outlives it (design _response_h:24). */
export function audioSummary(s: Pick<AudioSettings, 'analyser' | 'auto' | 'pick' | 'sensitivity'>, detected: Genre | null, scene?: PresetId | null, off: readonly Reaction[] = []) {
  const muted = off.length ? ` · ${off.map((r) => `−${reactionNames[r]}`).join(' ')}` : ''
  if (s.analyser === 'off') return `Анализ выкл.${muted}`
  const genre = s.pick ?? (scene ? `Сцена · ${scene}` : s.auto && detected ? `Авто ${detected}` : 'Авто')
  return `${analyserNames[s.analyser]} · ${genre} · ${sensitivityNames[s.sensitivity ?? 'mid']}${muted}`
}

/** The input chip's name: the device's label, the file's name, else the call to pick one. */
export const inputLabel = ({ source, devices }: Pick<UiSnapshot, 'source' | 'devices'>) =>
  !source ? 'Выбрать аудиовход' : source.kind === 'file' ? source.name : (devices.find((d) => d.id === source.id)?.label ?? 'Аудиовход')

/** The top picker adds sources. Only a row's own select may replace one. Shared crops keep their own take buttons. */
export function cameraChoice({ angles, camAir, camPending, camMain }: Pick<UiSnapshot, 'angles' | 'camAir' | 'camPending' | 'camMain'>, id: string | null) {
  const rows = angles.flatMap(({ source }, i) => {
    const match = id === null ? source?.kind === 'file' : source?.kind === 'device' && source.id === id
    return match ? [i] : []
  })
  const enabled = rows.filter(i => angles[i].enabled)
  let row = enabled.find(i => i === camAir) ?? enabled.find(i => i === camPending)
    ?? enabled.find(i => i === camMain) ?? enabled[0] ?? rows.find(i => i === camMain) ?? rows[0]
    ?? angles.findIndex(a => !a.source)
  if (row < 0) row = angles.length
  if (row >= 4) return { row, label: 'Нет мест' }
  if (id === null) return { row, label: 'Видеофайл…', action: 'file' }
  if (!rows.length) return { row, label: 'Подключить', action: 'open' }
  const { state } = angles[row]
  if (state === 'opening') return { row, label: 'Открывается…' }
  if (state === 'stalled') return { row, label: 'Нет кадров' }
  if (state !== 'warm') return { row, label: state === 'failed' ? 'Повторить' : 'Включить', action: 'open' }
  if (row === camAir) return { row, label: 'В эфире' }
  if (row === camPending) return { row, label: 'Ждёт…' }
  return { row, label: 'Готов · В эфир', action: 'take' }
}

/** The ⟳ chip's text (Autopilot.tsx): the playlist's shot length, `128` (bars) or `90 с`; `Удерж.` while the
 *  autopilot is held (Space, or the open E panel or editor). */
export const autoChip = (a: Autopilot, hold: boolean) => (hold || a.mode === 'off' ? 'Удерж.' : a.mode === 'bars' ? `${a.bars}` : `${a.seconds} с`)

/** Its title: the length, then the countdown (app.ts puts director.due() in the store 4×/s), `≈` on bars while the
 *  tempo is unsure (timed at 174 BPM). */
export function autoTitle(a: Autopilot, s: Pick<UiSnapshot, 'hold' | 'due' | 'confident' | 'armedSet'>) {
  if (s.hold) return 'Автопилот на паузе · пробел'
  if (s.armedSet !== null) return 'Сейчас идут такты запущенного сета'
  if (a.mode === 'off') return 'Смена сцен по таймеру выключена'
  const next = s.due < Infinity ? ` · ${!s.confident && a.mode === 'bars' ? '≈ ' : ''}${s.due} ${a.mode === 'bars' ? 'такт.' : 'с'} до смены` : ''
  return `Автопилот${next}`
}

/** A hotkey pressed from the bar, as a MIDI pad presses one (ui/Midi.tsx): app.ts's handler does what the key does. */
export const press = (code: string) => dispatchEvent(new KeyboardEvent('keydown', { code }))

export const REASONS: Record<EntryReason, string> = {
  arm: 'Запуск', manual: 'Вручную', jump: 'По сетке', timecode: 'По метке файла', timer: 'По таймеру', drop: 'По дропу',
}
