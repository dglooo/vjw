// The host life of one camera lane, pure (plan_camera_tracking S1.1, CP1 contract, design _response_e): camera.ts's
// retire / fail / hostLife / onMsg (fc0d389 :240-327) with their state passed in as `l`, so the mask lane and the
// points lane share one copy and node tests drive it (lane.test.ts, T-LANE1–6). No GL, no DOM, no worker import:
// `spawn`, the data path and the clock are injected. camera.ts keeps GL, resetMask(), onMask and the camMask counters.
import { retryAt, stalled, STUCK_MS, type HostClock } from './host'
import type { FromWorker } from './segment.worker'

export interface Host extends HostClock {
  w: Pick<Worker, 'postMessage' | 'terminate'>
  ready: boolean // its 'ready' reply: frames go to it from then on
  inFlight: number // the frame id in flight, 0 = idle
}

export interface Lane {
  slot: Host | null // serving
  next: Host | null // RECYCLE's incoming (D2 make-before-break): inits beside the slot, swaps in at its first data
  leaving: Set<Host> // retired with a frame in flight: terminated on its reply, or by the watchdog (K-6). One per lane
  failAt: number | null // the serving host's last failure, until good data: STUCK_MS later → onStop()
  nextSpawnAt: number // life() spawns no host before this (K-1 rule 2)
  lastRetryAt: number | null // the last granted respawn: retryAt's window (N-3); only fail() writes it
  wanted(): boolean // mask: count() > 0 && cam.live
  recycleMs(): number // the serving host's age at which a make-before-break swap starts (mask: camHost.recycleMs)
  spawn(now: number, incoming: boolean): Host // a new worker, its init posted; incoming: RECYCLE's (l.next), else the slot (S1.2 seam)
  onSwap(now: number): void // D2's swap is done, l.slot = the incoming (S1.2 seam; mask: camMask.recycleCount + the log)
  onData(h: Host, m: FromWorker): void // a reply that is not ready / error (mask: onMask)
  onStop(): void // no data any more (mask: resetMask())
  onFail(why: string): void // the serving host failed (mask: cam.error)
}

/** No slot, no next, nothing leaving: the lane holds no worker. */
export const idle = (l: Lane) => !l.slot && !l.next && !l.leaving.size

/** A host stop (K-6): it gets no new frame; an idle one is terminated at once, a busy one on its reply. */
export function retire(l: Lane, h: Host) {
  if (h.inFlight) l.leaving.add(h)
  else h.w.terminate()
}

/** The one failure path (K-1): an error reply, the worker's onerror, the watchdog. The host is terminated at once and
 *  the image takes the raw path (no host ready); the respawn waits for retryAt (N-3). Never throws (D7). */
export function fail(l: Lane, h: Host, why: string, now: number) {
  h.w.terminate()
  h.inFlight = 0
  h.sentAt = null
  if (h === l.slot) {
    l.slot = null
    l.onFail(why)
    l.failAt = now
  } else l.next = null // RECYCLE's incoming: the old host keeps serving
  l.nextSpawnAt = l.lastRetryAt = retryAt(now, l.lastRetryAt)
  console.warn(`cam: host failed (${why}) — terminated; the next spawn in ${Math.round(l.nextSpawnAt - now)} ms`)
}

/** The host's life (K-1, K-3, K-6, K-11): one is wanted while l.wanted(); the watchdog fails a stalled one (host.ts). */
export function life(l: Lane, now: number) {
  for (const h of l.leaving)
    if (stalled(h, now)) {
      h.w.terminate()
      l.leaving.delete(h)
    }
  if (l.slot && stalled(l.slot, now)) fail(l, l.slot, 'stalled', now)
  if (l.next && stalled(l.next, now)) fail(l, l.next, 'stalled', now)
  if (l.failAt !== null && now - l.failAt > STUCK_MS) {
    l.failAt = null // no good data within STUCK_MS of the failure: no frozen ghost stays on screen (K-1 rule 4)
    l.onStop()
  }
  if (l.wanted()) {
    if (l.next?.masked) {
      // D2 make-before-break: the incoming's first data is back; the old host retires (on its in-flight reply)
      if (l.slot) retire(l, l.slot)
      l.slot = l.next
      l.next = null
      l.onSwap(now)
    }
    if (!l.slot) {
      if (now >= l.nextSpawnAt) l.slot = l.spawn(now, false)
    } else if (!l.next && now - l.slot.born > l.recycleMs() && now >= l.nextSpawnAt) l.next = l.spawn(now, true)
  } else if (l.slot || l.next) {
    if (l.next) retire(l, l.next)
    if (l.slot) retire(l, l.slot)
    l.slot = l.next = null
    l.onStop() // the lane stops (not a RECYCLE swap): mask: person layers empty, presence 0 (K-4)
  }
}

/** A worker's reply. `now` is the caller's clock (camera.ts: performance.now()). */
export function accept(l: Lane, h: Host, m: FromWorker, now: number) {
  if (l.leaving.delete(h)) return h.w.terminate() // retired: terminated on its reply (K-6)
  if (h !== l.slot && h !== l.next) return // a stopped host's straggler
  if (m.type === 'ready') h.ready = true
  else if (m.type === 'error') fail(l, h, m.msg.split('\n')[0], now) // the stack's first line
  else l.onData(h, m)
}
