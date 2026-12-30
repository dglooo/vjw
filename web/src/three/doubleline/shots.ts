import { Vector3, type PerspectiveCamera } from 'three'
import { smooth } from '../../scenes/flight'
import { ARM, LEFT, place } from '../twice/skeleton'
import { brow, sole } from './walker'
import type { Take } from './score'

const { sin, cos, min, max, PI } = Math
const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

// 36 mm gate. Rack to a point along the lens axis, independently of the framing.
export function frame(camera: InstanceType<typeof PerspectiveCamera>, lens: number[], aspect: number, t: Take, bones: Float32Array) {
  const { u, eye, open, shot, fall } = t
  const face = v(...brow(bones)), toe = v(...sole(bones))
  const palm = v(...place(bones, 12 * (ARM + LEFT + 2), [.785, 1.42, -.02]))
  const drift = sin(1.45 * eye), slide = cos(1.38 * eye)
  let aim = v(0, 1.37, 2.04), from = v(-4.1 + .14 * drift, .36, -1.37 + .155 * slide)
  let focus = face, mm = 24, iris = 4.2, roll = 0, gate = 1.51

  if (open) switch (shot % 5) {
    case 0: { // Against the sodium sky, hold the first shape before going under.
      const move = smooth((u - .28) / .8)
      from.x += .77 * move
      from.z -= .88 * move
      aim.z -= .49 * move
      roll = .073 * move
      break
    }
    case 1: { // Shield, focus travelling from brow to hand.
      from = v(-2.2 + .47 * u, 1.13 + .59 * u, 1 - .71 * u + .24 * slide)
      aim = face.clone().lerp(palm, .39 + .15 * u)
      focus = face.clone().lerp(palm, smooth((u - .23) / .57))
      mm = 73 + 13 * u
      iris = 23
      gate = 1.76
      roll = -.12 + .23 * u
      break
    }
    case 2: // Over the broken edge, the two decks cross.
      from = v(-.38 + 1.34 * u, 5.13 - .66 * u, -4.16 + .97 * u + .21 * drift)
      aim = v(-.39, 1.22, -.17 + .55 * u)
      camera.up.set(.08, 0, 1)
      focus = v(-.4, 2.2, -.32)
      mm = 33 + 6 * u
      roll = -.62 + .84 * u
      break
    case 3: // Start over the shoulder, follow the wall and let it pass overhead.
      from = v(-.33 - .56 * u, 1.21 + .14 * drift, -1.24 + 2.76 * u)
      aim = v(-.44 + .88 * u, .78 + 2.97 * u, 3.1 - 1.64 * u)
      mm = 20
      focus = aim.clone()
      iris = 2.6
      roll = .07 * slide
      break
    case 4: // Compressed jaws.
      from = v(-9.7 + .9 * u, .52 + .63 * u, -2.25 + 1.64 * u)
      aim = v(0, 1.26, .49 + .62 * u)
      mm = 74 - 10 * u
      iris = 13
      gate = 1.09
      break
  }
  if (!open) {
    // On release follow the lip down to the ground. A build goes straight to the waiting heel.
    const land = smooth((fall - .08) / .64)
    if (shot % 4 === 1 || t.build > .53 || (shot === 0 && fall < 3.1)) {
      const press = max(t.build, (.5 + .5 * slide) * .29)
      const push = v(-1.19 + .6 * press, .16 + .08 * drift, .41 - .39 * u)
      from.lerp(push, land)
      const mark = v(-.13, .112 + toe.y * .48, toe.z + .116)
      aim.lerp(mark, land)
      focus = face.clone().lerp(toe, land)
      mm += 15 * land
      iris += 4.2 * land
      gate = 1.64
    } else if (shot % 4 === 2) {
      from = v(-.72 + .28 * u, 1.54 - .92 * u, -1.45 + .32 * slide)
      aim = v(-.57, .5, 1.17)
      focus = v(-.1, .89, .48)
      mm = 21
      iris = 3.3
    } else if (shot % 4 === 3) {
      from = v(-2.38 + .59 * u, .85 + .38 * drift, .82 - .99 * u)
      aim = v(0, 1.12, face.z + .12)
      mm = 42
      iris = 8.6
      roll = -.16 + .33 * u
    } else {
      from = v(-3.34 + .83 * u, .34 + .27 * drift, -1.99 + .97 * u)
      aim = v(0, .93, .66)
      mm = 25
    }
  }
  camera.position.copy(from)
  camera.aspect = aspect
  camera.fov = 360 / PI * Math.atan(10.125 / mm * max(1, min(3.4, gate / aspect)))
  camera.lookAt(aim)
  camera.rotateZ(roll)
  camera.updateProjectionMatrix()
  lens[0] = max(.1, focus.sub(from).dot(aim.sub(from).normalize()))
  lens[1] = iris
}
