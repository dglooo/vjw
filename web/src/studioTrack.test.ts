import { afterEach, expect, onTestFinished, test, vi } from 'vitest'
import { analysisInput } from './audio/analysisInput'
import { ZERO_SYNC } from './audio/sync'
import { createDirector } from './director'
import { createProgram } from './program'
import { openDraft, reviseRow, type Cue, type Draft } from './setlist'
import { alignGrid, editGrid, followTrack, initialGrid, mediaStart, preRoll, projectTrack } from './studioTrack'
import { openTrack, type TrackLink, type TrackStatus } from './studioTrackSession'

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

test('Studio shortening 58 to 16 bars shifts every automatic start until the next pin', () => {
  const d = draft(cue(58), cue(32), cue(32), pin(268))
  const starts = (next: Draft) => project(next, { bpm: 120, downbeatSec: 0 }).spans.map(s => s.start)
  expect(starts(d)).toEqual([0, 116, 180, 268])
  const next = reviseRow(d, d.keys[0], d.value.cues.with(0, cue(16)))
  expect(starts(next)).toEqual([0, 32, 96, 268])
})

test('STSYNC-07 · a fractional cue starts on the first media microsecond, including a delayed Hold', () => {
  const start = 2 + 32 * 240 / 174
  expect([0, 2, 1.000003, start].map(mediaStart)).toEqual([0, 2, 1.000003, 46.137932])
  const p = project(draft(cue(32), cue('hold')), { bpm: 174, downbeatSec: 2 })
  expect(p.spans[1].start).toBe(start)
  expect(p.at(46.137931)?.row).toBe(0)
  expect(p.at(46.137932)?.row).toBe(1)
  expect(p.at(46.137933)).toBeNull()
  const { frame } = follower(cue(32), cue('hold', { time: start, preset: 'B' }))
  expect(frame(46.2, 46.137932)?.preset).toBe('B')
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
  expect(first.final).toMatchObject({ row: 1, end: 7, reason: '' })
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
  muted = false
  volume = 1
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

function setup(host?: TrackLink) {
  const page = Object.assign(new EventTarget(), { hidden: false })
  const player = new Media()
  const live = { armedSet: null as number | null, rehearsal: false, recording: false, source: { kind: 'device' } as { kind: string } | null }
  const subs = new Set<() => void>()
  const store = {
    getSnapshot: () => live,
    subscribe(cb: () => void) { subs.add(cb); return () => subs.delete(cb) },
    patch(change: Partial<typeof live>) { Object.assign(live, change); subs.forEach(cb => cb()) },
  }
  vi.stubGlobal('document', page)
  vi.stubGlobal('window', page)
  const revoke = vi.spyOn(URL, 'revokeObjectURL')
  const open = (duration = 300) => {
    const audio = new Media()
    vi.stubGlobal('Audio', class { constructor() { return audio } })
    const changed = vi.fn<(s: TrackStatus) => void>()
    const session = openTrack(new File([], 'track.wav'), store, player, changed, host)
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

function linked() {
  const hub = { connect: vi.fn(), disconnect: vi.fn() }
  const bus = {} as AudioNode
  const route = vi.fn(analysisInput(hub as unknown as AudioNode, bus))
  const node = { connect: vi.fn(), disconnect: vi.fn() }
  const ctx = Object.assign(new EventTarget(), {
    state: 'running', destination: {}, createMediaElementSource: vi.fn(() => node),
    resume: vi.fn(async () => { ctx.state = 'running' }),
  })
  const program = createProgram(createDirector(['a']), { ready: () => true, sets: () => [] }, () => true, () => () => true)
  const follow = { check: vi.fn(() => ''), frame: vi.fn(), after: vi.fn() }
  return { ...setup({ ctx: ctx as unknown as AudioContext, program, route }), ctx, node, hub, bus, route, follow, program }
}

test('STSYNC-01 · refuse invalid draft, unsettled seek, inaudible link, REC, Set and main playback before binding', async () => {
  const { session, audio, player, store, program, follow, ctx } = linked()
  async function refused() {
    await session.link(follow)
    expect(session.status().reason).toBeTruthy()
    expect(program.trackReserved()).toBe(false)
  }
  follow.check.mockReturnValueOnce('Сетка')
  await refused()
  audio.muted = true
  await refused()
  audio.muted = false
  session.seek(2)
  await refused()
  audio.emit('seeked')
  store.patch({ recording: true })
  await refused()
  store.patch({ recording: false, armedSet: 0 })
  await refused()
  store.patch({ armedSet: null, rehearsal: true })
  await refused()
  store.patch({ rehearsal: false })
  player.paused = false
  await refused()
  expect(ctx.createMediaElementSource).not.toHaveBeenCalled()
  expect(audio.play).not.toHaveBeenCalled()
  session.dispose()
})

test('STSYNC-01/04 · reserve across awaits, no entry on denied play or cancellation, stale completions leave successor alone', async () => {
  const { session, audio, program, ctx, follow, store } = linked()
  ctx.state = 'suspended'
  let complete!: () => void
  ctx.resume.mockImplementationOnce(() => new Promise<void>(resolve => { complete = resolve }))
  const pending = session.link(follow)
  expect(program.trackReserved()).toBe(true)
  expect(session.status()).toMatchObject({ linked: true, phase: 'pending' })
  program.trackFrame()
  store.patch({ recording: true })
  store.patch({ recording: false })
  expect(program.trackReserved()).toBe(false)
  complete()
  await pending
  expect(audio.play).not.toHaveBeenCalled()
  audio.play.mockRejectedValueOnce(Error())
  await session.link(follow)
  expect(program.trackReserved()).toBe(false)
  const late = delayed(audio)
  const stale = session.link(follow)
  program.trackFrame()
  session.stop()
  expect(follow.frame).not.toHaveBeenCalled()
  await session.link(follow)
  late.resolve()
  await stale
  expect(audio.paused).toBe(false)
  expect(program.trackReserved()).toBe(true)
  program.trackFrame()?.()
  expect(follow.frame).toHaveBeenCalledOnce()
  session.dispose()
})

test('STSYNC-02/03 · one speaker edge across promotion, muted pause, seek, relink and private play', async () => {
  const { session, audio, program, ctx, follow, node, bus, hub } = linked()
  await session.play()
  expect(ctx.createMediaElementSource).not.toHaveBeenCalled()
  audio.currentTime = 3
  await session.link(follow)
  expect(hub.disconnect.mock.calls).toEqual([[bus]])
  expect(node.connect.mock.calls).toEqual([[ctx.destination], [bus]])
  audio.currentTime = 3.2
  program.trackFrame()?.()
  expect(follow.frame).toHaveBeenCalledWith(expect.any(Symbol), 3.2, 3)
  audio.volume = 0
  audio.emit('volumechange')
  expect(session.status()).toMatchObject({ linked: true, phase: 'paused', reason: expect.stringContaining('громкость') })
  expect(node.disconnect.mock.calls).toEqual([[bus]])
  session.seek(5)
  session.seek(10)
  program.trackFrame()
  expect(follow.frame).toHaveBeenCalledOnce()
  audio.emit('seeked')
  program.trackFrame()?.()
  expect(follow.frame).toHaveBeenLastCalledWith(expect.any(Symbol), 10, 10)
  expect(audio.paused).toBe(true)
  audio.volume = 1
  await session.resume()
  expect(node.connect).toHaveBeenLastCalledWith(bus)
  session.seek(2)
  expect(node.disconnect).toHaveBeenCalledTimes(2)
  audio.emit('seeked')
  expect(node.connect).toHaveBeenCalledTimes(4)
  const late = program.trackFrame()
  session.stop()
  await session.link(follow)
  late?.()
  expect(follow.after).toHaveBeenCalledTimes(2)
  session.stop()
  ctx.state = 'suspended'
  await session.play()
  expect(ctx.resume).toHaveBeenCalledOnce()
  expect(ctx.createMediaElementSource).toHaveBeenCalledExactlyOnceWith(audio)
  expect(node.connect.mock.calls.filter(([to]) => to === ctx.destination)).toHaveLength(1)
  expect(hub.connect.mock.calls).toEqual([[bus], [bus], [bus]])
  session.dispose()
  expect(node.disconnect).toHaveBeenLastCalledWith(ctx.destination)
})

test.each(['hide', 'pagehide', 'freeze', 'device', 'context', 'duration', 'error', 'ended', 'draft', 'dispose', 'foreign'])(
  'STSYNC-04 · %s releases a paused link without an armed row exactly once', async cause => {
    const { session, program, follow, audio, page, store, ctx, hub } = linked()
    await session.link(follow)
    session.pause()
    if (cause === 'hide') session.setVisible(false)
    if (cause === 'pagehide' || cause === 'freeze') page.dispatchEvent(new Event(cause))
    if (cause === 'device') store.patch({ source: null })
    if (cause === 'context') {
      ctx.state = 'suspended'
      ctx.dispatchEvent(new Event('statechange'))
    }
    if (cause === 'duration') {
      audio.duration = 302
      audio.emit('durationchange')
    }
    if (cause === 'error') audio.emit('error')
    if (cause === 'ended') {
      audio.ended = true
      audio.emit('ended')
    }
    if (cause === 'draft') {
      follow.check.mockReturnValue('Сет изменился')
      program.trackFrame()
    }
    if (cause === 'dispose') session.dispose()
    if (cause === 'foreign') store.patch({ rehearsal: true })
    expect(program.trackReserved()).toBe(false)
    expect(audio.paused).toBe(true)
    session.stop()
    session.dispose()
    expect(hub.connect).toHaveBeenCalledTimes(2)
  })


test('STSYNC-05/07 · silent waveform preview, latest seek only, guarded resume and release', async () => {
  const { session, audio, ctx, program, follow } = linked()
  audio.muted = true
  ctx.state = 'suspended'
  session.seek(3)
  await session.link(follow, 105)
  session.seek(8)
  expect(session.status()).toMatchObject({ linked: true, phase: 'paused', seeking: true })
  program.trackFrame()
  expect(follow.frame).not.toHaveBeenCalled()
  audio.emit('seeked')
  program.trackFrame()?.()
  expect(follow.frame).toHaveBeenCalledExactlyOnceWith(expect.any(Symbol), 8, 8)
  await session.resume()
  expect(audio.play).not.toHaveBeenCalled()
  expect(ctx.createMediaElementSource).not.toHaveBeenCalled()
  audio.muted = false
  await session.resume()
  expect(audio.play).toHaveBeenCalledOnce()
  expect(audio.currentTime).toBe(8)
  session.stop()
  expect(program.trackReserved()).toBe(false)
  await session.play()
  audio.pause.mockClear()
  await session.link(follow, 105)
  expect(audio.pause).not.toHaveBeenCalled()
  expect(session.status()).toMatchObject({ linked: true, phase: 'playing' })
  expect(audio.currentTime).toBe(105)
  session.dispose()
})

function follower(...cues: Cue[]) {
  const director = createDirector(['a'])
  const rotation = { source: 'favourite', order: 'shuffle', privateIds: [], lists: [] } as const
  director.setPlaylist(['starred'], rotation)
  const setRotation = vi.fn(() => null)
  const program = createProgram(director, { ready: () => true, sets: () => [], rotation: () => rotation, setRotation }, () => true, () => () => true)
  const owner = Symbol()
  function project(cues: Cue[], keys?: number[]) {
    const rows = cues.map((cue, i) => ({ cue, key: keys?.[i] ?? i, name: cue.scene, playable: cue.scene !== 'missing' }))
    return { rows, projection: projectTrack(rows, grid, 300) }
  }
  let revision = project(cues)
  const edit = (...next: Cue[]) => { revision = project(next) }
  const revise = (d: Draft) => { revision = project(d.value.cues, d.keys) }
  const select = vi.fn(), stop = vi.fn(), explain = vi.fn()
  const follow = followTrack(grid.bpm, program, director, select, explain, stop)
  expect(program.reserveTrack(owner, () => undefined)).toBeNull()
  let elapsed = 0
  const frame = (seconds: number, origin: number | null = null) => {
    const confirmed = select.mock.calls.length
    follow.frame(owner, seconds, origin, revision)
    expect(select).toHaveBeenCalledTimes(confirmed)
    director.update(elapsed += .1, ZERO_SYNC)
    program.afterUpdate(director.cue())
    follow.after(owner)
    expect(stop).not.toHaveBeenCalled()
    return director.cue()?.of
  }
  onTestFinished(() => program.releaseTrack(owner))
  return { director, frame, edit, revise, select, explain, program, owner, setRotation }
}

test('F3 final linked crossing retains its owner and can re-enter the same row on a backward seek', () => {
  const { director, frame, program, owner, select, explain, setRotation } = follower(cue(4), cue(2, { scene: 'missing' }))
  const first = frame(3, 3)
  expect(frame(9.99)).toBe(first)
  const before = director.switches()
  expect(frame(10.1)).toBeUndefined()
  expect(program.trackConflict(owner)).toBe('')
  expect(director.peek()).toBe('starred')
  expect(explain).toHaveBeenLastCalledWith('Избранное · вразброс')
  expect(frame(12)).toBeUndefined()
  expect(director.switches()).toBe(before + 1)
  expect(frame(3, 3)).not.toBe(first)
  expect(select.mock.calls.flat()).toEqual([0, 0])
  expect(frame(10)).toBeUndefined()
  expect(setRotation).not.toHaveBeenCalled()
})

test.each(['seek', 'hold', 'edit', 'media end', 'unknown exit'])('F3 %s does not hand off', kind => {
  const { frame, edit, director } = follower(cue(kind === 'hold' ? 'hold' : 4), ...(kind === 'unknown exit' ? [pin(301)] : []))
  const copy = frame(2, 2)
  if (kind === 'edit') edit(cue(1))
  expect(frame(kind === 'media end' ? 300 : 10, kind === 'seek' ? 10 : null)).toBe(copy)
  expect(director.switches()).toBe(1)
})

test('linked order · only the latest key at the playhead enters, even after the last row is removed', () => {
  const { frame, revise, select, director, explain } = follower()
  let d = draft(cue(16), cue(16), cue(16))
  const [a, b, c] = d.keys
  revise(d)
  const first = frame(3, 3)
  const switches = director.switches()
  revise(d = reviseRow(d, b, 3)) // a c b
  expect(frame(4)).toBe(first)
  expect(director.switches()).toBe(switches)
  vi.spyOn(director, 'pending').mockReturnValueOnce(true)
  revise(d = reviseRow(d, b, 0)) // b a c
  expect(frame(4)).toBe(first)
  revise(d = reviseRow(d, c, 0)) // c b a
  const next = frame(4)
  expect(next).not.toBe(first)
  expect(frame(4)).toBe(next)
  expect(director.switches()).toBe(switches + 1)
  revise(d = reviseRow(d, c, 'delete'))
  const last = frame(4)
  expect(last).not.toBe(next)
  revise(d = reviseRow(d, a, 'delete'))
  expect(frame(4)).toBe(last)
  revise(reviseRow(d, b, 'delete'))
  expect(frame(5)).toBe(last)
  expect(explain).toHaveBeenLastCalledWith(expect.stringContaining('Вне разметки'))
  expect(select.mock.calls.flat()).toEqual([a, c, b])
  expect(director.switches()).toBe(switches + 2)
})

test('linked edits · appending and retiming preserve the live copy and take the latest scene at its new start', () => {
  const { frame, edit, select, director } = follower(cue(16), cue(16))
  const first = frame(3, 3)
  const switches = director.switches()
  edit(cue(32, { time: 2, id: 'first', onDrop: 'next' }), cue(16, { preset: 'new' }), cue('hold', { scene: 'b' }))
  expect(frame(34)).toBe(first)
  expect(director.switches()).toBe(switches)
  expect(frame(66)?.preset).toBe('new')
  expect(frame(98.1)?.scene).toBe('b')
  expect(frame(34, 34)?.preset).toBeUndefined()
  expect(select.mock.calls.flat()).toEqual([0, 1, 2, 0])
})

test('linked edits · same-key preset and scene changes take once while paused, superseded edits never enter', () => {
  const { frame, edit, select, director } = follower(cue(16))
  const first = frame(3, 3)
  const switches = director.switches()
  edit(cue(16, { preset: 'A' }))
  const preset = frame(3)
  expect(preset).not.toBe(first)
  expect(preset?.preset).toBe('A')
  vi.spyOn(director, 'pending').mockReturnValueOnce(true)
  edit(cue(16, { preset: 'discard' }))
  expect(frame(3)).toBe(preset)
  edit(cue(16, { scene: 'b' }))
  const scene = frame(3)
  expect(scene).toEqual(cue('hold', { scene: 'b' }))
  expect(frame(3)).toBe(scene)
  expect(director.switches()).toBe(switches + 2)
  expect(select.mock.calls.flat()).toEqual([0, 0, 0])
})

test('linked edits · shifted composition jumps in place and a bulk remap takes the new key', () => {
  const score = cue(48, { composition: { name: 'Score', fragments: [{ bars: 48 }] } })
  const { frame, edit, select, director } = follower(cue(16), score, cue(16))
  const copy = frame(75, 75)
  edit(cue(32), score, cue(32))
  expect(frame(75)).toBe(copy)
  expect(director.cue()).toMatchObject({ seconds: 9, at: 4.5, trackJump: true })
  expect(frame(75)).toBe(copy)
  expect(director.cue()?.trackJump).toBe(false)
  edit(cue(4), score, cue(4))
  frame(107)
  edit(cue(32), score, cue(32))
  expect(frame(107)?.composition).toEqual(score.composition)
  expect(select.mock.calls.flat()).toEqual([1, 2, 1])
})

test.each([false, true])('linked edits · delayed Hold rechecks its entrance (moved %s) and never guesses an exit', moved => {
  const { frame, edit, select, director } = follower(cue(16), cue('hold'))
  const first = frame(3, 3)
  vi.spyOn(director, 'pending').mockReturnValueOnce(true)
  frame(34.1)
  edit(cue(moved ? 8 : 16), cue('hold', { preset: 'new' }), cue(4))
  const hold = frame(34.2)
  if (moved) expect(hold).toBe(first)
  else expect(hold?.preset).toBe('new')
  edit(cue(moved ? 8 : 16), cue('hold', { scene: 'b' }), cue(4))
  expect(frame(45)?.scene).toBe(moved ? 'a' : 'b')
  expect(select.mock.calls.flat()).toEqual(moved ? [0] : [0, 1, 1])
})

test('STSYNC-06/07 · take one confirmed copy per entered key, preserve the same scene’s distinct presets', () => {
  const { frame, select } = follower(cue(16, { preset: 'A' }), cue(32, { scene: 'missing' }),
    cue(32), cue(48, { preset: 'C' }))
  expect(frame(1, 0)).toBeUndefined()
  const a = frame(2)
  expect(a?.preset).toBe('A')
  expect(frame(33.99)).toBe(a)
  frame(34)
  expect(frame(98)?.preset).toBe('C')
  expect(frame(194)).toBeUndefined()
  expect(frame(3, 3)?.preset).toBe('A')
  expect(frame(105, 105)?.preset).toBe('C')
  expect(select.mock.calls.flat()).toEqual([0, 2, 3, 0, 3])
})

test.each(['play', 'cross', 'supersede'])('STSYNC-06 · %s delayed Hold never invents an interval', mode => {
  const { frame, director, select, explain } = follower(cue(16), cue('hold'), cue(4))
  frame(3, 3)
  vi.spyOn(director, 'pending').mockReturnValueOnce(true)
  frame(34.1, mode === 'cross' ? null : 34)
  expect(select.mock.calls.flat()).toEqual([0])
  frame(34.2, mode === 'supersede' ? 34.2 : null)
  frame(34.3)
  expect(select.mock.calls.flat()).toEqual(mode === 'supersede' ? [0] : [0, 1])
  expect(explain).toHaveBeenLastCalledWith(expect.stringContaining('Вне разметки'))
})
