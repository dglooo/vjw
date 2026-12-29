// A face is one instanced quad. Recesses have their own walls, floors and depth.
type Vec = [number, number, number]
function shift(a: Vec, b: Vec, t: number): Vec {
  return [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t]
}
const scale = (a: Vec, t: number) => shift([0, 0, 0], a, t)

export const chamber = 2.4
export function recursionMesh() {
  const data: number[] = []
  const face = (o: Vec, u: Vec, v: Vec, kind: number) => data.push(...o, ...u, ...v, kind)
  function panel(o: Vec, u: Vec, v: Vec, d: Vec, kind: number, levels: number) {
    const lip = levels > 1 ? .238 : .32
    const edges = [0, lip, 1 - lip, 1]
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const p = shift(shift(o, u, edges[i]), v, edges[j])
      const x = scale(u, edges[i + 1] - edges[i]), y = scale(v, edges[j + 1] - edges[j])
      if (i === 1 && j === 1) {
        face(p, x, d, 3)
        face(p, y, d, 3)
        face(shift(p, x, 1), y, d, 3)
        face(shift(p, y, 1), x, d, 3)
        face(shift(p, d, 1), x, y, 4)
      } else if (levels > 1) panel(p, x, y, scale(d, .30), kind, levels - 1)
      else face(p, x, y, kind)
    }
  }
  const x: Vec = [1, 0, 0], y: Vec = [0, 1, 0], z: Vec = [0, 0, 1]
  const half = 1.23, corner: Vec = [-half, -half, 0]
  const left: Vec = [-.746, -.69, 1]
  // The two outer facets meet along a swept edge. The first collar is solid metal.
  face(corner, scale(x, 2 * half), scale(y, .23), 0)
  face(shift(corner, y, 2.23), scale(x, 2 * half), scale(y, .23), 0)
  face([-half, -1, 0], scale(x, .23), scale(y, 2), 0)
  face([1, -1, 0], scale(x, .23), scale(y, 2), 0)
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
    const u = scale(x, half), v = scale(y, half), e = scale(left, 1.37)
    // Leave a continuous web between the side pockets and the camera passage.
    const relief = j === 0 ? .12 : .56
    if (i >= 2 || j >= 2) panel(shift(shift(corner, u, i), v, j), u, v, scale(z, .22), 1, 2)
    panel(shift(shift(corner, v, i), e, j), v, e, scale(x, relief), 1, 2)
    panel(shift(shift(corner, u, i), e, j), u, e, scale(y, relief), 1, 2)
  }

  // The front chambers repeat at a fixed pitch. Stretch the distant runs toward the vanishing point.
  for (let i = 0; i < 23; i++) {
    const depth = i * chamber
    for (const n of [x, y, scale(x, -1), scale(y, -1)]) {
      const t: Vec = [-n[1], n[0], 0]
      const rail = shift(scale(n, 1), t, -1.2)
      const wall = shift(shift(rail, n, .2), z, depth + .17)
      if (i) face(shift(rail, z, depth), scale(t, chamber), scale(n, .2), 5)
      face(shift(shift(rail, t, .2), z, depth), scale(t, 2), scale(z, .17), 6)
      const cells = i < 9 ? 2 : 1
      const u = scale(t, chamber / cells), v = scale(z, (chamber - .17) / cells)
      for (let a = 0; a < cells; a++) for (let b = 0; b < cells; b++) {
        panel(shift(shift(wall, u, a), v, b), u, v, scale(n, .20), 2, i < 5 ? 2 : 1)
      }
    }
  }
  return new Float32Array(data)
}
