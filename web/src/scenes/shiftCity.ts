// СДВИГ · Original VeeJay Wizard concrete city and sodium light study.
import { bindFramebufferInfo, createFramebufferInfo, createTexture, resizeFramebufferInfo, setUniforms } from 'twgl.js'
import { fullscreenProgram, program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { noiseBytes } from './echo'
import { irisCoreBind } from './irisCoreMotion'
import { frameMusic, weakHold } from './musicTail'
import { shiftCityMotion } from './shiftCityMotion'
import vs from './shiftCity.vert?raw'
import fs from './shiftCity.frag?raw'
import air from './shiftCityAir.frag?raw'

const state = [...PASS_LIST, 'DEPTH_TEST', 'DEPTH_FUNC', 'DEPTH_WRITEMASK', 'DEPTH_CLEAR_VALUE', 'CULL_FACE',
  'BLEND', 'VERTEX_ARRAY_BINDING', 'RENDERBUFFER_BINDING', 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING']
// Two banks, each row four lots wider than the last.
const lots = (rows: number) => 2 * rows * (2 * rows + 5)

export const shiftCity: NativeDef = {
  id: 'native/shift-city', name: 'СДВИГ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['город', 'бетон', '3D', 'techno'],
  inputs: [
    { name: 'rate', label: 'Скорость полёта', type: 'float', min: .5, max: 2, default: 1 },
    { name: 'pressure', label: 'Сила сжатия', type: 'float', min: 0, max: 1.4, default: 1 },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    { name: 'reveal', label: 'Пролёт между башнями', type: 'float', bindable: false, min: 0, max: 1, default: 0 },
    ...Object.keys(irisCoreBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: irisCoreBind, flash: ['snare'],
  create(gl, size) {
    const fly = shiftCityMotion(), city = program(vs, fs), finish = fullscreenProgram(air)
    const initial = glState(gl, state)
    gl.activeTexture(gl.TEXTURE0)
    const attachments = [{ format: gl.RGBA }, { format: gl.DEPTH_COMPONENT24, samples: 1 }]
    const target = createFramebufferInfo(gl, attachments, 1, 1)
    const stone = createTexture(gl, { src: noiseBytes(), width: 256, height: 256,
      min: gl.LINEAR_MIPMAP_LINEAR, mag: gl.LINEAR, wrap: gl.REPEAT })
    const vao = gl.createVertexArray()
    const close = lots(size ? 5 : 8)
    let uHit = 0
    restore(gl, initial)
    return {
      draw(f, v, _src, s) {
        if (!city) return
        const music = frameMusic(f, s)
        const pose = fly(f.layerTime ?? f.time, f.sync.bpm, music, v)
        uHit = heatStep(uHit, +v.snare, music.dt)
        const uRes = [f.width, f.height]
        const uFocal = Math.min(.77, .477 * f.width / f.height) * (1 - .108 * pose.uOpen)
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
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        gl.bindVertexArray(vao)
        gl.useProgram(city.program)
        setUniforms(city, { ...pose, uRes, uFocal, uStone: stone, uMode: 0, uOffset: 0, uLimit: size ? 17 : 35 })
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6 * 55, close)
        setUniforms(city, { uMode: 1, uOffset: close })
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6 * 6, lots(27) - close)
        setUniforms(city, { uMode: 2 })
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 60, 28)
        setUniforms(city, { uMode: 3 })
        gl.drawArrays(gl.POINTS, 0, size ? 420 : 2300)
        gl.bindVertexArray(null)
        gl.disable(gl.DEPTH_TEST)
        gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
        finish({ ...pose, uRes, uFocal, uHit, uCity: target.attachments[0] })
        restore(gl, keep)
      },
      dispose() {
        gl.deleteVertexArray(vao)
        gl.deleteTexture(stone)
        gl.deleteTexture(target.attachments[0])
        gl.deleteRenderbuffer(target.attachments[1])
        gl.deleteFramebuffer(target.framebuffer)
      },
    }
  },
}
