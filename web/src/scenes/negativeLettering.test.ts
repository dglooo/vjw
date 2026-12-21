import { expect, test, vi } from 'vitest'
import { headline, posterLines, printPoster, reeseTremor } from './negativeLettering'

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

test.each([9, 10])('kinetic style %i tags alternating paths per word and keeps edits continuous', style => {
  const marks: string[] = []
  const ctx = {
    resetTransform() {}, clearRect() {}, setTransform() {}, fillStyle: '',
    fill() { marks.push(this.fillStyle) },
  }
  const canvas = { width: 940, height: 440, getContext: () => ctx } as unknown as OffscreenCanvas
  vi.stubGlobal('Path2D', class {})
  try {
    expect(printPoster(canvas, 'атлетика  звука', style)).toEqual({ rows: 2, pulse: true })
    expect(marks).toEqual([8, 5].flatMap(n => Array.from({ length: n }, (_, i) => i % 2 ? '#00f' : '#f00')))
    expect(printPoster(canvas, 'ЗВУКА АТЛЕТИКА', style).pulse).toBe(false)
    expect(printPoster(canvas, headline, 8).pulse).toBe(false)
  } finally {
    vi.unstubAllGlobals()
  }
})

test('Reese tremor tracks the measured band and strength, with a fixed safety margin', () => {
  const sample = reeseTremor(.025, .1, 1)
  expect(sample).toBeGreaterThan(.001)
  expect(reeseTremor(.025, .2, 1)).toBeCloseTo(2 * sample, 7)
  expect(reeseTremor(.025, .1, 2)).toBeCloseTo(2 * sample, 7)
  for (let i = 0; i < 60; i++) {
    expect(reeseTremor(i / 60, 0, 1)).toBe(0)
    expect(reeseTremor(i / 60, 1, 0)).toBe(0)
    expect(Math.abs(reeseTremor(i / 60, 1, 2))).toBeLessThanOrEqual(.006)
  }
})
