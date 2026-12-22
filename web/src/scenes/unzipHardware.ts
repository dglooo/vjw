import { CylinderGeometry, ExtrudeGeometry, Path, Shape } from 'three'

// Parts in the plane of the tape, in the 1672 × 941 study's units. The hinge
// pin is the origin. Only the pull rotates about it. Z points at the lens.
function cast() {
  const data: number[] = []
  function add(kind: number, geometry: { attributes: Record<string, { array: Float32Array }> }) {
    const p = geometry.attributes.position.array, n = geometry.attributes.normal.array
    for (let i = 0; i < p.length; i += 3) {
      data.push(p[i], p[i+1], p[i+2], n[i], n[i+1], n[i+2], kind)
    }
  }
  function stamp(kind: number, path: InstanceType<typeof Shape>, z: number, depth: number, bevel: number) {
    const die = new ExtrudeGeometry(path, {
      depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8,
    })
    add(kind, die.translate(0, 0, z))
    die.dispose()
  }

  const body = new Shape().moveTo(0,-121)
    .bezierCurveTo(32,-121,38,-111,68,-96).bezierCurveTo(102,-79,128,-58,106,-12)
    .bezierCurveTo(82,36,88,51,82,80).quadraticCurveTo(79,93,60,93).lineTo(-60,93)
    .quadraticCurveTo(-79,93,-82,80).bezierCurveTo(-88,51,-82,36,-106,-12)
    .bezierCurveTo(-128,-58,-102,-79,-68,-96).bezierCurveTo(-38,-111,-32,-121,0,-121)
  stamp(3, body, 28, 16, 5)
  const pin = new CylinderGeometry(13, 13, 134, 28).toNonIndexed()
  add(4, pin.rotateZ(Math.PI/2).translate(0,0,66))
  pin.dispose()

  const pull = new Shape().moveTo(-52,-18).lineTo(-39,-18).lineTo(-39,54)
    .quadraticCurveTo(-39,78,-18,78).lineTo(18,78).quadraticCurveTo(39,78,39,54)
    .lineTo(39,-18).lineTo(52,-18)
    .bezierCurveTo(55,58,80,140,94,214).bezierCurveTo(99,251,70,280,0,280)
    .bezierCurveTo(-70,280,-99,251,-94,214).bezierCurveTo(-80,140,-55,58,-52,-18)
  pull.holes.push(new Path().moveTo(-38,167).lineTo(38,167)
    .bezierCurveTo(63,167,74,184,78,218).bezierCurveTo(82,251,51,269,0,269)
    .bezierCurveTo(-51,269,-82,251,-78,218).bezierCurveTo(-74,184,-63,167,-38,167))
  stamp(5, pull, 58, 14, 3.6)

  const bridge = new Shape().moveTo(-25,-102).quadraticCurveTo(-25,-112,-16,-112)
    .lineTo(16,-112).quadraticCurveTo(25,-112,25,-102).lineTo(25,32)
    .quadraticCurveTo(25,42,15,42).lineTo(-15,42).quadraticCurveTo(-25,42,-25,32)
  stamp(6, bridge, 54, 32, 4)
  const firstTooth = data.length/7

  const tooth = new Shape().moveTo(2,9).lineTo(13,9).lineTo(17,6.6).lineTo(24,6.6)
    .lineTo(27,9.5).lineTo(52,9.5).lineTo(52,-9.5).lineTo(27,-9.5)
    .lineTo(24,-6.6).lineTo(17,-6.6).lineTo(13,-9).lineTo(2,-9)
  stamp(2, tooth, 5, 12, 2.1)
  return { vertices: new Float32Array(data), firstTooth, toothCount: data.length/7 - firstTooth }
}

let geometry: ReturnType<typeof cast> | undefined
export const unzipHardware = () => geometry ??= cast()
