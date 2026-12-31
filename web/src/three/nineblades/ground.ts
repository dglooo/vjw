// ДЕВЯТЬ ЛЕЗВИЙ · the ash: a grid of heights with drifts against the steel, laid once.
import { BufferAttribute, PlaneGeometry } from 'three'
import { noiseBytes } from '../../scenes/echo'
import { near, STRETCH } from './yantra'

const bytes = noiseBytes(256)
const fade = (t: number) => t * t * (3 - 2 * t)
function noise(x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z), u = fade(x - i), w = fade(z - j), at = (a: number, b: number) => bytes[4 * ((a & 255) + 256 * (b & 255))] / 255
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w
}
export function ash() {
  const g = new PlaneGeometry(28, 25, 250, 220).rotateX(-Math.PI / 2).translate(0, 0, -1.5), p = g.getAttribute('position'), away = new Float32Array(2 * p.count)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), [wall, blade] = near(x, z), r = Math.hypot(x / STRETCH, z), dune = noise(x * .42 + 9, z * .6 + 4) * .6 + noise(x * 1.1, z * 1.5) * .28 + noise(x * 2.7, z * 3.1) * .12
    const out = Math.max(0, Math.hypot(x / 1.25, z) - 5), drift = Math.max(0, noise(x * .75 + 40, z * .75) - .3) * 1.4, ridge = Math.abs(noise(x * .55 + 20, z * .8 + 7) - .5)
    const y = -.1 + .22 * (dune - .45) + Math.exp(-wall * 2.6) * .42 * drift + (r > 3 ? Math.exp(-blade * 2.4) * .62 * drift : 0) + out * .34 * dune + Math.min(1, .3 * out) * .5 * (.5 - ridge)
    p.setY(i, r < 3.3 ? Math.min(y, .06) : y)
    away[2 * i] = wall
    away[2 * i + 1] = blade
  }
  g.computeVertexNormals()
  g.setAttribute('near', new BufferAttribute(away, 2))
  return g
}
