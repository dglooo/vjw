// МНОГОРУКОСТЬ · where his arms are. The outline of the camera on a coarse grid: head, shoulders, and for each side the way along the arm
// out to the fingertips. Pure logic, no GL. All lengths are heights of the picture, y goes down.
export interface Bits { w: number; h: number; data: Uint8Array }
export interface Head { x: number; top: number; half: number }
export interface Arm { hand: readonly [number, number]; dir: readonly [number, number]; elbow: readonly [number, number]; good: number; lift: number }
const W = 96, H = 54
const { abs, hypot, max, min } = Math
const ramp = (a: number, b: number, x: number) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
export const REACH = 5.6 // heads (half its width) from the elbow to the fingertips

export function arms() {
  const on = new Uint8Array(W * H), far = new Float32Array(W * H), from = new Int16Array(W * H), queue = new Int16Array(W * H)
  let head: Head = { x: .89, top: .12, half: .11 }, sure = 0
  const was: [number, number][] = [[0, 0], [0, 0]], rush = [9, 9] // where each hand was, how it hurries
  /** `aspect` of the picture; `cx`, `cy` the middle of the outline 0..1. Null: nobody can be measured in this picture. */
  return (bits: Bits, aspect: number, cx: number, cy: number, fresh: boolean): { head: Head; sides: [Arm | null, Arm | null] } | null => {
    const cw = aspect / W, ch = 1 / H
    for (let y = 0; y < H; y++) {
      const row = Math.floor((y + .5) / H * bits.h) * bits.w
      for (let x = 0; x < W; x++) on[y * W + x] = +(bits.data[row + Math.floor((x + .5) / W * bits.w)] > 120)
    }
    // Up through the middle of him to the crown, wherever he leans; a small hole does not stop it.
    if (fresh) sure = 0
    const run = (x: number, y: number) => {
      for (const o of [0, -1, 1, -2, 2]) if (x + o >= 0 && x + o < W && on[y * W + x + o]) {
        let a = x + o, b = a
        while (a > 0 && on[y * W + a - 1]) a--
        while (b < W - 1 && on[y * W + b + 1]) b++
        return [a, b] as const
      }
      return null
    }
    let c = min(W - 1, Math.floor(cx * W)), y = min(H - 1, Math.floor(cy * H)), top = H, hole = 0
    const rows: [number, number][] = []
    for (; y >= 0 && hole < 3; y--) {
      const at = run(c, y)
      hole = at ? 0 : hole + 1
      if (!at) continue
      const mid = (at[0] + at[1]) / 2
      c = Math.round(min(c + 1, max(c - 1, mid)))
      top = y
      rows.unshift([(at[1] - at[0] + 1) / 2 * cw, (mid + .5) * cw])
    }
    if (rows.length < 5) return null
    // The head is as wide as most rows below the crown; hands at the face only ever make it wider.
    const wide = rows.slice(2, 10)
    wide.sort((a, b) => a[0] - b[0])
    const [half, mid] = wide[Math.floor(wide.length * .4)] ?? [head.half, head.x]
    const size = min(.3, max(.03, half)), k = sure < 6 ? .5 : size < head.half ? .12 : .015, q = sure < 3 ? 1 : abs(size / head.half - 1) < .35 ? .16 : .06
    head = sure ? { x: head.x + (mid - head.x) * q, top: head.top + (top * ch - head.top) * .16, half: head.half + (size - head.half) * k } : { x: mid, top: top * ch, half: size }
    sure++
    const { half: h } = head, neck = head.top + 3.5 * h
    const side = (s: -1 | 1): Arm | null => {
      const sx = head.x + s * 2.5 * h, sy = head.top + 4.3 * h
      far.fill(-1)
      let n = 0, tip = -1, best = 9
      const free = (x: number, y: number) => {
        if (!on[y * W + x]) return false
        const dx = ((x + .5) * cw - head.x) * s, py = (y + .5) * ch
        return dx > (py > neck ? 2.15 : 1.45) * h
      }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (free(x, y)) {
        const d = hypot((x + .5) * cw - sx, (y + .5) * ch - sy)
        if (d < best) { best = d; tip = y * W + x }
      }
      if (tip < 0 || best > 2.2 * h) return null
      far[tip] = 0
      from[tip] = -1
      queue[n++] = tip
      // Outwards along the flesh; the last one to be reached is a fingertip.
      for (let i = 0; i < n; i++) {
        const at = queue[i], x = at % W, y = (at - x) / W
        for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          const nx = x + ox, ny = y + oy, to = ny * W + nx
          if (nx < 0 || ny < 0 || nx >= W || ny >= H || far[to] >= 0 || !free(nx, ny)) continue
          far[to] = far[at] + hypot(ox * cw, oy * ch)
          from[to] = at
          queue[n++] = to
        }
      }
      const spot = (i: number) => [(i % W + .5) * cw, (Math.floor(i / W) + .5) * ch] as const
      // Fingertips are high and far out: an elbow that hangs lower down is not a hand.
      let high = -1
      for (let i = 0; i < n; i++) {
        const v = far[queue[i]] - .55 * spot(queue[i])[1]
        if (v > high || i === 0) { high = v; tip = queue[i] }
      }
      const hand = spot(tip), length = far[tip]
      let back = tip
      while (from[back] >= 0 && hypot(spot(back)[0] - hand[0], spot(back)[1] - hand[1]) < REACH * .8 * h) back = from[back]
      const elbow = spot(back), dx = hand[0] - elbow[0], dy = hand[1] - elbow[1], d = hypot(dx, dy) || 1
      const edge = min(hand[0], aspect - hand[0], hand[1]) / h
      // How sure the outline is round the hand: a quick one is only a cloud.
      let clear = 0, m = 0
      for (let oy = -8; oy <= 8; oy += 2) for (let ox = -8; ox <= 8; ox += 2) {
        const x = Math.floor((hand[0] / aspect + ox / 90 * h * 3 / aspect) * bits.w), y = Math.floor((hand[1] + oy / 90 * h * 3) * bits.h)
        if (x < 0 || y < 0 || x >= bits.w || y >= bits.h) continue
        clear += abs(bits.data[y * bits.w + x] / 127.5 - 1)
        m++
      }
      const lift = (sy - hand[1]) / h, i = s > 0 ? 1 : 0
      rush[i] = max(hypot(hand[0] - was[i][0], hand[1] - was[i][1]) / h, .6 * rush[i])
      was[i] = [hand[0], hand[1]]
      return { hand, elbow, dir: [dx / d, dy / d], lift, good: ramp(3.4, 6, length / h) * ramp(2, 4.2, d / h) * ramp(-3, 2.5, lift) * ramp(.05, .6, edge) * ramp(.35, .75, m ? clear / m : 0) * ramp(2, .9, rush[i]) }
    }
    return { head, sides: [side(-1), side(1)] }
  }
}
