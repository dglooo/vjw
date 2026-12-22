// КОРНИ · original VeeJay Wizard rig and artist-selected material photograph.
import { createTexture, setUniforms } from 'twgl.js'
import { program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { rootsBind, rootsMotion } from './rootsMotion'
import plateURL from './roots.png'
import rig from './roots.glsl?raw'
import vs from './roots.vert?raw'
import fs from './roots.frag?raw'

let image: HTMLImageElement | undefined
const state = [...PASS_LIST, 'BLEND', 'VERTEX_ARRAY_BINDING', 'CULL_FACE', 'DEPTH_TEST']

export const roots: NativeDef = {
  id: 'native/roots', name: 'КОРНИ', kind: 'generator', credit: 'VeeJay Wizard',
  tags: ['roots', 'poppies', 'subwoofer', 'bass', 'kick'],
  inputs: [
    { name: 'kickStroke', label: 'Бочка · ход диффузора', type: 'float', min: 0, max: 1.25, default: 1, bindable: false },
    { name: 'bassDepth', label: 'Бас · глубина вибрации', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'rate', label: 'Скорость роста', type: 'float', min: .5, max: 2, default: 1 },
    { name: 'reveal', label: 'Раскрытие маков', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    weakHold,
    ...Object.keys(rootsBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: rootsBind, flash: ['drop'],
  create(gl, size) {
    if (!image) {
      image = new Image()
      image.src = plateURL
    }
    const sheet = image
    const scene = program(rig + vs, rig + fs), motion = rootsMotion()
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
        strip(0, 4, 1) // concrete, roots and fixed steel flange
        strip(1, 386, 128) // concentric diaphragm sections
        gl.enable(gl.BLEND)
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        if (pose.uOpen > 0) {
          strip(2, 66, 6 * 24) // unfolding blossoms
          strip(3, 26, 12 * 2 * 2) // airborne petals and their shadows
        }
        if (pose.uDust.some(t => t < .78)) {
          setUniforms(scene, { uPart: 4 })
          gl.drawArrays(gl.POINTS, 0, size ? 800 : 16000)
        }
        restore(gl, keep)
      },
      dispose() {
        if (plate) gl.deleteTexture(plate)
      },
    }
  },
}
