import { bindFramebufferInfo } from 'twgl.js'
import { fullscreenProgram, gl, renderTarget, type Target } from '../gl/engine'
import type { cam } from './camera'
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

let target: Target | undefined
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => {
  if (!target) return
  gl.deleteFramebuffer(target.framebuffer)
  gl.deleteTexture(target.attachments[0])
  target = undefined
})

/** Shared scratch texture. Call before the scene binds its destination. */
export function sceneTone(source: Pick<typeof cam, 'tex' | 'mask' | 'w' | 'h'>, tone: Treatment, time: number) {
  const { tex, mask, w, h } = source
  if (tone === 'normal' || !w || !h) return tex
  target ??= renderTarget()
  target.fit(w, h)
  bindFramebufferInfo(gl, target)
  drawTone({ uCam: tex, uMask: mask, uRes: [w, h], uTone: [treatments.indexOf(tone), bodyEffect(tone) ? time : 0] })
  return target.attachments[0] as WebGLTexture
}
