// ТОРСИОН · VeeJay Wizard. Four fluted grain planes turn through one waist.
import { setUniforms } from 'twgl.js'
import { program } from '../gl/engine'
import { glState, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { createDensity, densityInputs } from './density'
import { frameMusic, weakHold } from './musicTail'
import { HASH } from './points'
import { torsionBind, torsionMotion } from './torsionMotion'
import vertex from './torsion.vert?raw'
import fragment from './counterflow.frag?raw'

const state = ['BLEND', 'blendEquation', 'blendFunc', 'COLOR_CLEAR_VALUE', 'CURRENT_PROGRAM',
  'VERTEX_ARRAY_BINDING', 'DEPTH_TEST']

export const torsion: NativeDef = {
  id: 'native/torsion', name: 'ТОРСИОН', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['частицы', 'пирамиды', 'серебро', 'оранжевый', 'torsion', 'dnb'],
  inputs: [
    { name: 'travel', label: 'Ход закрутки', type: 'float', min: .4, max: 1.4, default: 1, bindable: false },
    { name: 'rate', label: 'Скорость', type: 'float', min: .45, max: 2, default: 1 },
    { name: 'intensity', label: 'Интенсивность', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата' },
    ...densityInputs,
    { name: 'drop', label: 'Реверс', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
  ],
  bind: torsionBind, flash: ['drop'],
  create(gl, size) {
    const listen = createDensity(), motion = torsionMotion()
    const grains = program('#version 300 es\nprecision highp float;\nprecision highp int;\n' + HASH + vertex, fragment)
    return {
      draw(f, v, _src, s) {
        if (!grains || gl.isContextLost()) return
        const pose = motion(frameMusic(f, s), listen(f, v), f.dt, f.sync.bpm, v)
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
          gl.drawArrays(gl.POINTS, 0, size ? 32768 : 262144)
        } finally {
          restore(gl, keep)
        }
      },
    }
  },
}
