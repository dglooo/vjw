import { expect, test } from 'vitest'
import { cropRect, geomOf, grabInit, type Crop, type Geom, type Rect } from './crop'
import { defaults, transform } from './frameSettings'

// D1 (plan_multicam_cp1 S1.1). A decoder pads 1080 rows to 1088 and Chrome shows the track at 1280 × 720: three sizes, so a
// grabInit that reads the wrong one fails here.
const SCALED: Geom = { visible: { x: 0, y: 0, width: 1920, height: 1080 }, coded: [1920, 1088], display: [1280, 720], rotation: 0, flip: false }

test.each([0, 180])('D1: at %i° the whole frame gets its visible size as the display size', (rotation) => {
  const init = grabInit({ ...SCALED, rotation })
  expect(init).toEqual({ visibleRect: { x: 0, y: 0, width: 1920, height: 1080 }, displayWidth: 1920, displayHeight: 1080 })
  expect([init?.displayWidth, init?.displayHeight]).not.toEqual(SCALED.coded) // the control: the coded size adds 8 padding rows
})

const ANAMORPHIC: Partial<Geom> = { visible: { x: 0, y: 0, width: 1440, height: 1080 }, display: [1920, 1080] }
const SQUARE: Partial<Geom> = { visible: { x: 0, y: 0, width: 1080, height: 1080 }, display: [1080, 1080] } // only `rotation` tells it is turned
test.each<[string, Partial<Geom>]>([
  ['turned by 90°', { ...SQUARE, rotation: 90 }],
  ['turned by 270°', { ...SQUARE, rotation: 270 }],
  ['whose pixels are not square', ANAMORPHIC],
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

// T20 (plan_multicam_cp6 S6.1). Chrome shows the coded picture turned clockwise by `rotation`, then mirrored by `flip`; a crop is
// a part of what it shows. This one has 1/2 of the picture on its left, 1/4 on its right, none above and 3/4 below: four
// different margins, so each orientation finds it at a place of its own.
const PADDED: Geom = { visible: { x: 16, y: 8, width: 1920, height: 1080 }, coded: [1952, 1096], display: [1920, 1080], rotation: 0, flip: false }
test.each([
  [0, false, 960, 0], [90, false, 0, 270], [180, false, 480, 810], [270, false, 1440, 540],
  [0, true, 480, 0], [90, true, 0, 540], [180, true, 960, 810], [270, true, 1440, 270],
])('T20: turned by %i°, mirrored: %s, the crop starts at (%i, %i) of the coded picture', (rotation, flip, x, y) => {
  const turned = rotation % 180 > 0, visibleRect = { x: 16 + x, y: 8 + y, width: 480, height: 270 }
  const init = grabInit({ ...PADDED, rotation, flip, display: turned ? [1080, 1920] : [1920, 1080] }, { zoom: 4, panX: 1 / 3, panY: 1 })
  expect(init).toEqual(turned ? { visibleRect } : { visibleRect, displayWidth: 480, displayHeight: 270 })
})

const ways = [0, 90, 180, 270].flatMap((rotation) => [{ rotation, flip: false }, { rotation, flip: true }])
test.each<[string, Rect, [number, number]]>([
  ['a decoder pads the rows', { x: 0, y: 0, width: 1920, height: 1080 }, [1920, 1088]],
  ['the visible rect has an offset', { x: 142, y: 94, width: 854, height: 480 }, [1280, 720]],
  ['the coded size is odd', { x: 0, y: 0, width: 1365, height: 767 }, [1365, 767]],
])('T20: where %s, every crop starts even and stays inside the picture', (_, visible, coded) => {
  const odd = coded[0] % 2 // the constructor takes an odd size, only not an odd origin
  for (const way of ways) for (const zoom of [1.05, 1.3, 1.6, 2, 3.7, 4]) for (const panX of [-1, -0.37, 0, 0.52, 1]) for (const panY of [-1, -0.37, 0, 0.52, 1]) {
    const { x, y, width, height } = grabInit({ visible, coded, display: [visible.width, visible.height], ...way }, { zoom, panX, panY })!.visibleRect as Rect
    const inside = x >= visible.x && y >= visible.y && x + width <= visible.x + visible.width && y + height <= visible.y + visible.height
    const sizes = [Math.abs(width - visible.width / zoom) <= 2, Math.abs(height - visible.height / zoom) <= 2]
    expect([x % 2, y % 2, odd ? 0 : width % 2, odd ? 0 : height % 2, inside, ...sizes], JSON.stringify({ way, zoom, panX, panY })).toEqual([0, 0, 0, 0, true, true, true])
  }
})

test('T20: zoom 1 is the whole frame, whatever the pans: as without a crop', () => {
  for (const g of [SCALED, PADDED, { ...SCALED, visible: { x: 0, y: 0, width: 1365, height: 768 }, coded: [1365, 768] as [number, number] }, { ...SCALED, ...ANAMORPHIC }])
    for (const way of ways) for (const [panX, panY] of [[0, 0], [1, -1]]) expect(grabInit({ ...g, ...way }, { zoom: 1, panX, panY })).toEqual(grabInit({ ...g, ...way }))
})

test('T20: a crop of a frame whose pixels are not square is cut too; Chrome sizes it by its shape', () => {
  expect(grabInit({ ...SCALED, ...ANAMORPHIC }, { zoom: 2, panX: 1, panY: -1 })).toEqual({ visibleRect: { x: 720, y: 540, width: 720, height: 540 } })
})

test.each<Crop>([{ zoom: 2, panX: 0, panY: 1 }, { zoom: 2, panX: 1, panY: -1 }, { zoom: 1.6, panX: -0.5, panY: 0.6 }, { zoom: 1, panX: 1, panY: 1 }])('T20: %o shows the part that the frame editor shows for the same three numbers', (c) => {
  const [dx, dy, tx, ty] = transform({ ...defaults, ...c }, 1280, 720, 16 / 9) // the stage's pixel, counted from its bottom left → the picture's uv, from its top left
  const { x, y, width, height } = cropRect(c, 1920, 1080)
  expect([x / 1920, y / 1080, width / 1920, height / 1080]).toEqual([tx, dy * 720 + ty, dx * 1280, -dy * 720].map((n) => expect.closeTo(n, 9)))
})

test('T20: panY 1 is the top of the picture, panX 1 its right edge', () => {
  expect(cropRect({ zoom: 2, panX: 1, panY: 1 }, 1280, 720)).toEqual({ x: 640, y: 0, width: 640, height: 360 })
})
