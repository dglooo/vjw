// СДВИГ ФАЗ · original filament geometry. Accumulate separate light densities before colouring.
import { bindFramebufferInfo, setUniforms } from 'twgl.js'
import { createBloom2 } from '../gl/bloom'
import { fullscreenProgram, program, renderTarget } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { phaseShiftBind, phaseShiftMotion } from './phaseShiftMotion'
import vertex from './phaseShift.vert?raw'
import finish from './phaseShift.frag?raw'

const state = [...PASS_LIST, 'BLEND', 'blendEquation', 'VERTEX_ARRAY_BINDING', 'CULL_FACE', 'DEPTH_TEST',
  'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING']

const filament = `#version 300 es
precision highp float;
in vec3 vLight;
in float vSide;
out vec4 color;
void main() {
  float x = vSide * vSide;
  color = vec4(vLight * (exp2(-6.5*x) - .011), 1.);
}`

export const phaseShift: NativeDef = {
  id: 'native/phase-shift', name: 'СДВИГ ФАЗ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['нити', 'волны', 'узел', 'phase shift', 'waves', 'dnb'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'tide', label: 'Размах волн', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'detail', label: 'Колебания нитей', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'reveal', label: 'Сплетение', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(phaseShiftBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: phaseShiftBind, flash: ['drop'],
  create(gl, size) {
    const motion = phaseShiftMotion(), lines = program(vertex, filament), resolve = fullscreenProgram(finish)
    const light = renderTarget(true), bloom = size ? undefined : createBloom2(gl)
    return {
      draw(f, v, _src, s) {
        if (!lines || gl.isContextLost()) return
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v, s)
        const keep = glState(gl, state)
        const uRes = [f.width, f.height]
        try {
          gl.activeTexture(gl.TEXTURE0)
          gl.bindVertexArray(null)
          gl.disable(gl.CULL_FACE)
          gl.disable(gl.DEPTH_TEST)
          light.fit(f.width, f.height)
          bindFramebufferInfo(gl, light)
          gl.clearColor(0, 0, 0, 0)
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.enable(gl.BLEND)
          gl.blendEquation(gl.FUNC_ADD)
          gl.blendFunc(gl.ONE, gl.ONE)
          gl.useProgram(lines.program)
          setUniforms(lines, { ...pose, uRes, uTide: v.tide, uDetail: v.detail })
          const strip = (uPart: number, steps: number, count: number) => {
            const uSteps = size ? steps / 2 : steps, uCount = size ? count / 3 : count
            setUniforms(lines, { uPart, uSteps, uCount })
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (uSteps + 1), uCount)
          }
          strip(0, 224, 96) // breaking curl
          strip(1, 192, 90) // laced canopy
          strip(2, 160, 57) // incoming blue
          strip(3, 192, 90) // foreground sweep
          strip(4, 336, 84) // vermilion
          strip(5, 10, 15) // ivory fragments
          strip(6, 176, 75) // wisps through the pinch
          strip(7, 144, 24) // broad foreground strokes
          gl.disable(gl.BLEND)
          const uLight = light.attachments[0]
          const uGlow = bloom?.apply(uLight, f.width, f.height, 1.35) ?? uLight
          gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
          gl.viewport(...(keep.get('VIEWPORT') as [number, number, number, number]))
          resolve({ uLight, uGlow, uRes, uBloom: bloom ? .48 : 0 })
        } finally {
          restore(gl, keep)
        }
      },
      dispose() {
        bloom?.dispose()
        gl.deleteFramebuffer(light.framebuffer)
        gl.deleteTexture(light.attachments[0])
      },
    }
  },
}
