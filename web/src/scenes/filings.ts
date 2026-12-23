// ОПИЛКИ · VeeJay Wizard. An electromagnet pulls a fist of steel filings out of the heap.
import { bindFramebufferInfo, createFramebufferInfo, createProgramInfo, createTexture, resizeFramebufferInfo, setUniforms, type ProgramInfo } from 'twgl.js'
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, program, renderTarget } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { noiseBytes } from './echo'
import { filingsIron } from './filingsIron'
import { filingsMotion } from './filingsMotion'
import { frameMusic, weakHold } from './musicTail'
import { HASH } from './points'
import { tensionBind } from './tensionMotion'
import rig from './filings.glsl?raw'
import hand from './filingsHand.glsl?raw'
import seedVS from './filingsSeed.vert?raw'
import grainVS from './filings.vert?raw'
import grainFS from './filings.frag?raw'
import ironVS from './filingsIron.vert?raw'
import ironFS from './filingsIron.frag?raw'
import hazeFS from './filingsHaze.frag?raw'
import finishFS from './filingsFinish.frag?raw'

const state = [
  ...PASS_LIST, 'BLEND', 'blendEquation', 'CULL_FACE', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'DEPTH_FUNC', 'DEPTH_CLEAR_VALUE',
  'RASTERIZER_DISCARD', 'VERTEX_ARRAY_BINDING', 'RENDERBUFFER_BINDING', 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING',
]
const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\n'
// Two triangles per side of a shard. Corners are numbered by the bits of x, y and z.
const FACES = [0, 1, 2, 2, 1, 3, 4, 6, 5, 5, 6, 7, 0, 4, 1, 1, 4, 5, 2, 3, 6, 6, 3, 7, 0, 2, 4, 4, 2, 6, 1, 5, 3, 3, 5, 7]
const SEAMS = 420
let seeder: ProgramInfo | undefined // compiled once: the engine's cache takes no varyings

export const filings: NativeDef = {
  id: 'native/filings', name: 'ОПИЛКИ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['кулак', 'магнит', 'сталь', 'частицы', 'лазер', 'industrial', 'dnb', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .5, max: 2, default: 1 },
    { name: 'reveal', label: 'Сборка кулака', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop', 'snare'],
  create(gl, size) {
    const motion = filingsMotion()
    const seed = seeder ??= createProgramInfo(gl, [HEAD + HASH + hand + seedVS, HEAD + 'void main() {}'],
      { transformFeedbackVaryings: ['vSpot', 'vFace', 'vGrain'], transformFeedbackMode: gl.INTERLEAVED_ATTRIBS })
    const grains = program(rig + HASH + grainVS, rig + grainFS), iron = program(rig + ironVS, rig + ironFS)
    const haze = fullscreenProgram(rig + hazeFS), finish = fullscreenProgram(rig + finishFS)
    const [fist, heap, loose] = size ? [9000, 6000, 1200] : [56000, 40000, 5600]
    const saved = glState(gl, [...state, 'UNPACK_ALIGNMENT', 'UNPACK_ROW_LENGTH', 'UNPACK_IMAGE_HEIGHT',
      'UNPACK_SKIP_PIXELS', 'UNPACK_SKIP_ROWS', 'UNPACK_SKIP_IMAGES'])
    gl.activeTexture(gl.TEXTURE0)
    const half = gl.getExtension('EXT_color_buffer_float') ? gl.RGBA16F : gl.RGBA8
    const samples = Math.min(4, Math.max(...gl.getInternalformatParameter(gl.RENDERBUFFER, half, gl.SAMPLES) as Int32Array, 1))
    const attachments = [{ format: half, samples }, { format: gl.DEPTH_COMPONENT24, samples }]
    const scene = createFramebufferInfo(gl, attachments, 1, 1)
    const flat = renderTarget(true), bloom = createBloom(gl)
    const noise = createTexture(gl, { src: noiseBytes(), width: 256, height: 256, min: gl.LINEAR_MIPMAP_LINEAR, wrap: gl.REPEAT })
    const [bank, faces, metal, edges] = [0, 1, 2, 3].map(() => gl.createBuffer()), capture = gl.createTransformFeedback()
    const [fistVao, heapVao, ironVao] = [0, 1, 2].map(() => gl.createVertexArray())

    gl.bindVertexArray(heapVao)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(FACES), gl.STATIC_DRAW)
    gl.bindBuffer(gl.ARRAY_BUFFER, bank)
    gl.bufferData(gl.ARRAY_BUFFER, fist * 48, gl.STATIC_DRAW)
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, capture)
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, bank)
    gl.useProgram(seed.program)
    setUniforms(seed, { uSeams: size ? 200 : SEAMS })
    gl.enable(gl.RASTERIZER_DISCARD)
    gl.beginTransformFeedback(gl.POINTS)
    gl.drawArrays(gl.POINTS, 0, fist)
    gl.endTransformFeedback()
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null)
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null)
    const attribute = (at: number, count: number, stride: number, offset: number, divisor = 0) => {
      gl.enableVertexAttribArray(at)
      gl.vertexAttribPointer(at, count, gl.FLOAT, false, stride, offset)
      gl.vertexAttribDivisor(at, divisor)
    }
    gl.bindVertexArray(fistVao)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces)
    gl.bindBuffer(gl.ARRAY_BUFFER, bank)
    for (let i = 0; i < 3; i++) attribute(i, 4, 48, 16 * i, 1)
    const mesh = filingsIron()
    gl.bindVertexArray(ironVao)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, edges)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW)
    gl.bindBuffer(gl.ARRAY_BUFFER, metal)
    gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW)
    attribute(0, 3, 28, 0)
    attribute(1, 3, 28, 12)
    attribute(2, 1, 28, 24)
    restore(gl, saved)

    return {
      draw(f, v, _src, s) {
        if (!grains || !iron) return
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v)
        const keep = glState(gl, state)
        const w = f.width, h = f.height, uRes = [w, h]
        gl.activeTexture(gl.TEXTURE0)
        if (w !== scene.width || h !== scene.height) resizeFramebufferInfo(gl, scene, attachments, w, h)
        bindFramebufferInfo(gl, scene)
        gl.disable(gl.BLEND)
        gl.disable(gl.CULL_FACE)
        gl.disable(gl.DEPTH_TEST)
        gl.bindVertexArray(null)
        haze({ ...pose, uRes, uNoise: noise })
        gl.enable(gl.DEPTH_TEST)
        gl.depthFunc(gl.LESS)
        gl.depthMask(true)
        gl.clearDepth(1)
        gl.clear(gl.DEPTH_BUFFER_BIT)
        gl.bindVertexArray(ironVao)
        gl.useProgram(iron.program)
        setUniforms(iron, { ...pose, uRes, uNoise: noise })
        gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_INT, 0)

        gl.useProgram(grains.program)
        setUniforms(grains, { ...pose, uRes })
        for (const [uKind, count] of [fist, heap, loose].entries()) {
          gl.bindVertexArray(uKind ? heapVao : fistVao)
          setUniforms(grains, { uKind })
          gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_BYTE, 0, count)
        }
        gl.disable(gl.DEPTH_TEST)
        flat.fit(w, h)
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, scene.framebuffer)
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, flat.framebuffer)
        gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST)
        gl.bindVertexArray(null)
        const uImage = bloom.apply(flat.attachments[0], w, h, .8)
        gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
        gl.viewport(...(keep.get('VIEWPORT') as [number, number, number, number]))
        finish({ ...pose, uRes, uImage })
        restore(gl, keep)
      },
      dispose() {
        bloom.dispose()
        for (const vao of [fistVao, heapVao, ironVao]) gl.deleteVertexArray(vao)
        for (const buffer of [bank, faces, metal, edges]) gl.deleteBuffer(buffer)
        gl.deleteTransformFeedback(capture)
        gl.deleteTexture(noise)
        for (const buffer of scene.attachments) gl.deleteRenderbuffer(buffer)
        gl.deleteFramebuffer(scene.framebuffer)
        gl.deleteTexture(flat.attachments[0])
        gl.deleteFramebuffer(flat.framebuffer)
      },
    }
  },
}
