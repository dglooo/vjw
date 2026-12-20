import { afterEach, expect, test } from 'vitest'
import { ZERO_SYNC } from './audio/sync'
import { legacyEyes } from './legacyEyes.fixture'
import { createDirector } from './director'
import { nextScene } from './edit'
import { createProgram } from './program'
import { compositionCue, type Cue, type SetList } from './setlist'
import { store } from './store'

const initial = store.getSnapshot()
afterEach(() => store.patch({ ...initial, rehearsalText: undefined }))

function setup() {
  const row: Cue = { ...compositionCue(legacyEyes()), id: 'inbound', time: 4 }
  const plain: Cue = { scene: row.scene, bars: 'hold' }
  const saved: SetList = { name: 'Test', cues: [plain, { scene: 'missing', bars: 1 }, row] }
  const d = createDirector([row.scene], { cueBpm: 240 })
  const valid = { current: true }
  const p = createProgram(d, { sets: () => [saved], ready: () => true }, c => c.scene !== 'missing',
    c => () => !c.composition || valid.current)
  const update = (t: number) => {
    d.update(t, ZERO_SYNC)
    p.afterUpdate(d.cue())
  }
  return { row, plain, saved, valid, d, p, update }
}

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
  update(0)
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
  update(36)
  expect(d.cue()!.index).toBe(0)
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
