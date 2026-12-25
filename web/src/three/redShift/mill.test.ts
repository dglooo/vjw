import { Object3D, PerspectiveCamera, Vector3 } from 'three'
import { expect, test } from 'vitest'
import { tesseractPose } from '../../scenes/blackBoxTesseract'
import { frame, mill, place } from './mill'

test('plate and glass corners project through the original asymmetric lens, including a rolling wing', () => {
  const pose = tesseractPose(true), camera = new PerspectiveCamera(), part = new Object3D()
  for (const [w,h] of [[1920,1080],[720,1280]]) for (const open of [0,.5,1]) {
    const p = pose(1.7,open,.64,1,w/h)
    const [distance,lens,s,c] = p.uView
    frame(camera,w,h,p.uView,open)
    camera.updateMatrixWorld()
    for (const i of [0,4,12,13,16]) {
      const local = new Vector3().fromArray(p.uExtent,3*i)
      place(part,p,i)
      part.updateMatrixWorld()
      const screen = local.clone().applyMatrix4(part.matrixWorld).project(camera)
      // Inverse of blackBox.frag's local() and the ray in main().
      const [a,b,r,t] = p.uSpin.subarray(i*4,i*4+4)
      const x = a*local.x+b*local.z, z = a*local.z-b*local.x+p.uBody[i*4+2]
      const wx = r*x-t*local.y+p.uBody[i*4], wy = t*x+r*local.y+p.uBody[i*4+1]
      const unit = Math.min(h,w*.93), scale = lens*unit/(distance+s*wy-c*z)
      expect(screen.x*w/2).toBeCloseTo(wx*scale,3)
      expect(screen.y*h/2).toBeCloseTo((c*wy+s*z)*scale-(.032+.014*open)*unit,3)
    }
  }
})

test('kick opens the four upper and five lower grooves within the recessed end of each front rail', () => {
  const { uExtent } = tesseractPose(true)(0,1,0,1,16/9)
  for (const i of [2,3,4,5]) {
    const extent = new Vector3().fromArray(uExtent,i*3)
    const { position,slot } = mill(extent,i).attributes
    const rows = new Map<number,number>()
    for (let j = 0; j < position.count; j++) {
      if (slot.getY(j) < .999) continue
      const depth = i%2 ? extent.x+position.getX(j) : extent.z-position.getZ(j)
      expect(depth).toBeCloseTo(.007,6)
      const y = position.getY(j)
      rows.set(y,y+slot.getX(j))
    }
    const y = [...rows.keys()].sort((a,b) => a-b)
    expect(y.length).toBe(i < 4 ? 8 : 10)
    for (let k = 0; k < y.length; k+=2) {
      const gap = rows.get(y[k+1])! - rows.get(y[k])!
      expect(gap).toBeGreaterThan(y[k+1]-y[k])
      expect(gap).toBeLessThan(i < 4 ? .021 : .043)
    }
  }
})
