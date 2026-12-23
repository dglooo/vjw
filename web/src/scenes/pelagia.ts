// ПЕЛАГИЯ · VeeJay Wizard. Nested translucent surfaces, marginal tentacles and oral arms.
import { bindFramebufferInfo, createTexture, setUniforms } from 'twgl.js'
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, program, renderTarget } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { noiseBytes } from './echo'
import { frameMusic, weakHold } from './musicTail'
import { rootsBind } from './rootsMotion'
import { pelagiaMotion } from './pelagiaMotion'
import rig from './pelagia.glsl?raw'
import vs from './pelagia.vert?raw'
import fs from './pelagia.frag?raw'
import lens from './pelagiaLens.frag?raw'

const state = [...PASS_LIST, 'DEPTH_TEST', 'CULL_FACE', 'BLEND', 'blendEquation', 'VERTEX_ARRAY_BINDING',
  'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING']

export const pelagia: NativeDef = {
  id: 'native/pelagia', name: 'ПЕЛАГИЯ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['медуза', 'глубина', 'океан', 'jellyfish', 'dnb', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'stroke', label: 'Сжатие на бочку', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'tide', label: 'Извив шлейфа', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'dust', label: 'Планктон', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'reveal', label: 'Световая волна', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(rootsBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: rootsBind, flash: ['drop'],
  create(gl, size) {
    const motion = pelagiaMotion(), scene = program(rig + vs, rig + fs), finish = fullscreenProgram(lens)
    const initial = glState(gl, [...state, 'UNPACK_ALIGNMENT', 'UNPACK_ROW_LENGTH', 'UNPACK_IMAGE_HEIGHT',
      'UNPACK_SKIP_PIXELS', 'UNPACK_SKIP_ROWS', 'UNPACK_SKIP_IMAGES'])
    gl.activeTexture(gl.TEXTURE0)
    const noise = createTexture(gl, { src: noiseBytes(), width: 256, height: 256, minMag: gl.LINEAR, wrap: gl.REPEAT })
    const target = renderTarget(true), bloom = size ? null : createBloom(gl)
    const vao = gl.createVertexArray()
    restore(gl, initial)
    return {
      draw(f, v, _src, s) {
        if (!scene) return
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v)
        const uRes = [f.width, f.height], keep = glState(gl, state)
        gl.activeTexture(gl.TEXTURE0)
        target.fit(f.width, f.height)
        bindFramebufferInfo(gl, target)
        gl.bindVertexArray(vao)
        gl.disable(gl.CULL_FACE)
        gl.disable(gl.DEPTH_TEST)
        gl.disable(gl.BLEND)
        gl.useProgram(scene.program)
        setUniforms(scene, { ...pose, uRes, uPart: 0, uNoise: noise, uStroke: +v.stroke, uTide: +v.tide })
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
        gl.enable(gl.BLEND)
        gl.blendEquation(gl.FUNC_ADD)
        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
        const strip = (uPart: number, uSteps: number, uRows: number, count = 1) => {
          setUniforms(scene, { uPart, uSteps, uRows })
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (uSteps + 1), count * uRows)
        }
        const points = (uPart: number, count: number) => {
          setUniforms(scene, { uPart })
          gl.drawArrays(gl.POINTS, 0, count)
        }
        if (+v.dust > 0) points(1, Math.round((size ? 850 : 18200) * +v.dust))
        // A back-to-front pass for each side of the bell keeps the oral arms visible inside.
        strip(2, size ? 104 : 306, size ? 24 : 48)
        strip(3, size ? 104 : 264, size ? 11 : 22)
        strip(4, size ? 68 : 126, size ? 43 : 212)
        strip(5, size ? 92 : 344, size ? 7 : 16, 5)
        points(6, (size ? 7 : 23) * 260)
        strip(7, size ? 28 : 64, size ? 9 : 20, 7)
        strip(8, size ? 104 : 306, size ? 24 : 48)
        if (+v.dust > 0) points(9, Math.round((size ? 18 : 176) * +v.dust))
        gl.disable(gl.BLEND)
        const src = target.attachments[0]
        const uImage = bloom?.apply(src, f.width, f.height, 1.28) ?? src
        gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
        gl.viewport(...(keep.get('VIEWPORT') as [number, number, number, number]))
        finish({ uRes, uImage })
        restore(gl, keep)
      },
      dispose() {
        bloom?.dispose()
        gl.deleteVertexArray(vao)
        gl.deleteTexture(noise)
        gl.deleteTexture(target.attachments[0])
        gl.deleteFramebuffer(target.framebuffer)
      },
    }
  },
}
