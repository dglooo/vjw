// plan_camera_tracking S1.1 (design _response_e, skeptic C2): the pure lane's rules T-LANE1–6 = the mask lane's life as
// camera.ts runs it today. A fake clock (`now` literals) and fake hosts whose `w` is two spies. The fake onData is
// camera.ts's onMask bookkeeping (:334-342): a reply to the frame in flight marks the host masked; only the serving
// host's data is kept (`kept`), and it clears failAt (a good reply, K-1). T-LANE8–9 (S3.2, skeptic C2): two Lane records,
// the points lane beside the mask lane, one clock (camera.ts's tick() runs both).
import { expect, test, vi } from 'vitest'
import { INIT_MS, RETRY_MS, STUCK_MS } from './host'
import { accept, fail, idle, life, retire, type Host, type Lane } from './lane'
import type { FromWorker } from './segment.worker'

vi.spyOn(console, 'warn').mockImplementation(() => {}) // fail() logs each failure

const MS = 100 // the fake lane's recycleMs
const host = (born: number, inFlight = 0): Host =>
  ({ w: { postMessage: vi.fn(), terminate: vi.fn() }, ready: false, masked: false, born, sentAt: null, inFlight })
/** camera.ts's send(): the frame `id` goes to h at `now`. */
function send(h: Host, id: number, now: number) {
  h.inFlight = id
  h.sentAt = now
}
const ready: FromWorker = { type: 'ready', info: 'fake' }
const data = (id: number): FromWorker =>
  ({ type: 'mask', id, w: 1, h: 1, data: new Uint8Array(1), ms: 1, stats: { area: 0, cx: 0, cy: 0, box: [0, 0, 0, 0] } })

function lane(want = true) {
  const l: Lane & { want: boolean; kept: number[] } = {
    slot: null, next: null, leaving: new Set(), failAt: null, nextSpawnAt: -Infinity, lastRetryAt: null,
    want, kept: [],
    wanted: () => l.want,
    recycleMs: () => MS,
    spawn: vi.fn((now: number) => host(now)),
    onSwap: vi.fn(),
    onData: vi.fn((h: Host, m: FromWorker) => {
      if (m.type !== 'mask' || m.id !== h.inFlight) return
      h.inFlight = 0
      h.sentAt = null
      h.masked = true
      if (h !== l.slot) return // RECYCLE's incoming: life() swaps it in; this first data is dropped
      l.failAt = null
      l.kept.push(m.id)
    }),
    onStop: vi.fn(),
    onFail: vi.fn(),
  }
  return l
}

test('T-LANE1 K-1: fail() terminates at once and clears inFlight; a failed incoming host leaves the serving host alone', () => {
  const l = lane()
  life(l, 0)
  const a = l.slot!
  send(a, 1, 50)
  accept(l, a, { type: 'error', msg: 'boom\n    at stack' }, 100) // an error reply: its first line
  expect(a.w.terminate).toHaveBeenCalledTimes(1)
  expect([a.inFlight, a.sentAt, l.slot, l.failAt]).toEqual([0, null, null, 100])
  expect(l.onFail).toHaveBeenCalledWith('boom')

  const m = lane()
  life(m, 0)
  const s = m.slot!
  life(m, MS + 1) // s is older than recycleMs: the incoming inits beside it
  const n = m.next!
  send(n, 2, MS + 2)
  fail(m, n, 'bad', MS + 3)
  expect(n.w.terminate).toHaveBeenCalledTimes(1)
  expect([n.inFlight, n.sentAt, m.next, m.slot, m.failAt]).toEqual([0, null, null, s, null])
  expect(s.w.terminate).not.toHaveBeenCalled()
  expect(m.onFail).not.toHaveBeenCalled()
})

test('T-LANE2 N-3: no spawn before nextSpawnAt; a respawn at once after the first failure, then at most one per RETRY_MS', () => {
  const l = lane()
  life(l, 0)
  expect(l.spawn).toHaveBeenCalledTimes(1)
  fail(l, l.slot!, 'a', 1000)
  life(l, 1000) // the first failure: at once
  expect(l.spawn).toHaveBeenCalledTimes(2)
  fail(l, l.slot!, 'b', 2000) // inside the window: lastRetryAt + RETRY_MS
  life(l, 1000 + RETRY_MS - 1)
  expect(l.spawn).toHaveBeenCalledTimes(2)
  expect(l.slot).toBeNull()
  life(l, 1000 + RETRY_MS)
  expect(l.spawn).toHaveBeenCalledTimes(3)

  // the incoming host's respawn waits for the same window
  const t = 1000 + RETRY_MS + MS + 1
  life(l, t) // the slot is older than recycleMs: an incoming
  expect(l.spawn).toHaveBeenCalledTimes(4)
  fail(l, l.next!, 'c', t)
  life(l, 1000 + 2 * RETRY_MS - 1)
  expect(l.spawn).toHaveBeenCalledTimes(4)
  life(l, 1000 + 2 * RETRY_MS)
  expect(l.spawn).toHaveBeenCalledTimes(5)
  expect(l.next).not.toBeNull()
})

test('T-LANE3 K-1 rule 4: STUCK_MS after a failure with no good reply, onStop() runs once', () => {
  const l = lane()
  life(l, 0)
  fail(l, l.slot!, 'a', 1000)
  life(l, 1000) // the respawn: no reply yet
  life(l, 1000 + STUCK_MS) // strict >
  expect(l.onStop).not.toHaveBeenCalled()
  life(l, 1000 + STUCK_MS + 1)
  expect(l.onStop).toHaveBeenCalledTimes(1)
  expect(l.failAt).toBeNull()
  life(l, 5000)
  expect(l.onStop).toHaveBeenCalledTimes(1)

  const m = lane() // a good reply in time: no stop
  life(m, 0)
  fail(m, m.slot!, 'a', 1000)
  life(m, 1000)
  const b = m.slot!
  accept(m, b, ready, 1100)
  send(b, 1, 1200)
  accept(m, b, data(1), 1300)
  life(m, 1000 + STUCK_MS + 1)
  expect(m.onStop).not.toHaveBeenCalled()
  expect(m.kept).toEqual([1])
})

test('T-LANE4 K-6: an idle host is terminated at once; a busy one on its reply or by the watchdog; a straggler is dropped', () => {
  const l = lane(false)
  const a = host(0)
  retire(l, a)
  expect(a.w.terminate).toHaveBeenCalledTimes(1)
  expect(l.leaving.size).toBe(0)

  const b = host(0, 1)
  retire(l, b)
  expect(b.w.terminate).not.toHaveBeenCalled()
  expect(l.leaving.has(b)).toBe(true)
  accept(l, b, data(1), 150) // its reply
  expect(b.w.terminate).toHaveBeenCalledTimes(1)
  expect(l.leaving.size).toBe(0)

  const c = host(0)
  c.masked = true
  send(c, 2, 200)
  retire(l, c)
  life(l, 200 + STUCK_MS) // strict >
  expect(c.w.terminate).not.toHaveBeenCalled()
  life(l, 200 + STUCK_MS + 1) // the watchdog
  expect(c.w.terminate).toHaveBeenCalledTimes(1)
  expect(l.leaving.size).toBe(0)

  accept(l, c, data(2), 2000) // stragglers: neither slot, next nor leaving
  accept(l, c, { type: 'error', msg: 'late' }, 2000)
  expect(c.w.terminate).toHaveBeenCalledTimes(1)
  expect(l.onData).not.toHaveBeenCalled()
  expect(l.onFail).not.toHaveBeenCalled()
  expect(l.nextSpawnAt).toBe(-Infinity)
})

test('T-LANE5 K-3, K-11: wanted spawns one host; not wanted retires both hosts and calls onStop()', () => {
  const l = lane()
  life(l, 0)
  life(l, 1)
  life(l, 2)
  expect(l.spawn).toHaveBeenCalledTimes(1)
  const a = l.slot!
  life(l, MS + 1)
  const b = l.next!
  send(b, 1, MS + 2) // the incoming is busy, the slot idle
  l.want = false
  life(l, MS + 3)
  expect(a.w.terminate).toHaveBeenCalledTimes(1) // idle: at once
  expect(b.w.terminate).not.toHaveBeenCalled() // busy: on its reply
  expect([l.slot, l.next, l.leaving.has(b)]).toEqual([null, null, true])
  expect(l.onStop).toHaveBeenCalledTimes(1)
  life(l, MS + 4)
  expect(l.onStop).toHaveBeenCalledTimes(1)
  expect(idle(l)).toBe(false)
  accept(l, b, data(1), MS + 5)
  expect(b.w.terminate).toHaveBeenCalledTimes(1)
  expect(idle(l)).toBe(true)
  expect(l.spawn).toHaveBeenCalledTimes(2)
})

test('T-LANE6 D2: the incoming host swaps in at its first reply; its first data is dropped; a stalled incoming fails alone', () => {
  const l = lane()
  life(l, 0)
  const a = l.slot!
  accept(l, a, ready, 10)
  send(a, 1, 20)
  accept(l, a, data(1), 30)
  life(l, MS + 1)
  const b = l.next!
  expect(vi.mocked(l.spawn).mock.calls).toEqual([[0, false], [MS + 1, true]]) // S1.2 seam: camMask.model vs the recycle log
  accept(l, b, ready, MS + 2)
  life(l, MS + 3)
  expect(l.slot).toBe(a) // ready is not a reply to a frame: no swap yet
  send(a, 2, MS + 4)
  send(b, 3, MS + 4)
  accept(l, b, data(3), MS + 5) // the incoming's first data
  expect(l.kept).toEqual([1]) // dropped: a still serves
  life(l, MS + 6) // the swap
  expect([l.slot, l.next, l.leaving.has(a)]).toEqual([b, null, true]) // a was busy: it retires on its reply
  expect(vi.mocked(l.onSwap).mock.calls).toEqual([[MS + 6]]) // S1.2 seam: once, at the swap (camMask.recycleCount)
  accept(l, a, data(2), MS + 7)
  expect(a.w.terminate).toHaveBeenCalledTimes(1)
  send(b, 4, MS + 8)
  accept(l, b, data(4), MS + 9)
  expect(l.kept).toEqual([1, 4])

  life(l, 2 * MS + 10) // b is older than recycleMs: a new incoming c
  const c = l.next!
  life(l, c.born + INIT_MS) // strict >
  expect(l.next).toBe(c)
  life(l, c.born + INIT_MS + 1) // c never replied: stalled
  expect(c.w.terminate).toHaveBeenCalledTimes(1)
  expect(l.next).not.toBe(c) // (the first failure: its replacement starts at once)
  expect([l.slot, l.failAt]).toEqual([b, null])
  expect(b.w.terminate).not.toHaveBeenCalled()
  expect(l.onFail).not.toHaveBeenCalled()
})

test('T-LANE8 regression 2: not wanted, the lane retires; idle() is false while a busy host is leaving and true after its reply', () => {
  const m = lane(false) // the mask lane: no host
  const p = lane()
  life(m, 0)
  life(p, 0)
  const a = p.slot!
  accept(p, a, ready, 10)
  send(a, 1, 20)
  p.want = false // the camera stops
  life(m, 30)
  expect([idle(m), idle(p)]).toEqual([true, false]) // a tick() that reads idle(mask) only stops here and never retires a
  life(p, 30)
  expect([p.slot, p.next, p.leaving.has(a)]).toEqual([null, null, true])
  expect(a.w.terminate).not.toHaveBeenCalled() // busy: on its reply
  expect(p.onStop).toHaveBeenCalledTimes(1)
  expect([idle(m), idle(p)]).toEqual([true, false])
  accept(p, a, { type: 'points', id: 1, ms: 1 }, 40) // its reply
  expect(a.w.terminate).toHaveBeenCalledTimes(1)
  expect(p.onData).not.toHaveBeenCalled()
  expect([idle(m), idle(p)]).toEqual([true, true])
})

test('T-LANE9 two lanes: a points failure calls the points onFail only; the mask lane slot, failAt and retry window stay', () => {
  const m = lane(false) // the person layer comes after the points
  const p = lane()
  m.recycleMs = p.recycleMs = () => Infinity // no RECYCLE swap here
  const tick = (now: number) => {
    life(m, now)
    life(p, now)
  }
  const why = 'points context lost: hands'
  tick(0)
  accept(p, p.slot!, { type: 'error', msg: why }, 10) // the first points failure: its respawn at once
  tick(10)
  accept(p, p.slot!, { type: 'error', msg: why }, 20) // the second: the next points spawn waits for 10 + RETRY_MS
  m.want = true
  tick(20)
  expect(m.spawn).toHaveBeenCalledWith(20, false) // the mask lane spawns at once: the points window is not its own
  const a = m.slot!
  accept(m, a, ready, 30)
  send(a, 1, 40)
  accept(m, a, data(1), 50) // the mask lane serves
  tick(10 + RETRY_MS) // no good points reply for STUCK_MS: the points onStop (K-1 rule 4); the points respawn
  tick(10 + RETRY_MS + INIT_MS + 1) // it never replied: the watchdog
  expect(vi.mocked(p.onFail).mock.calls).toEqual([[why], [why], ['stalled']])
  expect(p.onStop).toHaveBeenCalledTimes(1)
  expect(m.onFail).not.toHaveBeenCalled()
  expect(m.onStop).not.toHaveBeenCalled()
  expect(m.slot).toBe(a)
  expect([m.failAt, m.nextSpawnAt, m.lastRetryAt]).toEqual([null, -Infinity, null])
  const t = 10 + RETRY_MS + INIT_MS + 2
  fail(m, a, 'mask', t) // the mask lane's first failure: its respawn at once (its own window)
  tick(t)
  expect(m.spawn).toHaveBeenCalledTimes(2)
  expect(m.onFail).toHaveBeenCalledWith('mask')
})
