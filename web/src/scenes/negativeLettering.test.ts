import { expect, test, vi } from 'vitest'
import { evaluate } from '../bind'
import { headline, posterLines, printPoster, scarletHats, scarletPulse } from './negativeLettering'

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

test('only Пульс needs individual glyph tags, and edits use a continuous wave', () => {
  const marks: string[] = []
  const ctx = {
    resetTransform() {}, clearRect() {}, setTransform() {}, fillStyle: '',
    fill() { marks.push(this.fillStyle) },
  }
  const canvas = { width: 940, height: 440, getContext: () => ctx } as unknown as OffscreenCanvas
  vi.stubGlobal('Path2D', class {})
  try {
    expect(printPoster(canvas, 'атлетика  звука', 9)).toEqual({ rows: 2, pulse: true })
    expect(marks).toEqual([8, 5].flatMap(n => Array.from({ length: n }, (_, i) => i % 2 ? '#00f' : '#f00')))
    expect(printPoster(canvas, 'ЗВУКА АТЛЕТИКА', 9).pulse).toBe(false)
    expect(printPoster(canvas, headline, 10).pulse).toBe(false)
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
  expect(scarletPulse(1, 1, 0)).toBe(0)
  expect(scarletPulse(1, 0, 1)).toBe(0)
  expect(scarletPulse(1, 2, 1)).toBe(.05)
})
