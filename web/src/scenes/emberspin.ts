// СТАЯ ЧАСТИЦ · VeeJay Wizard. An invisible depth shell occludes the far motes.
import { bindFramebufferInfo, createFramebufferInfo, resizeFramebufferInfo, setUniforms } from 'twgl.js'
import { copy, program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { flare, forms } from './emberspinMotion'
import { frameMusic, weakHold } from './musicTail'
import { HASH } from './points'
import { tensionBind, tensionMotion } from './tensionMotion'
import vertex from './emberspin.vert?raw'
import spray from './emberspinSpray.vert?raw'
import grain from './emberspin.frag?raw'
import common from './emberspin.glsl?raw'

const state = [
  ...PASS_LIST, 'BLEND', 'CULL_FACE', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'DEPTH_FUNC', 'DEPTH_CLEAR_VALUE',
  'blendEquation', 'VERTEX_ARRAY_BINDING', 'RENDERBUFFER_BINDING', 'VIEWPORT',
  'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING',
]

export const emberspin: NativeDef = {
  id: 'native/emberspin', name: 'СТАЯ ЧАСТИЦ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['брейк', 'танец', 'частицы', 'искры', 'emberspin', 'dance', 'dnb', '3d'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'intensity', label: 'Интенсивность', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'reveal', label: 'Вращение', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop'],
  create(gl, size) {
    const motion = tensionMotion(), dance = flare()
    const body = program(common + HASH + vertex, grain)
    const dust = program(common + HASH + spray, grain)
    const saved = glState(gl, state)
    gl.activeTexture(gl.TEXTURE0)
    const attachments = [{ format: gl.RGBA, type: gl.UNSIGNED_BYTE }, { format: gl.DEPTH_COMPONENT24, samples: 1 }]
    const scene = createFramebufferInfo(gl, attachments, 1, 1)
    const vao = gl.createVertexArray()
    restore(gl, saved)
    return {
      draw(f, v, _src, s) {
        if (!body || !dust || gl.isContextLost()) return
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v, f.dt)
        const w = f.width, h = f.height, uRes = [w, h]
        const values = { ...pose, ...dance(pose), uRes, uForce: +v.intensity, uTile: !!size }
        const keep = glState(gl, state)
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
          gl.clearColor(0, 0, 0, 1)
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
          gl.useProgram(body.program)
          setUniforms(body, { ...values, uShell: true, uForm: forms })
          gl.drawArraysInstanced(gl.TRIANGLES, 0, 6 * 24 * 24, 28)
          gl.enable(gl.BLEND)
          gl.blendEquation(gl.FUNC_ADD)
          gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE)
          gl.depthMask(false)
          setUniforms(body, { uShell: false })
          gl.drawArraysInstanced(gl.POINTS, 0, size ? 110 : 1730, 164)
          gl.useProgram(dust.program)
          setUniforms(dust, values)
          gl.drawArrays(gl.POINTS, 0, size ? 15300 : 177000)
          gl.disable(gl.BLEND)
          gl.disable(gl.DEPTH_TEST)
          gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
          gl.viewport(0, 0, w, h)
          copy({ uRes, uSrc: scene.attachments[0] })
        } finally {
          restore(gl, keep)
        }
      },
      dispose() {
        gl.deleteVertexArray(vao)
        gl.deleteTexture(scene.attachments[0])
        gl.deleteRenderbuffer(scene.attachments[1])
        gl.deleteFramebuffer(scene.framebuffer)
      },
    }
  },
}
