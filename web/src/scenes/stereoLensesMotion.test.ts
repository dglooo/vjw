import { expect, test, vi } from 'vitest'
import { ringSize } from './history'
import { filmSize, frames, stereoDelay, stereoMotion } from './stereoLensesMotion'

vi.mock('../gl/engine', () => ({}))

function feed() {
  const delay = stereoDelay(), slots: number[] = []
  let head = 0
  return (t: number, bpm: number, audio = t, generation = 1, visibility = 0, beats = 2) => {
    const { push, tap } = delay({ rawMediaTime: t, generation, visibility }, audio, bpm, beats, head)
    if (push) {
      head = (head + 1) % frames
      slots[head] = t
    }
    return { push, right: slots[tap] }
  }
}

test('two beats of 60 Hz footage wrap at 30 Hz and stay under 35 MiB', () => {
  const [w, h] = ringSize(...filmSize, frames)
  expect(w * h * frames * 4).toBeLessThan(35 << 20)
  for (const bpm of [60, 120, 174]) {
    const frame = feed()
    let count = 0
    for (let i = 0; i <= 480; ++i) {
      const t = i / 60, { push, right } = frame(t, bpm)
      if (push) ++count
      expect(Math.abs(right - Math.max(0, t - 120 / bpm))).toBeLessThan(.018)
    }
    expect(count).toBe(241)
    expect(frame(8, bpm).push).toBe(false)
  }
})

test('the right eye integrates a tempo change, then forgets previous sources, hidden video and seeks', () => {
  const frame = feed()
  for (let i = 0; i <= 60; ++i) frame(i/30, i <= 45 ? 60 : 120)
  expect(frame(2, 120).right).toBeCloseTo(.5)
  expect(frame(2, 120, 2, 1, 0, 1).right).toBeCloseTo(1.5)
  expect(frame(2, 120, 2, 2)).toEqual({ push: true, right: 2 })
  expect(frame(2.1, 120, 2.1, 2, 1).right).toBe(2.1)
  expect(frame(2.2, 120, 2.2, 2, 1).right).toBe(2.1)
  expect(frame(.2, 120, 2.3, 2, 1).right).toBe(.2)
  expect(frame(.3, 120, 0, 2, 1).right).toBe(.3)
  expect(frame(3, 120, .1, 2, 1).right).toBe(3)
})

test.each([30, 60])('only drop opens the stereo pose, then a fill holds and weak beats release at %i Hz', fps => {
  const move = stereoMotion(), dt = 1 / fps
  let lastPhase = 0
  for (let i = 0; i <= 25 * fps; i++) {
    const now = i * dt, strong = now < 20 && (now < 11 || now > 11.5)
    const bass = strong ? .63 + .17 * Math.sin(10 * now) : .08
    const music = { now, dt, bass, energy: strong ? .8 : .1, kick: 0, silent: false }
    const { open, phase } = move(music, dt, 120, i === fps ? 1 : 0, 3, 0, 1)
    if (now < 1 || now > 22.6) expect([open, phase]).toEqual([0, 0])
    if (now >= 1.25 && now <= 21.4) {
      expect(open).toBe(1)
      expect(phase).toBeGreaterThan(lastPhase)
    }
    lastPhase = phase
  }
})
