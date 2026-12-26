// Black Box · Live. A single instanced solid mesh, with its own depth
// attachment. Only the active, freshly decoded camera can supply a portrait.
import { bindFramebufferInfo, createFramebufferInfo, createTexture, resizeFramebufferInfo, setUniforms } from 'twgl.js'
import { cam, clipStatus } from '../camera/camera'
import { coverFit } from '../camera/xf'
import { fullscreenProgram, program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { liveBoxBind, liveShell } from './blackBoxLiveMotion'
import { musicTail, visibleReturn } from './musicTail'
import vs from './blackBoxLive.vert?raw'
import fs from './blackBoxLive.frag?raw'
import air from './blackBoxAir.frag?raw'

const state = [...PASS_LIST, 'DEPTH_TEST', 'DEPTH_FUNC', 'DEPTH_WRITEMASK', 'DEPTH_CLEAR_VALUE', 'CULL_FACE',
  'CULL_FACE_MODE', 'FRONT_FACE', 'BLEND', 'VERTEX_ARRAY_BINDING', 'RENDERBUFFER_BINDING', 'VIEWPORT',
  'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING']
const shell = liveShell()

export const blackBoxLive: NativeDef = {
  id: 'native/black-box-live', name: 'Black Box · Live', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['camera', 'cube', '3D', 'graphite'],
  inputs: [
    { name: 'rate', label: 'speed', type: 'float', min: .5, max: 2, default: 1 },
    { name: 'hold', label: 'weak beats to close', type: 'float', min: 1, max: 16, default: 3 },
    { name: 'reveal', type: 'float', bindable: false, min: 0, max: 1, default: 0 },
    { name: 'orbit', type: 'float', min: 0, max: 2, default: 1 },
    { name: 'dust', type: 'float', min: 0, max: 2, default: 1 },
    { name: 'crop', label: 'camera zoom', type: 'float', min: 1, max: 2, default: 1.08 },
    ...Object.keys(liveBoxBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: liveBoxBind, flash: ['snare'],
  create(gl, size) {
    const metal = program(vs, fs), finish = fullscreenProgram(air), tail = musicTail(), returning = visibleReturn()
    const initial = glState(gl, state)
    gl.activeTexture(gl.TEXTURE0)
    const attachments = [{ format: gl.RGBA }, { format: gl.DEPTH_COMPONENT24, samples: 1 }]
    const target = createFramebufferInfo(gl, attachments, 1, 1)
    const vao = gl.createVertexArray()
    let seed = 98171, clock = 0, drift = 0, spark = 0, open = 0
    const src = Uint8Array.from({ length: 256 * 256 * 2 }, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24)
    const noise = createTexture(gl, { width: 256, height: 256, internalFormat: gl.RG8, format: gl.RG, src, wrap: gl.REPEAT, minMag: gl.LINEAR })
    restore(gl, initial)
    return {
      draw(f, v) {
        if (!metal) return
        const level = f.energy.level
        const sustained = tail({
          manualDrop: f.manualDrop,
          now: f.audioNow, dt: f.maskDt ?? f.dt, bpm: f.sync.bpm, drop: +v.drop,
          kick: +v.kick, bass: +v.bass, energy: +v.energy, hold: +v.hold,
          silent: level.bass + level.mid + level.treb === 0,
        })
        const dt = Math.min(.1, f.dt) * +v.rate
        open = Math.max(0, Math.min(1, open + dt * (sustained ? 2.17 : -.88)))
        const uOpen = Math.max(open, +v.reveal), uRes = [f.width, f.height]
        returning(f.manualDrop, open > +v.reveal)
        clock += dt
        drift += dt * (.61 + 2.8 * +v.hats)
        spark = heatStep(spark, +v.snare, f.maskDt ?? f.dt)
        const live = !size && !cam.error && cam.w > 0 && cam.h > 0 && clipStatus().videoReady
        const keep = glState(gl, state)
        gl.activeTexture(gl.TEXTURE0)
        if (target.width !== f.width || target.height !== f.height) resizeFramebufferInfo(gl, target, attachments, f.width, f.height)
        bindFramebufferInfo(gl, target)
        gl.disable(gl.BLEND)
        gl.enable(gl.CULL_FACE)
        gl.cullFace(gl.BACK)
        gl.frontFace(gl.CCW)
        gl.enable(gl.DEPTH_TEST)
        gl.depthFunc(gl.LESS)
        gl.depthMask(true)
        gl.clearDepth(1)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        gl.bindVertexArray(vao)
        gl.useProgram(metal.program)
        setUniforms(metal, {
          ...shell, uClock: clock, uRes, uOpen, uOrbit: v.orbit,
          uPulse: .65 * +v.kick + .66 * +v.bass, uSpark: spark,
          uNoise: noise, uLive: live, uVideo: live ? cam.tex : noise, uCrop: v.crop,
          uFit: live ? coverFit(1, 1, cam.w, cam.h, cam.xf[0] < 0) : [1, 1, 0, 0],
        })
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 900, shell.count)
        gl.bindVertexArray(null)
        gl.disable(gl.CULL_FACE)
        gl.disable(gl.DEPTH_TEST)
        gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
        finish({ uMetal: target.attachments[0], uRes, uNoise: noise, uDust: v.dust, uDrift: drift, uOpen })
        restore(gl, keep)
      },
      dispose() {
        gl.deleteVertexArray(vao)
        gl.deleteTexture(noise)
        gl.deleteTexture(target.attachments[0])
        gl.deleteRenderbuffer(target.attachments[1])
        gl.deleteFramebuffer(target.framebuffer)
      },
    }
  },
}
