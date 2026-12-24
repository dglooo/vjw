// The geometry of a grabbed camera frame, pure (plan_multicam_cp1 S1.1; measured in multicam_spike_2026-12-24 §2, §3).
// Chrome scales a camera track by the frame's display size only: a 1920 × 1080 camera asked for 1280 × 720 keeps all its
// pixels. MediaPipe sizes its input by the display size and gets the pixels, so the face and hand points land about a
// quarter of the frame off. grabInit() makes the two sizes equal.
export type Rect = { x: number; y: number; width: number; height: number }
export type Crop = { zoom: number; panX: number; panY: number } // identity { 1, 0, 0 }; mapped in S6.1
export type Geom = { visible: Rect; coded: [number, number]; display: [number, number]; rotation: number; flip: boolean }

export const geomOf = (f: VideoFrame): Geom => {
  const { rotation, flip } = f as VideoFrame & { rotation?: number; flip?: boolean } // not in TypeScript's lib.dom yet
  return { visible: f.visibleRect!, coded: [f.codedWidth, f.codedHeight], display: [f.displayWidth, f.displayHeight], rotation: rotation ?? 0, flip: flip ?? false }
}

const even = (n: number) => 2 * Math.round(n / 2)

/** The options that regrab the whole frame at the size of its pixels; null: the frame stays as it is. That is one turned
 *  by 90° or 270° (Chrome 159 and the spec read an explicit size differently), and one whose pixels are not square (an
 *  anamorphic clip): only its display size tells the picture's shape, which the scenes read as cam.w / cam.h. An odd
 *  origin or a rect past the coded size makes the VideoFrame constructor throw, so the rect is even and clamped. */
// ponytail: the points of an anamorphic clip stay off, as before (12 % of the frame at 4:3 pixels); to fix them, give the
// workers the pixels' size and the page the display size
export function grabInit({ visible, coded, display, rotation }: Geom): VideoFrameInit | null {
  const pixel = (display[0] * visible.height) / (display[1] * visible.width) // a pixel's width / height; 1 % is for Chrome's rounding of the rect
  if (rotation % 180 || Math.abs(pixel - 1) > 0.01) return null
  const x = even(visible.x), y = even(visible.y)
  const width = Math.min(even(visible.width), coded[0] - x), height = Math.min(even(visible.height), coded[1] - y)
  return { visibleRect: { x, y, width, height }, displayWidth: width, displayHeight: height }
}
