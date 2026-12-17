import { expect, test } from 'vitest'
import type { FrameInput } from '../frame'
import { FOCAL } from '../gl/view'
import { cameraDirector, choose, fitScore } from './wildformDirection'
import { cast, score, version } from './wildformShots'
import training from '../../../agents/creative-director/score_wildform_direction.md?raw'
import probes from '../../../agents/creative-director/probes_wildform_direction.md?raw'

const reference = (text: string) => JSON.parse(text.split('```json')[1].split('```')[0])
const code = { mirror: 'M', poise: 'P', move: 'A' }

// Reference A used nearest energy column, breaking ties to the left.
function nearest(to: number, row: number, energy: number) {
  const tick = Math.round(energy * 10000)
  return score[cast[to]][row][tick <= 2700 ? 0 : tick <= 5000 ? 1 : tick <= 7300 ? 2 : 3]
}

test('T-R2: replay all 96 reviewed choices and sweep every energy tick in order', async () => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(training))
  expect(Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')).toBe(version)
  expect(score).toEqual(reference(training))
  expect(cast).toEqual(Object.keys(score))
  for (const [to, name] of cast.entries()) {
    for (const [row, expected] of score[name].entries()) {
      const predict = (e: number) => code[choose(to, row, e)!.label]
      expect([.14, .40, .60, .86].map(predict).join('')).toBe(expected)
      let last = 0
      for (let k = 0; k <= 10000; k++) {
        const next = 'MPA'.indexOf(predict(k / 10000))
        if (next < last) throw Error(`Regression at ${name}/${row}/${k}`)
        last = next
      }
    }
  }
})

test('T-C4: compare B and A against 72 blind choices held out of fitting', () => {
  const blind = reference(probes)
  let a = 0, b = 0
  for (const [to, name] of cast.entries()) {
    for (let row = 0; row < 4; row++) {
      for (const [i, energy] of [.31, .54, .68].entries()) {
        const expected = blind[name][row][i]
        if (nearest(to, row, energy) === expected) a++
        if (code[choose(to, row, energy)!.label] === expected) b++
      }
    }
  }
  expect({ a, b }).toEqual({ a: 37, b: 47 })
  expect([2, 3, 5].map(to => choose(to, 0, .6)?.label)).toEqual(['move', 'poise', 'mirror'])
  expect(nearest(5, 0, .65)).toBe('M')
  expect(choose(5, 0, .65)).toMatchObject({ label: 'move', ids: ['jellyfish/0/3'], margin: 600 })
})

test('ties retain the earliest authored class and its contributing IDs', () => {
  for (const [to, row, tick] of [[5, 0, 6200], [0, 3, 3800], [2, 0, 5000]]) {
    const pick = (d: number) => choose(to, row, (tick + d) / 10000)
    expect(pick(-1)?.label).toBe('mirror')
    expect(pick(0)).toMatchObject({ label: 'mirror', margin: 0 })
    expect(pick(1)?.label).toBe('move')
  }
  expect(choose(5, 0, .62)?.ids).toEqual(['jellyfish/0/0', 'jellyfish/0/1', 'jellyfish/0/2'])
})

test('reject malformed or incomplete scores and invalid energies', () => {
  for (const wolf of [[], ['XXXX'], ['MPAA', 'MPAA', 'MMPA', 'PMAC']]) {
    expect(fitScore({ ...score, wolf })).toBeUndefined()
  }
  expect(fitScore({})).toBeUndefined()
  expect(fitScore({ ...score, extra: score.wolf })).toBeUndefined()
  for (const e of [-1, NaN, Infinity, 1.1]) expect(choose(0, 0, e)).toBeUndefined()
})

const stock = { yaw: 0, pitch: .04, fit: .94, x: 0, y: 0 }
const rest = { from: 0, to: 0, progress: 1, latched: false, dropFlight: false }
const levels = { bass: 1, mid: 1, treb: 1 }
const frame: FrameInput = {
  dt: .05, time: 0, width: 1280, height: 720, audioNow: 0, onsets: [], lastOnset: null,
  sync: { bar: 0, beat: 0, bpm: 120, confidence: 1 },
  energy: { bands: Float32Array.of(1), level: levels, att: levels },
}

test('T-F2: invalid and disabled inputs return to stock, audible weak grid chooses Mirror', () => {
  const at = cameraDirector()
  const cases = [
    [frame.sync, false, .86, 'stock'],
    [{ ...frame.sync, bpm: 0, confidence: 0 }, true, .86, 'invalid'],
    [{ ...frame.sync, bar: NaN }, true, .86, 'invalid'],
    [frame.sync, true, Infinity, 'invalid'],
    [frame.sync, true, -.1, 'invalid'],
  ] as const
  for (const [sync, enabled, energy, mode] of cases) {
    expect(at(frame, .05, rest, stock, true, .86, 0).decision?.label).toBe('move')
    for (let i = 0; i < 12; i++) at(frame, .05, rest, stock, true, .86, 0)
    const fallback = () => at({ ...frame, sync }, .05, rest, stock, enabled, energy, 0)
    for (let i = 0; i < 10; i++) fallback()
    expect(fallback()).toMatchObject({ mode, pose: stock, decision: undefined })
  }
  const weak = { ...frame, sync: { ...frame.sync, confidence: .29 } }
  expect(at(weak, .05, rest, stock, true, .86, 0)).toMatchObject({
    mode: 'weak', decision: { label: 'mirror', quality: 'weak' },
  })
})

test('T-C2: two independent cameras hold finite poses above water across travel and build', () => {
  const stage = cameraDirector(), tile = cameraDirector()
  const narrow = { ...frame, width: 960 }
  expect(stage(frame, .05, rest, stock, true, .86, 0).decision?.label).toBe('move')
  expect(tile(narrow, .05, rest, stock, true, .14, 0).decision?.label).toBe('mirror')
  for (const from of cast.keys()) {
    const to = (from + 1) % cast.length
    for (let i = 0; i <= 60; i++) {
      const path = { ...rest, from, to, progress: Math.min(1, i / 20) }
      const wide = stage(frame, .05, path, stock, true, .86, 1)
      const small = tile(narrow, .05, { ...path, latched: i === 0, dropFlight: true }, stock, true, .86, 1)
      if (i === 0) {
        expect(wide.decision).toMatchObject({ animal: cast[to], label: 'move', reason: 'scheduled' })
        expect(small.decision).toMatchObject({ animal: cast[to], label: 'move', reason: 'drop' })
      }
      for (const { pose } of [wide, small]) {
        expect(Object.values(pose).every(Number.isFinite)).toBe(true)
        expect(pose.fit).toBeGreaterThan(0)
        expect(pose.fit).toBeLessThanOrEqual(1.59 * 1.09)
        expect(FOCAL * Math.sin(pose.pitch) / pose.fit + pose.y).toBeGreaterThan(-.515)
      }
    }
  }
})
