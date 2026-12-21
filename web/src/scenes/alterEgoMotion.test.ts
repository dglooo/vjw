import { expect, test } from 'vitest'
import { alterHeadPoses, alterTurn } from './alterEgoMotion'
import { echoMotion } from './echoSkinMotion'

test('both portraits ignore expression changes and the second repeats head motion two beats later', () => {
  const motion = echoMotion()
  const run = (t: number, x: number, face: number) => {
    const pose = [x, -x, face, face, face, face, .2, -.3]
    const { live, echo } = motion(t, 120, 0, 'stage', pose, 1)
    return alterHeadPoses(live, echo)
  }
  const first = run(0, .6, 0)
  const sameHead = run(.25, .6, 1)
  first.forEach((v, i) => expect(sameHead[i]).toBeCloseTo(v, 6))
  run(.5, -.4, 1)
  const second = run(1, -.4, 0)
  expect(second.slice(4)).toEqual([.6, -.6, .2, -.3])
  expect(second[0]).toBeCloseTo(-.4, 3)
  expect(second[1]).toBeCloseTo(.4, 3)
})

test('a held or chattering drop turns once, dwells in beats and releases', () => {
  const step = alterTurn()
  const at = (beat: number, drop = 1) => step(beat / 2, 120, drop, 1, 8, 0)
  expect(at(0)).toBe(0)
  expect(at(.36)).toBeCloseTo(.5)
  for (let b = 1; b <= 8; b++) expect(at(b)).toBe(1)
  expect(at(9, .3)).toBeLessThan(1)
  expect(at(10)).toBeCloseTo(.482, 2)
  at(11)
  expect(at(12)).toBe(0)
  at(13, 0)
  expect(at(14)).toBe(0)
  expect(at(15)).toBe(1)
})

test('rate changes whip speed, reveal survives seeking, automatic hold resets on a seek', () => {
  const step = alterTurn()
  step(0, 60, 1, 2, 16, 0)
  expect(step(.36, 60, 0, 2, 16, 0)).toBe(1)
  expect(step(.1, 60, 0, 2, 16, 0)).toBe(0)
  expect(step(12, 60, 0, 2, 16, .7)).toBe(.7)
})
