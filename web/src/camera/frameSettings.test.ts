import { expect, test } from 'vitest'
import { defaults, dragFrame, parseFrame, project, transform, validate } from './frameSettings'

test('T2: a clipped portrait uses the full window for cover, zoom and pan', () => {
  for (const x of [0, .5, .99]) {
    const f = { ...defaults, width: .25, height: .5, x, panX: 1, panY: 1, zoom: 2 }
    const [sx, sy, tx, ty] = transform(f, 1280, 720, 16 / 9)
    expect(sx * ((x - .125) * 1280) + tx).toBeCloseTo(.75)
    expect(sx * ((x + .125) * 1280) + tx).toBeCloseTo(1)
    expect(sy * 540 + ty).toBeCloseTo(0)
    expect(sy * 180 + ty).toBeCloseTo(.5)
  }
})

test.each(['circle', 'hex'] as const)('T2: %s shapes keep equal axes in pixels and preserve the rectangle width', shape => {
  const f = { ...defaults, shape, width: .7, height: .4 }
  expect(project(f, 16 / 9, 1).width * 1280).toBeCloseTo(.4 * 720)
  expect(project({ ...f, shape: 'rect' }, 16 / 9, 1).width).toBe(.7)
})

test('T2: invalid settings fail closed, bounded edits keep a positive transition width', () => {
  expect(validate({ ...defaults, background: 'camera', width: NaN })).toEqual(defaults)
  expect(validate({ ...defaults, edge: 2, softness: 0 })).toMatchObject({ edge: 1, softness: .01 })
})

test('T2: drag uses displayed axes and anchors the opposite side or corner', () => {
  const start = { ...defaults, x: .15, y: .4, width: .4, height: .6, zoom: 2 }
  const drag = (dx: number, dy: number, handle = '', crop = false) =>
    dragFrame(start, dx, dy, 16 / 9, 16 / 9, handle, crop)
  expect(drag(.2, -.1).x).toBeCloseTo(.35)
  expect(drag(.2, -.1).y).toBeCloseTo(.3)
  expect(drag(.1, -.1, 'e')).toEqual({ x: .2, y: .4, width: .5, height: .6 })
  const corner = { ...start, ...drag(-10, -10, 'ne') }
  expect(corner.x).toBeCloseTo(0)
  expect(corner.width / corner.height).toBeCloseTo(start.width / start.height)
  expect(corner.x - corner.width / 2).toBeCloseTo(start.x - start.width / 2)
  expect(corner.y - corner.height / 2).toBeCloseTo(start.y - start.height / 2)
  const pan = drag(.1, -.15, '', true)
  expect(pan.panX).toBeCloseTo(-.25)
  expect(pan.panY).toBeCloseTo(.5)
  expect(dragFrame({ ...start, shape: 'circle' }, .1, .1, 16 / 9, 16 / 9, 'ne', false).width).toBe(start.width)
})

test('T2: pan clamps in displayed axes and mirror changes only the final texture X', () => {
  const f = validate({ ...defaults, x: -.2, y: 2, panX: -3, panY: -2, width: 2, height: .01, zoom: 6 })
  expect(f).toMatchObject({ x: 0, y: 1, panX: -1, panY: -1, width: 1, height: .05, zoom: 4 })
  const [dx, dy, tx, ty] = transform(f, 720, 1280, 16 / 9)
  expect(-360 * dx + tx).toBeCloseTo(0)
  expect((1280 - 32) * dy + ty).toBeCloseTo(1)
  expect(transform(f, 720, 1280, 16 / 9, true)).toEqual([-dx, dy, 1 - tx, ty])
  expect(dx * 16 / 9).toBeCloseTo(-dy, 8)
})

test('T5: accept complete records only, never salvage raw mode from invalid storage', () => {
  const raw = { ...defaults, background: 'camera', swatch: '#dCFe77' }
  expect(parseFrame(JSON.stringify(raw))).toEqual(raw)
  for (const value of [undefined, '', 'bad', 'null', '42', '[]', '{"background":"camera"}',
    JSON.stringify(raw).replace('"zoom":1', '"zoom":1e999'),
    ...[
      { extra: 1 }, { shape: 'toString' }, { shape: ['rect'] }, { background: ['camera'] },
      { background: '__proto__' }, { swatch: '#abc' }, { swatch: ['#000000'] }, { swatch: '#12345g' },
      { width: .049 }, { height: 1.01 }, { edge: null }, { edge: false }, { x: undefined },
      { zoom: '2' }, { panX: 1.1 }, { softness: 0 }, { feather: .251 }, { radius: -.01 },
    ].map(patch => JSON.stringify({ ...raw, ...patch })),
  ]) expect(parseFrame(value), value).toBe(defaults)
  expect(validate(Object.create(raw), true)).toBe(defaults)
})
