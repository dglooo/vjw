import { expect, test } from 'vitest'
import { AUTOPILOT } from '../director'
import { audioSummary, autoChip, autoTitle, cameraChoice, inputLabel, maskStatus } from './bar'
import type { UiSnapshot } from '../store'

type Row = UiSnapshot['angles'][number]
const camera = (id: string, state: Row['state'] = 'warm'): Row => ({
  source: id ? { kind: 'device', id, label: id } : null, name: '', enabled: state !== 'off',
  crop: { zoom: 1, panX: 0, panY: 0 }, mirror: true, state, fail: null,
})

test('camera chooser adds B beside A, then takes the warm standby without reopening it', () => {
  const s = { angles: [] as Row[], camAir: -1, camPending: null, camMain: 0 }
  expect(cameraChoice(s, 'a')).toMatchObject({ row: 0, action: 'open' })
  s.angles.push(camera('a'))
  s.camAir = 0
  expect(cameraChoice(s, 'b')).toMatchObject({ row: 1, action: 'open' })
  s.angles.push(camera('b'))
  expect(cameraChoice(s, 'b')).toMatchObject({ row: 1, action: 'take' })
  expect(cameraChoice({ ...s, camAir: 1 }, 'a')).toMatchObject({ row: 0, action: 'take' })
})

test('camera chooser respects existing assignments, empty rows, shared crops, files and the four-row limit', () => {
  const s = { angles: [camera('a'), camera('', 'off'), camera('b', 'off')], camAir: 0, camPending: null, camMain: 0 }
  expect(cameraChoice(s, 'b')).toMatchObject({ row: 2, action: 'open' })
  expect(cameraChoice(s, 'c')).toMatchObject({ row: 1, action: 'open' })
  expect(cameraChoice(s, null)).toMatchObject({ row: 1, action: 'file' })
  s.angles[1] = { ...camera(''), source: { kind: 'file', name: 'test.mp4' } }
  s.angles.push(camera('b'))
  expect(cameraChoice(s, null)).toMatchObject({ row: 1, action: 'file' })
  expect(cameraChoice(s, 'c').action).toBeUndefined()
  expect(cameraChoice(s, 'b')).toMatchObject({ row: 3, action: 'take' })
  s.angles[2] = camera('b')
  expect(cameraChoice({ ...s, camPending: 3 }, 'b')).toEqual({ row: 3, label: 'Ждёт…' })
  expect(cameraChoice({ ...s, camAir: 3 }, 'b')).toEqual({ row: 3, label: 'В эфире' })
})

test('camera chooser can retry a failed assignment, never takes a cold camera', () => {
  const pick = (state: Row['state']) => cameraChoice({ angles: [camera('a'), camera('b', state)], camAir: 0, camPending: null, camMain: 0 }, 'b')
  expect(pick('failed')).toMatchObject({ row: 1, action: 'open' })
  expect(pick('missing')).toMatchObject({ row: 1, action: 'open' })
  expect(pick('opening').action).toBeUndefined()
  expect(pick('stalled').action).toBeUndefined()
})

test('GM5: report the effective target, a frozen Auto and a blackout without a stale arrow', () => {
  const manual = {
    admitted: 'Grid', requested: 'Grid', saved: 'Grid', pinned: false, held: true, pending: false, black: 0,
    frame: { kind: 'stage', shape: 'grid', opacity: 1, gap: 1 },
  } as const
  expect(maskStatus(manual)).toBe('Вручную · Сетка')
  expect(maskStatus({ ...manual, pending: true, requested: 'Scene', held: false })).toBe('По сету · Сетка → Открыть')
  expect(maskStatus({ ...manual, pending: true, black: 1 })).toBe('Вручную · Сетка · Чёрный экран')
  const auto = { ...manual, admitted: 'Chevron Auto', requested: 'Chevron Auto', saved: 'Chevron On',
    frame: { ...manual.frame, shape: 'chevron', opacity: .42 } } as const
  expect(maskStatus(auto)).toBe('Вручную · Шевроны в ритм · 42%')
  expect(maskStatus({ ...auto, pinned: true })).toBe('Закреплено · Шевроны · 42%')
  expect(maskStatus({ ...auto, pinned: true, frame: { ...auto.frame, opacity: 0 } })).toBe('Закреплено · Открыто · H — Шевроны')
})

test('H2 the open status shows the saved figure without implying a pending transition', () => {
  const hidden = {
    admitted: 'Off', requested: 'Off', saved: 'Vertical', pinned: false, held: true, pending: false, black: 0,
    frame: { kind: 'stage', shape: 'chevron', opacity: 0, gap: 1 },
  } as const
  expect(maskStatus(hidden)).toBe('Вручную · Открыто · H — Полосы')
  expect(maskStatus({ ...hidden, requested: 'Vertical', pending: true, black: 1 })).toBe('Вручную · Открыто → Полосы · Чёрный экран')
})

// The top bar's chips (Overlay.tsx, user 2026-11-21 «покрасивее, поудобнее»): the text each one reads.
test('audioSummary: analyser · genre · sensitivity, as the audio chip reads them', () => {
  const s = { analyser: 'ours', auto: true, pick: null, sensitivity: undefined } as const
  expect(audioSummary(s, 'dnb')).toBe('Основной · Авто dnb · Средняя') // auto names the detected genre; no sensitivity = mid
  expect(audioSummary(s, null)).toBe('Основной · Авто · Средняя') // nothing detected yet
  expect(audioSummary({ ...s, analyser: 'donor', auto: false, pick: 'house', sensitivity: 'high' }, 'dnb')).toBe('vs2 · house · Высокая') // a hand pick, not the detected
  expect(audioSummary({ ...s, analyser: 'vs3', pick: 'psy', sensitivity: 'low' }, 'techno')).toBe('vs3 · psy · Низкая')
  expect(audioSummary({ ...s, analyser: 'off', pick: 'psy', sensitivity: 'high' }, 'dnb')).toBe('Анализ выкл.') // no scene hears genre or sensitivity then
  // the on-stage scene's genre (user 2026-11-21): in force under no hand pick, and the chip says so
  expect(audioSummary(s, 'dnb', 'psy')).toBe('Основной · Сцена · psy · Средняя')
  expect(audioSummary({ ...s, pick: 'house' }, 'dnb', 'psy')).toBe('Основной · house · Средняя') // a hand pick wins
  expect(audioSummary(s, 'dnb', null)).toBe('Основной · Авто dnb · Средняя') // a scene without one: Auto
  expect(audioSummary({ ...s, analyser: 'off' }, 'dnb', 'psy')).toBe('Анализ выкл.')
})

// T-RK11 (reaction hotkeys S2.6, design _e:35): the chip names what the user muted, last: ` · `, then U+2212 (the
// minus sign, not a hyphen) + the reaction, in key order (reactions.off gives it), one space between.
test('T-RK11: audioSummary names each muted reaction as −Бочка −Бас −Малый −Мелодия, and shows nothing at rest', () => {
  const s = { analyser: 'ours', auto: true, pick: null, sensitivity: undefined } as const
  expect(audioSummary(s, 'dnb', null, [])).toBe('Основной · Авто dnb · Средняя') // at rest: today's text, no suffix
  expect(audioSummary(s, 'dnb', null, ['kick'])).toBe('Основной · Авто dnb · Средняя · −Бочка')
  expect(audioSummary(s, 'dnb', null, ['bass'])).toBe('Основной · Авто dnb · Средняя · −Бас')
  expect(audioSummary(s, 'dnb', null, ['snare'])).toBe('Основной · Авто dnb · Средняя · −Малый')
  expect(audioSummary(s, 'dnb', null, ['lead'])).toBe('Основной · Авто dnb · Средняя · −Мелодия')
  expect(audioSummary(s, 'dnb', null, ['kick', 'lead'])).toBe('Основной · Авто dnb · Средняя · −Бочка −Мелодия') // the design's example
  expect(audioSummary(s, 'dnb', null, ['kick', 'bass', 'snare', 'lead'])).toBe('Основной · Авто dnb · Средняя · −Бочка −Бас −Малый −Мелодия')
  // each branch of the text keeps the suffix: a hand pick, the scene's genre, and Анализ выкл. (the mute outlives Off)
  expect(audioSummary({ ...s, pick: 'house', sensitivity: 'high' }, 'dnb', 'psy', ['bass'])).toBe('Основной · house · Высокая · −Бас')
  expect(audioSummary(s, 'dnb', 'psy', ['snare'])).toBe('Основной · Сцена · psy · Средняя · −Малый')
  expect(audioSummary({ ...s, analyser: 'off' }, 'dnb', 'psy', ['kick'])).toBe('Анализ выкл. · −Бочка')
  expect(audioSummary({ ...s, analyser: 'off' }, 'dnb', 'psy', [])).toBe('Анализ выкл.') // Off at rest: unchanged
})

test("inputLabel: the device's label, the file's name, else the call to pick one", () => {
  const devices = [{ id: 'a', label: 'Scarlett 2i2 USB' }]
  expect(inputLabel({ source: { kind: 'device', id: 'a' }, devices })).toBe('Scarlett 2i2 USB')
  expect(inputLabel({ source: { kind: 'device', id: 'gone' }, devices })).toBe('Аудиовход') // its label not listed (yet)
  expect(inputLabel({ source: { kind: 'file', name: 'track.flac' }, devices })).toBe('track.flac')
  expect(inputLabel({ source: null, devices })).toBe('Выбрать аудиовход')
})

test('autoChip and autoTitle: the ⟳ chip reads the shot length (hold while held), its title the countdown', () => {
  const secs = { ...AUTOPILOT, mode: 'seconds', seconds: 90 } as const
  const off = { ...AUTOPILOT, mode: 'off' } as const
  expect([autoChip(AUTOPILOT, false), autoChip(secs, false), autoChip(off, false), autoChip(secs, true)]).toEqual(['128', '90 с', 'Удерж.', 'Удерж.'])
  const s = { hold: false, due: 37, confident: true, armedSet: null }
  expect(autoTitle(AUTOPILOT, s)).toBe('Автопилот · 37 такт. до смены')
  expect(autoTitle(AUTOPILOT, { ...s, due: 1, confident: false })).toBe('Автопилот · ≈ 1 такт. до смены') // timed at 174 BPM
  expect(autoTitle(secs, { ...s, due: 42, confident: false })).toBe('Автопилот · 42 с до смены') // the clock's: no ≈
  expect(autoTitle(off, { ...s, due: Infinity })).toBe('Смена сцен по таймеру выключена')
  expect(autoTitle(AUTOPILOT, { ...s, hold: true, due: Infinity })).toBe('Автопилот на паузе · пробел')
  expect(autoTitle(secs, { ...s, armedSet: 0, due: Infinity })).toBe('Сейчас идут такты запущенного сета')
})
