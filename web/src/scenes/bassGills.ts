// ЖАБРЫ · original VeeJay Wizard geometry and selected material study, 05-gills.
import { createTexture, setUniforms } from 'twgl.js'
import { program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { rootsBind } from './rootsMotion'
import { bassGillsMotion } from './bassGillsMotion'
import material from './bassGills.png'
import vs from './bassGills.vert?raw'
import fs from './bassGills.frag?raw'

let image: HTMLImageElement | undefined
const state = [...PASS_LIST, 'BLEND', 'VERTEX_ARRAY_BINDING', 'CULL_FACE', 'DEPTH_TEST']

export const bassGills: NativeDef = {
  id: 'native/bass-gills', name: 'ЖАБРЫ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['gills', 'subwoofer', 'bass', 'dnb', 'жабры'],
  inputs: [
    { name: 'kickStroke', label: 'Бочка · ход диффузора', type: 'float', min: 0, max: 1.25, default: 1, bindable: false },
    { name: 'bassDepth', label: 'Бас · глубина вибрации', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'gills', label: 'Амплитуда жабр', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'rate', label: 'Скорость раскрытия', type: 'float', min: .5, max: 2, default: 1 },
    { name: 'reveal', label: 'Раскрытие вручную', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до закрытия' },
    ...Object.keys(rootsBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: rootsBind, flash: ['drop'],
  create(gl, size) {
    if (!image) {
      image = new Image()
      image.src = material
    }
    const sheet = image
    const scene = program(vs, fs), motion = bassGillsMotion()
    let plate: WebGLTexture | undefined
    return {
      hidden: () => !sheet.complete || !sheet.naturalWidth,
      draw(f, v, _src, s) {
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v)
        if (!sheet.complete || !sheet.naturalWidth) return
        const keep = glState(gl, state)
        if (!plate) {
          gl.activeTexture(gl.TEXTURE0)
          const tile = size && new OffscreenCanvas(512, 288)
          tile?.getContext('2d')?.drawImage(sheet, 0, 0, tile.width, tile.height)
          plate = createTexture(gl, { src: tile ?? sheet, flipY: 0, wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR })
        }
        gl.bindVertexArray(null)
        gl.disable(gl.CULL_FACE)
        gl.disable(gl.DEPTH_TEST)
        gl.useProgram(scene.program)
        setUniforms(scene, { ...pose, uRes: [f.width, f.height], uPlate: plate })
        const strip = (uPart: number, vertices: number, instances: number) => {
          setUniforms(scene, { uPart })
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, vertices, instances)
        }
        gl.disable(gl.BLEND)
        strip(0, 4, 1)
        gl.enable(gl.BLEND)
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        if (pose.uOpen < 1) strip(4, 34, 14 * 44)
        strip(1, 194, 16 * 24) // eight pleats on either side
        strip(2, 386, 128) // cap, cone, surround and rigid mounting ring
        setUniforms(scene, { uPart: 3 })
        gl.drawArrays(gl.POINTS, 0, size ? 450 : 5400)
        restore(gl, keep)
      },
      dispose() {
        if (plate) gl.deleteTexture(plate)
      },
    }
  },
}
