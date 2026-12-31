import { afterEach, expect, test, vi } from 'vitest'
import { openDraft, reviseRow, type Cue, type Draft } from './setlist'
import { alignGrid, editGrid, initialGrid, preRoll, projectTrack } from './studioTrack'
import { openTrack, type TrackStatus } from './studioTrackSession'

const grid = { bpm: 120, downbeatSec: 2 }
const cue = (bars: Cue['bars'], patch?: Partial<Cue>): Cue => ({ scene: 'a', bars, ...patch })
const pin = (time: number) => cue(1, { time })
const draft = (...cues: Cue[]) => openDraft([], { name: 'S', cues })
function project(d: Draft, g = grid) {
  return projectTrack(d.value.cues.map((c, row) =>
    ({ key: d.keys[row], cue: c, name: c.scene, playable: c.scene !== 'missing' })), g, 300)
}

test('ST31-01 · cumulative bars, half-open boundaries, named variants and stable draft keys', () => {
  const d = draft(cue(16, { preset: 'A' }), cue(32, { preset: 'B' }), cue(48))
  const a = project(d)
  expect(a.spans.map(s => [s.start, s.end])).toEqual([[2, 34], [34, 98], [98, 194]])
  expect(a.spans.map(s => s.name)).toEqual(['a · A', 'a · B', 'a'])
  expect([0, 2, 33.999, 34, 98, 194].map(t => a.at(t)?.key)).toEqual(
    [undefined, d.keys[0], d.keys[0], d.keys[1], d.keys[2], undefined])
  const moved = reviseRow(d, d.keys[2], 0)
  expect(project(moved).at(98)?.key).toBe(d.keys[0])
  expect(project(reviseRow(moved, d.keys[0], 'delete')).at(98)?.key).toBe(d.keys[1])
  const edited = project(draft(cue(16), cue(48), cue(48)))
  expect(edited.spans[2].start).toBe(130)
})

test('ST31-01 · missing rows do not consume time or own pins, scores use fragment totals', () => {
  const d = draft(cue(1), cue('hold', { scene: 'missing', time: 1 }), cue(186), cue(1, {
    composition: { name: 'Score', fragments: [{ bars: 3 }, { bars: 7 }] },
  }))
  const p = project(d, { bpm: 174.5, downbeatSec: 0.7 })
  expect(p.spans[1]).toMatchObject({ start: null, end: null, reason: expect.stringContaining('Недоступно') })
  expect(p.spans[3]).toMatchObject({ name: 'Score', bars: 10, start: 0.7 + 187 * 240 / 174.5 })
  expect(p.spans[3].end).toBeCloseTo(0.7 + 197 * 240 / 174.5, 8)
})

test('ST31-01 · preserve extreme bar labels, stop unsafe, infinite or non-increasing time', () => {
  const max = Math.floor(Number.MAX_SAFE_INTEGER / 4)
  const p = project(draft(...Array.from({ length: 5 }, () => cue(max)), cue(1)))
  expect(p.spans[0]).toMatchObject({ bars: max, end: 2 + max * 240 / 120 })
  expect(p.spans[4]).toMatchObject({ bars: max, end: null })
  expect(p.spans[5].start).toBeNull()
  for (const bpm of [Number.MIN_VALUE, Number.MAX_VALUE]) {
    const a = project(draft(cue(1), cue(4)), { ...grid, bpm })
    expect(a.spans[0].end).toBeNull()
    expect(a.at(2.01)).toBeNull()
  }
})

test.each([32, 'hold'] as const)('ST31-02 · distant mark preempts %s and bypasses the intervening row', bars => {
  const p = project(draft(cue(bars, { onDrop: 'next' }), cue(16), pin(20)), { bpm: 120, downbeatSec: 0 })
  expect(p.spans[0]).toMatchObject({ start: 0, end: 20, reason: 'До метки', conditional: true })
  expect(p.spans[1]).toMatchObject({ start: null, end: null })
  expect(p.spans[1].reason).toContain('Пропущено')
  expect([19, 20, 21, 22].map(t => p.at(t)?.row)).toEqual([0, 2, 2, undefined])
})

test('ST31-02 · a waiting successor overrides bars and drops, a free Hold has one isolated entrance', () => {
  const p = project(draft(cue(1, { onDrop: 'next' }), pin(40), cue('hold', { onDrop: { cueId: 'b' } }), cue(1, { id: 'b' })))
  expect(p.spans[0]).toMatchObject({ end: 40, conditional: false, drop: expect.stringContaining('отключён') })
  expect(p.at(42)).toMatchObject({ row: 2, end: null, reason: 'Вручную', drop: 'Дроп → №4' })
  expect(p.at(42.001)).toBeNull()
  expect(p.spans[3].start).toBeNull()
  const missing = project(draft(cue(1, { onDrop: { cueId: 'gone' } }), cue(4)))
  expect(missing.spans[0].drop).toContain('удалена')
  const skipped = project(draft(cue(1, { onDrop: { cueId: 'b' } }), cue(4, { id: 'b', scene: 'missing' })))
  expect(skipped.spans[0].drop).toContain('недоступна')
})

test('ST31-02 · stop at earliest disputed crossing, resume after all conflicting pins', () => {
  for (const t of [20, 70]) {
    const p = project(draft(cue(1), pin(t), pin(20), cue(2), pin(80)))
    expect(p.at(19.99)?.row).toBe(0)
    expect([20, 30, 70].map(p.at)).toEqual([null, null, null])
    for (const s of p.spans.slice(1, 3)) expect(s.reason).toContain(t === 20 ? 'повтор' : 'порядок')
    expect(p.at(80)?.row).toBe(4)
  }
  const passed = project(draft(cue(4), pin(1), pin(8), pin(301)))
  expect(passed.spans[1].reason).toContain('пройдена')
  expect(passed.at(8)).toMatchObject({ row: 2, end: null })
  expect(passed.spans[3].reason).toContain('вне файла')
  const first = project(draft(pin(1), cue(2)))
  expect(first.at(1)?.row).toBe(0)
  expect(first.spans[1].reason).toContain('Возврат')
  expect(first.at(7)).toBeNull()
})

test('ST31-03 · align only initial grid without overrunning a pin, clamp pre-roll, keep invalid edits out', () => {
  expect(initialGrid).toEqual({ bpm: 174, downbeatSec: 0 })
  const d = draft(cue(16), cue(32), pin(80), cue(8))
  const { spans } = project(d)
  const aligned = alignGrid(grid, spans[1], 35.125)!
  expect(aligned.downbeatSec).toBe(3.125)
  expect(project(d, aligned).spans[1].start).toBe(35.125)
  expect(project(d, editGrid(aligned, 'bpm', '174,5', 300)!).spans[2].start).toBe(80)
  expect(alignGrid(grid, spans[1], 31)).toBeNull()
  expect(alignGrid(grid, spans[1], 80)).toBeNull()
  for (const s of spans.slice(2)) expect(alignGrid(grid, s, 90)).toBeNull()
  const unknown = project(draft(cue('hold'), cue(2))).spans[1]
  expect(alignGrid(grid, unknown, 9)).toBeNull()
  expect([preRoll(spans[0]), preRoll(spans[1]), preRoll(unknown)]).toEqual([0, 32, null])
  for (const value of ['0', '-1', '', '120.', '1e999', 'NaN']) expect(editGrid(grid, 'bpm', value, 300)).toBeNull()
  expect(editGrid(grid, 'downbeatSec', '300.01', 300)).toBeNull()
  expect(grid).toEqual({ bpm: 120, downbeatSec: 2 })
})

class Media extends EventTarget {
  src = ''
  duration = 300
  currentTime = 0
  paused = true
  ended = false
  seeking = false
  play = vi.fn(() => {
    this.paused = false
    return Promise.resolve()
  })
  pause = vi.fn(() => { this.paused = true })
  removeAttribute() { this.src = '' }
  load = vi.fn()
  emit(event: string) { this.dispatchEvent(new Event(event)) }
}

function delayed(media: Media) {
  let resolve!: () => void, reject!: () => void
  const promise = new Promise<void>((yes, no) => { resolve = yes; reject = no })
  media.play.mockImplementationOnce(() => {
    media.paused = false
    return promise
  })
  return { resolve, reject }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function setup() {
  const page = Object.assign(new EventTarget(), { hidden: false })
  const player = new Media()
  const live = { armedSet: null as number | null, rehearsal: false, recording: false, source: { kind: 'device' } }
  const subs = new Set<() => void>()
  const store = {
    getSnapshot: () => live,
    subscribe(cb: () => void) { subs.add(cb); return () => subs.delete(cb) },
    patch(change: Partial<typeof live>) { Object.assign(live, change); subs.forEach(cb => cb()) },
  }
  vi.stubGlobal('document', page)
  const revoke = vi.spyOn(URL, 'revokeObjectURL')
  const open = (duration = 300) => {
    const audio = new Media()
    vi.stubGlobal('Audio', class { constructor() { return audio } })
    const changed = vi.fn<(s: TrackStatus) => void>()
    const session = openTrack(new File([], 'track.wav'), store, player, changed)
    audio.duration = duration
    audio.emit('loadedmetadata')
    return { audio, session, changed }
  }
  return { ...open(), open, page, player, store, subs, revoke }
}

test.each(['late', 'replay', 'rejection'])('ST31-05 · synchronous arm 0 then stop during play (%s)', async mode => {
  const { session, audio, store } = setup()
  expect(session.status().phase).toBe('paused')
  expect(audio.play).not.toHaveBeenCalled()
  const deferred = delayed(audio)
  const a = session.play()
  expect(session.status().phase).toBe('pending')
  store.patch({ armedSet: 0 })
  store.patch({ armedSet: null })
  expect(audio.paused).toBe(true)
  expect(session.status().reason).toContain('Сет')
  if (mode !== 'late') await session.play()
  audio.paused = false
  audio.emit('play')
  if (mode === 'rejection') deferred.reject()
  else deferred.resolve()
  await a
  expect(audio.paused).toBe(mode === 'late')
  expect(session.status().phase).toBe(mode === 'late' ? 'paused' : 'playing')
  session.dispose()
})

test('ST31-05 · deliberate device audition, conflicting playback, visibility, REC and rehearsal require fresh play', async () => {
  const { audio, player, page, store, session } = setup()
  await session.play()
  expect(audio.paused).toBe(false)
  player.paused = false
  player.emit('play')
  expect(audio.paused).toBe(true)
  await session.play()
  expect(audio.play).toHaveBeenCalledTimes(1)
  player.paused = true
  for (const key of ['recording', 'rehearsal']) {
    await session.play()
    store.patch({ [key]: true })
    store.patch({ [key]: false })
    expect(audio.paused).toBe(true)
  }
  await session.play()
  session.setVisible(false)
  session.setVisible(true)
  expect(audio.paused).toBe(true)
  await session.play()
  page.hidden = true
  page.dispatchEvent(new Event('visibilitychange'))
  expect(audio.paused).toBe(true)
  expect(player.pause).not.toHaveBeenCalled()
  session.dispose()
})

test('ST31-05 · replace mid-seek and play, discard old work and release each URL once', async () => {
  const { session, audio, changed, open, revoke, subs } = setup()
  const url = audio.src
  const cancelWork = vi.fn()
  session.signal.addEventListener('abort', cancelWork)
  const deferred = delayed(audio)
  const playback = session.play()
  session.seek(12)
  session.dispose()
  session.dispose()
  const newer = open()
  await newer.session.play()
  expect(newer.audio.src).not.toBe(url)
  expect(audio.src).toBe('')
  expect(audio.load).toHaveBeenCalledOnce()
  expect(revoke).toHaveBeenCalledExactlyOnceWith(url)
  expect(subs.size).toBe(1)
  changed.mockClear()
  expect(cancelWork).toHaveBeenCalledOnce()
  expect(session.signal.aborted).toBe(true)
  audio.emit('seeked')
  audio.emit('error')
  deferred.reject()
  await playback
  expect(changed).not.toHaveBeenCalled()
  expect(newer.session.status()).toMatchObject({ time: 0, phase: 'playing', reason: '' })
  newer.audio.emit('error')
  expect(newer.session.status().phase).toBe('error')
  expect(subs.size).toBe(0)
  expect(revoke).toHaveBeenCalledTimes(2)
})

test('ST31-05 · recheck actual global playback on local starts and settlement before queued events arrive', async () => {
  const { audio, player, session } = setup()
  const pending = delayed(audio)
  const start = session.play()
  player.paused = false
  pending.resolve()
  await start
  expect(audio.paused).toBe(true)
  player.paused = true
  await session.play()
  player.paused = false
  audio.emit('play')
  expect(audio.paused).toBe(true)
  session.dispose()
})

test('ST31-05 · seek confirmation uses actual position, handle rejection, end and bad metadata', async () => {
  const { session, audio, open } = setup()
  expect(session.seek(-1)).toBe(true)
  expect(audio.currentTime).toBe(0)
  session.seek(999)
  expect(audio.currentTime).toBe(300)
  audio.seeking = true
  audio.emit('seeked')
  expect(session.status()).toMatchObject({ seeking: true, time: 0 })
  audio.seeking = false
  audio.currentTime = 299.99
  audio.emit('seeked')
  expect(session.status()).toMatchObject({ seeking: false, time: 299.99 })
  audio.play.mockRejectedValueOnce(Error())
  await session.play()
  expect(session.status().reason).toContain('Не удалось')
  await session.play()
  audio.ended = audio.paused = true
  audio.emit('ended')
  expect(session.status().phase).toBe('ended')
  session.dispose()
  expect(open(Infinity).session.signal.aborted).toBe(true)
})
