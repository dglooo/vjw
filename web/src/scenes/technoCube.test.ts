import { expect, test, vi } from 'vitest'
import { Matrix4, PerspectiveCamera, RawShaderMaterial, Vector3 } from 'three'
import { defaults } from '../doc'
import type { FrameInput, ManualDrop } from '../frame'
import { frameCube } from '../three/technoCube/camera'
import { machinery } from '../three/technoCube/hardware'
import { technoCube } from './technoCube'

const render = vi.fn<(w: number, h: number, p: { open: number }) => void>()
vi.mock('../gl/engine', () => ({ gl: { isContextLost: () => false }, fullscreenProgram: () => () => {} }))
vi.mock('../gl/glstate', () => ({ PASS_LIST: [], glState: () => new Map([['VIEWPORT',[0,0,960,720]]]), restore() {} }))
vi.mock('../three/technoCube/stage', () => ({ technoStage: () => ({ warm() {}, render }) }))

async function player() {
  await technoCube.warm!()
  const gl = { isContextLost: () => false, bindVertexArray() {}, activeTexture() {}, bindFramebuffer() {}, viewport() {} }
  const cube = technoCube.create(gl as unknown as WebGL2RenderingContext,[960,720])
  const values = defaults(technoCube)
  const level = { bass: .65, mid: .45, treb: .3 }
  const energy = { level, att: level, bands: new Float32Array(32) }
  return (i: number, drop: number, manualDrop?: ManualDrop, kick = i%5===0 && i<200, strong = i<200) => {
    const time = i/10
    const f = { time, audioNow: time, energy, dt: .1, width: 960, height: 720, sync: { bpm: 174 }, manualDrop } as FrameInput
    const s = { kick: +kick, bass: strong ? .64 : .06, energy: strong ? .54 : .05 }
    cube.draw(f,{ ...values,drop },null,s)
    return render.mock.lastCall![2].open
  }
}

test('Технокуб only opens on the return and stays lit until the groove weakens', async () => {
  const draw = await player()
  for (let i=0; i<=240; i++) {
    const open = draw(i,+(i===10))
    if (i<=10 || i>=222) expect(open).toBe(0)
    if (i>=13 && i<200) expect(open).toBe(1)
  }
})

test('a kick after 3.5 weak beats renews the five-beat hold, a longer gap closes it', async () => {
  const draw = await player()
  draw(0,0)
  draw(1,1)
  for (let i=2; i<=5; i++) draw(i,0)
  // At 174 BPM, 1.2 s spans 3.48 beats.
  for (let i=6; i<=17; i++) expect(draw(i,0,undefined,false,false)).toBe(1)
  draw(18,0,undefined,true,true)
  for (let i=19; i<=35; i++) expect(draw(i,0,undefined,false,false)).toBe(1)
  for (let i=36; i<=45; i++) draw(i,0,undefined,false,false)
  expect(draw(46,0,undefined,false,false)).toBe(0)
})

test('a second D reverses the carriage from its displayed pose, a third restarts it', async () => {
  const draw = await player()
  const start: ManualDrop = { action: 'start', owned: false, active: false, reversible: false }
  const release: ManualDrop = { ...start, action: 'release', owned: true }
  draw(0,0)
  draw(1,1,start)
  expect(start.active && start.reversible).toBe(true)
  const partial = draw(2,0)
  expect(partial).toBeGreaterThan(0)
  expect(partial).toBeLessThan(1)
  expect(draw(3,0,release)).toBeCloseTo(partial)
  expect(release.active).toBe(false)
  expect(draw(4,0)).toBeLessThan(partial)
  draw(5,1,start)
  draw(6,0)
  expect(draw(8,0)).toBe(1)
})

test('all eight mounting plates stay in shot at maximum orbit on both sides of the reveal', () => {
  const camera = new PerspectiveCamera(42,1,.25,14)
  let front = 1, side = 1, maxX = 0, maxY = 0
  for (const aspect of [4/3,16/9,21/9]) for (let i=0; i<=240; i++) {
    frameCube(camera,aspect,i/10,.5+.5*Math.cos(i*.071),1.5)
    camera.updateMatrixWorld()
    const eye = camera.position
    const width = Math.hypot(eye.x,eye.z)
    front = Math.min(front,eye.x/width)
    side = Math.min(side,eye.z/width)
    const corners = [-1.039,1.039]
    for (const x of corners) for (const y of corners) for (const z of corners) {
      const p = new Vector3(x,y,z).project(camera)
      maxX = Math.max(maxX,Math.abs(p.x))
      maxY = Math.max(maxY,Math.abs(p.y))
    }
  }
  expect(Math.max(front,side)).toBeLessThan(.5)
  expect(maxX).toBeLessThan(.92)
  expect(maxY).toBeLessThan(.9)
})

test('24 independent tracks clear the opening and the three rotors expand without crossing', () => {
  const { bars,rotors,move } = machinery(new RawShaderMaterial())
  const m = new Matrix4()
  function positions(open: number) {
    move(1,2,open,.75,.5)
    return Array.from({ length: bars.count },(_,i) => {
      bars.getMatrixAt(i,m)
      return new Vector3().setFromMatrixPosition(m)
    })
  }
  const closed = positions(0)
  const small = rotors[0].scale.x
  const extended = positions(1)
  expect(new Set(extended.map(v => v.toArray().join(','))).size).toBe(24)
  extended.forEach((p,i) => expect(p.distanceTo(closed[i])).toBeGreaterThan(.6))
  expect(rotors[0].scale.x).toBeGreaterThan(small*1.5)
  for (let i=1; i<3; i++) {
    expect(rotors[i].scale.x*Math.sqrt(3)).toBeLessThan(rotors[i-1].scale.x*1.03)
  }
})
