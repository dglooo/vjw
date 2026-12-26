// Dead Signal · VeeJay Wizard. Audio moves the lens, the glass and the controls.
// No triggered lighting. Use the same input and luminance reference as Face Cuts.
import { bindFramebufferInfo, createTexture, setUniforms } from 'twgl.js'
import { cam, camPts, pts } from '../camera/camera'
import * as users from '../camera/users'
import { copy, fullscreenProgram, program, renderTarget } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import deckFS from './deadSignalDeck.glsl?raw'
import glassFS from './deadSignalGlass.frag?raw'
import glassVS from './deadSignalGlass.vert?raw'
import { deadSignalBind, deadSignalMotion } from './deadSignalMotion'

const state = [...PASS_LIST, 'unit2.TEXTURE_2D', 'unit3.TEXTURE_2D', 'BLEND', 'VERTEX_ARRAY_BINDING']

export const deadSignal: NativeDef = {
  id: 'native/dead-signal', name: 'Dead Signal', kind: 'generator', credit: 'VeeJay Wizard',
  tags: ['DJ', 'camera', 'mixer', 'glass'],
  inputs: [
    { name: 'macro', label: 'macro zoom', type: 'float', min: .65, max: 1.35, default: 1 },
    { name: 'fracture', label: 'crack detail', type: 'float', min: .2, max: 1.5, default: 1 },
    { name: 'reflection', label: 'eye reflection', type: 'float', min: 0, max: 1.65, default: 1 },
    { name: 'eyeX', label: 'eye X', group: 'manual framing', type: 'float', min: 0, max: 1, default: .55 },
    { name: 'eyeY', label: 'eye Y', group: 'manual framing', type: 'float', min: 0, max: 1, default: .445 },
    { name: 'span', label: 'eye spacing', group: 'manual framing', type: 'float', min: .06, max: .45, default: .2 },
    ...Object.keys(deadSignalBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: deadSignalBind,
  create(gl, size) {
    const deck = fullscreenProgram(deckFS), glass = program(glassVS, glassFS)
    const motion = deadSignalMotion()
    const scene = renderTarget()
    const vao = gl.createVertexArray()
    let seed = 419
    const src = Uint8Array.from({ length: 256 * 256 * 2 }, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24)
    const grain = createTexture(gl, { width: 256, height: 256, internalFormat: gl.RG8, format: gl.RG, src, wrap: gl.REPEAT, minMag: gl.LINEAR })
    const release = users.usePoints(size ? 0 : users.FACE)
    return {
      draw(f, v) {
        const pose = motion(f.dt, f.sync.bpm, +v.build, +v.drop, +v.energy, +v.bass, +v.kick, +v.hats, f.maskDt, f.manualDrop)
        const { time, reveal, flight, strain, push, wave } = pose
        const mirror = cam.xf[0] < 0
        const ratio = (mirror ? -1 : 1) * (cam.w ? cam.h / cam.w : 1)
        let x = mirror ? 1 - +v.eyeX : +v.eyeX, y = +v.eyeY, span = +v.span
        let follow = !size && cam.live && cam.video && cam.w && cam.h ? 1 : 0
        if (follow && (users.need() & users.FACE)) {
          const face = pts.face
          follow = !camPts.error && Number.isFinite(face.last) ? face.on : 0
          const eye = (mirror ? 468 : 473) * 3, other = (mirror ? 473 : 468) * 3
          x = face.pts[eye]
          y = face.pts[eye + 1]
          span = Math.max(.052, Math.hypot((x - face.pts[other]) / ratio, y - face.pts[other + 1]))
        }
        const u = {
          uRes: [f.width, f.height], uTime: time, uWide: reveal, uPush: push, uWave: wave,
          uBass: +v.bass, uKick: +v.kick, uZoom: +v.macro, uCracks: +v.fracture,
          uCam: cam.tex, uRef: cam.ref, uGrain: grain, uFlight: flight, uGlass: pose.glass,
          uStrain: strain, uReflect: follow * +v.reflection, uEye: [x, y, ratio * 1.78 * span, -1.78 * span],
          uSrc: scene.attachments[0],
        }
        const keep = glState(gl, state)
        gl.bindVertexArray(null)
        gl.disable(gl.BLEND)
        if (pose.glass > 0) {
          const out = gl.getParameter(gl.FRAMEBUFFER_BINDING)
          scene.fit(f.width, f.height)
          bindFramebufferInfo(gl, scene)
          deck(u)
          gl.bindFramebuffer(gl.FRAMEBUFFER, out)
          gl.viewport(0, 0, f.width, f.height)
          copy(u)
          gl.enable(gl.BLEND)
          gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
          gl.bindVertexArray(vao)
          gl.useProgram(glass.program)
          setUniforms(glass, u)
          gl.drawArrays(gl.TRIANGLES, 0, 28 * 11 * 6)
        } else deck(u)
        restore(gl, keep)
      },
      dispose() {
        release()
        gl.deleteTexture(grain)
        gl.deleteVertexArray(vao)
        gl.deleteFramebuffer(scene.framebuffer)
        gl.deleteTexture(scene.attachments[0])
      },
    }
  },
}
