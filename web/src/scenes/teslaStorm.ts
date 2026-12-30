// АТЛЕТИКА ЗВУКА · DJ Тесла 2 · the current of the poster: three great bundles, three smaller ones and two dozen small arcs.
// The drums strike them, no clock does. The crooked paths are those of DJ Разряд (three/volt/tree.ts), laid flat. Pure logic, no GL.
import { bridge, GLYPHS, HALF, spot, walk, type P2, type P3 } from '../three/volt/letters'
import { silhouette, type Bits } from '../three/volt/silhouette'
import { bolts, SLOTS } from '../three/volt/tree'
import { djType } from './atletikaMotion'
import { smooth } from './flight'

export const TREES = 3, HITS = 8, BOLTS = 2 * TREES, GREAT = 3 // the first three bundles are the great ones
const place = (i: number) => i % TREES * SLOTS + (i / TREES | 0) // of a bundle among the slots of all trees
const ARCS = TREES * (SLOTS - 2), ROWS = 64, TALL = 224, PHRASE = 8 // units of the upper print; beats from one great strike to the next
const { exp, floor, max, min, sin } = Math
const OPEN = djType(1, 0, 0) // the poster in the hold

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
  return ([x, y]: P3) => w > 0 && y < rows[0][0] && y > rows[0][0] - 1.35 * w && Math.abs(x - (l + r) / 2) < .45 * w
}
/** Left, right, from above; the arch behind the head; two that run over the tops. */
const HUE = [0, 1, .4, .1, .9, .15], CASCADE = [0, .03, .06, .09, .12, .15], STEADY = [.56, .56, .5, .38, .4, .4]

export function teslaStorm(tile = false) {
  const trees = Array.from({ length: TREES }, bolts), arc = new Float32Array(4 * TREES * SLOTS), run = arc.slice(), pull = arc.slice(), hit = new Float32Array(4 * HITS), out = hit.slice(), touch = new Float32Array(4 * GREAT)
  let dice = 11, seeds = 1
  const rand = () => (dice = dice * 16807 % 2147483647) / 2147483647, pick = <T>(all: readonly T[]) => all[floor(rand() * all.length)]
  let last = 0, on = false, high = false, kicking = false, snaring = false, hissing = false, tense = false, gone = 9, since = 0, fuse = 9, strain = 0, turn = 0, sides = 0, clock = 0, next = 0, sparks = 0, charge = 0
  // `burst`: 1 it strikes, 0 it is there at once, -1 it only fades in. `at`, `force`: the pulse that runs along it.
  const all = Array.from({ length: BOLTS }, () => ({ way: [] as Anchor[], middle: [0, 0, 0] as P3, age: 9, wait: -1, burst: 0, next: 0, at: 9, force: 1, shown: 0 }))
  const arcs = Array.from({ length: ARCS }, () => ({ ends: [] as Anchor[], age: 9, life: .01, force: 0, gap: false, hue: 0 }))
  let wrote: [tree: number, start: number, count: number][] = []

  const free = (x: number, y: number): Anchor => ({ at: [x, y, 0] })
  const metal = (letter: number, [x, y]: P2): Anchor => ({ at: [0, 0, 0], letter, x, y }), crown = (letter: number, u = .5) => metal(letter, spot(letter, u, 1).at)
  /** Which way bundle `i` goes now. It comes from outside the picture and ends on the person or on a letter. */
  function route(i: number, p: Poster): Anchor[] {
    const s = i === 2 ? (sides++ % 2 ? 1 : -1) : i === 3 ? (sides % 2 ? 1 : -1) : i % 3 === 1 ? 1 : -1, far = s * (p.aspect + .08), r = rand(), rows = body(p), low = sheet(p, 0, TALL)[1]
    const outer = (side: number, k: number) => side < 0 ? k : 7 - k
    if (i < 2) {
      const row = pick(rows), man: Anchor | null = rows.length ? { at: [0, 0, 0], row, left: s < 0 } : null
      // Before the drop the leaders come in low over the word, for the head; they never touch it.
      if (tense) return [free(far, low + (.92 - low) * (.15 + .7 * r)), man ?? free(s * .1, .8)]
      return [free(far, low + (1 - low) * (.12 + .8 * r)), man ?? crown(outer(s, 2 + floor(rand() * 2)))]
    }
    if (i === 2) return [free(s * p.aspect * (.22 + .5 * r), 1.08), crown(outer(s, floor(rand() * 3)), rand())]
    if (i === 3) return [free(far, low + (1 - low) * (.55 + .4 * r)), free(.2 * (rand() - .5), low + (1 - low) * (.72 + .22 * rand())), crown(outer(-s, floor(rand() * 2)), rand())]
    const k = 1 + floor(rand() * 2)
    return [free(far, low + (1 - low) * (.1 + .5 * r)), crown(outer(s, k), rand()), crown(outer(s, k + 1), rand())]
  }
  const throwOff = (a: P3, x: number, y: number, much: number, ground: number) => {
    const k = 4 * (sparks++ % HITS)
    hit.set([a[0], a[1], -1e-6, much], k)
    out.set([x, y, a[1] > ground + .02 ? ground : -9, 0], k)
  }
  const lay = (tree: number, [start, count]: readonly [number, number]) => { wrote.push([tree, start, count]) }
  const stand = (way: readonly Anchor[], p: Poster) => way.map(a => ({ ...a, at: where(a, p) }))
  function strike(i: number, now: Poster, great: boolean, burst = 0) {
    // It goes where the word will stand a moment later: the current presses it down.
    const b = all[i], tree = i % TREES, big = i < GREAT, p = tense ? now : { ...now, ...OPEN }
    b.way = stand(route(i, p), p)
    b.age = 0
    b.at = great || tense ? 9 : -.1
    b.force = 1
    b.burst = burst
    pull.fill(0, 4 * place(i), 4 * place(i) + 4)
    const { wrote: w, spine } = trees[tree].bundle((i / TREES | 0) as 0 | 1, 100 + seeds++, b.way.map(a => a.at), tile ? 2 : tense ? 2 : big ? 7 : 4, (tile ? .3 : tense ? .7 : big ? 1.05 : .8) * (great ? 1 : .85), big ? 1.1 : .75)
    b.middle = spine[spine.length >> 1]
    lay(tree, w)
  }
  function spawn(ends: Anchor[], lines: P3[][] | null, p: Poster, life: number, force: number, hue: number) {
    const k = next++ % ARCS, tree = k % TREES, slot = 2 + (k / TREES | 0), way = stand(ends, p), on = face(p)
    lines = lines && lines.map(l => { const n = l.findIndex(on); return n < 0 ? l : l.slice(0, n) }) // it stops before his face
    if (lines ? !lines.some(l => l.length > 1) : way.some(a => on(a.at))) return
    Object.assign(arcs[k], { ends: way, age: 0, life, force, gap: !lines, hue })
    lay(tree, lines ? trees[tree].creep(slot, seeds++, lines, force) : trees[tree].arc(slot, seeds++, way[0].at, way[1].at, force))
  }
  const edge = (p: Poster, pts: readonly P2[]) => pts.map(q => sheet(p, ...q))
  /** Small arcs that run away from a contact: along the letter, or over the outline of the person. */
  function ring(a: Anchor, p: Poster, force: number, hue: number) {
    const life = .3 + .16 * rand()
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

  /** One frame. `admit` asks the shared flash budget; the drop itself was paid for by its input. */
  return (b: Beat, p: Poster, admit: () => boolean) => {
    const { dt } = b, beats = dt * (b.bpm || 174) / 60, was = on, charged = tense, ground = sheet(p, 0, TALL)[1]
    wrote = []
    clock += dt * b.pace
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
    fuse = drop ? 0 : fuse + dt // the letters start to move one frame after the drop
    tense = !on && b.reveal <= 0 && gone > 2 && b.build > (tense ? .06 : .25)
    strain = tense && charged ? strain + beats : 0
    for (const x of all) { x.age += dt; x.at += dt / .15 }
    for (const x of arcs) x.age += dt
    for (let i = 0; i < HITS; i++) hit[4 * i + 2] += dt

    // The great strike: all six, one behind the other. On the drop, and later on the first kick of every phrase.
    const great = on && (!was || drop || since >= PHRASE - .5 && kick)
    if (great) {
      const lit = fuse < .3 || admit()
      since = 0
      all.forEach((x, i) => { x.wait = CASCADE[i]; x.next = lit ? 1 : was ? 0 : -1 }) // refused, the storm goes on as bright as it was
    }
    if (!on) for (const x of all) x.wait = -1
    all.forEach((x, i) => {
      if (x.wait < 0) return
      if (x.wait > 1e-6) { x.wait -= dt; if (x.wait > 1e-6) return }
      x.wait = -1
      strike(i, p, true, x.next)
      const end = x.way.at(-1)!
      ring(end, p, .6, HUE[i])
      if (i < GREAT) ring(end, p, .42, 1 - HUE[i])
      throwOff(end.at, i % 3 ? .5 : -.5, .9, i < GREAT ? 1 : .5, ground)
    })
    // Kick: a pulse runs along all of them, and one great bundle finds a new way. At rest a corner of a letter is struck.
    if (kick && !great && on && since > .3) {
      const i = turn++ % GREAT, x = all[i], small = GREAT + turn % (BOLTS - GREAT)
      for (const y of all) { y.at = -.1; y.force = .6 }
      for (const k of [i, small]) strike(k, p, false)
      ring(x.way.at(-1)!, p, .5, HUE[i])
      ring(all[small].way.at(-1)!, p, .35, HUE[small])
      throwOff(x.way.at(-1)!.at, i % 2 ? .5 : -.5, .8, .6, ground)
    } else if (kick && !on && !tense) {
      const [i, a] = away(p, () => { const i = [1, 5, 7, 2, 6, 0, 4, 3][turn++ % 8]; return [i, crown(i, turn % 2 ? .05 : .95)] as const }, q => where(q[1], p))
      ring(a, p, .34, turn % 2)
      const c = where(a, p)
      spawn([free(c[0] + (turn % 2 ? -1 : 1) * (.25 + .7 * rand()), 1.04), a], null, p, .2, .34, turn % 2)
      throwOff(c, turn % 2 ? -.4 : .4, .8, .16, ground)
      jump(min(i, 6), 30 + 170 * rand(), p, .16, .3, turn % 2)
    }
    // He has walked out, or an arm is somewhere else: the current does not hang in the air or stretch, it takes another way.
    if (on) all.forEach((x, i) => {
      const end = x.way.at(-1), r = end?.row === undefined ? null : p.person?.[end.row]
      if (end?.row !== undefined && x.wait < 0 && x.age > .15 && !(r && Math.abs(r[end.left ? 1 : 2] - end.at[0]) < .4)) strike(i, p, false)
    })
    // Snare: a short arc from letter to letter, and in the hold a smaller bundle strikes somewhere else.
    if (snare && on && !great && since > .3) strike(GREAT + (turn + 1) % (BOLTS - GREAT), p, false)
    if (snare) for (let n = 0; n < (on ? 2 : 1); n++) {
      const y = 40 + 160 * rand(), at = jump(away(p, () => floor(rand() * 7), i => sheet(p, ...bridge(i, i + 1, y)[0])), y, p, on ? .26 : .34, .55, n)
      if (!n) throwOff(at, .2, .6, .16, ground)
    }
    // Hats, a loud bass, and a build that charges the word: thin arcs creep along the edges.
    const load = on ? 0 : smooth(b.build / .4)
    for (let n = hat ? on ? 3 : 2 : +(rand() < dt * (7 * b.bass + 9 * load)); n > 0; n--) {
      const i = floor(rand() * 8), { box } = GLYPHS[i], x = box[0] + rand() * (box[2] - box[0]), y = box[1] + rand() * (box[3] - box[1]), way = walk(i, x, y, rand() < .5 ? 20 : -20)
      spawn([metal(i, way[0])], [edge(p, way)], p, on ? .2 + .16 * rand() : .3 + .3 * rand(), .4 + .1 * load, floor(rand() * 2))
    }
    // The build: from both sides the leaders feel for him, in steps, and every two beats they try again and come nearer.
    const tries = floor(strain / 2), way = strain - 2 * tries
    if (tense && way < beats) for (const i of [0, 1]) strike(i, p, false)
    if (!on && was && b.reveal > 0) for (const x of all.slice(0, 4)) if (x.age < 90) throwOff(x.middle, 0, -.2, .9, ground)

    const reach = min(.84, .5 + .09 * tries) * min(1, (1 + floor(way * 5)) / 6), breath = smooth(strain / 1.5) * (1 - smooth((way - 1.7) / .25)), dying = leaving ? min(1, b.reveal) ** 1.5 : 0
    touch.fill(0)
    all.forEach((x, i) => {
      const k = 4 * place(i), steady = STEADY[i], fresh = x.burst > 0 ? exp(-max(0, x.age - .08) / .26) : 0, held = x.burst < 0 ? steady * smooth(x.age / .8) : steady + (1.05 - steady) * fresh, end = x.way.at(-1)
      const light = x.shown = x.wait > 0 ? x.shown : on ? held * (1 + .05 * sin(clock * 29 + 2 * i)) : tense && i < 2 ? (.3 + .15 * min(1, strain / 24)) * breath : leaving ? held * dying : 0
      const pulse = on && x.at < 1.5 ? x.force : 0
      arc.set([light, tense ? reach : min(1.05, x.age / .045 + .25), 0, (i < GREAT ? 1.05 : .72) * (tense ? .5 : .85 + .35 * fresh)], k)
      run.set([x.at, pulse, tense ? .012 : .036, HUE[i] + (end?.letter === undefined ? 0 : 2)], k)
      if (!end) return
      const [x_, y_] = where(end, p), dx = x_ - end.at[0], dy = y_ - end.at[1]
      // The word comes to the bolt, not the bolt to the word. An arm takes its end along.
      const home = end.letter !== undefined ? smooth((b.reveal - .85) / .15) : 1, ease = end.letter !== undefined ? 1 : 1 - exp(-dt / .05)
      pull[k + 2] += (dx * home - pull[k + 2]) * ease
      pull[k + 3] += (dy * home - pull[k + 3]) * ease
      if (i < GREAT && end.row !== undefined && p.person) touch.set([end.at[0] + pull[k + 2], end.at[1] + pull[k + 3], on ? light * (.35 + .9 * exp(-x.age / .12)) : 0, 0], 4 * i)
    })
    arcs.forEach((x, n) => {
      const k = 4 * (n % TREES * SLOTS + 2 + (n / TREES | 0)), t = x.age / x.life, fade = 1 - max(0, t - .5) / .5
      arc.set(t >= 1 ? [0, 0, 0, 1] : x.gap ? [fade * (on ? 1 : .8), min(1.05, x.age / .03), 0, 1] : [fade * (on ? 1 : .8), min(1.05, t * 1.8), max(0, 1.5 * t - .5), 1], k)
      run.set([9, 0, .004, x.hue], k)
      if (t < 1) pull.set([x.ends[0], x.ends.at(-1)!].flatMap(a => { const q = where(a, p); return [q[0] - a.at[0], q[1] - a.at[1]] }), k)
    })
    return { trees, arc, run, pull, hit, out, touch, wrote, clock, on, great, torn: leaving ? smooth(1.5 * (1 - b.reveal)) : 0, charge: charge += ((on ? 1 : leaving ? b.reveal : .4 * load) - charge) * (1 - exp(-dt / .06)) }
  }
}
export type Storm = ReturnType<ReturnType<typeof teslaStorm>>
