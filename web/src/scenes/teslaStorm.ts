// АТЛЕТИКА ЗВУКА · DJ Тесла 2 · the current of the poster: a storm on every drum, and small arcs on the metal of both words. No clock of
// its own. The strikes are those of DJ Разряд (three/volt/storm.ts, shots.ts, tree.ts, strike.ts), laid flat. Pure logic, no GL.
import { bridge, GLYPHS, HALF, spot, TALL, walk, type P2, type P3 } from '../three/volt/letters'
import { cast } from '../three/volt/shots'
import { silhouette, type Bits } from '../three/volt/silhouette'
import { deck, storm, type Shot } from '../three/volt/storm'
import type { FrameInput } from '../frame'
import { burning, LEADER, OUT, purse, REFUSED, strike } from '../three/volt/strike'
import { add, ARCS, bolts, far, SLOTS, STRIKES } from '../three/volt/tree'
import { djType } from './atletikaMotion'
import { smooth } from './flight'

export const HITS = 16, LAMPS = 12
const ROWS = 64, ALL = GLYPHS.map((_, i) => i), LEFT = ALL.filter(i => GLYPHS[i + 1]?.row === GLYPHS[i].row) // all letters, and those with a neighbour on the right
const { abs, exp, floor, max, min } = Math
const OPEN = djType(1, 0, 0) // the poster in the hold: only what is seen of him there is struck

/** Row by row from the top of the camera picture: height, left and right end of the person in the plane of the current. */
export type Contour = readonly (readonly [y: number, left: number, right: number] | null)[]
/** The poster now. The plane of the current is 2 high, y up, 0 in the middle of the stage. */
export interface Poster { aspect: number; rows: readonly number[]; widths: readonly number[]; person: Contour | null }
export interface Beat { dt: number; pace: number; bpm: number; kick: number; snare: number; hats: number; bass: number; build: number; drop: number; reveal: number }
/** A place that moves: with a letter (units of the print, `up` over its edge), with the person, or not at all. `at`: where it was when the current struck. */
type Anchor = { at: P3; letter?: number; x?: number; y?: number; up?: number; row?: number; left?: boolean }

/** `fit`: stage → camera picture, as the shader has it. */
export function contour(bits: Bits, fit: readonly number[], ends = new Float32Array(2 * ROWS)): Contour {
  silhouette(bits, ends)
  return Array.from({ length: ROWS }, (_, i) => {
    const [a, b] = [ends[2 * i], ends[2 * i + 1]], x = [a, b].map(q => 2 * (q - fit[2]) / fit[0])
    return b - a < .012 ? null : [1 - 2 * ((i + .5) / ROWS - fit[3]) / fit[1], min(...x), max(...x)]
  })
}
export const sheet = (p: Poster, x: number, y: number, word = 0): P3 => [x / HALF * p.widths[word] * p.aspect, 1 - 2 * (p.rows[2 * word] + p.rows[2 * word + 1] * (1 - y / TALL[word])), 0]
const where = (a: Anchor, p: Poster): P3 => {
  const r = a.row === undefined ? null : p.person?.[a.row]
  return a.letter !== undefined ? add(sheet(p, a.x!, a.y!, GLYPHS[a.letter].row), [0, a.up ?? 0, 0]) : r ? [r[a.left ? 1 : 2], r[0], 0] : a.at
}
/** Rows of the person that may be struck: shoulders and arms above the word, and not the face. */
export function body(p: Poster) {
  const low = sheet(p, 0, TALL[0])[1], seen = (p.person ?? []).flatMap((r, row) => r && r[0] < .98 && r[0] > low + .03 ? [{ row, wide: r[2] - r[1] }] : [])
  const head = max(...seen.slice(0, Math.ceil(seen.length * .3)).map(r => r.wide)), wide = seen.filter(r => r.wide > 1.35 * head)
  return (wide.length > 1 ? wide : seen.slice(seen.length >> 1)).map(r => r.row)
}
/** Whether a place is on his face: as wide as the top of him, and a third higher than wide. */
export function face(p: Poster) {
  const rows = (p.person ?? []).flatMap(r => r ? [r] : []), [, l, r] = rows.slice(0, Math.ceil(rows.length / 5)).reduce<readonly [number, number, number]>((a, b) => b[2] - b[1] > a[2] - a[1] ? b : a, [0, 0, 0]), w = r - l
  return ([x, y]: P3) => w > 0 && y < rows[0][0] && y > rows[0][0] - 1.35 * w && abs(x - (l + r) / 2) < .45 * w
}

export function teslaStorm(tile = false) {
  const tree = bolts(0), arc = new Float32Array(4 * SLOTS), run = arc.slice(), pull = arc.slice(), hit = new Float32Array(4 * HITS), out = hit.slice(), touch = new Float32Array(8), lamps = new Float32Array(8 * LAMPS)
  const piece = tile ? .08 : .022
  let dice = 11, seeds = 1
  const rand = () => (dice = dice * 16807 % 2147483647) / 2147483647, pick = <T>(all: readonly T[]) => all[floor(rand() * all.length)]
  let last = 0, on = false, high = false, kicking = false, snaring = false, hissing = false, tense = false, gone = 9, fuse = 9, turn = 0, beat = 0, next = 0, charge = 0, drizzle = 0
  const lit = purse(), weather = storm(3), letter = deck(rand), spare = deck(rand), sparks = [0, 0]
  const all = Array.from({ length: STRIKES }, () => ({ ...OUT, laid: 9, hue: 0, girth: 0, way: [] as Anchor[], spine: [] as P3[] })) // `laid`: which stroke is drawn, -1 the leader, -2 nothing yet
  const arcs = Array.from({ length: ARCS }, () => ({ ends: [] as Anchor[], lines: null as P3[][] | null, age: 9, life: .01, force: 0, hue: 0, again: 0 }))
  let wrote: (readonly [start: number, count: number])[] = []

  const free = (x: number, y: number): Anchor => ({ at: [x, y, 0] })
  const metal = (letter: number, [x, y]: P2): Anchor => ({ at: [0, 0, 0], letter, x, y }), crown = (letter: number, u = .5, v = 1) => metal(letter, spot(letter, u, v).at)
  /** The way of a strike as in the room (cast), on the plane of the poster. */
  function route(s: Shot, p: Poster): Anchor[] {
    const rows = body(tense ? p : { ...p, ...OPEN }), way: Anchor[] = []
    for (const q of cast(s, ALL, letter, rand)) {
      if (q === 'behind') continue // on the poster he stands before all of it
      const from = way.at(-1)?.at[0] ?? 0
      if (q === 'floor') way.push(way.length > 1 ? free(1.05 * from, -1.08) : crown(ALL.slice(0, 8).reduce((a, b) => abs(where(crown(a), p)[0] - from) < abs(where(crown(b), p)[0] - from) ? a : b), rand()))
      else if (q === 'dj') way.push(rows.length ? { at: [0, 0, 0], row: pick(rows), left: from < 0 } : crown(from < 0 ? 3 : 4, rand())) // nobody there: over the gap, into a letter
      else way.push('out' in q ? free(q.out[0] * p.aspect, q.out[1]) : { ...crown(q[0], q[1], q[2]), up: q[3] })
      way[way.length - 1].at = where(way.at(-1)!, p)
    }
    return way
  }
  // The drops of the big strikes have places of their own: no small arc takes them out of the air.
  const throwOff = (a: P3, x: number, y: number, much: number, ground: number, big = false) => {
    const k = 4 * (big ? sparks[0]++ % (HITS / 2) : HITS / 2 + sparks[1]++ % (HITS / 2))
    hit.set([a[0], a[1], -1e-6, much], k)
    out.set([x, y, a[1] > ground + .02 ? ground : -9, 0], k)
  }
  const stand = (way: readonly Anchor[], p: Poster) => way.map(a => ({ ...a, at: where(a, p) }))
  /** `paid`: the light of it may fall on the picture. */
  function send(s: Shot, p: Poster, paid: boolean) {
    const near = s.kind === 'lens' ? 1.25 : s.kind === 'far' ? .7 : 1
    Object.assign(all[turn++ % STRIKES], strike(++seeds, s.force, s.force * (paid ? 1 : REFUSED), s.kind === 'chain' ? 2.6 * LEADER : LEADER),
      { age: -s.late, laid: -2, hue: s.kind === 'man' || s.kind === 'far' ? 0 : s.kind === 'chain' ? 1 : +(rand() < .6), girth: near * (.72 + 1.5 * s.force ** 1.7), way: route(s, p) })
  }
  function spawn(ends: Anchor[], lines: P3[][] | null, p: Poster, life: number, force: number, hue: number) {
    const way = stand(ends, p), on = face(p)
    lines = lines && lines.map(l => { const n = l.findIndex(on); return n < 0 ? l : l.slice(0, n) }) // it stops before his face
    if (lines ? !lines.some(l => l.length > 1) : way.some(a => on(a.at))) return
    Object.assign(arcs[next++ % ARCS], { ends: way, lines, age: 0, life, force, hue, again: 0 })
  }
  const edge = (p: Poster, i: number, pts: readonly P2[]) => pts.map(q => sheet(p, ...q, GLYPHS[i].row))
  /** Small arcs that run away from a contact: along the letter, or over the outline of the person. */
  function ring(a: Anchor, p: Poster, force: number, hue: number) {
    const life = .26 + .14 * rand()
    if (a.letter !== undefined) {
      const { box } = GLYPHS[a.letter], mid = (box[0] + box[2]) / 2
      return spawn([a], [edge(p, a.letter, walk(a.letter, a.x!, a.y!, 16)), edge(p, a.letter, walk(a.letter, a.x!, a.y!, -16)), edge(p, a.letter, walk(a.letter, a.x!, a.y!, 9).map(([x, y], n) => [x + (mid - x) * .08 * n, y + (100 - y) * .08 * n] as const))], p, life, force, hue)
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
    return sheet(p, ...a, GLYPHS[i].row)
  }

  const hue = () => +(rand() < .5), pair = (p: Poster, y: number) => away(p, () => spare(LEFT), i => sheet(p, ...bridge(i, i + 1, y)[0], GLYPHS[i].row))
  /** An arc that creeps along the edge of a letter. */
  function creep(p: Poster, life: number, force: number) {
    const i = spare(ALL), { box } = GLYPHS[i], x = box[0] + rand() * (box[2] - box[0]), y = box[1] + rand() * (box[3] - box[1]), way = walk(i, x, y, rand() < .5 ? 20 : -20)
    spawn([metal(i, way[0])], [edge(p, i, way)], p, life, force, hue())
  }

  return (b: Beat, p: Poster, budget: FrameInput['flashBudget']) => {
    const { dt } = b, beats = dt * (b.bpm || 174) / 60, was = on, ground = sheet(p, 0, TALL[0])[1]
    wrote = []
    on = b.reveal > last + 1e-5 || on && b.reveal > .02 && b.reveal >= last - 1e-5
    last = b.reveal
    const down = b.drop >= .5 && !high, kick = b.kick >= .45 && !kicking, snare = b.snare >= .5 && !snaring, hat = b.hats >= .5 && !hissing
    high = b.drop >= .5
    kicking = b.kick >= .45
    snaring = b.snare >= .5
    hissing = b.hats >= .5
    const leaving = !on && b.reveal > 0
    gone = on || was ? 0 : gone + beats
    fuse = down ? 0 : fuse + dt // the letters start to move one frame after the drop
    tense = !on && b.reveal <= 0 && gone > 2 && b.build > (tense ? .06 : .25)
    for (const x of all) x.age += dt * b.pace
    if (was && !on) for (const x of all) if (x.age < 0) x.age = x.laid = 9 // released: what was on its way does not come
    for (const x of arcs) x.age += dt
    for (let i = 0; i < HITS; i++) hit[4 * i + 2] += dt

    // The strikes. The drop has paid for its light; later the first strike of a volley asks for it.
    const drop = on && (!was || down), shots = weather({ dt, beats, on, drop, tense, kick, snare, hat }), paid = shots.length > 0 && shots[0].force > .7 && lit(budget, drop && fuse < .3)
    for (const x of shots) send(x, p, paid && x.force > .7 && x.late < (drop ? .3 : .1))

    // At rest a kick throws rings round contacts on both words.
    if (kick && !on && !tense) for (let n = beat++ % 2; n < 5; n++) {
      const [i, a] = away(p, () => { const i = spare(ALL); return [i, crown(i, rand() < .5 ? .05 : .95)] as const }, q => where(q[1], p))
      ring(a, p, .34, hue())
      if (n < 2) throwOff(where(a, p), i % 2 ? -.4 : .4, .8, .3, ground)
    }
    // Snare: short arcs from letter to letter.
    if (snare) for (let n = 0; n < 5; n++) {
      const y = 40 + 160 * rand(), at = jump(pair(p, y), y, p, on ? .22 : .34, .55, hue())
      if (n < 2) throwOff(at, .2, .6, .3, ground)
    }
    // The metal is never still while there is music: thin arcs over the gaps and along the edges, more with the bass, the hats and a build.
    const load = on ? 0 : smooth(b.build / .4)
    if (hat) for (let n = 0; n < 5; n++) creep(p, .2 + .2 * rand(), .4 + .1 * load)
    for (drizzle += dt * ((on ? 44 : 90) * b.bass + 36 * load); drizzle >= 1; drizzle--) if (rand() < .4) { const y = 30 + 170 * rand(); jump(pair(p, y), y, p, .16 + .16 * rand(), .45, hue()) } else creep(p, .22 + .26 * rand(), .4 + .1 * load)

    touch.fill(0)
    lamps.fill(0)
    let light = 0, lamp = 0
    const shine = (a: P3, b: P3, power: number, hue: number) => { if (lamp < LAMPS) lamps.set([a[0], a[1], power, hue, b[0], b[1], 0, 0], 8 * lamp++) }
    const burns = all.map((x, i) => {
      const now = burning(x)
      if (x.age >= 0 && now.stroke > x.laid) {
        // Between two strokes a channel stands still. If the word or his arm has moved, the next stroke goes where they are now.
        const fresh = x.laid < -1, way = stand(x.way, p), off = fresh ? 9 : max(...way.map((a, n) => far(a.at, x.way[n].at))), seed = 8 * x.seed + max(0, now.stroke), at = way.map(a => a.at)
        x.laid = now.stroke
        x.way = way
        if (fresh || now.stroke > 0 || off > .02) {
          const t = off < .3 ? tree.again(i, seed, at, x.force) : tree.strike(i, seed, at, piece, tile ? .3 : x.force)
          x.spine = t.spine
          wrote.push(t.wrote)
        }
        if (!now.stroke) way.slice(1).forEach((a, n) => {
          if (a.up || a.letter === undefined && a.row === undefined) return
          if (!n || x.force > .7) ring(a, p, (n ? .45 : .7) * x.force, x.hue)
          throwOff(a.at, a.at[0] < way[0].at[0] ? .8 : -.8, .55, x.force > .7 ? .6 : .3, a.letter! > 7 ? -1 : ground, x.force > .7)
        })
      }
      arc.set([now.channel, now.front, 0, x.girth], 4 * i)
      run.set([now.branches, now.older, now.torn, x.hue], 4 * i)
      light = max(light, now.lamp)
      return { x, now }
    })
    // Its light: three stretches of the strongest strike, two of the next one, one for each of the others.
    burns.filter(({ now }) => now.lamp > .004).sort((a, b) => b.now.lamp - a.now.lamp).forEach(({ x, now }, n) => {
      const parts = [3, 2][n] ?? 1, at = (k: number) => x.spine[Math.round(8 * k / parts)]
      for (let j = 0; j < parts && lamp < LAMPS - 3; j++) shine(at(j), at(j + 1), now.lamp, x.hue)
    })
    burns.flatMap(({ x, now }) => { const him = x.way.find(a => a.row !== undefined); return him && p.person && now.channel > .02 ? [[...where(him, p).slice(0, 2), now.channel, 0]] : [] })
      .sort((a, b) => b[2] - a[2]).slice(0, 2).forEach((q, i) => touch.set(q, 4 * i))
    arcs.forEach((x, n) => {
      const slot = STRIKES + n, k = 4 * slot, t = x.age / x.life, burn = t < 1 ? 1 - max(0, t - .5) / .5 : 0
      // It jumps again and again in the same place.
      if (t < 1 && x.age >= x.again) {
        x.again = x.age + .04 + .05 * rand()
        wrote.push(x.lines ? tree.creep(slot, seeds++, x.lines, x.force) : tree.arc(slot, seeds++, x.ends[0].at, x.ends[1].at, x.force))
      }
      arc.set([burn, min(1.05, x.lines ? 1.8 * t : x.age / .03), x.lines ? max(0, 1.5 * t - .5) : 0, on ? 1 : 1.35], k) // at rest there is nothing else to see
      run.set([burn, 0, 0, x.hue], k)
      if (!burn) return
      pull.set([x.ends[0], x.ends.at(-1)!].flatMap(a => { const q = where(a, p); return [q[0] - a.at[0], q[1] - a.at[1]] }), k)
      const at = where(x.ends[0], p), to = x.lines ? x.lines.find(l => l.length > 1)!.at(-1)! : where(x.ends[1], p)
      shine(at, to, .14 * x.force * burn, x.hue)
    })
    return { data: tree.data, arc, run, pull, hit, out, touch, lamps, light, wrote, on, drop, charge: charge += ((on ? 1 : leaving ? b.reveal : .4 * load) - charge) * (1 - exp(-dt / .06)) }
  }
}
export type Storm = ReturnType<ReturnType<typeof teslaStorm>>
