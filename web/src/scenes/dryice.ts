// СУХОЙ ЛЁД · VeeJay Wizard. Optical cuboids and a collision spray.
import { bindFramebufferInfo, createFramebufferInfo, createTexture, resizeFramebufferInfo, setUniforms } from 'twgl.js'
import { fullscreenProgram, program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { noiseBytes } from './echo'
import { frameMusic, weakHold } from './musicTail'
import { HASH } from './points'
import { tensionBind, tensionMotion } from './tensionMotion'
import common from './dryice.glsl?raw'
import cubes from './dryice.vert?raw'
import optics from './dryice.frag?raw'
import lens from './dryiceLens.frag?raw'

const state = [
  ...PASS_LIST, 'BLEND', 'CULL_FACE', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'DEPTH_FUNC', 'DEPTH_CLEAR_VALUE',
  'blendEquation', 'VERTEX_ARRAY_BINDING', 'RENDERBUFFER_BINDING', 'VIEWPORT',
  'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING',
]

export const dryice: NativeDef = {
  id: 'native/dryice', name: 'СУХОЙ ЛЁД', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['лёд', 'лазер', 'стекло', 'кубы', 'ice', 'laser', 'glass', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'intensity', label: 'Интенсивность', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'reveal', label: 'Столкновение', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop'],
  create(gl, size) {
    const motion = tensionMotion()
    const ice = program(common + HASH + cubes, common + optics)
    const finish = fullscreenProgram(common + lens)
    const saved = glState(gl)
    gl.activeTexture(gl.TEXTURE0)
    const grain = createTexture(gl, { src: noiseBytes(), width: 256, height: 256, minMag: gl.LINEAR, wrap: gl.REPEAT })
    const attachments = [{ format: gl.RGBA, type: gl.UNSIGNED_BYTE }, { format: gl.DEPTH_COMPONENT24, samples: 1 }]
    const scene = createFramebufferInfo(gl, attachments, 1, 1)
    const vao = gl.createVertexArray()
    restore(gl, saved)
    return {
      draw(f, v, _src, s) {
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v, f.dt)
        const keep = glState(gl, state)
        const w = f.width, h = f.height, uRes = [w, h]
        try {
          gl.activeTexture(gl.TEXTURE0)
          if (w !== scene.width || h !== scene.height) resizeFramebufferInfo(gl, scene, attachments, w, h)
          bindFramebufferInfo(gl, scene)
          gl.bindVertexArray(vao)
          gl.disable(gl.BLEND)
          gl.disable(gl.CULL_FACE)
          gl.enable(gl.DEPTH_TEST)
          gl.depthFunc(gl.LESS)
          gl.depthMask(true)
          gl.clearDepth(1)
          gl.clearColor(0, 0, 0, 0)
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
          gl.useProgram(ice.program)
          setUniforms(ice, { ...pose, uGrain: grain, uRes, uMist: false })
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pose.uOpen > 0 ? 190 : 144)
          if (pose.uOpen > 0) {
            gl.enable(gl.BLEND)
            gl.blendEquation(gl.FUNC_ADD)
            gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE)
            gl.depthMask(false)
            setUniforms(ice, { uMist: true })
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, size ? 3000 : 23000)
            gl.disable(gl.BLEND)
          }
          gl.disable(gl.DEPTH_TEST)
          gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
          gl.viewport(0, 0, w, h)
          finish({ ...pose, uRes, uSrc: scene.attachments[0] })
        } finally {
          restore(gl, keep)
        }
      },
      dispose() {
        gl.deleteTexture(grain)
        gl.deleteVertexArray(vao)
        gl.deleteTexture(scene.attachments[0])
        gl.deleteRenderbuffer(scene.attachments[1])
        gl.deleteFramebuffer(scene.framebuffer)
      },
    }
  },
}
