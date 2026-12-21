// The Choir · VeeJay Wizard. Existing ICT FaceKit crowd mesh, USC Institute
// for Creative Technologies (MIT, public/vs3/visage/LICENSE.txt).
import { bindFramebufferInfo, createFramebufferInfo, resizeFramebufferInfo, setUniforms } from 'twgl.js'
import { cam, camPts, pts } from '../camera/camera'
import * as users from '../camera/users'
import { copy, program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { choirBind, choirMotion } from './choirMotion'
import { CHOIR_FS, CHOIR_VS } from './choirShaders'

interface Block { name: string; offset: number; length: number; q: number }
interface Head { bytes: Uint8Array; blocks: Record<string, Block>; indices: Uint16Array }
let head: Head | undefined, loading: Promise<void> | undefined

function load() {
  return loading ??= fetch(import.meta.env.BASE_URL + 'vs3/visage/head_lo.bin').then(async r => {
    if (!r.ok) throw new Error('FaceKit HTTP ' + r.status)
    const raw = await r.arrayBuffer()
    const view = new DataView(raw)
    if (view.getUint32(0, true) !== 0x48475356) throw new Error('Invalid FaceKit file')
    const n = view.getUint32(4, true)
    const header: { blocks: Block[] } = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 8, n)))
    const blocks = Object.fromEntries(header.blocks.map(b => [b.name, b]))
    const bytes = new Uint8Array(raw, 8 + n)
    const indices = new Uint16Array(raw, bytes.byteOffset + blocks.idx.offset, blocks.idx.length)
    const vertices = new Int16Array(raw, bytes.byteOffset + blocks.pos.offset, blocks.pos.length)
    // Exclude the neck and shoulders. The vertex shader tucks the remaining edge under the jaw.
    let count = 0
    for (let i = 0; i < indices.length; i += 3) {
      const y = Math.min(vertices[3*indices[i]+1], vertices[3*indices[i+1]+1], vertices[3*indices[i+2]+1])
      if (y * blocks.pos.q < -1.325) continue
      indices[count++] = indices[i]
      indices[count++] = indices[i+1]
      indices[count++] = indices[i+2]
    }
    head = { bytes, blocks, indices: indices.subarray(0, count) }
  }).catch((e: unknown) => {
    console.error('The Choir could not load the head', e)
    loading = undefined
  })
}

const STATE = [...PASS_LIST, 'DEPTH_TEST', 'CULL_FACE', 'BLEND', 'VERTEX_ARRAY_BINDING', 'RENDERBUFFER_BINDING']

export const theChoir: NativeDef = {
  id: 'native/the-choir', name: 'The Choir', kind: 'generator', category: 'geometry',
  tags: ['camera', 'face', '3d', 'sculpture', 'portrait'], credit: 'VeeJay Wizard · ICT FaceKit (MIT)',
  bind: choirBind, flash: ['drop'],
  inputs: [
    { name: 'follow', label: 'head follow (camera)', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'expression', label: 'facial expression', type: 'float', min: 0, max: 2, default: 1, bindable: false },
    { name: 'rate', label: 'wave speed', type: 'float', min: 0, max: 3, default: 1 },
    { name: 'hold', label: 'hold (beats)', type: 'float', min: 8, max: 16, default: 12, bindable: false },
    { name: 'reveal', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    ...Object.keys(choirBind).map(name => ({ name, type: 'float' as const, min: 0, max: 1, default: 0 })),
  ],
  warm() {
    program(CHOIR_VS, CHOIR_FS)
    return load()
  },
  create(gl, size) {
    void load()
    const motion = choirMotion()
    const skin = program(CHOIR_VS, CHOIR_FS)
    const attachments = [{ format: gl.RGBA }, { format: gl.DEPTH_COMPONENT24, samples: 1 }]
    const target = createFramebufferInfo(gl, attachments, 1, 1)
    const vao = gl.createVertexArray(), data = gl.createBuffer(), index = gl.createBuffer()
    const release = users.usePoints(size ? 0 : users.FACE)
    let quant: number[] | undefined
    return {
      hidden: () => !head,
      draw(f, v) {
        if (!head || !skin) return
        const keep = glState(gl, STATE)
        const out = gl.getParameter(gl.FRAMEBUFFER_BINDING)
        const w = f.width, h = f.height
        const track = !size && cam.live && cam.video && cam.w > 0 && cam.h > 0 && !camPts.error && (users.need() & users.FACE)
        const pose = motion(f.maskDt ?? f.dt, f.dt, f.sync.bpm, +v.drop, +v.hold, +v.reveal, +v.rate,
          +v.hats, +v.bass, performance.now() / 1000,
          track ? { face: pts.face, aspect: cam.w / cam.h, mirror: cam.xf[0] < 0, follow: +v.follow,
            shapes: pts, expression: +v.expression } : undefined)
        if (target.width !== w || target.height !== h) resizeFramebufferInfo(gl, target, attachments, w, h)
        bindFramebufferInfo(gl, target)
        gl.disable(gl.CULL_FACE)
        gl.disable(gl.BLEND)
        gl.enable(gl.DEPTH_TEST)
        gl.clearColor(0, 0, 0, 1)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        gl.bindVertexArray(vao)
        if (!quant) {
          const { bytes, blocks, indices } = head
          gl.bindBuffer(gl.ARRAY_BUFFER, data)
          gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW)
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index)
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
          const attrs = ['pos', 'nrm', 'ao', 'dFem', 'nFem', 'dStrong', 'nStrong', 'dBlink']
          for (const [i, name] of attrs.entries()) {
            const { q, offset } = blocks[name]
            const type = q ? gl.SHORT : name === 'ao' ? gl.UNSIGNED_BYTE : gl.BYTE
            gl.enableVertexAttribArray(i)
            gl.vertexAttribPointer(i, name === 'ao' ? 1 : 3, type, !q, 0, offset)
          }
          quant = [blocks.pos.q, blocks.dFem.q, blocks.dStrong.q, blocks.dBlink.q]
        }
        gl.useProgram(skin.program)
        setUniforms(skin, {
          uQuant: quant, uAspect: w / h, uPhase: pose.phase, uBass: v.bass, uHats: v.hats,
          uHead: pose.head, uMuscles: pose.muscles, uLift: pose.lift, uEyes: pose.eyes, uSphere: false, uTile: !!size,
        })
        gl.drawElementsInstanced(gl.TRIANGLES, head.indices.length, gl.UNSIGNED_SHORT, 0, 40)
        if (pose.eyes > 0) {
          setUniforms(skin, { uSphere: true })
          gl.drawArraysInstanced(gl.TRIANGLES, 0, 16 * 10 * 6, 40)
        }
        gl.bindVertexArray(null)
        gl.disable(gl.DEPTH_TEST)
        gl.bindFramebuffer(gl.FRAMEBUFFER, out)
        copy({ uSrc: target.attachments[0], uRes: [w, h] })
        restore(gl, keep)
      },
      dispose() {
        release()
        gl.deleteBuffer(data)
        gl.deleteBuffer(index)
        gl.deleteVertexArray(vao)
        gl.deleteTexture(target.attachments[0])
        gl.deleteRenderbuffer(target.attachments[1])
        gl.deleteFramebuffer(target.framebuffer)
      },
    }
  },
}
