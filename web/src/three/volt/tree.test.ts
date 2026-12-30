import { expect, test } from 'vitest'
import type { P3 } from './letters'
import { bolts, BRANCH, CHANNEL, far, room, SLOTS, STRIDE } from './tree'

type Piece = { a: P3; b: P3; power: number; kind: number; along: number }
const pieces = (d: Float32Array, [from, count]: readonly number[]): Piece[] => Array.from({ length: count }, (_, i) => [...d.subarray((from + i) * STRIDE, (from + i + 1) * STRIDE)])
  .flatMap(q => q[3] ? [{ a: [q[0], q[1], q[2]] as const, b: [q[4], q[5], q[6]] as const, power: q[3], kind: q[9], along: q[10] }] : [])
const way = ({ a, b }: Piece) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]].map(x => x / far(a, b)), dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0)
const ROUTE: P3[] = [[-1.8, 1, 0], [.4, .3, .2], [1.2, -.2, .3]]

test('a strike starts and ends on its contacts, and the same seed gives the same strike', () => {
  const t = bolts(), { wrote, spine } = t.strike(0, 7, ROUTE, .02, 1), once = t.data.slice()
  expect([far(spine[0], ROUTE[0]), far(spine.at(-1)!, ROUTE[2])].every(x => x < 1e-6)).toBe(true)
  expect(pieces(t.data, wrote).some(p => far(p.b, ROUTE[1]) < 1e-6)).toBe(true)
  t.strike(0, 8, ROUTE, .02, 1)
  t.strike(0, 7, ROUTE, .02, 1)
  expect(t.data.subarray(0, wrote[1] * STRIDE)).toEqual(once.subarray(0, wrote[1] * STRIDE))
  expect(t.data.every(Number.isFinite)).toBe(true)
})

test('its channel is crooked like lightning: straight pieces, small turns at once left and right, a hard one now and then', () => {
  const t = bolts(0), turns: number[] = [], runs: number[] = []
  for (let seed = 1; seed < 40; seed++) {
    const line = pieces(t.data, t.strike(0, seed, [ROUTE[0], ROUTE[1]], .022, 1).wrote).filter(p => p.kind === CHANNEL).map(way)
    const signed = line.slice(1).map((d, i) => Math.atan2(line[i][0] * d[1] - line[i][1] * d[0], dot(line[i], d)) * 180 / Math.PI)
    turns.push(...signed.map(Math.abs))
    runs.push(signed.slice(1).filter((x, i) => x * signed[i] > 0).length / signed.length)
  }
  const mean = turns.reduce((a, b) => a + b) / turns.length, hard = turns.filter(x => x > 60).length / turns.length
  expect(mean).toBeGreaterThan(14)
  expect(mean).toBeLessThan(25)
  expect(hard).toBeGreaterThan(.002)
  expect(hard).toBeLessThan(.05)
  expect(runs.reduce((a, b) => a + b) / runs.length).toBeLessThan(.5) // a snake would turn the same way piece after piece
})

test('its branches go on ahead, are much thinner than the channel, and leave long stretches of it bare', () => {
  const t = bolts(0), ahead: number[] = []
  for (let seed = 1; seed < 40; seed++) {
    const all = pieces(t.data, t.strike(0, seed, [ROUTE[0], ROUTE[1]], .022, 1).wrote), channel = all.filter(p => p.kind === CHANNEL)
    const roots = all.flatMap((p, i) => p.kind === BRANCH && all[i - 1].kind !== BRANCH || p.kind === BRANCH && p.along < all[i - 1].along ? channel.filter(c => far(c.b, p.a) < 1e-6).map(c => ({ p, c })) : [])
    expect(roots.length).toBeGreaterThan(4)
    expect(roots.length).toBeLessThan(channel.length / 3)
    for (const { p } of roots) expect(p.power).toBeLessThan(.5)
    ahead.push(...roots.map(({ p }) => dot(way(p), [2.2, -.7, 0].map(x => x / Math.hypot(2.2, .7)))))
  }
  expect(ahead.filter(x => x > 0).length / ahead.length).toBeGreaterThan(.8) // of their first pieces, which are crooked too
})

test('the next stroke takes most of the way again, and every branch anew', () => {
  const t = bolts(), key = (p: Piece) => p.b.map(x => x.toFixed(5)).join(), first = pieces(t.data, t.strike(1, 3, ROUTE, .02, 1).wrote), next = pieces(t.data, t.again(1, 4, ROUTE, 1).wrote)
  const kept = (kind: number) => { const was = new Set(first.filter(p => p.kind === kind).map(key)), now = next.filter(p => p.kind === kind); return now.filter(p => was.has(key(p))).length / now.length }
  expect(kept(CHANNEL)).toBeGreaterThan(.45)
  expect(kept(CHANNEL)).toBeLessThan(.9)
  expect(kept(BRANCH)).toBeLessThan(.02)
})

test('the next stroke goes along with what the channel stands on', () => {
  const t = bolts(), to: P3[] = [[-1.8, 1, 0], [.5, .2, .2], [1.3, -.3, .3]]
  t.strike(2, 3, ROUTE, .02, 1)
  const { wrote, spine } = t.again(2, 4, to, 1)
  expect([far(spine[0], to[0]), far(spine.at(-1)!, to[2])].every(x => x < 1e-6)).toBe(true)
  expect(pieces(t.data, wrote).some(p => far(p.b, to[1]) < 1e-6)).toBe(true)
})

test('a slot keeps to its own pieces, and what is left of an older arc has no power', () => {
  const t = bolts()
  t.arc(3, 1, [0, 0, 0], [1.4, 0, 0], .5, .02)
  const [start, wrote] = t.arc(3, 2, [0, 0, 0], [.05, 0, 0], .5), [from, size] = room(3)
  expect(start).toBe(from)
  expect(wrote).toBeLessThanOrEqual(size)
  expect(pieces(t.data, [from, size]).length).toBeLessThan(wrote)
  for (let s = 0; s < SLOTS; s++) if (s !== 3) expect(pieces(t.data, room(s))).toEqual([])
})
