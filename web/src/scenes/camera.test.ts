// plan_camera S1.3 (matrix U7): native/camera imports in node; its defaults; no flash input, no audio binding (D4).
// P-FS1 (plan_camera_overlay S1.3): the FS text native/camera and native/frame hand to fullscreenProgram, snapshotted on
// the untouched natives: the chunks they share with the overlay's shader keep every byte.
import { expect, test, vi } from 'vitest'
import { defaults } from '../doc'

const fs = vi.hoisted(() => [] as string[])
vi.mock('../gl/engine', () => ({ fullscreenProgram: (s: string) => (fs.push(s), () => {}) })) // takes the page's canvas + WebGL at import, as in the scene tests

test('U7: native/camera imports in node; cut none, limit 1, gain 1; no flash input, no binding', async () => {
  const { camera } = await import('./camera')
  expect(defaults(camera)).toEqual({ cut: 0, limit: 1, gain: 1 })
  expect(camera.inputs.find((x) => x.name === 'cut')?.labels).toEqual(['none', 'person', 'background'])
  expect(camera.flash).toBeUndefined()
  expect(camera.bind).toBeUndefined()
})

test('P-FS1: the FS text of native/camera and native/frame, byte for byte', async () => {
  const [{ camera, CAMERA_DIM_EDGE }, { frame, FRAME_REACH, FRAME_LINE }] = await Promise.all([import('./camera'), import('./frame')])
  fs.length = 0
  camera.create(null as never, [1, 1]) // a tile: no camera user (K-11)
  frame.create(null as never)
  expect(fs).toMatchSnapshot()
  expect(fs[0]).toContain(CAMERA_DIM_EDGE) // each native runs the very chunks the overlay joins
  expect(fs[1]).toContain(`${FRAME_REACH}\nvoid main() {\n${FRAME_LINE}`)
})
