// ОБРАТНЫЙ ДОЖДЬ · Original VeeJay Wizard geometry, silk and water.
import { bindFramebufferInfo, createFramebufferInfo, resizeFramebufferInfo, setUniforms } from 'twgl.js'
import { fullscreenProgram, program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { rootsBind } from './rootsMotion'
import { uppourMotion } from './uppourMotion'
import vs from './uppour.vert?raw'
import fs from './uppour.frag?raw'
import optics from './uppourOptics.frag?raw'

const state = [...PASS_LIST, 'DEPTH_TEST', 'DEPTH_FUNC', 'DEPTH_WRITEMASK', 'DEPTH_CLEAR_VALUE', 'CULL_FACE',
  'BLEND', 'VERTEX_ARRAY_BINDING', 'RENDERBUFFER_BINDING', 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING']

export const uppour: NativeDef = {
  id: 'native/uppour', name: 'ОБРАТНЫЙ ДОЖДЬ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['зонт', 'дождь', 'umbrella', 'rain', 'dnb', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'intensity', label: 'Напор музыки', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'density', label: 'Плотность дождя', type: 'float', min: 0, max: 1.6, default: 1 },
    { name: 'reveal', label: 'Выворот купола', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(rootsBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: rootsBind, flash: ['drop'],
  create(gl, size) {
    const motion = uppourMotion(), scene = program(vs, fs), finish = fullscreenProgram(optics)
    const initial = glState(gl, state)
    gl.activeTexture(gl.TEXTURE0)
    const attachments = [{ format: gl.RGBA }, { format: gl.DEPTH_COMPONENT24, samples: 1 }]
    const target = createFramebufferInfo(gl, attachments, 1, 1)
    const vao = gl.createVertexArray()
    restore(gl, initial)
    return {
      draw(f, v, _src, s) {
        if (!scene) return
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v)
        const uRes = [f.width, f.height]
        const keep = glState(gl, state)
        gl.activeTexture(gl.TEXTURE0)
        if (target.width !== f.width || target.height !== f.height) resizeFramebufferInfo(gl, target, attachments, f.width, f.height)
        bindFramebufferInfo(gl, target)
        gl.disable(gl.BLEND)
        gl.disable(gl.CULL_FACE)
        gl.enable(gl.DEPTH_TEST)
        gl.depthFunc(gl.LESS)
        gl.depthMask(true)
        gl.clearDepth(1)
        gl.clearColor(0, 0, 0, 1)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        gl.bindVertexArray(vao)
        gl.useProgram(scene.program)
        setUniforms(scene, { ...pose, uRes, uDensity: +v.density })
        const strip = (uPart: number, uSteps: number, uRows: number) => {
          setUniforms(scene, { uPart, uSteps, uRows })
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (uSteps + 1), uRows)
        }
        strip(0, size ? 28 : 72, 8 * (size ? 14 : 40)) // gores
        strip(1, size ? 20 : 48, 8 * 8) // ribs
        strip(2, 8, 8 * 8) // stretchers
        strip(3, 23, 24) // ferrule, shaft, runner
        strip(4, 36, 20) // bent grip

        gl.depthMask(false)
        gl.enable(gl.BLEND)
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE)
        if (+v.density > 0) {
          strip(5, 1, Math.round((size ? 760 : 9600) * +v.density))
          strip(6, size ? 17 : 42, size ? 112 : 384) // sheets peeling away from the hem
          setUniforms(scene, { uPart: 7 })
          gl.drawArrays(gl.POINTS, 0, Math.round((size ? 1700 : 26000) * +v.density))
        }
        setUniforms(scene, { uPart: 8 })
        gl.drawArrays(gl.POINTS, 0, size ? 280 : 2500)
        gl.disable(gl.DEPTH_TEST)
        gl.disable(gl.BLEND)
        gl.bindVertexArray(null)
        gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
        finish({ uRes, uImage: target.attachments[0] })
        restore(gl, keep)
      },
      dispose() {
        gl.deleteVertexArray(vao)
        gl.deleteTexture(target.attachments[0])
        gl.deleteRenderbuffer(target.attachments[1])
        gl.deleteFramebuffer(target.framebuffer)
      },
    }
  },
}
