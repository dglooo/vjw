import { expect, test, vi } from 'vitest'
import { evaluate } from '../bind'
import { headline, posterLines, printPoster, scarletHats, scarletPulse, swayDepth } from './negativeLettering'

test('Negative Type holds two separate wordmarks and reflows edits without losing letters', () => {
  expect(posterLines(headline)).toEqual(['АТЛЕТИКА', 'ЗВУКА'])
  expect(posterLines('  ещё\n дЖеИ\u0306   ')).toEqual(['ЕЩЁ', 'ДЖЕЙ'])
  expect(posterLines('solo')).toEqual(['SOLO'])
  expect(posterLines('   ')).toEqual([''])
  const long = 'а'.repeat(200)
  const lines = posterLines(long)
  expect(lines.length).toBeGreaterThan(2)
  expect(lines.join('')).toBe(long.toUpperCase())
})

test('Пульс and Кач tag the original glyphs and use a continuous wave for edits', () => {
  const marks: string[] = []
  const ctx = {
    resetTransform() {}, clearRect() {}, setTransform() {}, fillStyle: '',
    fill() { marks.push(this.fillStyle) },
  }
  const canvas = { width: 940, height: 440, getContext: () => ctx } as unknown as OffscreenCanvas
  vi.stubGlobal('Path2D', class {})
  try {
    for (const style of [9, 10]) {
      marks.length = 0
      expect(printPoster(canvas, 'атлетика  звука', style)).toEqual({ rows: 2, pulse: true })
      expect(marks).toEqual([8, 5].flatMap(n => Array.from({ length: n }, (_, i) => i % 2 ? '#00f' : '#f00')))
      expect(printPoster(canvas, 'ЗВУКА АТЛЕТИКА', style).pulse).toBe(false)
    }
    expect(printPoster(canvas, headline, 8).pulse).toBe(false)
  } finally {
    vi.unstubAllGlobals()
  }
})

test.each([30, 60])('Кач stretches on hats and settles between hits at %i Hz', fps => {
  const state = { y: 0 }
  const step = (hats: number) => {
    const sources = { hats, bass: 1, kick: 1, snare: 1, reese: 1, drop: 1 }
    return scarletPulse(evaluate(scarletHats, sources, state, 1 / fps), 1, 1)
  }
  expect(step(0)).toBe(0)
  let stretch = step(1)
  expect(stretch).toBeGreaterThan(.02)
  expect(stretch).toBeLessThan(.03)
  for (let i = 1; i <= fps / 6; i++) {
    const tail = step(Math.exp(-i / (fps * .06)))
    expect(tail).toBeLessThan(stretch)
    stretch = tail
  }
  expect(stretch).toBeLessThan(.003)
  expect(step(1)).toBeGreaterThan(.02)
  expect(scarletPulse(1, 1, 0)).toBeCloseTo(.4 * scarletPulse(1, 1, 1), 5)
  expect(scarletPulse(1, 0, 1)).toBe(0)
  expect(scarletPulse(1, 2, 1)).toBe(.05)
})

test.each([30, 60])('Кач eases in on playback, settles in silence and respects depth at %i Hz', fps => {
  const step = swayDepth()
  const dt = 1 / fps
  expect(step(1, false, dt)).toBe(0)
  const first = step(1, true, dt)
  expect(first).toBeGreaterThan(0)
  expect(first).toBeLessThan(.4)
  for (let i = 1; i < fps; i++) step(1, true, dt)
  expect(step(1, true, dt)).toBeCloseTo(1, 4)
  expect(step(2, true, dt)).toBeCloseTo(1.25, 4)
  expect(step(0, true, dt)).toBe(0)
  expect(step(1, false, dt)).toBeGreaterThan(.6)
  for (let i = 1; i < fps; i++) step(1, false, dt)
  expect(step(1, false, dt)).toBeCloseTo(0, 4)
})
