import { expect, test, vi } from 'vitest'
import { headline, posterLines, printPoster, scarletPulse } from './negativeLettering'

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

test.each([30, 60])('scarlet ribs follow bass and kicks without free-running at %i Hz', fps => {
  const step = scarletPulse()
  const hold = (bass: number, kick: number, seconds: number, depth = 1) => {
    let fill = 0
    for (let i = 0; i < fps * seconds; i++) fill = step(bass, kick, depth, 1 / fps)
    return fill
  }
  expect(hold(0, 0, 1)).toBe(0)
  const bed = hold(.5, 0, 4)
  expect(hold(.5, 0, 1)).toBeCloseTo(bed, 4)
  const lift = hold(.7, 0, .1)
  expect(lift).toBeGreaterThan(bed + .25)
  expect(hold(.5, 0, 2)).toBeCloseTo(bed, 2)
  const first = step(.5, 1, 1, 1 / fps)
  expect(first).toBeGreaterThan(bed)
  expect(first).toBeLessThan(.5)
  expect(hold(.5, 1, .1)).toBeGreaterThan(first)
  expect(hold(0, 0, 1)).toBeCloseTo(0, 4)
  expect(hold(1, 1, 1, 0)).toBeCloseTo(0, 4)
  expect(hold(1, 1, 1, 2)).toBeLessThanOrEqual(1)
})
