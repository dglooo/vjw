// РЕКУРСИЯ · original VeeJay Wizard geometry and shaders.
import { bindFramebufferInfo, createFramebufferInfo, createTexture, resizeFramebufferInfo, setUniforms } from 'twgl.js'
import { createBloom } from '../gl/bloom'
import { copy, program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { alterTurn } from './alterEgoMotion'
import { noiseBytes } from './echo'
import { frameMusic, weakHold } from './musicTail'
import { HASH } from './points'
import { tensionBind } from './tensionMotion'
import { chamber, recursionMesh } from './recursionMesh'
import vertex from './recursion.vert?raw'
import fragment from './recursion.frag?raw'

const state = [
  ...PASS_LIST, 'BLEND', 'CULL_FACE', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'DEPTH_FUNC', 'DEPTH_CLEAR_VALUE',
  'VERTEX_ARRAY_BINDING', 'RENDERBUFFER_BINDING', 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING',
]

export const recursion: NativeDef = {
  id: 'native/recursion', name: 'РЕКУРСИЯ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['фрактал', 'туннель', 'куб', 'recursion', 'menger', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'intensity', label: 'Интенсивность', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'reveal', label: 'Погружение', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(tensionBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: tensionBind, flash: ['drop'],
  create(gl, size) {
    const saved = glState(gl)
    const turn = alterTurn(), bloom = size ? null : createBloom(gl, 4)
    const metal = program('#version 300 es\nprecision highp float;\nprecision highp int;\n' + HASH + vertex, fragment)
    gl.activeTexture(gl.TEXTURE0)
    const grain = createTexture(gl, { src: noiseBytes(), width: 256, height: 256, minMag: gl.LINEAR, wrap: gl.REPEAT })
    const attachments = [{ format: gl.RGBA, type: gl.UNSIGNED_BYTE }, { format: gl.DEPTH_COMPONENT24, samples: 1 }]
    const scene = createFramebufferInfo(gl, attachments, 1, 1)
    const mesh = recursionMesh(), faces = gl.createBuffer(), vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, faces)
    gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW)
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, i === 3 ? 1 : 3, gl.FLOAT, false, 40, i * 12)
      gl.vertexAttribDivisor(i, 1)
    }
    restore(gl, saved)
    let clock = 0, flow = 0, travel = 0, armed = false, last = NaN, bass = 0
    return {
      draw(f, v, _src, s) {
        if (!metal || gl.isContextLost()) return
        const rate = +v.rate, dt = Math.min(.1, f.dt) * rate, music = frameMusic(f, s)
        if (music.now < last || music.now - last > .5 || music.manualDrop?.reset) armed = false
        last = music.now
        if (+v.drop <= .15 || music.manualDrop?.action === 'start') armed = true
        const open = turn(f.layerTime ?? f.time, f.sync.bpm, armed ? +v.drop : 0, rate, +v.hold, +v.reveal, music, 2.65)
        const force = music.silent ? 0 : +v.intensity
        const kick = force * +v.kick, snare = force * +v.snare, hats = force * +v.hats
        bass += (force * (.5 * +v.bass + .3 * +v.subBody + .2 * +v.sub) - bass) * (1 - Math.exp(-7 * dt))
        clock += dt
        flow += dt * (.69 + .55 * bass + .5 * kick + .14 * hats)
        if (open === 1) travel = (travel + dt * (2.7 + 1.9 * bass + 1.6 * kick)) % chamber
        if (open === 0) travel = 0
        const keep = glState(gl, state)
        const w = f.width, h = f.height, uRes = [w, h]
        try {
          gl.activeTexture(gl.TEXTURE0)
          if (w !== scene.width || h !== scene.height) resizeFramebufferInfo(gl, scene, attachments, w, h)
          bindFramebufferInfo(gl, scene)
          gl.bindVertexArray(vao)
          gl.disable(gl.BLEND)
          gl.disable(gl.CULL_FACE)
          gl.enable(gl.DEPTH_TEST)
          gl.depthFunc(gl.LESS)
          gl.depthMask(true)
          gl.clearDepth(1)
          gl.clearColor(0, 0, 0, 1)
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
          gl.useProgram(metal.program)
          setUniforms(metal, { uClock: clock, uFlow: flow, uOpen: open, uTravel: travel,
            uKick: kick, uBass: bass, uSnare: snare, uHats: hats, uGrain: grain, uRes, uShard: false })
          gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, mesh.length / 10)
          setUniforms(metal, { uShard: true })
          gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, size ? 800 : 4400)
          gl.disable(gl.DEPTH_TEST)
          gl.bindVertexArray(null)
          const uSrc = bloom?.apply(scene.attachments[0], w, h, .44) ?? scene.attachments[0]
          gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
          gl.viewport(0, 0, w, h)
          copy({ uRes, uSrc })
        } finally {
          restore(gl, keep)
        }
      },
      dispose() {
        gl.deleteTexture(grain)
        gl.deleteBuffer(faces)
        gl.deleteVertexArray(vao)
        gl.deleteTexture(scene.attachments[0])
        gl.deleteRenderbuffer(scene.attachments[1])
        gl.deleteFramebuffer(scene.framebuffer)
        bloom?.dispose()
      },
    }
  },
}
