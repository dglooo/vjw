import { expect, test, vi } from 'vitest'
import { headline, posterLines, printPoster } from './negativeLettering'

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

test('Pulse tags alternating paths per word and switches to a continuous wave for edits', () => {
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
    expect(printPoster(canvas, headline, 8).pulse).toBe(false)
  } finally {
    vi.unstubAllGlobals()
  }
})
