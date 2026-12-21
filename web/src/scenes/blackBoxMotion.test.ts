import { expect, test } from 'vitest'
import { faceDelay, frames, indexFaces } from './blackBoxMotion'

test('face taps follow beat time through wraps and cannot sample the previous camera, visibility interval or seek', () => {
  const taps = faceDelay()
  let head = 0
  const sample = (time: number, camera = 1, visibility = 1) => {
    const { push, half, full } = taps(time, 120, camera, visibility, head)
    if (push) head = (head + 1) % frames
    return [(head - half + frames) % frames, (head - full + frames) % frames]
  }
  for (let i = 0; i < 100; i++) sample(i / 24)
  expect(sample(100 / 24)).toEqual([6, 12])
  expect(sample(101 / 24, 2)).toEqual([0, 0])
  expect(sample(102 / 24, 2)).toEqual([1, 1])
  expect(sample(103 / 24, 2, 2)).toEqual([0, 0])
  expect(sample(.2, 2, 2)).toEqual([0, 0])
})

test('only a fresh snare in the open pose indexes a face and closing restores the first face', () => {
  const turn = indexFaces()
  expect(turn(.3, 0, 1)).toBe(0)
  expect(turn(.3, 1, 1)).toBe(0)
  turn(.1, 1, 0)
  turn(.1, 1, 1)
  expect(turn(.135, 1, .4)).toBeCloseTo(Math.PI / 4)
  expect(turn(.135, 1, 1)).toBeCloseTo(Math.PI / 2)
  expect(turn(.3, 1, 1)).toBeCloseTo(Math.PI / 2)
  expect(turn(.1, 0, 0)).toBe(0)
})
