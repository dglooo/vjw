// АТЛЕТИКА ЗВУКА · DJ Тесла 2 · the current of the poster: separate strikes on the drums with the dark between them, and small arcs on the
// metal. No clock of its own. The strikes are those of DJ Разряд (three/volt/tree.ts, strike.ts), laid flat. Pure logic, no GL.
import { bridge, GLYPHS, HALF, spot, walk, type P2, type P3 } from '../three/volt/letters'
import { silhouette, type Bits } from '../three/volt/silhouette'
import { burning, OUT, REFUSED, strike } from '../three/volt/strike'
import { bolts, far, SLOTS } from '../three/volt/tree'
import { djType } from './atletikaMotion'
import { smooth } from './flight'

export const TREES = 3, HITS = 8, BOLTS = 2 * TREES, LAMPS = 12 // the first two strikes go for the person
const place = (i: number) => i % TREES * SLOTS + (i / TREES | 0) // of a strike among the slots of all trees
const ARCS = TREES * (SLOTS - 2), ROWS = 64, TALL = 224, PHRASE = 8 // units of the upper print; beats from one cascade to the next
const { abs, exp, floor, max, min } = Math
const OPEN = djType(1, 0, 0) // the poster in the hold: only what is seen of him there is struck

/** Row by row from the top of the camera picture: height, left and right end of the person in the plane of the current. */
export type Contour = readonly (readonly [y: number, left: number, right: number] | null)[]
/** The poster now. The plane of the current is 2 high, y up, 0 in the middle of the stage. */
export interface Poster { aspect: number; rows: readonly number[]; widths: readonly number[]; person: Contour | null }
export interface Beat { dt: number; pace: number; bpm: number; kick: number; snare: number; hats: number; bass: number; build: number; drop: number; reveal: number }
/** A place that moves: with a letter (units of the print), with the person, or not at all. `at`: where it was when the current struck. */
type Anchor = { at: P3; letter?: number; x?: number; y?: number; row?: number; left?: boolean }

/** `fit`: stage → camera picture, as the shader has it. */
export function contour(bits: Bits, fit: readonly number[], ends = new Float32Array(2 * ROWS)): Contour {
  silhouette(bits, ends)
  return Array.from({ length: ROWS }, (_, i) => {
    const [a, b] = [ends[2 * i], ends[2 * i + 1]], x = [a, b].map(q => 2 * (q - fit[2]) / fit[0])
    return b - a < .012 ? null : [1 - 2 * ((i + .5) / ROWS - fit[3]) / fit[1], min(...x), max(...x)]
  })
}
export const sheet = (p: Poster, x: number, y: number): P3 => [x / HALF * p.widths[0] * p.aspect, 1 - 2 * (p.rows[0] + p.rows[1] * (1 - y / TALL)), 0]
const where = (a: Anchor, p: Poster): P3 => {
  const r = a.row === undefined ? null : p.person?.[a.row]
  return a.letter !== undefined ? sheet(p, a.x!, a.y!) : r ? [r[a.left ? 1 : 2], r[0], 0] : a.at
}
/** Rows of the person that may be struck: shoulders and arms above the word, and not the face. */
export function body(p: Poster) {
  const low = sheet(p, 0, TALL)[1], seen = (p.person ?? []).flatMap((r, row) => r && r[0] < .98 && r[0] > low + .03 ? [{ row, wide: r[2] - r[1] }] : [])
  const head = max(...seen.slice(0, Math.ceil(seen.length * .3)).map(r => r.wide)), wide = seen.filter(r => r.wide > 1.35 * head)
  return (wide.length > 1 ? wide : seen.slice(seen.length >> 1)).map(r => r.row)
}
/** Whether a place is on his face: as wide as the top of him, and a third higher than wide. */
export function face(p: Poster) {
  const rows = (p.person ?? []).flatMap(r => r ? [r] : []), [, l, r] = rows.slice(0, Math.ceil(rows.length / 5)).reduce<readonly [number, number, number]>((a, b) => b[2] - b[1] > a[2] - a[1] ? b : a, [0, 0, 0]), w = r - l
  return ([x, y]: P3) => w > 0 && y < rows[0][0] && y > rows[0][0] - 1.35 * w && abs(x - (l + r) / 2) < .45 * w
}
/** From the left and from the right into him; from above; from edge to edge behind his head; two over the tops of the letters. */
const HUE = [0, 1, .4, .1, .9, .15], CASCADE = [0, .06, .1, .03, .3, .38], FORCE = [1, 1, .8, 1, .6, .6]

export function teslaStorm(tile = false) {
  const trees = Array.from({ length: TREES }, () => bolts(0)), arc = new Float32Array(4 * TREES * SLOTS), run = arc.slice(), pull = arc.slice(), hit = new Float32Array(4 * HITS), out = hit.slice(), touch = new Float32Array(8), lamps = new Float32Array(8 * LAMPS)
  const piece = tile ? .08 : .022
  let dice = 11, seeds = 1
  const rand = () => (dice = dice * 16807 % 2147483647) / 2147483647, pick = <T>(all: readonly T[]) => all[floor(rand() * all.length)]
  let last = 0, on = false, high = false, kicking = false, snaring = false, hissing = false, tense = false, gone = 9, since = 0, big = 9, fuse = 9, strain = 0, tries = 0, turn = 0, sides = 0, next = 0, sparks = 0, charge = 0, dark = 9, quiet = 9 // s since a strike lit the poster, and since the last one was sent
  const all = Array.from({ length: BOLTS }, () => ({ ...OUT, laid: -1, way: [] as Anchor[], spine: [] as P3[] })) // `laid`: which stroke is drawn
  const arcs = Array.from({ length: ARCS }, () => ({ ends: [] as Anchor[], lines: null as P3[][] | null, age: 9, life: .01, force: 0, hue: 0, again: 0 }))
  let wrote: [tree: number, start: number, count: number][] = []

  const free = (x: number, y: number): Anchor => ({ at: [x, y, 0] })
  const metal = (letter: number, [x, y]: P2): Anchor => ({ at: [0, 0, 0], letter, x, y }), crown = (letter: number, u = .5) => metal(letter, spot(letter, u, 1).at)
  /** Which way strike `i` goes. It comes from outside the picture and ends on the person or on a letter; a great one goes on. */
  function route(i: number, p: Poster, great: boolean): Anchor[] {
    const s = i === 2 ? (sides++ % 2 ? 1 : -1) : i === 3 ? (sides % 2 ? 1 : -1) : i % 3 === 1 ? 1 : -1, out = s * (p.aspect + .08), r = rand(), open = tense ? p : { ...p, ...OPEN }, rows = body(open), low = sheet(open, 0, TALL)[1]
    const outer = (side: number, k: number) => side < 0 ? k : 7 - k
    if (i < 2) {
      const row = pick(rows), man: Anchor | null = rows.length ? { at: [0, 0, 0], row, left: s < 0 } : null
      // Before the drop the leaders come in low over the word, for the head; they never touch it.
      if (tense) return [free(out, low + (.92 - low) * (.15 + .7 * r)), man ?? free(s * .1, .8)]
      const on = man ? [man] : [], x = man ? where(man, p)[0] : 0
      // Through him into the letter that stands under the contact, on the side it came from.
      const under = [0, 1, 2, 3].map(k => crown(outer(s, k), rand())).filter(a => !man || s * where(a, p)[0] > s * x).at(-1) ?? crown(outer(s, 2))
      return [free(out, low + (1 - low) * (.35 + .75 * r)), ...on, ...(great || !man ? [under] : [])]
    }
    if (i === 2) return [free(s * p.aspect * (.3 + .5 * r), 1.08), crown(outer(s, floor(rand() * 3)), rand())]
    if (i === 3) return [free(out, low + (1 - low) * (.6 + .4 * r)), crown(outer(-s, 1 + floor(rand() * 2)), rand())] // right across the picture
    const k = 1 + floor(rand() * 2)
    return [free(out, low + (1 - low) * (.2 + .6 * r)), crown(outer(s, k), rand()), crown(outer(s, k + 1), rand())]
  }
  const throwOff = (a: P3, x: number, y: number, much: number, ground: number) => {
    const k = 4 * (sparks++ % HITS)
    hit.set([a[0], a[1], -1e-6, much], k)
    out.set([x, y, a[1] > ground + .02 ? ground : -9, 0], k)
  }
  const lay = (tree: number, [start, count]: readonly [number, number]) => { wrote.push([tree, start, count]) }
  const stand = (way: readonly Anchor[], p: Poster) => way.map(a => ({ ...a, at: where(a, p) }))
  /** `late`: s until its leader starts. `paid`: the light of it may fall on the picture. */
  function fire(i: number, p: Poster, force: number, paid: boolean, late = 0) {
    quiet = 0
    Object.assign(all[i], strike(++seeds, force, force * (paid ? 1 : REFUSED)), { age: -late, laid: -1, way: stand(route(i, p, force > .9), p) }, tense ? { strokes: [], lit: 0, reach: min(.86, .5 + .03 * strain) } : {})
    trace(i, false)
  }
  /** The channel of this stroke: the first one finds a way, the others take it again. */
  function trace(i: number, same: boolean) {
    const x = all[i], tree = i % TREES, slot = (i / TREES | 0) as 0 | 1, seed = 8 * x.seed + max(0, x.laid), way = same ? trees[tree].again(slot, seed, x.force) : trees[tree].strike(slot, seed, x.way.map(a => a.at), piece, tile ? .3 : x.force)
    x.spine = way.spine
    lay(tree, way.wrote)
  }
  function spawn(ends: Anchor[], lines: P3[][] | null, p: Poster, life: number, force: number, hue: number) {
    const way = stand(ends, p), on = face(p)
    lines = lines && lines.map(l => { const n = l.findIndex(on); return n < 0 ? l : l.slice(0, n) }) // it stops before his face
    if (lines ? !lines.some(l => l.length > 1) : way.some(a => on(a.at))) return
    Object.assign(arcs[next++ % ARCS], { ends: way, lines, age: 0, life, force, hue, again: 0 })
  }
  const edge = (p: Poster, pts: readonly P2[]) => pts.map(q => sheet(p, ...q))
  /** Small arcs that run away from a contact: along the letter, or over the outline of the person. */
  function ring(a: Anchor, p: Poster, force: number, hue: number) {
    const life = .26 + .14 * rand()
    if (a.letter !== undefined) {
      const { box } = GLYPHS[a.letter], mid = (box[0] + box[2]) / 2
      return spawn([a], [edge(p, walk(a.letter, a.x!, a.y!, 16)), edge(p, walk(a.letter, a.x!, a.y!, -16)), edge(p, walk(a.letter, a.x!, a.y!, 9).map(([x, y], n) => [x + (mid - x) * .08 * n, y + (100 - y) * .08 * n] as const))], p, life, force, hue)
    }
    const { row, left } = a
    if (row === undefined || !p.person) return
    // Not from an arm over to the hip: where the outline jumps, the arc ends.
    const line = (d: number) => {
      const pts: P3[] = []
      for (let n = 0; n < 10; n++) {
        const r = p.person![row + d * n]
        if (!r) break
        const at: P3 = [r[left ? 1 : 2] + (left ? -.012 : .012), r[0], 0]
        if (n && Math.hypot(at[0] - pts[n - 1][0], at[1] - pts[n - 1][1]) > .2) break
        pts.push(at)
      }
      return pts
    }
    const at = where(a, p), over: P3[] = Array.from({ length: 7 }, (_, n) => [at[0] + (left ? .05 : -.05) * n, at[1] + (.02 * (n % 3) - .035) * n * .6, 0])
    spawn([a], [line(1), line(-1), over], p, life, force, hue)
  }

  /** The first place that is not on his face. */
  function away<T>(p: Poster, next: () => T, at: (x: T) => P3) {
    const on = face(p)
    let x = next()
    for (let n = 0; n < 7 && on(at(x)); n++) x = next()
    return x
  }
  /** An arc over the gap between letter `i` and the next one. */
  function jump(i: number, y: number, p: Poster, life: number, force: number, hue: number) {
    const [a, b] = bridge(i, i + 1, y)
    spawn([metal(i, a), metal(i + 1, b)], null, p, life, force, hue)
    return sheet(p, ...a)
  }

  /** One frame. `admit` asks the shared flash budget, here never more than twice a second; the drop itself was paid for by its input. */
  return (b: Beat, p: Poster, admit: () => boolean) => {
    const { dt } = b, beats = dt * (b.bpm || 174) / 60, was = on, charged = tense, ground = sheet(p, 0, TALL)[1]
    wrote = []
    on = b.reveal > last + 1e-5 || on && b.reveal > .02 && b.reveal >= last - 1e-5
    last = b.reveal
    const drop = b.drop >= .5 && !high, kick = b.kick >= .45 && !kicking, snare = b.snare >= .5 && !snaring, hat = b.hats >= .5 && !hissing
    high = b.drop >= .5
    kicking = b.kick >= .45
    snaring = b.snare >= .5
    hissing = b.hats >= .5
    const leaving = !on && b.reveal > 0
    gone = on || was ? 0 : gone + beats
    since += beats
    big += dt
    dark += dt
    quiet += dt
    const ask = () => { const yes = fuse < .3 || dark > .5 && admit(); if (yes) dark = 0; return yes }
    fuse = drop ? 0 : fuse + dt // the letters start to move one frame after the drop
    tense = !on && b.reveal <= 0 && gone > 2 && b.build > (tense ? .06 : .25)
    strain = tense && charged ? strain + beats : 0
    for (const x of all) x.age += dt * b.pace
    for (const x of arcs) x.age += dt
    for (let i = 0; i < HITS; i++) hit[4 * i + 2] += dt

    // The cascade: from every side, right across the picture. On the drop, and later on the first kick of every phrase.
    const great = on && (!was || drop || since >= PHRASE - .5 && kick)
    if (great) {
      const paid = ask()
      since = big = 0
      for (let i = 0; i < BOLTS; i++) fire(i, p, FORCE[i], paid && CASCADE[i] < .2, CASCADE[i])
    } else if (on && (kick && quiet > .3 || snare && quiet > .45)) {
      // Every kick is a strike into him, a full one once a bar. A snare strikes when it has been dark for a moment, him or a letter.
      const full = kick && big > 1.3
      fire(kick ? turn++ % 2 : [2, 0, 5, 1, 4, 0, 3, 1][turn++ % 8], p, full ? .92 : .6, ask())
      if (full) { big = 0; fire([4, 2, 5, 2][turn % 4], p, .5, false, .06) } // and a thin one into a letter
    } else if (kick && !on && !tense) {
      const [i, a] = away(p, () => { const i = [1, 5, 7, 2, 6, 0, 4, 3][turn++ % 8]; return [i, crown(i, turn % 2 ? .05 : .95)] as const }, q => where(q[1], p))
      ring(a, p, .34, turn % 2)
      throwOff(where(a, p), turn % 2 ? -.4 : .4, .8, .1, ground)
      jump(min(i, 6), 30 + 170 * rand(), p, .16, .3, turn % 2)
    }
    // Snare: short arcs from letter to letter.
    if (snare) for (let n = 0; n < (on ? 2 : 1); n++) {
      const y = 40 + 160 * rand(), at = jump(away(p, () => floor(rand() * 7), i => sheet(p, ...bridge(i, i + 1, y)[0])), y, p, on ? .22 : .34, .55, n)
      if (!n) throwOff(at, .2, .6, .1, ground)
    }
    // Hats, a loud bass, and a build that charges the word: thin arcs creep along the edges.
    const load = on ? 0 : smooth(b.build / .4)
    for (let n = hat ? on ? 3 : 2 : +(rand() < dt * (7 * b.bass + 9 * load)); n > 0; n--) {
      const i = floor(rand() * 8), { box } = GLYPHS[i], x = box[0] + rand() * (box[2] - box[0]), y = box[1] + rand() * (box[3] - box[1]), way = walk(i, x, y, rand() < .5 ? 20 : -20)
      spawn([metal(i, way[0])], [edge(p, way)], p, on ? .2 + .16 * rand() : .3 + .3 * rand(), .4 + .1 * load, floor(rand() * 2))
    }
    // The build: leaders feel for him from both sides, sooner and further every time, and go out. They never touch.
    tries = tense ? tries - beats : 0
    if (tense && tries <= 0) {
      tries = max(.5, 2 - .12 * strain)
      fire(turn++ % 2, p, .5, false)
    }

    touch.fill(0)
    lamps.fill(0)
    let light = 0, lamp = 0
    const shine = (a: P3, b: P3, power: number, hue: number) => { if (lamp < LAMPS) lamps.set([a[0], a[1], power, hue, b[0], b[1], 0, 0], 8 * lamp++) }
    all.forEach((x, i) => {
      const k = 4 * place(i), now = burning(x), moved = x.way.map(a => where(a, p))
      if (now.stroke > x.laid) {
        // Between two strokes a channel stands still. If the word or his arm has moved, the next stroke goes where they are now.
        const lost = x.way.some(a => a.row !== undefined && !p.person?.[a.row]), same = !lost && x.way.every((a, n) => far(moved[n], a.at) < .02)
        x.laid = now.stroke
        if (lost) x.way = stand(route(i, p, x.force > .9), p)
        else if (!same) x.way = stand(x.way, p)
        if (now.stroke || !same) trace(i, same)
        if (!now.stroke) x.way.slice(1).forEach((a, n) => {
          ring(a, p, (n ? .4 : .6) * x.force, HUE[i])
          throwOff(a.at, a.at[0] < x.way[0].at[0] ? .8 : -.8, .55, (n ? .12 : .32) * x.force, ground)
        })
      }
      arc.set([now.channel, now.front, 0, .75 + .4 * x.force], k)
      run.set([now.branches, now.older, now.torn, HUE[i]], k)
      light = max(light, now.lamp)
      if (now.lamp > .004) for (const n of [0, 4]) shine(x.spine[n], x.spine[n + 4], now.lamp, HUE[i])
      const him = x.way.find(a => a.row !== undefined)
      if (i < 2 && him && p.person) touch.set([...where(him, p).slice(0, 2), now.channel, 0], 4 * i)
    })
    arcs.forEach((x, n) => {
      const tree = n % TREES, slot = 2 + (n / TREES | 0), k = 4 * (tree * SLOTS + slot), t = x.age / x.life, burn = t < 1 ? (1 - max(0, t - .5) / .5) * (on ? 1 : .8) : 0
      // It jumps again and again in the same place.
      if (t < 1 && x.age >= x.again) {
        x.again = x.age + .04 + .05 * rand()
        lay(tree, x.lines ? trees[tree].creep(slot, seeds++, x.lines, x.force) : trees[tree].arc(slot, seeds++, x.ends[0].at, x.ends[1].at, x.force))
      }
      arc.set([burn, min(1.05, x.lines ? 1.8 * t : x.age / .03), x.lines ? max(0, 1.5 * t - .5) : 0, 1], k)
      run.set([burn, 0, 0, x.hue], k)
      if (!burn) return
      pull.set([x.ends[0], x.ends.at(-1)!].flatMap(a => { const q = where(a, p); return [q[0] - a.at[0], q[1] - a.at[1]] }), k)
      const at = where(x.ends[0], p), to = x.lines ? x.lines.find(l => l.length > 1)!.at(-1)! : where(x.ends[1], p)
      if (light < .02) shine(at, to, .14 * x.force * burn, x.hue)
    })
    return { trees, arc, run, pull, hit, out, touch, lamps, light, wrote, on, great, charge: charge += ((on ? 1 : leaving ? b.reveal : .4 * load) - charge) * (1 - exp(-dt / .06)) }
  }
}
export type Storm = ReturnType<ReturnType<typeof teslaStorm>>
