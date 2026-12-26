import { expect, test } from 'vitest'
import { flight } from './flight'
import { riptideCue } from './riptideCue'

test('Riptide waits through the fill for a strong return after a quiet build', () => {
  const cue = riptideCue()
  // Rounded smoothed envelopes from Full Send. The fill has strong kicks but little bass.
  expect(cue(.1, .19, .35, .07, 0)).toBe(0)
  expect(cue(.32, .12, .49, .61, 0)).toBe(0)
  expect(cue(.30, .069, .65, .70, 0)).toBe(0)
  expect(cue(.51, .029, .66, .86, 0)).toBe(0)
  expect(cue(.03, .027, .71, .84, 0)).toBe(1)
  expect(cue(.02, .025, .80, .80, 0)).toBe(0)
})

test('ordinary kicks, a loud build, a stale lull or a missing kick cannot launch the orca', () => {
  const cue = riptideCue()
  expect(cue(.1, 0, 1, 1, 0)).toBe(0)
  expect(cue(.1, .5, .8, .7, 0)).toBe(0)
  expect(cue(.5, .05, 1, 1, 0)).toBe(0)
  cue(.1, .2, .3, .1, 0)
  expect(cue(.1, .02, 1, .1, 0)).toBe(0)
  expect(cue(3, 0, 1, 1, 0)).toBe(0)
})

test('an explicit drop wins and a second cue cannot restart an airborne orca', () => {
  const cue = riptideCue(), advance = flight()
  const step = (launch: number) => advance(.1, 0, 0, launch, 0, 0).age
  expect(step(cue(.1, 0, 0, 0, 1))).toBe(0)
  step(cue(.1, .2, .3, .1, 0))
  expect(step(cue(.1, .02, .9, .8, 0))).toBeCloseTo(.58)
})

test('O7 an explicit D outranks a local return, then clears the build through landing', () => {
  const cue = riptideCue()
  cue(.1, .2, .2, .1, 0)
  expect(cue(.1, 0, 1, 1, .4, true)).toBe(.4)
  cue(.1, .2, .2, .1, 0, true)
  expect(cue(.1, 0, 1, 1, 0)).toBe(0)
  cue(.1, .2, .2, .1, 0)
  expect(cue(.1, 0, 1, 1, 0)).toBe(1)
})
