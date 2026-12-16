// plan_camera_overlay S2.1 (§R3 layer 2, _response_f): the AI's still copies the stage only inside an animation frame
// in which the camera overlay is not drawn, and shot()'s 3 s race (in3s) ends the wait. Matrix T-OV5c, on the helper
// still() copies through (camera/overlay.ts whenOverlayOff), with a stubbed camOverlayDrawn and a fake rAF.
import { afterEach, expect, test, vi } from 'vitest'
import { whenOverlayOff } from '../camera/overlay'

vi.mock('../gl/engine', () => ({ VS: '', program: () => null })) // overlay.ts links its pass at import; the engine takes the page's canvas + WebGL

afterEach(() => vi.useRealTimers())

/** still() as Shader.tsx builds it, raced over 3 s as in3s does, on a fake rAF every 16 ms: in frame n (1, 2, …) the
 *  stubbed camOverlayDrawn() reads `drawn(n)`. The answer, and the frame of each copy (0 = outside a frame's callbacks,
 *  where the stage reads blank: no `await` may come before the copy). */
async function still(drawn: (n: number) => boolean) {
  vi.useFakeTimers()
  let n = 0, inFrame = false, queue: (() => void)[] = []
  setInterval(() => {
    const due = queue
    queue = []
    n++
    inFrame = true
    due.forEach((cb) => cb())
    inFrame = false
  }, 16)
  const copies: number[] = []
  const png = new Promise<string>((done) => whenOverlayOff(() => drawn(n), (cb) => queue.push(cb), () => (copies.push(inFrame ? n : 0), done('png'))))
  const answer = Promise.race([png, new Promise<null>((ok) => setTimeout(() => ok(null), 3000))])
  await vi.advanceTimersByTimeAsync(3000)
  return { answer: await answer, copies }
}

test('T-OV5c: the overlay drawn in every frame for 3 s: 0 copies, the race answers no still (null)', async () => {
  expect(await still(() => true)).toEqual({ answer: null, copies: [] })
})

test('T-OV5c: the overlay drawn in frames 1 and 2, then not: 1 copy, inside frame 3', async () => {
  expect(await still((n) => n <= 2)).toEqual({ answer: 'png', copies: [3] })
})
