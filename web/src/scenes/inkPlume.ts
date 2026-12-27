// ТУШЬ · original VeeJay Wizard ink curtains. Each fold absorbs the red light behind it.
import { createTexture, setUniforms } from 'twgl.js'
import { program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { noiseBytes } from './echo'
import { frameMusic, weakHold } from './musicTail'
import { tensionBind, tensionMotion } from './tensionMotion'
import vertex from './inkPlume.vert?raw'
import fragment from './inkPlume.frag?raw'

const state = [...PASS_LIST, 'BLEND', 'blendEquation', 'VERTEX_ARRAY_BINDING', 'CULL_FACE', 'DEPTH_TEST']

export const inkPlume: NativeDef = {
  id: 'native/ink-plume', name: 'ТУШЬ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['чернила', 'жидкость', 'вихри', 'красный', 'ink', 'plume', 'dnb'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .5, max: 2, default: 1 },
    { name: 'intensity', label: 'Натяжение струй', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'reveal', label: 'Водовороты', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop'],
  create(gl, size) {
    const ink = program(vertex, fragment), motion = tensionMotion()
    const initial = glState(gl, ['unit0.TEXTURE_2D', 'ACTIVE_TEXTURE', 'UNPACK_ALIGNMENT', 'UNPACK_ROW_LENGTH',
      'UNPACK_IMAGE_HEIGHT', 'UNPACK_SKIP_PIXELS', 'UNPACK_SKIP_ROWS', 'UNPACK_SKIP_IMAGES'])
    gl.activeTexture(gl.TEXTURE0)
    const noise = createTexture(gl, { src: noiseBytes(), width: 256, height: 256, minMag: gl.LINEAR, wrap: gl.REPEAT })
    restore(gl, initial)
    return {
      draw(f, v, _src, s) {
        if (!ink || gl.isContextLost()) return
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v, f.dt)
        const keep = glState(gl, state)
        try {
          gl.bindVertexArray(null)
          gl.disable(gl.CULL_FACE)
          gl.disable(gl.DEPTH_TEST)
          gl.clearColor(1, .078, .007, 1)
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.enable(gl.BLEND)
          gl.blendEquation(gl.FUNC_ADD)
          gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
          gl.useProgram(ink.program)
          setUniforms(ink, { ...pose, uRes: [f.width, f.height], uNoise: noise })
          const sheets = (uPart: number, length: number, width: number, count: number) => {
            const uSteps = size ? length / 4 : length, uRows = size ? width / 2 : width
            setUniforms(ink, { uPart, uSteps, uRows })
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (uSteps + 1), uRows * count)
          }
          sheets(0, 432, 48, 2) // scythe
          sheets(1, 352, 30, 2) // torn belly
          sheets(2, 300, 44, 3)
          sheets(3, 248, 36, 3)
          sheets(4, 200, 30, 3)
          sheets(5, 208, 18, 2) // loose ends
          sheets(6, 192, 16, 2)
          sheets(7, 176, 18, 2)
        } finally {
          restore(gl, keep)
        }
      },
      dispose() { gl.deleteTexture(noise) },
    }
  },
}
