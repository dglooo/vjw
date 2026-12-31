// The mask-user counter (CP1 contract rev 2, K-3 + K-11): pure, no page, no GL. camera.ts's tick() wants a host while
// count() > 0 && cam.live; a take and a release inside one task never reach tick and spawn nothing.
import type { MaskMode } from '../doc'
import { readsCamera, type ToyPass } from '../fx/toy'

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

// A prepared scene can hold leases off stage. Only a drawn layer reserves the picture, using this draw's
// uniforms (defaults, bindings, glides and temporary cue values), regardless of person presence or opacity.
type StageNode = { def: { id: string }; u: Record<string, unknown>; toy?: readonly ToyPass[] }
function cameraImage(node: StageNode | null) {
  if (!node) return false
  if (node.toy) return readsCamera(node.toy)
  const { def, u } = node
  switch (def.id) {
    case 'native/negative-type': return u.style === 0
    case 'native/slit-vision': return u.gaze === false
    case 'native/dead-signal': return Number(u.reflection) > 0
    case 'native/black-gravity': case 'native/stereo-lenses': case 'native/split-flap':
    case 'native/facets': case 'native/unzip': case 'native/shadow': case 'native/short-circuit': case 'native/cinder': case 'native/latemirrors': case 'native/manyhands': case 'native/atletika-volt':
      return Number(u.camera) > 0
    case 'native/camera': case 'native/outline': case 'native/face-cuts': case 'native/echo-skin':
    case 'native/portal': case 'native/echo': case 'native/iris-core': case 'native/atletika-dj':
    case 'native/ridgeline': case 'native/canopy-cam': case 'native/escape-cam': case 'native/black-box': case 'native/black-box-tesseract':
    case 'native/black-box-live': case 'native/black-box-red-shift-three':
      return true
    default: return false
  }
}

/** A mask or silhouette still reserves the picture, but has no colour input to treat. */
export function cameraRGB(node: StageNode) {
  if (node.toy) return node.toy.some(p => p.channels.includes('camera'))
  switch (node.def.id) {
    case 'native/outline': case 'native/iris-core': return false
    case 'native/cinder': case 'native/latemirrors': case 'native/manyhands': case 'native/atletika-volt': return Number(node.u.camera) > .5
    default: return cameraImage(node)
  }
}

let claim: (() => void) | undefined
export function onStageCamera(fn: () => void) {
  claim = fn
}

export function stageLayer(layer: { mask?: MaskMode; nodes: readonly (StageNode | null)[] }) {
  if (layer.mask || layer.nodes.some(cameraImage)) claim?.()
}
