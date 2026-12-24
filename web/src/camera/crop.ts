// The geometry of a grabbed camera frame, pure (plan_multicam_cp1 S1.1, cp6 S6.1; measured in multicam_spike_2026-12-24 §2, §3).
// Chrome scales a camera track by the frame's display size only: a 1920 × 1080 camera asked for 1280 × 720 keeps all its
// pixels. MediaPipe sizes its input by the display size and gets the pixels, so the face and hand points land about a
// quarter of the frame off. grabInit() makes the two sizes equal.
export type Rect = { x: number; y: number; width: number; height: number }
export type Crop = { zoom: number; panX: number; panY: number } // zoom 1 = the whole picture, whatever the pans; frameSettings.ts has the ranges
export type Geom = { visible: Rect; coded: [number, number]; display: [number, number]; rotation: number; flip: boolean }

export const geomOf = (f: VideoFrame): Geom => {
  const { rotation, flip } = f as VideoFrame & { rotation?: number; flip?: boolean } // not in TypeScript's lib.dom yet
  return { visible: f.visibleRect!, coded: [f.codedWidth, f.codedHeight], display: [f.displayWidth, f.displayHeight], rotation: rotation ?? 0, flip: flip ?? false }
}

const even = (n: number) => 2 * Math.round(n / 2)

/** The part of a w × h picture that a crop shows, in its pixels, with the signs of the frame editor (frameSettings.ts
 *  transform): panX 1 = the right edge, panY 1 = the top. */
export function cropRect({ zoom, panX, panY }: Crop, w: number, h: number): Rect {
  const width = w / zoom, height = h / zoom
  return { x: ((w - width) * (1 + panX)) / 2, y: ((h - height) * (1 - panY)) / 2, width, height }
}

/** The options that regrab the frame, or the crop's part of what it shows, at the size of its pixels; null: the whole frame
 *  stays as it is. That is one turned by 90° or 270° (Chrome 159 and the spec read an explicit size differently), and one
 *  whose pixels are not square (an anamorphic clip): only its display size tells the picture's shape, which the scenes read
 *  as cam.w / cam.h. A crop of those two gets no size: Chrome scales theirs with the rect. An odd origin or a rect past the
 *  coded size makes the VideoFrame constructor throw, so the rect is even and stays inside the whole frame's. */
// ponytail: the points of an anamorphic clip stay off, as before (12 % of the frame at 4:3 pixels); to fix them, give the
// workers the pixels' size and the page the display size
export function grabInit({ visible, coded, display, rotation, flip }: Geom, c: Crop = { zoom: 1, panX: 0, panY: 0 }): VideoFrameInit | null {
  const pixel = (display[0] * visible.height) / (display[1] * visible.width) // a pixel's width / height; 1 % is for Chrome's rounding of the rect
  const keep = rotation % 180 !== 0 || Math.abs(pixel - 1) > 0.01
  if (keep && c.zoom === 1) return null
  const x0 = even(visible.x), y0 = even(visible.y)
  const w = Math.min(even(visible.width), coded[0] - x0), h = Math.min(even(visible.height), coded[1] - y0)
  // Chrome turns the coded picture clockwise, then mirrors it. Undone on the pans, the crop is one of the coded picture.
  let panX = flip ? -c.panX : c.panX, panY = c.panY
  for (let a = rotation; a > 0; a -= 90) [panX, panY] = [-panY, panX]
  const r = cropRect({ zoom: c.zoom, panX, panY }, w, h)
  const x = x0 + even(r.x), y = y0 + even(r.y)
  const width = Math.min(even(r.width), x0 + w - x), height = Math.min(even(r.height), y0 + h - y)
  const visibleRect = { x, y, width, height }
  return keep ? { visibleRect } : { visibleRect, displayWidth: width, displayHeight: height }
}
