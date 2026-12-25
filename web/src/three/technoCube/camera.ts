import type { PerspectiveCamera } from 'three'

// A low three-quarter view. Fit the mounting plates as well as the stock,
// and keep the apparent top and bottom equally far from the screen edges.
export function frameCube(camera: InstanceType<typeof PerspectiveCamera>, aspect: number,
  t: number, open: number, orbit: number) {
  const arc = orbit / (.75+.25*orbit)
  const yaw = .68+.11*open+arc*(.274+.058*open)*Math.sin(.49*t-.89)
  const pitch = .346+arc*.094*Math.sin(.41*t+.51)
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch)
  const distance = 5.51-.72*open
  camera.position.set(distance*sy*cp,-distance*sp,distance*cy*cp)
  camera.lookAt(0,0,0)
  camera.aspect = aspect
  const extent = 1.039
  const high = extent*(cp+(sy+cy)*sp), near = extent*((sy+cy)*cp-sp)
  const top = high/(distance-near), bottom = -high/(distance+near)
  const wide = extent*(sy+cy)/(distance-extent*(Math.abs(sy-cy)*cp+sp))
  const focal = Math.min((.85+.044*open)/(top-bottom), .439*aspect/wide)
  camera.fov = 2*Math.atan(.5/focal)*180/Math.PI
  camera.updateProjectionMatrix()
  camera.projectionMatrix.elements[9] = (top+bottom)*focal
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  return focal
}
