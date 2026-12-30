// ПОДО ЛЬДОМ · the cracks: where they run, when the tip passes, how wide they gape. Pure logic, no GL.
import type { P2 } from './plate'
export const SPAN = 8 // from, to · when the tip passes both · half the gap, force
const hash = (x: number) => { const s = Math.sin(x) * 43758.5453; return s - Math.floor(s) }
export const OLD = -999

/** Traced over the approved picture and laid on the ice: x, z in metres, the lens stands at 0, 0. */
export const HERO: readonly { path: readonly P2[]; force: number }[] = [
  { force: 1, path: [[.6, -8.6], [.25, -7], [.32, -4.7], [.49, -3.8], [.51, -3.36], [.36, -2.83], [.38, -2.35], [.33, -2.14], [.06, -1.81], [-.06, -1.59], [-.15, -1.44], [-.16, -1.33], [-.24, -1.2], [-.3, -1.01], [-.36, -.88], [-.42, -.75], [-.6, -.3], [-.7, .5]] },
  { force: .9, path: [[.33, -2.14], [.42, -1.95], [.52, -1.77], [.58, -1.61], [.6, -1.33], [.68, -1.22], [.7, -1.04], [.76, -.9], [.95, -.4], [1, .4]] },
  { force: .5, path: [[.38, -2.5], [.46, -2.1], [.5, -1.9], [.58, -1.61]] },
  { force: .75, path: [[.38, -2.7], [.8, -3.6], [1.34, -3.92], [2, -4.16], [2.9, -4.53], [4.5, -5.4], [8, -7.4], [14, -9]] },
  { force: .6, path: [[.37, -2.9], [-.12, -3.21], [-.76, -3.53], [-1.6, -3.92], [-2.8, -4.4], [-3.6, -4.3], [-6, -4.7], [-12, -7]] },
  { force: .55, path: [[-1.9, -1.1], [-1.2, -1.45], [-1.17, -1.6], [-1.1, -1.8], [-.8, -2.1], [-.12, -3.2]] },
  { force: .4, path: [[.68, -1.22], [.66, -1.1], [.6, -.95]] },
  { force: .6, path: [[-9, -9], [-3, -7.4], [.3, -6.6], [4, -7.2], [12, -7.8]] },
  { force: .7, path: [[-14, -5.6], [-5, -5.9], [-1.4, -5.3], [.35, -5.6]] },
  { force: .45, path: [[.45, -4], [1.8, -5.1], [3.6, -5.7], [9, -6.1]] },
  { force: .35, path: [[.06, -1.81], [-.5, -1.95], [-1, -1.9], [-1.17, -1.6]] },
  { force: .3, path: [[.6, -1.33], [1.3, -1.6], [2.1, -1.55], [3.4, -2]] },
]

export function net(max = 1500) {
  const data = new Float32Array(max * SPAN)
  const self = {
    data, count: 0, /** The last tip to arrive. */ until: OLD,
    clear() {
      self.count = 0
      self.until = OLD
    },
    add(a: P2, b: P2, born: number, end: number, gape: number, force: number) {
      if (self.count === max) return
      data.set([...a, ...b, born, end, gape, force], SPAN * self.count++)
      self.until = Math.max(self.until, end)
    },
    /** A crack along given places. It splinters between them as finely as `step`. Returns where it is after every step. */
    trace(path: readonly P2[], seed: number, { born = OLD, speed = 1e9, gape = .003, force = 1, stray = .16, step = .14 } = {}) {
      const line: P2[] = [path[0]]
      const split = (a: P2, b: P2, id: number) => {
        const l = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (l < step * (.7 + 1.1 * hash(id * 3.3 + seed)) || l < .02) return void line.push(b)
        const k = .35 + .3 * hash(id * 1.7 + seed), w = stray * l * (hash(id * 5.9 + seed * 2.1) - .5) * 2, m: P2 = [a[0] + (b[0] - a[0]) * k - (b[1] - a[1]) / l * w, a[1] + (b[1] - a[1]) * k + (b[0] - a[0]) / l * w]
        split(a, m, id * 2 + 1)
        split(m, b, id * 2 + 2)
      }
      path.slice(1).forEach((p, i) => split(path[i], p, i * 97 + 1))
      let t = born
      for (let i = 1; i < line.length; i++) {
        const next = t + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]) / speed
        self.add(line[i - 1], line[i], t, next, gape * (.6 + .8 * hash(i * 2.9 + seed)), force * (.75 + .5 * hash(i * .37 + seed)))
        t = next
      }
      return line
    },
    /** From the blow to where it is going, with branches that leave as the tip passes them. */
    run(from: P2, to: P2, seed: number, { born = OLD, speed = 1e9, gape = .003, force = 1, forks = 3, stray = .17, step = .2 } = {}) {
      const line = self.trace([from, to], seed, { born, speed, gape, force, stray, step })
      let gone = 0
      const far = Math.hypot(to[0] - from[0], to[1] - from[1])
      for (let i = 1, next = far * (.12 + .3 * hash(seed + 1)), n = 0; i < line.length - 1 && n < forks; i++) {
        const [a, b] = [line[i - 1], line[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1])
        gone += l
        if (gone < next) continue
        const turn = (n % 2 ? 1 : -1) * (.45 + .8 * hash(seed * 1.3 + n)), c = Math.cos(turn), s = Math.sin(turn), out = far * (.16 + .34 * hash(seed + 7 * n)), [dx, dz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
        self.trace([b, [b[0] + out * (c * dx - s * dz), b[1] + out * (s * dx + c * dz)]], seed + 31 * (n + 1), { born: born + gone / speed, speed: speed * .8, gape: gape * .6, force: force * (.45 + .3 * hash(seed + n)), stray: stray * 1.2, step })
        next = gone + far * (.14 + .3 * hash(seed * 2 + n++))
      }
      return line
    },
  }
  return self
}
export type Net = ReturnType<typeof net>
