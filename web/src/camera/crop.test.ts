import { expect, test } from 'vitest'
import { geomOf, grabInit, type Geom, type Rect } from './crop'

// D1 (plan_multicam_cp1 S1.1). A decoder pads 1080 rows to 1088 and Chrome shows the track at 1280 × 720: three sizes, so a
// grabInit that reads the wrong one fails here.
const SCALED: Geom = { visible: { x: 0, y: 0, width: 1920, height: 1080 }, coded: [1920, 1088], display: [1280, 720], rotation: 0, flip: false }

test.each([0, 180])('D1: at %i° the whole frame gets its visible size as the display size', (rotation) => {
  const init = grabInit({ ...SCALED, rotation })
  expect(init).toEqual({ visibleRect: { x: 0, y: 0, width: 1920, height: 1080 }, displayWidth: 1920, displayHeight: 1080 })
  expect([init?.displayWidth, init?.displayHeight]).not.toEqual(SCALED.coded) // the control: the coded size adds 8 padding rows
})

const SQUARE: Partial<Geom> = { visible: { x: 0, y: 0, width: 1080, height: 1080 }, display: [1080, 1080] } // only `rotation` tells it is turned
test.each<[string, Partial<Geom>]>([
  ['turned by 90°', { ...SQUARE, rotation: 90 }],
  ['turned by 270°', { ...SQUARE, rotation: 270 }],
  ['whose pixels are not square', { visible: { x: 0, y: 0, width: 1440, height: 1080 }, display: [1920, 1080] }],
])('D1: a frame %s stays as it is', (_, g) => {
  expect(grabInit({ ...SCALED, ...g })).toBeNull()
})

test.each<[string, Pick<Geom, 'visible' | 'coded' | 'display'>, Rect]>([
  ['with an offset', { visible: { x: 141, y: 93, width: 855, height: 481 }, coded: [1280, 720], display: [855, 481] }, { x: 142, y: 94, width: 856, height: 482 }],
  ['at the far edges', { visible: { x: 5, y: 7, width: 1275, height: 713 }, coded: [1280, 720], display: [1275, 713] }, { x: 6, y: 8, width: 1274, height: 712 }],
  ['of a 1366 × 768 camera that Chrome scales', { visible: { x: 0, y: 0, width: 1365, height: 768 }, coded: [1366, 768], display: [1280, 720] }, { x: 0, y: 0, width: 1366, height: 768 }],
])('D1: an odd visible rect %s comes out even and within the coded size', (_, g, want) => {
  expect(grabInit({ ...SCALED, ...g })).toEqual({ visibleRect: want, displayWidth: want.width, displayHeight: want.height })
})

test('D1: geomOf reads the frame; without `rotation` and `flip` it stands upright', () => {
  const f = { visibleRect: SCALED.visible, codedWidth: 1920, codedHeight: 1088, displayWidth: 1280, displayHeight: 720 }
  expect(geomOf(f as VideoFrame)).toEqual(SCALED)
  expect(geomOf({ ...f, rotation: 270, flip: true } as unknown as VideoFrame)).toEqual({ ...SCALED, rotation: 270, flip: true })
})
