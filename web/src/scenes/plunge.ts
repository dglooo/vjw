// ПРОЛЁТ · VeeJay Wizard. Telescoping square mouths in a fixed, off-axis view.
import { setUniforms } from 'twgl.js'
import { program } from '../gl/engine'
import { glState, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { createDensity, densityInputs } from './density'
import { smooth } from './flight'
import { frameMusic, weakHold } from './musicTail'
import { plungeBind, plungeMotion } from './plungeMotion'
import { HASH } from './points'
import vertex from './plunge.vert?raw'
import fragment from './plunge.frag?raw'

const state = ['BLEND', 'blendEquation', 'blendFunc', 'COLOR_CLEAR_VALUE', 'CURRENT_PROGRAM',
  'VERTEX_ARRAY_BINDING', 'DEPTH_TEST']

export const plunge: NativeDef = {
  id: 'native/plunge', name: 'ПРОЛЁТ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['частицы', 'пирамиды', 'туннель', 'синий', 'серебро', 'plunge', 'dnb'],
  inputs: [
    { name: 'travel', label: 'Ход стен', type: 'float', min: .2, max: 1.5, default: 1, bindable: false },
    { name: 'inertia', label: 'Инерция', type: 'float', min: .65, max: 1.6, default: 1, bindable: false },
    { name: 'rate', label: 'Скорость', type: 'float', min: .45, max: 2, default: 1 },
    { name: 'intensity', label: 'Интенсивность', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата' },
    ...densityInputs,
    { name: 'drop', label: 'Погружение', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
  ],
  bind: plungeBind, flash: ['drop'],
  create(gl, size) {
    const listen = createDensity(), motion = plungeMotion()
    const grains = program('#version 300 es\nprecision highp float;\nprecision highp int;\n' + HASH + vertex, fragment)
    return {
      draw(f, v, _src, s) {
        if (!grains || gl.isContextLost()) return
        const { position, ...pose } = motion(frameMusic(f, s), listen(f, v), f.dt, f.sync.bpm, v)
        const keep = glState(gl, state)
        try {
          gl.bindVertexArray(null)
          gl.disable(gl.DEPTH_TEST)
          gl.clearColor(0, 0, 0, 1)
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.enable(gl.BLEND)
          gl.blendEquation(gl.FUNC_ADD)
          gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
          gl.useProgram(grains.program)
          setUniforms(grains, { ...pose, uRes: [f.width, f.height], uTile: !!size })
          // Keep each lip's seeds as it approaches. Fade in the extra samples
          // progressively as its projected area grows. Draw back to front.
          const first = Math.floor(position)
          for (let lip = first + 5; lip >= first - 1; lip--) {
            const z = 1.52 * 1.59 ** (lip - position) - .52
            const count = (size ? 24500 : 196000) * smooth((z - .19) / .35) / Math.max(1, .82 * z * z)
            if (count < 1) continue
            setUniforms(grains, { uLip: lip, uDepth: z, uCount: count })
            gl.drawArrays(gl.POINTS, 0, Math.floor(count))
          }
        } finally {
          restore(gl, keep)
        }
      },
    }
  },
}
