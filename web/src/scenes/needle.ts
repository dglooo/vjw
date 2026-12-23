// ИГЛА · Original VeeJay Wizard cartridge, lifting grooves and metal swarf.
import { bindFramebufferInfo, createFramebufferInfo, resizeFramebufferInfo, setUniforms } from 'twgl.js'
import { fullscreenProgram, program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { needleMotion } from './needleMotion'
import { HASH } from './points'
import { rootsBind } from './rootsMotion'
import rig from './needle.glsl?raw'
import crest from './needleCrest.glsl?raw'
import vs from './needle.vert?raw'
import metal from './needleMetal.glsl?raw'
import fs from './needle.frag?raw'
import lens from './needleLens.frag?raw'

const state = [...PASS_LIST, 'BLEND', 'blendEquation', 'CULL_FACE', 'DEPTH_TEST', 'DEPTH_FUNC', 'DEPTH_WRITEMASK',
  'DEPTH_CLEAR_VALUE', 'RENDERBUFFER_BINDING', 'VERTEX_ARRAY_BINDING', 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING']

export const needle: NativeDef = {
  id: 'native/needle', name: 'ИГЛА', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['винил', 'золото', 'волна', 'vinyl', 'turntable', 'dnb', '3D'],
  inputs: [
    { name: 'rpm', label: 'Обороты пластинки', type: 'float', min: .2, max: 2, default: 1 },
    { name: 'lift', label: 'Высота гребня', type: 'float', min: .4, max: 1.2, default: 1 },
    { name: 'particles', label: 'Золотая стружка', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'rate', label: 'Скорость', type: 'float', min: .5, max: 2, default: 1 },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    { name: 'reveal', label: 'Подъём дорожек', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    ...Object.keys(rootsBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: rootsBind, flash: ['drop'],
  create(gl, size) {
    const scene = program(rig + HASH + crest + vs, rig + metal + fs)
    const finish = fullscreenProgram(lens)
    const motion = needleMotion()
    const saved = glState(gl, state)
    gl.activeTexture(gl.TEXTURE0)
    const attachments = [{ format: gl.RGBA }, { format: gl.DEPTH_COMPONENT24, samples: 1 }]
    const target = createFramebufferInfo(gl, attachments, 1, 1)
    const vao = gl.createVertexArray()
    restore(gl, saved)
    return {
      draw(f, v, _src, s) {
        if (!scene) return
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v)
        const keep = glState(gl, state)
        const w = f.width, h = f.height, uRes = [w, h]
        gl.activeTexture(gl.TEXTURE0)
        if (target.width !== w || target.height !== h) resizeFramebufferInfo(gl, target, attachments, w, h)
        bindFramebufferInfo(gl, target)
        gl.bindVertexArray(vao)
        gl.disable(gl.BLEND)
        gl.disable(gl.CULL_FACE)
        gl.disable(gl.DEPTH_TEST)
        gl.depthMask(true)
        gl.depthFunc(gl.LESS)
        gl.clearDepth(1)
        gl.clear(gl.DEPTH_BUFFER_BIT)
        gl.useProgram(scene.program)
        setUniforms(scene, { ...pose, uRes, uMirror: false })
        const strip = (uPart: number, uSteps: number, uRows: number) => {
          setUniforms(scene, { uPart, uSteps, uRows })
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (uSteps + 1) * 2, uRows)
        }
        strip(0, 1, 1) // lacquer
        gl.enable(gl.DEPTH_TEST)
        gl.enable(gl.BLEND)
        gl.blendEquation(gl.FUNC_ADD)
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
        setUniforms(scene, { uMirror: true })
        strip(3, size ? 12 : 40, 13)
        gl.disable(gl.BLEND)
        setUniforms(scene, { uMirror: false })
        strip(1, 12, 17) // stepped cartridge and headshell
        strip(2, size ? 28 : 112, 14) // fastener
        strip(3, size ? 12 : 64, 13) // jewel, cantilever and suspension
        gl.depthMask(false)
        gl.enable(gl.BLEND)
        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
        strip(4, size ? 68 : 172, size ? 56 : 184)
        if (+v.particles > 0) {
          gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE)
          setUniforms(scene, { uPart: 5 })
          gl.drawArrays(gl.POINTS, 0, Math.round((size ? 900 : 18500) * +v.particles))
          if (pose.uOpen > 0) strip(6, size ? 16 : 36, Math.ceil((size ? 12 : 108) * +v.particles))
        }
        gl.disable(gl.DEPTH_TEST)
        gl.disable(gl.BLEND)
        gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
        finish({ uRes, uSrc: target.attachments[0], uTip: pose.uFlex, uOpen: pose.uOpen, uClock: pose.uClock })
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
