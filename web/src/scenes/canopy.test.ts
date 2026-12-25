import { expect, test, vi } from 'vitest'
import { PerspectiveCamera } from 'three'
import { count } from '../camera/users'
import { rest } from '../three/bison/gait'
import { bend } from '../three/canopy/giant'
import { walk } from '../three/canopy/grove'
import { canopy, canopyCam } from './canopy'

vi.mock('../gl/engine', () => ({ gl: {}, fullscreenProgram: () => () => {} }))
vi.mock('../camera/camera', () => ({}))
vi.mock('../three/canopy', () => ({ decodeCanopy() {}, canopyStage: () => ({ warm() {} }) }))

test('only the portrait on stage owns a mask, even when both presets are warm', async () => {
  await Promise.all([canopy.warm!(),canopyCam.warm!()])
  const gl = {} as WebGL2RenderingContext
  const forest = canopy.create(gl), tile = canopyCam.create(gl,[160,90])
  expect(count()).toBe(0)
  const portrait = canopyCam.create(gl)
  expect(count()).toBe(1)
  forest.dispose?.()
  tile.dispose?.()
  expect(count()).toBe(1)
  portrait.dispose?.()
  expect(count()).toBe(0)
})

const idle = { uOpen: 0,uWake: 0,uClock: 0,uFlow: 0,uPressure: 0,
  uStrokes: new Float32Array(4).fill(2),uFlutter: 0,uWave: 0 }

test('at zero travel the fingers and the distant trees line up with the original study', () => {
  const camera = new PerspectiveCamera(32,1,10,12000)
  walk(camera,16/9,idle,0)
  camera.updateMatrixWorld()
  for (const [x,y,z] of [[422,278,1330],[1294,187,-450]]) {
    const p = rest(x,y,z).project(camera)
    expect(Math.abs(p.z)).toBeLessThan(1)
    expect(836+p.x*470.5*camera.aspect).toBeCloseTo(x)
    expect(470.5-p.y*470.5).toBeCloseTo(y)
  }
})

test('the head moves through the crowns as the shoulders descend and the hand tightens', () => {
  const rest = bend(idle,1)
  const bass = bend({ ...idle,uPressure: .76 },1)
  const drop = bend({ ...idle,uOpen: 1,uWake: 1 },1)
  expect(bass.grip).toBeGreaterThan(rest.grip)
  expect(bass.body.elements[13]).toBeLessThan(rest.body.elements[13])
  expect(rest.head.elements[14]).toBeLessThan(0)
  expect(drop.head.elements[14]).toBeGreaterThan(800)
  expect(drop.head.elements[13]).toBeLessThan(rest.head.elements[13]-200)
  expect(drop.body.elements[13]).toBeLessThan(rest.body.elements[13]-100)
  expect(drop.grip).toBeGreaterThan(bass.grip)
  expect(bend(idle,0).gust).toBe(0)
})
