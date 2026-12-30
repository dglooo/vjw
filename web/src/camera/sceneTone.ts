import { bindFramebufferInfo } from 'twgl.js'
import type { Shot } from '../director'
import type { SceneId } from '../doc'
import { engineFrame, fullscreenProgram, gl, renderTarget, type Target } from '../gl/engine'
import { admitOnset } from '../gl/post'
import type { LightGate } from '../lightGate'
import { cam, clipStatus, paired } from './camera'
import { bodyEffect, CAMERA_TONES, treatments, type Treatment } from './tones'

const drawTone = fullscreenProgram(`#version 300 es
precision highp float;
uniform sampler2D uCam, uMask;
uniform vec2 uRes, uTone;
out vec4 outColor;
${CAMERA_TONES}
void main() {
  // Keep row zero at the camera's top. The consuming scene owns its flip, fit and crop.
  vec2 c = gl_FragCoord.xy/uRes;
  vec4 src = texture(uCam,c);
  outColor = vec4(cameraTone(c,src.rgb,false),src.a);
}`)

const targets: Target[] = []
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => {
  for (const target of targets) {
    gl.deleteFramebuffer(target.framebuffer)
    gl.deleteTexture(target.attachments[0])
  }
  targets.length = 0
  sceneCamera.clear()
})

type Source = Pick<typeof cam, 'tex' | 'mask' | 'w' | 'h'>

/** Call before the scene binds its destination. Keep concurrent tones and a separate paired image apart. */
export function sceneTone(source: Source, tone: Treatment, time: number, slot = 0) {
  const { tex, mask, w, h } = source
  if (tone === 'normal' || !w || !h) return tex
  const target = targets[slot] ??= renderTarget()
  target.fit(w, h)
  bindFramebufferInfo(gl, target)
  drawTone({ uCam: tex, uMask: mask, uRes: [w, h], uTone: [treatments.indexOf(tone), bodyEffect(tone) ? time : 0] })
  return target.attachments[0] as WebGLTexture
}

const tones = new Map<SceneId, Treatment>()
const drawn = new Set<SceneId>()
const ready: { tex: WebGLTexture; tone: Treatment; result: WebGLTexture }[] = []
let frame = -1
let incoming: SceneId | undefined, outgoing: SceneId | undefined
let requested: Treatment = 'normal'

function image(source: Source, tone: Treatment, time: number) {
  const hit = ready.find(r => r.tex === source.tex && r.tone === tone)
  if (hit) return hit.result
  const result = sceneTone(source, tone, time, ready.length)
  ready.push({ tex: source.tex, tone, result })
  return result
}

// Escape reads the picture pinned to its mask. Never write the shared capture pair.
export let tonedPair: WebGLTexture | undefined

export const sceneCamera = {
  // The director mutates one shot. A repeated cue is a new entry even with the same id.
  stage({ from, to }: Shot, switched = false) {
    const id = to ?? from, fading = to ? from : undefined
    if (outgoing && outgoing !== fading) tones.delete(outgoing)
    outgoing = fading
    if (switched || id !== incoming) {
      if (incoming && incoming !== outgoing) tones.delete(incoming)
      incoming = id
      requested = 'normal'
    }
  },
  cycle(direction: 1 | -1 = 1) {
    if (!incoming || !sceneCamera.used(incoming)) return false
    requested = treatments[(treatments.indexOf(requested) + direction + treatments.length) % treatments.length]
    return true
  },
  step(t: number, gate: LightGate, gap: number, flashes: number[]) {
    if (!incoming || requested === (tones.get(incoming) ?? 'normal') || !sceneCamera.used(incoming) ||
        !cam.live || !cam.video || t - gate.last < gap || !admitOnset(flashes, t)) return
    sceneCamera.set(incoming, requested)
    gate.last = t
  },
  set(id: SceneId, tone: Treatment) {
    if (tone === 'normal') tones.delete(id)
    else tones.set(id, tone)
  },
  clear() {
    incoming = outgoing = undefined
    requested = 'normal'
    tones.clear()
    drawn.clear()
    ready.length = 0
  },
  used: (id: SceneId) => frame === engineFrame() && drawn.has(id),
  begin(id: SceneId) {
    if (frame !== engineFrame()) {
      frame = engineFrame()
      drawn.clear()
      ready.length = 0
    } else drawn.delete(id)
  },
  draw(id: SceneId, ref: string, time: number, run: () => WebGLTexture | null) {
    const tone = tones.get(id), raw = cam.tex
    if (tone) {
      if (ref === 'native/escape-cam' && clipStatus().maskReady) tonedPair = image({ ...paired, mask: cam.mask }, tone, time)
      else cam.tex = image(cam, tone, time)
    }
    try {
      const out = run()
      if (out !== null) drawn.add(id)
      return out
    } finally {
      if (tone) {
        cam.tex = raw
        tonedPair = undefined
      }
    }
  },
}
