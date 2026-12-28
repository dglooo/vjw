// The library's tile stills (2b S3.3, design S6, Variant B): a bake queue renders each block's tile scene on its own
// tile() instance (live.ts), K frames at dt 1/60 on the live Sources and audio textures, then reads it back
// asynchronously (a pixel-pack buffer behind a fence, MDN's pattern) into an ImageData kept for the session. The hovered
// tile (S3.4) runs live on one more instance, its frames read back the same way. App.ts calls frame() before the live
// render, editor only; Library.tsx hands over the blocks, which tiles are on screen and the hovered one.
import { bindFramebufferInfo } from 'twgl.js'
import type { Sources } from '../bind'
import type { SceneDoc } from '../doc'
import type { FrameInput } from '../frame'
import { catalog, toyDef } from '../fx/catalog'
import type { EffectDef, ShaderDef } from '../fx/types'
import { gl, programAsync, renderTarget, type Target } from '../gl/engine'
import { gpu, live, tile, type Live } from '../gl/live'
import type { NativeDef } from '../gl/scene'
import { store } from '../store'

export const W = 320 // a still's px (rows bottom-up: the canvases flip them, CSS scaleY(-1))
export const H = 180
export const SLICE = 6 // tile-frames per rAF
export const LATE = 0.02 // s: a frame longer than this was late; the rAF after it bakes nothing
const DT = 1 / 60

/** A tile waiting for its still: its doc as queued, `left` frames to render, `ready` once its shaders compiled,
 *  `milk` when a milk/* node is in it, `live` its tile() instance once its bake started, `waited` once it waited for its
 *  natives' warm() (park()). */
export interface Job { id: string; doc: SceneDoc; left: number; ready: boolean; milk: boolean; live?: Live; waited?: boolean }

const nodes = (doc: SceneDoc) => doc.layers.flatMap((l) => [l.gen, ...l.fx])
export const hasMilk = (doc: SceneDoc) => nodes(doc).some((n) => n.ref.startsWith('milk/'))

/** K (design S6): 1 frame when no node is a native or has a persistent pass, else 90 (trails and rings need their
 *  history). A toy (not in the catalog) is one plain pass. */
export function bakeFrames(doc: SceneDoc, cat: ReadonlyMap<string, EffectDef>): number {
  const deep = nodes(doc).some((n) => {
    const d = cat.get(n.ref)
    return !!d && ('create' in d || !!(d as ShaderDef).passes?.some((p) => p.persistent))
  })
  return deep ? 90 : 1
}

/** This rAF's bake (design S6) as [job, frames] runs: nothing on the rAF after a late frame; else ≤ SLICE
 *  tile-frames over the ready jobs, the started one first (so ≤ 1 bake instance is alive), then the visible ones, then
 *  the rest, each in queue order. */
export function nextSlice(queue: readonly Job[], dt: number, visible: ReadonlySet<string>): [Job, number][] {
  const out: [Job, number][] = []
  if (dt > LATE) return out
  const rank = (j: Job) => (j.live ? 2 : visible.has(j.id) ? 1 : 0)
  let budget = SLICE
  for (const j of queue.filter((x) => x.ready).sort((a, b) => rank(b) - rank(a))) {
    if (!budget) break
    const n = Math.min(j.left, budget)
    out.push([j, n])
    budget -= n
  }
  return out
}

/** `id` into the queue with `doc`, unless a job for it waits there already (a started one bakes on, this one after
 *  it). Its shaders compile off the main thread first (programAsync); one that fails leaves the tile without a still. */
export function requeue(queue: Job[], id: string, doc: SceneDoc, cat: ReadonlyMap<string, EffectDef>, compile: (doc: SceneDoc) => Promise<unknown>) {
  if (queue.some((j) => j.id === id && !j.live)) return
  const j: Job = { id, doc, left: bakeFrames(doc, cat), ready: false, milk: hasMilk(doc) }
  queue.push(j)
  compile(doc).then(
    () => (j.ready = !gpu.ended()),
    () => { if (queue.includes(j)) queue.splice(queue.indexOf(j), 1) },
  )
}

const compile = (doc: SceneDoc) =>
  gpu.run(doc.id, () => Promise.all(
    nodes(doc)
      .map((n) => (n.ref.startsWith('toy/') ? toyDef(n) : catalog.get(n.ref)))
      .filter((d): d is ShaderDef => !!d && 'fs' in d)
      .map((d) => programAsync(d.vs, d.fs, d.id.startsWith('toy/'))), // a toy's: the bounded cache (engine.ts), where node() looks
  ))

const docs = new Map<string, SceneDoc>() // every block the library listed: what its tile renders
const cache = new Map<string, ImageData>()
const queue: Job[] = []
const reads: { id: string; pbo: WebGLBuffer; sync: WebGLSync }[] = [] // in flight, oldest first
const spare: WebGLBuffer[] = [] // pixel-pack buffers done with
const subs = new Set<() => void>()
/** The tiles on screen (Library.tsx's IntersectionObserver): baked first. */
export const visible = new Set<string>()
const tf = {} as FrameInput // the tile frames' input: the live one at dt 1/60
let acc: Target | undefined // the W×H target the bake and the hovered tile draw into, made at the first frame
let lookup: ((id: string) => SceneDoc | undefined) | null = null
let prev = 0 // the last frame's time, s
/** The hovered tile (S3.4): `n` its frames so far, `live` its tile() instance once it drew. */
let hot: { id: string; doc: SceneDoc; milk: boolean; n: number; live?: Live } | undefined

/** GPU3D N7: a tile whose every generator is hidden would bake black. Its instance goes and the job waits off the slice
 *  for its natives' warm() (native/model's: the load), then bakes once from the start. Still hidden after that (a
 *  failed load, the camera off) it leaves the queue: no still, the name tile stays. */
function park(j: Job) {
  j.live!.dispose()
  j.live = undefined
  j.left = bakeFrames(j.doc, catalog)
  if (j.waited) return void queue.splice(queue.indexOf(j), 1)
  j.ready = false
  j.waited = true
  void gpu.run(j.doc.id, () => Promise.all(nodes(j.doc).map((n) => (catalog.get(n.ref) as NativeDef | undefined)?.warm?.()))).then(() => (j.ready = !gpu.ended()))
}

/** acc's pixels into a pixel-pack buffer, then a fence: poll() reads them once the GPU got there (no stall). */
function read(id: string) {
  let pbo = spare.pop()
  if (!pbo) {
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, (pbo = gl.createBuffer()))
    gl.bufferData(gl.PIXEL_PACK_BUFFER, W * H * 4, gl.STREAM_READ)
  } else gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo)
  bindFramebufferInfo(gl, acc)
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, 0)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
  reads.push({ id, pbo, sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)! })
}

/** The signalled readbacks (fences signal in order: up to the first one still pending) into the cache, opaque as the
 *  stage (alpha: false) shows them; one wake-up per still. */
function poll() {
  while (reads.length) {
    const r = reads[0]
    const st = gl.clientWaitSync(r.sync, 0, 0)
    if (st === gl.TIMEOUT_EXPIRED) return
    reads.shift()
    gl.deleteSync(r.sync)
    spare.push(r.pbo)
    if (st === gl.WAIT_FAILED) continue
    const img = new ImageData(W, H)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.pbo)
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, img.data)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255
    cache.set(r.id, img)
    subs.forEach((cb) => cb())
  }
}

/** The bake and the hovered tile (frozen contract CP3). */
export const tiles = {
  allow: (() => true) as (id: string) => boolean,
  selected: '',
  inStudio: () => !!lookup,
  studio(get: typeof lookup) {
    tiles.pause()
    visible.clear()
    tiles.selected = ''
    lookup = get
  },
  /** Studio only admits work inside an eligible program draw. Inherited editor jobs stay
   *  queued, even across a MilkDrop fade. Only one active instance, including after a scroll. */
  frame(f: FrameInput, s: Sources, interval = f.time - prev, half = false, blocked = false) {
    if (gpu.ended()) return
    prev = f.time
    poll()
    let slice: [Job, number][]
    if (lookup) {
      if (blocked || interval > (half ? 2 : 1) * LATE) return
      const ids = [tiles.selected, ...visible]
      for (const id of ids) {
        if (!id || docs.has(id) || !tiles.allow(id)) continue
        const scene = lookup(id)
        if (!scene || hasMilk(scene)) continue
        tiles.want([{ id, scene }])
        break
      }
      const active = queue.find(j => j.live)
      const eligible = (j: Job) => j.ready && !j.milk && tiles.allow(j.id)
      const chosen = queue.find(j => j.id === tiles.selected && eligible(j))
        ?? (active && visible.has(active.id) && eligible(active) ? active : queue.find(j => visible.has(j.id) && eligible(j)))
      if (active && active !== chosen) tiles.pause()
      if (!chosen) return
      slice = [[chosen, Math.min(3, chosen.left)]]
    } else {
      const id = store.getSnapshot().edited
      const milk = !!id && hasMilk(live(id).doc)
      slice = nextSlice(milk ? queue.filter(j => j.live || !j.milk) : queue, half ? interval / 2 : interval, visible)
      if (hot?.milk && milk) {
        hot.live?.dispose()
        hot.live = undefined
      }
      if (!acc) (acc = renderTarget()).fit(W, H)
      if (hot && !(hot.milk && milk)) {
        hot.live ??= tile(hot.doc, W, H)
        hot.live.render(f, s, acc)
        if (gpu.ended()) return
        if (hot.n++ % 3 === 0 && !hot.live.hidden()) gpu.run(hot.id, () => read(hot!.id))
      }
    }
    if (!slice.length) return
    if (!acc) (acc = renderTarget()).fit(W, H)
    Object.assign(tf, f).dt = DT
    for (const [j, n] of slice) {
      if (gpu.ended()) return
      j.live ??= tile(j.doc, W, H)
      if (gpu.ended()) return
      if (j.live.loadingWorld()) {
        // Decoded candidates need a draw to finish. Keep the tile until every actor has settled.
        j.live.render(tf, s, acc)
        continue
      }
      if (j.live.hidden()) {
        park(j)
        continue
      }
      for (let i = 0; i < n; i++) j.live.render(tf, s, acc)
      if (gpu.ended()) return
      if ((j.left -= n)) continue
      gpu.run(j.doc.id, () => read(j.id))
      j.live.dispose() // the readback reads acc, ours
      queue.splice(queue.indexOf(j), 1)
    }
  },
  /** A tile's still, rows bottom-up; undefined until its first bake lands. */
  get: (id: string): ImageData | undefined => tiles.allow(id) ? cache.get(id) : undefined,
  /** A hidden scene may already be baking or hovered, even after its button unmounts. */
  prune() {
    if (hot && !tiles.allow(hot.id)) tiles.hover(null)
    for (const j of queue.filter(job => !tiles.allow(job.id))) {
      j.live?.dispose()
      queue.splice(queue.indexOf(j), 1)
      docs.delete(j.id)
    }
  },
  /** C16 in the editor (backlog L69): the scene whose tile instance lives, the hovered one's first, else the started
   *  bake's, for app.ts's loss handler (restorePlan never marks a built-in).
   *  ponytail: one name, so a hovered built-in hides a baking user scene; name both if a loss there ever goes unmarked. */
  flight: () => (hot?.live ? hot.id : queue.find((j) => j.live)?.id),
  /** Bakes `id` again from `doc` (a saved scene's stored doc: Library hands it over a render later), else from its
   *  latest doc, once however often called; its old still shows until then. */
  invalidate(id: string, doc = docs.get(id)) {
    if (lookup) {
      for (const j of queue.filter(j => j.id === id)) {
        j.live?.dispose()
        queue.splice(queue.indexOf(j), 1)
      }
      docs.delete(id) // admit the saved revision only on an eligible frame
      return
    }
    if (doc && tiles.allow(id) && !gpu.ended()) requeue(queue, id, doc, catalog, compile)
  },
  onChange(cb: () => void) {
    subs.add(cb)
    return () => subs.delete(cb)
  },
  /** Library.tsx: the tile that moves (S3.4), after a 150 ms hover or at once on a click; null as the pointer leaves.
   *  One instance at a time, the old one let go; its last read-back frame stays as the still. */
  hover(id: string | null) {
    if (hot?.id === id) return
    hot?.live?.dispose()
    const doc = lookup || id === null || !tiles.allow(id) || gpu.ended() ? undefined : docs.get(id)
    hot = doc && { id: id!, doc, milk: hasMilk(doc), n: 0 }
  },
  /** Library.tsx, as the editor closes: the hovered tile and a started bake let their instances go (a milk one holds a
   *  pooled visualizer the live show may need); the bake starts over next time. */
  pause() {
    tiles.hover(null)
    for (const j of queue) {
      if (!j.live) continue
      j.live.dispose()
      j.live = undefined
      j.left = bakeFrames(j.doc, catalog)
    }
  },
  /** Library.tsx, per render: the blocks it lists (their docs kept current); a new one is queued. */
  want(blocks: readonly { id: string; scene: SceneDoc }[]) {
    for (const b of blocks) {
      if (gpu.ended()) return
      if (!tiles.allow(b.id)) continue
      const known = docs.has(b.id)
      docs.set(b.id, b.scene)
      if (!known) requeue(queue, b.id, b.scene, catalog, compile)
    }
  },
}
