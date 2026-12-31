import { afterEach, expect, test } from 'vitest'
import { createSettings } from './audio/settings'
import { ZERO_SYNC } from './audio/sync'
import { legacyEyes } from './legacyEyes.fixture'
import { createDirector } from './director'
import { nextScene } from './edit'
import type { Rotation } from './library'
import { createProgram } from './program'
import { compositionCue, type Cue, type SetList } from './setlist'
import { store } from './store'

const initial = store.getSnapshot()
afterEach(() => store.patch({ ...initial, rehearsalText: undefined }))

function setup(inputTime = () => 0) {
  const row: Cue = { ...compositionCue(legacyEyes()), id: 'inbound', time: 4 }
  const plain: Cue = { scene: row.scene, bars: 'hold' }
  const saved: SetList = { name: 'Test', cues: [plain, { scene: 'missing', bars: 1 }, row] }
  const d = createDirector([row.scene], { cueBpm: 240 })
  const valid = { current: true }
  const p = createProgram(d, { sets: () => [saved], ready: () => true,
    rotation: () => ({ source: 'favourite', order: 'shuffle', lists: [], privateIds: [] }), setRotation: () => null,
  }, c => c.scene !== 'missing',
    c => () => !c.composition || valid.current, inputTime)
  const update = (t: number, onset?: number) => {
    d.update(t, ZERO_SYNC, false, onset)
    p.afterUpdate(d.cue())
  }
  return { row, plain, saved, valid, d, p, update }
}

function finishSetup(favourites = ['A', 'B', 'private']) {
  const saved: SetList = { name: 'Show', cues: [{ scene: 'private', bars: 4 }, { scene: 'missing', bars: 1 }] }
  const other: SetList = { name: 'Other', cues: [{ scene: 'other', bars: 'hold' }] }
  let rotation: Rotation = { source: 'all', order: 'ordered', privateIds: ['private'], lists: [] }
  const writes: Rotation[] = []
  const d = createDirector(['old', 'other'], { cueBpm: 240, random: () => .9, auto: () => store.getSnapshot().autopilot })
  const library = {
    ready: () => true, sets: () => [saved, other], rotation: () => rotation,
    setRotation(next: Rotation): string | null {
      writes.push(next)
      rotation = next
      d.setPlaylist(favourites.filter(id => !rotation.privateIds.includes(id)), rotation)
      p.rearm()
      return null
    },
  }
  const p = createProgram(d, library, cue => cue.scene !== 'missing', () => () => true)
  const update = (t: number, fire = false) => {
    const shot = d.update(t, ZERO_SYNC, fire, t)
    p.afterUpdate(d.cue())
    return shot?.to ?? shot?.from
  }
  return { d, p, saved, library, writes, update }
}

test('F1 final live timer hands off once to shuffled public favourites and keeps playing', () => {
  const { d, p, saved, writes, update } = finishSetup()
  store.patch({ autopilot: { ...initial.autopilot, mode: 'off', bars: 8 } })
  expect(p.start(saved)).toBeNull()
  expect(update(1)).toBe('private')
  p.rearm()
  expect(update(4.9)).toBe('private')
  const first = update(5)
  expect(['A', 'B']).toContain(first)
  expect(writes).toEqual([{ source: 'favourite', order: 'shuffle', privateIds: ['private'], lists: [] }])
  expect(d.cue()).toBeNull()
  expect(p.running()).toBeNull()
  expect(p.treatment()).toBeNull()
  expect(store.getSnapshot().setWarning).toBe('')
  expect(update(12.9)).toBe(first)
  expect(update(13)).toBe(first === 'A' ? 'B' : 'A')
  expect(writes).toHaveLength(1)
})

test('F1 first pin does not block a final timer extended by an early NEXT, even across rearm', () => {
  const { p, saved, d, update } = finishSetup()
  saved.cues.unshift({ scene: 'first', bars: 4, time: 0 }, { scene: 'middle', bars: 4 })
  p.armSet(0)
  expect(update(1)).toBe('first')
  expect(update(5)).toBe('middle')
  d.next()
  expect(update(7)).toBe('private')
  p.rearm()
  expect(d.cue()).toMatchObject({ effectiveBars: 6, waitsForTime: false })
  expect(d.cueStatus()).toMatchObject({ favourites: true, timecode: null, next: { row: 0 } })
  expect(update(12.99)).toBe('private')
  expect(['A', 'B']).toContain(update(13))
})

test.each(['restart', 'replace', 'hold', 'authored hold', 'stop', 'manual', 'drop', 'cut'])('F2 %s takes priority over final expiry', action => {
  const { p, saved, d, writes, update } = finishSetup()
  if (action === 'authored hold') saved.cues[0].bars = 'hold'
  if (action === 'drop') saved.cues[0].onDrop = 'next'
  p.armSet(0)
  update(1)
  if (action === 'restart' || action === 'replace') p.armSet(action === 'restart' ? 0 : 1)
  if (action === 'hold') d.setHold(true)
  if (action === 'stop') p.stop()
  if (action === 'manual') d.next()
  if (action === 'cut') expect(d.cut('other', 1)).toBe(true)
  update(5, action === 'drop')
  expect(writes).toHaveLength(0)
  expect(p.running()?.name).toBe(action === 'stop' ? undefined : action === 'replace' ? 'Other' : 'Show')
  if (action === 'manual' || action === 'drop') expect(d.cue()?.reason).toBe(action)
  if (action === 'restart') expect(d.cue()?.at).toBe(0)
})

test('F2 empty favourites and a rotation write failure never run the old pool', () => {
  for (const failed of [false, true]) {
    const { p, saved, d, library, update } = finishSetup(['private'])
    if (failed) library.setRotation = () => 'quota'
    expect(p.start(saved)).toBeNull()
    update(1)
    expect(update(5)).toBe('private')
    expect(d.cue()).toBeNull()
    expect(update(500)).toBe('private')
    expect(store.getSnapshot().setWarning).toBe(failed ? 'quota' : 'В «Избранном» нет доступных сцен.')
    expect(store.getSnapshot().hold).toBe(failed)
  }
})

test('F2 a singleton keeps the active seconds interval', () => {
  const { p, d, update, writes } = finishSetup(['A'])
  store.patch({ autopilot: { ...initial.autopilot, mode: 'seconds', seconds: 10 } })
  p.armSet(0)
  update(1)
  expect(update(5)).toBe('A')
  expect(d.due()).toBe(10)
  expect(update(14.99)).toBe('A')
  expect(d.switches()).toBe(2)
  expect(update(15)).toBe('A')
  expect(d.switches()).toBe(3)
  expect(writes).toHaveLength(1)
})

test('T1 quick launch and Studio use fresh cutoffs, a library refresh keeps the current one', () => {
  let input = 4
  const { p, d, saved, update } = setup(() => input)
  p.armSet(0)
  update(1, 3.99)
  expect(d.cueStatus()?.phase).toBe('waiting')
  input = 5
  p.rearm()
  update(2, 4.9)
  update(2.5)
  expect(d.cue()?.at).toBe(.5)
  p.stop()
  expect(p.start(saved)).toBeNull()
  update(3, 4.99)
  expect(d.cueStatus()?.phase).toBe('waiting')
  update(5, 5.1)
  expect(d.cueStatus()?.phase).toBe('timecode')
})

test('ROT T8 rename keeps a queued public arrow. ROT T9 Stop drops an armed arrow and anchors on the latest source', () => {
  const hidden: Cue = { scene: 'private', bars: 'hold', onDrop: 'next' }
  const saved: SetList = { name: 'Show', cues: [hidden, { scene: 'missing', bars: 1 }, { scene: 'last', bars: 2 }] }
  const d = createDirector(['A', 'B'], { canTake: id => id !== 'private', random: () => .9 })
  const p = createProgram(d, { sets: () => [saved], ready: () => true }, c => c.scene !== 'missing', () => () => true)
  d.next()
  d.setPlaylist(['A', 'B'])
  p.rearm()
  expect(d.update(0, ZERO_SYNC)?.to).toBe('B')
  expect(d.cut('private')).toBe(false)
  expect(p.start(saved)).toBeNull()
  expect(d.update(1, ZERO_SYNC, false, 1)?.to).toBe('private')
  d.setPlaylist(['D', 'C'], { source: 'list:next', order: 'shuffle' })
  p.rearm()
  expect(d.peek()).toBe('last')
  expect(d.update(4, ZERO_SYNC, true)?.to).toBe('last')
  expect(d.cue()).toMatchObject({ authoredIndex: 2, reason: 'drop' })
  expect(p.takePosition(1)).toBeTruthy()
  expect(p.takePosition(0)).toBeNull()
  expect(d.update(5, ZERO_SYNC)?.to).toBe('private')
  d.next()
  p.stop()
  expect(d.pending()).toBe(false)
  expect(d.update(8, ZERO_SYNC)?.from).toBe('private')
  expect(d.peek()).toBe('C')
  d.next()
  expect(d.update(9, ZERO_SYNC)?.to).toBe('C')
  d.prev()
  expect(d.update(12, ZERO_SYNC)).toEqual({ from: 'C', to: null, mix: 0 })
})

test('ROT T3/T9 an empty public pool allows an explicit rehearsal, and a Set from neutral has no dummy outgoing shot', () => {
  const saved: SetList = { name: 'Show', cues: [{ scene: 'private', bars: 2 }] }
  const d = createDirector([], { canTake: () => false })
  const p = createProgram(d, { sets: () => [saved], ready: () => true }, () => true, () => () => true)
  expect(d.update(0, ZERO_SYNC)).toBeNull()
  expect(p.start(saved)).toBeNull()
  expect(d.update(1, ZERO_SYNC)).toEqual({ from: 'private', to: null, mix: 0 })
  p.stop()
  expect(d.peek()).toBeUndefined()
  expect(p.rehearse(saved.cues[0])).toBeNull()
  expect(d.update(2, ZERO_SYNC)?.from).toBe('private')
  p.returnToPlaylist()
  d.next()
  expect(d.update(1000, ZERO_SYNC)?.from).toBe('private')
  expect(d.cue()).toBeNull()
})

test('R1 replace a Set rehearsal only after validation, clearing its temporary look and switches', () => {
  const { row, plain, valid, d, p, update } = setup()
  const settings = createSettings({ getItem: () => null, setItem: () => {} })
  d.setHold(true)
  expect(p.rehearse({ ...row, analysis: false, text: true })).toBeNull()
  expect(p.rehearse(plain)).toBeTruthy() // first entry pending
  update(0)
  const first = d.cue()!.of
  p.switches(first, settings, () => { throw Error('wrote global text') })
  valid.current = false
  expect(p.rehearse(row)).toBeTruthy()
  valid.current = true
  store.patch({ recording: true })
  expect(p.rehearse(plain)).toBeTruthy()
  store.patch({ recording: false })
  expect(d.cue()!.of).toBe(first)
  expect(p.treatment()?.cue).toBe(first)
  expect(p.audio(settings.get()).analyser).toBe('off')
  expect(store.getSnapshot().rehearsalText).toBe(true)

  const next: Cue = { scene: 'B', bars: 8, onDrop: 'next', time: 5 }
  expect(p.rehearse(next)).toBeNull()
  next.scene = 'edited'
  expect(p.treatment()).toBeNull()
  expect(p.audio(settings.get())).toBe(settings.get())
  expect(store.getSnapshot().rehearsalText).toBeUndefined()
  update(1)
  d.next()
  update(4)
  expect(d.switches()).toBe(2)
  expect(p.cues()).toEqual([{ scene: 'B', bars: 'hold' }])
  expect(d.cue()!.of).toBe(p.cues()![0])
  d.setPlaylist(['B', 'C'])
  p.returnToPlaylist()
  expect(d.cue()).toBeNull()
  expect(d.due()).toBe(Infinity)
  d.next()
  expect(d.update(5, ZERO_SYNC)?.to).toBe('C')
})

test('R1 a rehearsal cannot take over a running Set or a Builder audition', () => {
  const { row, plain, saved, p, update } = setup()
  expect(p.start(saved)).toBeNull()
  update(0)
  expect(p.rehearse(plain)).toBeTruthy()
  expect(p.running()).toBe(saved)
  p.stop()
  for (const clip of [0, 'all'] as const) {
    expect(p.rehearse(row, clip)).toBeNull()
    update(1)
    expect(p.rehearse(plain)).toBeTruthy()
    p.returnToPlaylist()
  }
  expect(p.rehearse(plain)).toBeNull()
  update(2)
  expect(p.rehearse(row, 0)).toBeTruthy()
  expect(p.rehearse(row, 'all')).toBeTruthy()
})

test('SB-T6 SB-T8 one clip and all clips use a private finite row until Return', () => {
  const { row, saved, d, p, update } = setup()
  expect(p.rehearse(row, 3)).toBeTruthy()
  expect(p.rehearse(row, 1)).toBeNull()
  update(0)
  const copy = d.cue()!.of
  expect(copy.bars).toBe(8)
  expect(copy.composition!.fragments).toEqual([row.composition!.fragments[1]])
  expect(copy.composition!.fragments[0]).not.toBe(row.composition!.fragments[1])
  expect(copy.time).toBeUndefined()
  expect(copy.id).toBeUndefined()
  expect(p.takePosition(0)).toBeTruthy()
  expect(p.start(saved)).toBeTruthy()
  p.armSet(0)
  d.next()
  update(12)
  expect(d.cue()).toMatchObject({ of: copy, left: 0, at: 12 })
  expect(p.treatment()?.cue).toBe(copy)
  expect(d.switches()).toBe(1)
  p.returnToPlaylist()
  expect(p.treatment()).toBeNull()
  expect(p.rehearse(row)).toBeNull()
  update(13)
  expect(d.cue()).toMatchObject({ at: 0, of: { bars: 32 } })
  p.stop()
  expect(p.treatment()).toBeNull()
  expect(store.getSnapshot().rehearsal).toBe(false)
})

test('SB-T11 SB-T12 refuse invalid explicit launches, warn and keep parent time on automatic entry', () => {
  const { row, saved, valid, d, p, update } = setup()
  valid.current = false
  p.armSet(0)
  expect(p.running()).toBeNull()
  expect(store.getSnapshot().setWarning).toBeTruthy()
  expect(p.start(saved)).toBeTruthy()
  expect(p.rehearse(row)).toBeTruthy()
  valid.current = true
  expect(p.start(saved)).toBeNull()
  update(0, .1)
  expect(d.cueStatus()!.skipped).toEqual([1])
  valid.current = false
  expect(p.takePosition(2)).toBeTruthy()
  d.jump(row, true)
  update(4)
  expect(store.getSnapshot().setWarning).toContain('исходный')
  expect(p.treatment()).toBeNull()
  valid.current = true
  p.rearm()
  update(5)
  expect(p.treatment()).toBeNull()
  expect(d.cue()!.at).toBe(1)
  update(35.9)
  expect(d.cue()?.index).toBe(1)
  update(36)
  expect(d.cue()).toBeNull()
  expect(p.running()).toBeNull()
})

test('SB-T11 live edits expire the snapshot and preset invalidation ends rehearsal', () => {
  const { row, valid, p, update } = setup()
  p.armSet(0)
  update(0)
  expect(p.takePosition(2)).toBeNull()
  update(1)
  expect(p.treatment()!.cue).toBe(row)
  valid.current = false
  nextScene()
  update(2)
  expect(p.treatment()).toBeNull()
  expect(p.running()).toBeTruthy()
  p.stop()
  valid.current = true
  expect(p.rehearse(row)).toBeNull()
  update(3)
  valid.current = false
  p.rearm()
  expect(store.getSnapshot().rehearsal).toBe(false)
  expect(p.treatment()).toBeNull()
})

test('STSYNC-01/04 · reserve even without a copy and allow only owned replacements and release', () => {
  const { p, d, saved, plain, row, update } = setup()
  const owner = Symbol(), other = Symbol()
  const reserve = (id = owner) => p.reserveTrack(id, () => undefined)
  d.next()
  expect(reserve()).toBeTruthy()
  update(0)
  store.patch({ recording: true })
  expect(reserve()).toBeTruthy()
  store.patch({ recording: false })
  expect(p.rehearse(row, 'all')).toBeNull()
  expect(reserve()).toBeTruthy()
  p.returnToPlaylist()
  expect(p.start(saved)).toBeNull()
  expect(reserve()).toBeTruthy()
  p.stop()
  expect(reserve()).toBeNull()
  expect(p.trackEntry(plain)).toBe(true)
  expect(p.trackEntry(saved.cues[1])).toBe(false)
  expect(reserve(other)).toBeTruthy()
  expect(p.start(saved)).toBeTruthy()
  p.armSet(0)
  expect(p.cues()).toBeNull()
  expect(p.rehearse(row)).toBeTruthy()
  expect(p.rehearse(row, 'all')).toBeTruthy()
  expect(p.rehearse(row, undefined, other)).toBeTruthy()
  let checked = false
  const unsubscribe = store.subscribe(() => {
    if (!store.getSnapshot().rehearsal) return
    checked = true
    expect(p.trackConflict(owner)).toBe('')
  })
  try {
    expect(p.rehearse(row, undefined, owner)).toBeNull()
    expect(checked).toBe(true)
    update(1)
    expect(p.rehearse(plain, undefined, owner)).toBeNull()
    update(2)
    const copy = d.cue()?.of
    expect(copy).toEqual(plain)
    expect(copy).not.toBe(plain)
    p.returnToPlaylist()
    p.stop()
    p.releaseTrack(other)
    expect(d.cue()?.of).toBe(copy)
    p.releaseTrack(owner)
    expect(d.cue()).toBeNull()
    expect(p.trackReserved()).toBe(false)
    expect(p.rehearse(plain, undefined, owner)).toBeTruthy()
  } finally { unsubscribe() }
  expect(p.rehearse(row)).toBeNull()
  p.releaseTrack(owner)
  expect(p.cues()?.[0].composition).toBeDefined()
})

test('STSYNC-04 · a failed fresh entry invalidates the link even when the program clears its copy', () => {
  const { p, row, update, valid } = setup()
  const owner = Symbol()
  expect(p.reserveTrack(owner, () => undefined)).toBeNull()
  expect(p.rehearse(row, undefined, owner)).toBeNull()
  valid.current = false
  update(0)
  expect(p.cues()).toBeNull()
  expect(p.trackConflict(owner)).toBeTruthy()
  p.releaseTrack(owner)
  expect(p.trackReserved()).toBe(false)
})
