import { expect, test } from 'vitest'
import type { ManualDrop } from '../../frame'
import { pelagiaMotion } from '../../scenes/pelagiaMotion'
import { TIERS } from './blocks'
import { score } from './score'

const BPM = 120, quiet = { kick: 0, snare: 0, hats: 0, build: 0, bass: .7 }

function film(hz = 60) {
  const drive = pelagiaMotion(), direct = score()
  let i = -1, owned = false
  const frame = (hit: Partial<typeof quiet> = {}, action?: ManualDrop['action']) => {
    const now = ++i / hz, beat = now * BPM / 60, v = { ...quiet, ...hit }
    const hand: ManualDrop = { action, owned, reversible: false, active: false }
    const p = drive(now, BPM, { now, dt: 1 / hz, kick: v.kick, bass: v.bass, energy: .7, silent: false, manualDrop: hand },
      { drop: +(action === 'start'), rate: 1, hold: 6, reveal: 0, kick: v.kick, bass: v.bass, sub: v.bass, subBody: v.bass, hats: v.hats })
    const t = direct(now, { bpm: BPM, beat, bar: beat / 4, confidence: 1 }, p, { ...v, pace: 1, force: 1, orbit: 1 }, hand)
    owned = hand.active
    // tiers in front of the lens, near to far: tip radius, turn, how far the shutters stand apart, how far they are shut
    const ahead = Array.from({ length: TIERS }, (_, n) => ({ id: t.first + t.sign * n, tier: Array.from(t.tiers.subarray(4 * n, 4 * n + 4)) })).filter(x => (x.id - t.way) * t.sign > .5).map(x => ({ id: x.id, tip: x.tier[0], turn: x.tier[1], apart: x.tier[2], shut: x.tier[3] }))
    return { ...t, now, active: hand.active, ahead }
  }
  /** Seconds of a plain beat: the kick on 1 and 3, the snare on 2 and 4. */
  const play = (seconds: number, more: Partial<typeof quiet> = {}) => Array.from({ length: Math.round(seconds * hz) }, () => {
    const beat = Math.round((i + 1) / hz * BPM / 60 * 1e6) / 1e6 % 2
    return frame({ kick: +(beat < .1), snare: +(beat >= 1 && beat < 1.1), ...more })
  })
  return { frame, play }
}

test('a kick unlocks single tiers, they lock again, and the lens never stops rising', () => {
  const takes = film().play(6)
  expect(takes.some(t => t.ahead.filter(x => x.apart > .1).length === 1)).toBe(true)
  for (const t of takes) expect(t.ahead.filter(x => x.apart > .02).length).toBeLessThan(3)
  expect(takes.some(t => t.now > 1 && t.ahead.every(x => x.apart < .01))).toBe(true)
  takes.slice(1).forEach((t, i) => expect(t.way).toBeGreaterThan(takes[i].way))
})

test('a build shuts the tiers from the far end to the lens, and D throws them open from the lens to the far end', () => {
  const { frame, play } = film()
  play(3)
  const build = play(6, { build: 1 }), half = build.find(t => t.ahead[4].shut > .5)!
  expect(build.at(-1)!.setup).toBe('last')
  expect(half.ahead[4].shut).toBeGreaterThan(half.ahead[1].shut)
  for (const x of build.at(-1)!.ahead) expect(x.shut).toBeGreaterThan(.95)
  frame({ build: 1 }, 'start')
  const open = play(.5), first = open[0]
  expect(first).toMatchObject({ burst: true, cut: true, active: true, setup: 'launch' })
  const early = open.find(t => t.ahead[0].shut < .5)!
  expect(early.ahead[6].shut).toBeGreaterThan(early.ahead[0].shut)
  const soon = open[Math.round(.3 * 60)] // the whole vault has changed after 0.3 s
  for (const x of soon.ahead.slice(0, 5)) expect([x.shut < .15, x.tip > 1.3, x.apart > .3]).toEqual([true, true, true])
  expect(soon.way - first.way).toBeGreaterThan(2)
})

test('the hold cuts between five shots and folds on the beat; the release brings the vault back', () => {
  const { frame, play } = film()
  play(3)
  frame({}, 'start')
  const hold = play(24)
  expect(new Set(hold.map(t => t.setup)).size).toBeGreaterThanOrEqual(6)
  expect(hold.at(-1)!.active).toBe(true)
  const tips = hold.filter(t => t.now > 5).map(t => t.ahead[1].tip)
  expect(Math.min(...tips)).toBeLessThan(.8)
  expect(Math.max(...tips)).toBeGreaterThan(1.25)
  frame({}, 'release')
  const back = play(8)
  expect(back[0]).toMatchObject({ setup: 'home', active: false })
  const rest = back.at(-1)!
  expect(rest.setup).not.toBe('home')
  for (const x of rest.ahead) {
    expect(Math.abs(x.tip - 1)).toBeLessThan(.08)
    expect(Math.abs(x.turn - Math.round(x.turn / (Math.PI / 4)) * Math.PI / 4)).toBeLessThan(.16) // the stars lie one behind the other again
  }
})

test('30 and 60 frames a second rise equally far', () => {
  const [a, b] = [30, 60].map(hz => {
    const { frame, play } = film(hz)
    play(3)
    frame({}, 'start')
    return play(4).at(-1)!.way
  })
  expect(Math.abs(a - b)).toBeLessThan(.6)
})
