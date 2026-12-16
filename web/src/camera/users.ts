// The mask-user counter (CP1 contract rev 2, K-3 + K-11): pure, no page, no GL. camera.ts's tick() wants a host while
// count() > 0 && cam.live; a take and a release inside one task never reach tick and spawn nothing.
let n = 0

/** One mask consumer's claim (`mask` false claims nothing); the returned release is idempotent. */
export function use(mask: boolean): () => void {
  if (!mask) return () => {}
  n++
  let held = true
  return () => {
    if (held) n--
    held = false
  }
}

/** The mask users now (`__cam.users()`). */
export const count = () => n

// The points claim (tracking CP2, design P1 + rev 2 §R5): a live count per family behind one switch that starts off.
// The points lane is wanted while need() > 0 && cam.live; claims still count while the switch is off.
export const HANDS = 1, FACE = 2
let hands = 0, face = 0, on = false

/** One points consumer's claim (`bits` of HANDS | FACE; 0 claims nothing); the returned release is idempotent, as use(). */
export function usePoints(bits: number): () => void {
  const add = (k: number) => {
    if (bits & HANDS) hands += k
    if (bits & FACE) face += k
  }
  add(1)
  let held = true
  return () => {
    if (held) add(-1)
    held = false
  }
}

/** The points switch (§R5): the store's setter calls it, nothing else does. */
export function setPoints(v: boolean) {
  on = v
}

/** The families wanted now: 0 while the switch is off, else the OR of the live claims. */
export const need = () => (on ? (hands > 0 ? HANDS : 0) | (face > 0 ? FACE : 0) : 0)
