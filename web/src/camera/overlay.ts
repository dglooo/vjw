// The camera overlay (plan_camera_overlay S1.1, Variant B): one look over every scene. This step lands the look data
// (design _b) and the switch with its flash bound, rule I-OV1 (_response_c §R1): the overlay's light is one number k
// (0..1) that moves only in whole linear ramps of RAMP, each started ≥ GAP after the previous start, so any closed 1 s
// holds ≤ 3 runs (≤ 1.5 flashes/s; the app's cap is WCAG = 3, post.ts). No caller writes k: the key, a pad, the
// button, a look pick, a camera drop and an editor screen only change `want` (_response_e §R2).
import * as users from './users' // users.use(): a bare use() reads as React's hook to the rules-of-hooks lint

/** One look: the whole plate as data (design _b). `frame` and `line` take native/frame's names, units and shape
 *  indices (scenes/frame.ts: 0 rect, 1 rounded rect, 2 circle, 3 hexagon, 4 n-gon; `size` of the stage's height, x
 *  and y of the stage, y up). Pixel order, bottom to top: scene, backdrop, camera picture, line and glow. */
export type OverlayLook = {
  person: 'off' | 'full' | 'cut' // no picture · the whole picture · the person only (needs the mask)
  popout: boolean // 'cut' only: the frame does not clip the person; the person covers the line
  backdrop: [number, number, number, number] // plate colour, straight RGBA; a = 0 leaves the scene visible
  side: 'in' | 'out' // plate inside the frame (camera in a frame) · outside it (the show in a window)
  frame: { shape: number; sides: number; round: number; size: number; aspect: number; x: number; y: number; rotation: number }
  line: { width: number; color: [number, number, number]; glow: number }
  cam: { x: number; y: number; zoom: number } // crop of the picture inside the plate
  scene: { x: number; y: number; zoom: number } // the scene's centre and scale; identity = .5, .5, 1
}

// ⚠️ Assumption, needs confirmation: every value is a start value until the user's screenshot (D4); the aspects of
// `window` and `half` assume a 16:9 stage. Plain objects, read every frame, not frozen: tuning is live (plan _b).
// The first row is the fallback for an unknown name.
export const LOOKS: Record<string, OverlayLook> = {
  corner: { // a circle, bottom right: the whole picture
    person: 'full', popout: false, backdrop: [0, 0, 0, 1], side: 'in',
    frame: { shape: 2, sides: 5, round: 0, size: 0.34, aspect: 1, x: 0.86, y: 0.22, rotation: 0 },
    line: { width: 0.006, color: [0.2, 0.85, 1], glow: 0.8 },
    cam: { x: 0.5, y: 0.5, zoom: 1.4 }, scene: { x: 0.5, y: 0.5, zoom: 1 },
  },
  card: { // a rounded portrait card, bottom right: the cut person on a colour
    person: 'cut', popout: false, backdrop: [0.1, 0.04, 0.22, 1], side: 'in',
    frame: { shape: 1, sides: 5, round: 0.25, size: 0.56, aspect: 0.75, x: 0.83, y: 0.32, rotation: 0 },
    line: { width: 0.006, color: [1, 0.35, 0.75], glow: 0.6 },
    cam: { x: 0.5, y: 0.5, zoom: 1.2 }, scene: { x: 0.5, y: 0.5, zoom: 1 },
  },
  window: { // the whole scene in a window (scene.zoom = the frame's size) over the whole picture
    person: 'full', popout: false, backdrop: [0, 0, 0, 1], side: 'out',
    frame: { shape: 1, sides: 5, round: 0.06, size: 0.6, aspect: 1.78, x: 0.62, y: 0.6, rotation: 0 },
    line: { width: 0.004, color: [1, 1, 1], glow: 0.4 },
    cam: { x: 0.5, y: 0.5, zoom: 1 }, scene: { x: 0.62, y: 0.6, zoom: 0.6 },
  },
  half: { // the picture in the left half (the frame's right edge at x .5); the scene re-centred on the right half
    person: 'full', popout: false, backdrop: [0, 0, 0, 1], side: 'in',
    frame: { shape: 0, sides: 5, round: 0, size: 1.2, aspect: 0.89, x: 0.2, y: 0.5, rotation: 0 },
    line: { width: 0.004, color: [1, 1, 1], glow: 0.3 },
    cam: { x: 0.5, y: 0.5, zoom: 1 }, scene: { x: 0.75, y: 0.5, zoom: 1 },
  },
  cutout: { // frame = the stage (bigger than any stage up to 4:1), no line: the cut person over the scene
    person: 'cut', popout: false, backdrop: [0, 0, 0, 0], side: 'in',
    frame: { shape: 0, sides: 5, round: 0, size: 1.2, aspect: 4, x: 0.5, y: 0.5, rotation: 0 },
    line: { width: 0, color: [1, 1, 1], glow: 0 },
    cam: { x: 0.5, y: 0.5, zoom: 1 }, scene: { x: 0.5, y: 0.5, zoom: 1 },
  },
}

/** I-OV1's two knobs (s, real time; D8): module constants, so no look can change the bound. GAP's floor is 0.39 s
 *  (3 × GAP > 1.16 s); T-OV1 asserts ramp starts ≥ 0.5 s apart. */
export const RAMP = 0.2, GAP = 0.5

export type SwitchIn = { on: boolean; pick: string; editing: boolean; picture: boolean }
/** `shown`: the look the pass draws; `started`: the last ramp's start (s; -Infinity before the first); `dir`: the
 *  running ramp, 0 = none. */
export type Switch = { k: number; shown: string; held: boolean; started: number; dir: -1 | 0 | 1 }

const cut = (look: string) => LOOKS[look].person === 'cut'

/** One frame of the switch (§R1 rules 1–6, §R2 rules 1–4). Pure; `t` = real seconds, not the music clock. */
export function stepSwitch(prev: Switch, i: SwitchIn, t: number): Switch {
  let { k, shown, started, dir } = prev
  if (dir) { // a running ramp is never stopped and never turned
    const f = Math.min(1, (t - started) / RAMP)
    k = dir > 0 ? f : 1 - f
    if (f === 1) dir = 0
  }
  if (k === 0) shown = i.pick // a look changes only while no part of it is drawn
  const want = i.on && !i.editing && shown === i.pick && (LOOKS[shown].person === 'off' || i.picture)
  if (!dir && k !== (want ? 1 : 0) && t - started >= GAP) {
    started = t
    dir = want ? 1 : -1
  }
  const held = (k > 0 || (i.on && !i.editing)) && (cut(shown) || cut(i.pick))
  return { k, shown, held, started, dir }
}

let release: (() => void) | null = null

/** The overlay's ONE mask handle (§R2 rule 4): taken when `held` turns true, released when it turns false (no linger,
 *  D7). camera.ts keeps the worker while any handle is held, so a scene's teardown or prepare() cannot retire it. */
export function hold(held: boolean) {
  if (held) release ??= users.use(true)
  else {
    release?.()
    release = null
  }
}
