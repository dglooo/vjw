// СЛИК · original fastback, analytic wheel, wet asphalt and tyre smoke.
import { createTexture, setUniforms } from 'twgl.js'
import { program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { noiseBytes } from './echo'
import { frameMusic, weakHold } from './musicTail'
import { rootsBind } from './rootsMotion'
import { slickMotion } from './slickMotion'
import rig from './slick.glsl?raw'
import vs from './slick.vert?raw'
import body from './slickBody.glsl?raw'
import fs from './slick.frag?raw'

const state = [...PASS_LIST, 'BLEND', 'VERTEX_ARRAY_BINDING', 'CULL_FACE', 'DEPTH_TEST']

export const slick: NativeDef = {
  id: 'native/slick', name: 'СЛИК', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['купе', 'колесо', 'дым', 'гонки', 'burnout', 'techno', '3D'],
  inputs: [
    { name: 'drive', label: 'Бас · разгон', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'particles', label: 'Искры и крошка', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'smoke', label: 'Дым', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'rate', label: 'Скорость', type: 'float', min: .5, max: 2, default: 1 },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    { name: 'reveal', label: 'Пробуксовка', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    ...Object.keys(rootsBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: rootsBind, flash: ['drop'],
  create(gl, size) {
    const scene = program(rig + vs, rig + body + fs), motion = slickMotion()
    const grid = size ? [72, 48] : [208, 136]
    const initial = glState(gl, ['unit0.TEXTURE_2D', 'ACTIVE_TEXTURE', 'UNPACK_ALIGNMENT', 'UNPACK_ROW_LENGTH',
      'UNPACK_IMAGE_HEIGHT', 'UNPACK_SKIP_PIXELS', 'UNPACK_SKIP_ROWS', 'UNPACK_SKIP_IMAGES'])
    gl.activeTexture(gl.TEXTURE0)
    const noise = createTexture(gl, { src: noiseBytes(), width: 256, height: 256, minMag: gl.LINEAR, wrap: gl.REPEAT })
    restore(gl, initial)
    return {
      draw(f, v, _src, s) {
        if (!scene) return
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v)
        const keep = glState(gl, state)
        gl.bindVertexArray(null)
        gl.disable(gl.CULL_FACE)
        gl.disable(gl.DEPTH_TEST)
        gl.disable(gl.BLEND)
        gl.useProgram(scene.program)
        setUniforms(scene, { ...pose, uRes: [f.width, f.height], uNoise: noise, uPart: 0 })
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
        gl.enable(gl.BLEND)
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        setUniforms(scene, { uPart: 2, uGrid: grid })
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (grid[0] + 1), grid[1])
        if (+v.particles > 0) {
          setUniforms(scene, { uPart: 1 })
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round((size ? 880 : 14000) * +v.particles))
        }
        restore(gl, keep)
      },
      dispose() { gl.deleteTexture(noise) },
    }
  },
}
