// РТУТЬ · original VeeJay Wizard ferrofluid study.
import { bindFramebufferInfo, createFramebufferInfo, resizeFramebufferInfo, setUniforms } from 'twgl.js'
import { fullscreenProgram, program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { tensionBind } from './tensionMotion'
import { mercuryMotion } from './mercuryMotion'
import crest from './mercury.glsl?raw'
import vs from './mercury.vert?raw'
import metal from './mercury.frag?raw'
import lens from './mercuryLens.frag?raw'

const state = [...PASS_LIST, 'BLEND', 'blendEquation', 'CULL_FACE', 'DEPTH_TEST', 'DEPTH_FUNC', 'DEPTH_WRITEMASK',
  'DEPTH_CLEAR_VALUE', 'RENDERBUFFER_BINDING', 'VERTEX_ARRAY_BINDING', 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING']

export const mercury: NativeDef = {
  id: 'native/mercury', name: 'РТУТЬ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['феррожидкость', 'капли', 'металл', 'красный', 'ferrofluid', 'mercury', '3D'],
  inputs: [
    { name: 'needles', label: 'Высота игл', type: 'float', min: .3, max: 1.3, default: 1 },
    { name: 'beads', label: 'Размер капель', type: 'float', min: .3, max: 1.5, default: 1 },
    { name: 'rate', label: 'Скорость', type: 'float', min: .5, max: 2, default: 1 },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    { name: 'reveal', label: 'Корона', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop'],
  create(gl, size) {
    const fluid = program(crest + vs, metal)
    const finish = fullscreenProgram(lens)
    const motion = mercuryMotion()
    const saved = glState(gl, state)
    gl.activeTexture(gl.TEXTURE0)
    const attachments = [{ format: gl.RGBA }, { format: gl.DEPTH_COMPONENT24, samples: 1 }]
    const target = createFramebufferInfo(gl, attachments, 1, 1)
    const vao = gl.createVertexArray()
    restore(gl, saved)
    return {
      draw(f, v, _src, s) {
        if (!fluid) return
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v, s)
        const keep = glState(gl, state)
        const w = f.width, h = f.height, uRes = [w, h]
        gl.activeTexture(gl.TEXTURE0)
        if (target.width !== w || target.height !== h) resizeFramebufferInfo(gl, target, attachments, w, h)
        bindFramebufferInfo(gl, target)
        gl.bindVertexArray(vao)
        gl.disable(gl.BLEND)
        gl.disable(gl.CULL_FACE)
        gl.enable(gl.DEPTH_TEST)
        gl.depthMask(true)
        gl.depthFunc(gl.LESS)
        gl.clearDepth(1)
        gl.clearColor(1, .007, .004, 0)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        gl.useProgram(fluid.program)
        setUniforms(fluid, { ...pose, uRes, uNeedles: +v.needles, uBeads: +v.beads })
        const strip = (uPart: number, uSteps: number, uRows: number, count: number) => {
          setUniforms(fluid, { uPart, uSteps, uRows })
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (uSteps + 1) * 2, uRows * count)
        }
        strip(0, size ? 18 : 50, size ? 22 : 54, 13) // primary crest
        strip(1, size ? 12 : 32, size ? 16 : 32, 13) // far curl
        strip(2, size ? 68 : 220, size ? 16 : 44, 1) // near wave
        gl.enable(gl.BLEND)
        gl.blendEquation(gl.FUNC_ADD)
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
        gl.depthMask(false)
        strip(3, size ? 12 : 36, 1, 13) // necks
        gl.depthMask(true)
        gl.disable(gl.BLEND)
        strip(4, size ? 10 : 24, size ? 6 : 12, 72) // drops
        gl.disable(gl.DEPTH_TEST)
        gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
        finish({ uRes, uSrc: target.attachments[0] })
        restore(gl, keep)
      },
      dispose() {
        gl.deleteTexture(target.attachments[0])
        gl.deleteRenderbuffer(target.attachments[1])
        gl.deleteFramebuffer(target.framebuffer)
        gl.deleteVertexArray(vao)
      },
    }
  },
}
