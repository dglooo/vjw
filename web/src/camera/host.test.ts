// plan_camera S1.2b (matrix U2): the host watchdog and the respawn window, with an injected `now` (K-1, K-6, N-3).
import { expect, test } from 'vitest'
import { INIT_MS, RETRY_MS, retryAt, route, shows, stalled, STUCK_MS } from './host'

test('shows: ALIGN on, a frame shows as it goes to the idle host and the busy host drops it; off, every frame shows', () => {
  expect(shows(true, false)).toBe(true) // the image never waits for its mask (the Osmo lag, 2026-12-13): one mask ahead at most
  expect(shows(true, true)).toBe(false) // it would run two masks ahead
  expect(shows(false, false)).toBe(true)
  expect(shows(false, true)).toBe(true)
})

// plan_camera_tracking S3.2 (design _response_e, skeptic C2 regression 1): the frame rule for the mask host and the points host.
test('T-LANE7 route(): a busy points host never changes show; no ready mask host: every frame shows; no points clone of a frame not shown', () => {
  const init = { ready: false, inFlight: 0 }, idle = { ready: true, inFlight: 0 }, busy = { ready: true, inFlight: 7 }
  const hosts = [null, init, { ready: false, inFlight: 7 }, idle, busy]
  for (const align of [true, false])
    for (const m of hosts)
      for (const p of hosts) {
        const got = route(m, p, align)
        expect(got.show).toBe(route(m, null, align).show) // the points host is never read for show (regression 1)
        if (!m?.ready) expect(got.show).toBe(true) // no ready mask host: the image runs at video rate
        if (!got.show) expect(got.points).toBe(false) // a points result always belongs to a shown frame
      }
  const r = (mask: boolean, points: boolean, show: boolean) => ({ mask, points, show }) // a clone to each host; the frame uploads
  expect(route(busy, idle, true)).toEqual(r(false, false, false)) // ALIGN: the busy mask host drops the frame, the points host too
  expect(route(busy, idle, false)).toEqual(r(false, true, true)) // ALIGN off: every frame shows
  expect(route(idle, busy, true)).toEqual(r(true, false, true)) // regression 1: the busy points host
  expect(route(idle, idle, true)).toEqual(r(true, true, true))
  expect(route(idle, init, true)).toEqual(r(true, false, true)) // the points host still initialising
  expect(route(init, idle, true)).toEqual(r(false, true, true)) // the mask host still initialising
  expect(route(null, idle, true)).toEqual(r(false, true, true)) // no mask host (no person layer): points at video rate
  expect(route(null, null, true)).toEqual(r(false, false, true))
})

test('U2: stalled after the first mask = the oldest unanswered request older than STUCK_MS (strict)', () => {
  expect(STUCK_MS).toBe(1000)
  const h = { born: 0, masked: true, sentAt: 5000 }
  expect(stalled(h, 5999)).toBe(false)
  expect(stalled(h, 6000)).toBe(false) // strict >
  expect(stalled(h, 6001)).toBe(true)
  expect(stalled({ ...h, sentAt: null }, 60_000)).toBe(false) // idle: nothing unanswered
})

test('U2: before the first mask the limit is INIT_MS from the spawn (strict)', () => {
  expect(INIT_MS).toBe(10_000)
  const h = { born: 2000, masked: false, sentAt: 2500 }
  expect(stalled(h, 4000)).toBe(false) // 1500 ms in flight: the init limit, not STUCK_MS
  expect(stalled(h, 12_000)).toBe(false)
  expect(stalled(h, 12_001)).toBe(true)
})

test('U2: retryAt: the first respawn at once; then lastRetryAt + RETRY_MS exactly; after the window, now', () => {
  expect(RETRY_MS).toBe(5000)
  expect(retryAt(7000, null)).toBe(7000) // a first failure, any host age
  expect(retryAt(9000, 7000)).toBe(12_000) // inside the window: from the last granted respawn (N-3)
  expect(retryAt(12_000, 7000)).toBe(12_000)
  expect(retryAt(30_000, 7000)).toBe(30_000) // after the window
})
