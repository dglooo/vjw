import { afterEach, expect, test, vi } from 'vitest'
import { createSettings } from './audio/settings'
import { ZERO_SYNC } from './audio/sync'
import { createDirector } from './director'
import { createProgram } from './program'
import type { Cue, SetList } from './setlist'
import { store } from './store'

const initial = store.getSnapshot()
afterEach(() => store.patch({ ...initial, rehearsalText: undefined }))

function setup() {
  const a: Cue = { scene: 'a', bars: 'hold' }
  const b: Cue = { scene: 'b', bars: 2, text: false, analysis: false, preset: 'named' }
  const missing: Cue = { scene: 'gone', bars: 2 }
  const saved: SetList = { name: 'Show', cues: [missing, a, b] }
  const library = { ready: () => true, sets: () => [saved] }
  const director = createDirector(['a', 'b'])
  const blocked = new Set(['gone'])
  const presets = new Map([['named', {}]])
  const guard = vi.fn((cue: Cue) => {
    const name = cue.preset
    const first = name && presets.get(name)
    return () => !name || (!!first && first === presets.get(name))
  })
  const p = createProgram(director, library, c => !blocked.has(c.scene), guard)
  const disk = { getItem: () => null, setItem: vi.fn() }
  const settings = createSettings(disk)
  const text = vi.fn()
  function update(t = 0) {
    const before = director.switches()
    director.update(t, ZERO_SYNC)
    const cue = director.cue()
    p.afterUpdate(cue)
    if (cue && director.switches() !== before) p.switches(cue.of, settings, text)
  }
  return { p, library, director, saved, a, b, missing, blocked, guard, presets, update, settings, text, disk }
}

test('Studio T8 commands before hydration never arm or replay', () => {
  const { p, library, director, saved, b, update } = setup()
  library.ready = () => false
  expect(p.start(saved)).toBeTruthy()
  expect(p.take(saved, b)).toBeTruthy()
  expect(p.rehearse(b)).toBeTruthy()
  p.armSet(0)
  library.ready = () => true
  p.rearm()
  update()
  expect(director.switches()).toBe(0)
  expect(p.cues()).toBeNull()
})

test('Studio T9 Start pins all playable presets through entry and disarms on a late substitution', () => {
  const { p, director, saved, guard, blocked, presets, update, disk } = setup()
  expect(p.start({ ...saved })).toBeTruthy()
  blocked.add('a').add('b')
  expect(p.start(saved)).toBeTruthy()
  blocked.clear()
  blocked.add('gone')
  presets.clear()
  expect(p.start(saved)).toBeTruthy()
  presets.set('named', {})
  guard.mockClear()
  expect(p.start(saved)).toBeNull()
  presets.set('named', {})
  update()
  expect(guard).toHaveBeenCalledTimes(2)
  expect(director.switches()).toBe(0)
  expect(disk.setItem).not.toHaveBeenCalled()
  expect(p.running()).toBeNull()
  expect(p.cues()).toBeNull()
  expect(store.getSnapshot().setWarning).toContain('пресет')
})

test('Studio T9–10 Take rejects stale, pending, blocked, replaced and active targets, Stop cancels', () => {
  const { p, director, saved, a, b, missing, presets, blocked, update, disk, text } = setup()
  expect(p.start(saved)).toBeNull()
  expect(p.take(saved, b)).toBeTruthy()
  update()
  p.returnToPlaylist()
  expect(p.running()).toBe(saved)
  expect(director.cue()?.authoredIndex).toBe(1)
  expect(p.take(saved, missing)).toBeTruthy()
  expect(p.take(saved, a)).toBeTruthy()
  expect(p.take({ ...saved }, b)).toBeTruthy()
  expect(p.take(saved, { ...b })).toBeTruthy()
  blocked.add('b')
  expect(p.take(saved, b)).toBeTruthy()
  blocked.delete('b')
  presets.clear()
  expect(p.take(saved, b)).toBeTruthy()
  presets.set('named', {})
  expect(p.take(saved, b)).toBeNull()
  presets.set('named', {})
  update(1)
  expect(director.switches()).toBe(1)
  expect(store.getSnapshot().setWarning).toContain('пресет')
  expect(disk.setItem).not.toHaveBeenCalled()
  expect(text).not.toHaveBeenCalled()
  expect(p.take(saved, b)).toBeNull()
  update(2)
  expect(director.cue()?.authoredIndex).toBe(2)
  expect(disk.setItem).toHaveBeenCalledOnce()
  expect(text).toHaveBeenCalledWith(false)
  director.next()
  expect(p.take(saved, a)).toBeTruthy()
  p.stop()
  update(3)
  expect(director.switches()).toBe(2)
  expect(p.running()).toBeNull()
})

test('Studio T9–11 rehearsal guards entry and cancels cleanly before the frame', () => {
  const { p, director, saved, b, presets, update, disk, text } = setup()
  store.patch({ recording: true })
  expect(p.rehearse(b)).toBeTruthy()
  store.patch({ recording: false })
  expect(p.rehearse({ ...b, bars: -1 })).toBeTruthy()
  presets.clear()
  expect(p.rehearse(b)).toBeTruthy()
  presets.set('named', {})
  expect(p.rehearse(b)).toBeNull()
  expect(p.start(saved)).toBeTruthy()
  p.returnToPlaylist()
  update()
  expect(p.rehearse(b)).toBeNull()
  presets.set('named', {})
  update(1)
  expect(director.switches()).toBe(0)
  expect(store.getSnapshot().rehearsal).toBe(false)
  expect(disk.setItem).not.toHaveBeenCalled()
  expect(text).not.toHaveBeenCalled()
  director.next()
  expect(p.rehearse(b)).toBeTruthy()
})

test.each([true, false])('Studio T11 rehearsal keeps manual Hold %s, applies switches in memory only', hold => {
  const { p, director, b, update, disk, text, settings, blocked } = setup()
  store.patch({ hold })
  director.setHold(hold)
  const row: Cue = { ...b, time: 3, onDrop: 'next', mask: 'Vertical', stageFx: 'vignette' }
  expect(p.rehearse(row)).toBeNull()
  p.rearm()
  p.armSet(0)
  update()
  expect(director.cue()?.of).toEqual({ ...b, bars: 'hold', mask: 'Vertical', stageFx: 'vignette' })
  expect(p.running()).toBeNull()
  expect(p.audio(settings.get()).analyser).toBe('off')
  expect(store.getSnapshot()).toMatchObject({ rehearsal: true, rehearsalText: false, text: true, hold })
  expect(createSettings(disk).get().analyser).toBe('ours')
  if (hold) p.returnToPlaylist()
  else {
    blocked.add('b')
    p.rearm()
  }
  expect(p.audio(settings.get())).toBe(settings.get())
  expect(store.getSnapshot().rehearsalText).toBeUndefined()
  expect(store.getSnapshot().rehearsal).toBe(false)
  expect(director.cue()).toBeNull()
  expect(director.due() === Infinity).toBe(hold)
  expect(disk.setItem).not.toHaveBeenCalled()
  expect(text).not.toHaveBeenCalled()
})

test('Studio T8–9,14 pad Take resolves the authored index and rechecks presets at entry', () => {
  const { p, director, saved, presets, update, text } = setup()
  expect(p.takePosition(2)).toBeTruthy()
  expect(p.start(saved)).toBeNull()
  update()
  expect(p.takePosition(0)).toBeTruthy()
  expect(p.takePosition(3)).toBeTruthy()
  expect(p.takePosition(2)).toBeNull()
  presets.clear()
  update(1)
  expect(director.cue()?.authoredIndex).toBe(1)
  expect(text).not.toHaveBeenCalled()
  presets.set('named', {})
  expect(p.takePosition(2)).toBeNull()
  update(2)
  expect(director.cue()?.authoredIndex).toBe(2)
  p.stop()
  expect(p.takePosition(1)).toBeTruthy()
})
