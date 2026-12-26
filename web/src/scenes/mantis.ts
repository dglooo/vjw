// Mantis. Only motion and geometry are driven. The radiance of the emitters is fixed.
import { bindFramebufferInfo, createFramebufferInfo, createTexture, resizeFramebufferInfo, setUniforms, v3, type AttachmentOptions } from 'twgl.js'
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, program } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { ambush, mantisBind } from './mantisMotion'
import { armour } from './mantisRig'
import { ALLOY, FINISH, HALL, MOTES, SWEEP, TRAIL } from './mantisShaders'

export const mantis: NativeDef = {
  id: 'native/mantis', name: 'Mantis', kind: 'generator', category: 'geometry',
  tags: ['neurofunk', '3d', 'metal'], credit: 'VeeJay Wizard',
  inputs: Object.keys(mantisBind).map(name => ({ name, type: 'float', min: 0, max: 1, default: 0 })),
  bind: mantisBind,
  create(gl, size) {
    const advance = ambush()
    const hall = fullscreenProgram(HALL), finish = fullscreenProgram(FINISH)
    const mesh = program(SWEEP, ALLOY), particles = program(MOTES, TRAIL)
    const bloom = createBloom(gl)
    const fmt: AttachmentOptions = gl.getExtension('EXT_color_buffer_float')
      ? { internalFormat: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT }
      : { format: gl.RGBA, type: gl.UNSIGNED_BYTE }
    const attachments = [fmt, { format: gl.DEPTH_COMPONENT24, samples: 1 }]
    const scene = createFramebufferInfo(gl, attachments, 1, 1)
    const mirror = createFramebufferInfo(gl, attachments, 1, 1)
    let seed = 139
    const src = Uint8Array.from({ length: 256 * 256 * 2 }, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24)
    const grain = createTexture(gl, { width: 256, height: 256, internalFormat: gl.RG8, format: gl.RG, src, wrap: gl.REPEAT, min: gl.LINEAR_MIPMAP_LINEAR })

    const vao = gl.createVertexArray(), parts = gl.createBuffer(), indices = gl.createBuffer()
    const data = new Float32Array(512 * 16)
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, parts)
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW)
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, 16*i)
      gl.vertexAttribDivisor(i, 1)
    }
    const faces = []
    for (let i = 0; i < 144; i++) {
      const j = i%12 === 11 ? i-11 : i+1
      faces.push(i, j, i+12, j, j+12, i+12)
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces), gl.STATIC_DRAW)
    gl.bindVertexArray(null)

    return {
      draw(f, v) {
        const pose = advance(f.dt, f.sync.bpm, +v.build, +v.growl, +v.kick, +v.snare, +v.hats, +v.drop, f.manualDrop)
        const w = f.width, h = f.height
        const { age, side, time, lean, load, kick, snare } = pose
        const { sin, cos } = Math
        const yaw = .39*sin(time*.23)*(1-.76*lean) - .23*side*lean
        const distance = 8.46 + .52*cos(time*.37) + .56*load + .58*lean
        const eye = [distance*sin(yaw), (1.24+.6*sin(.36*time))*(1-lean)+.64*lean, 1.36+distance*cos(yaw)]
        const at = [0, 2.27+.3*load-.094*kick-.87*lean, 1.36+1.29*lean]
        const z = v3.normalize(v3.subtract(eye,at))
        const x = v3.normalize(v3.cross([.041*sin(time*.53)+.076*side*lean,1,0],z))
        const count = armour(data,pose,eye)
        gl.bindBuffer(gl.ARRAY_BUFFER, parts)
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count*16)
        const out = gl.getParameter(gl.FRAMEBUFFER_BINDING)
        function render(target: typeof scene, width: number, height: number, flip: number) {
          if (target.width !== width || target.height !== height) resizeFramebufferInfo(gl, target, attachments, width, height)
          bindFramebufferInfo(gl, target)
          gl.clear(gl.DEPTH_BUFFER_BIT)
          const u = {
            uRes: [width, height], uEye: eye, uCam: [...x,...v3.cross(z,x),...z],
            uLens: 2.82*Math.min(1,w/h*.65), uGrain: grain, uFlip: flip, uTime: time,
            uMirror: flip < 0 ? grain : mirror.attachments[0], uSide: side, uAge: age, uSnare: snare,
          }
          hall(u)
          gl.enable(gl.DEPTH_TEST)
          gl.bindVertexArray(vao)
          gl.useProgram(mesh.program)
          setUniforms(mesh, u)
          gl.drawElementsInstanced(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0, count)
          gl.bindVertexArray(null)
          gl.enable(gl.BLEND)
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
          gl.depthMask(false)
          gl.useProgram(particles.program)
          setUniforms(particles,u)
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, size ? 450 : 1700)
          gl.depthMask(true)
          gl.disable(gl.BLEND)
          gl.disable(gl.DEPTH_TEST)
        }
        render(mirror, Math.max(1,w>>1), Math.max(1,h>>1), -1)
        render(scene,w,h,1)
        const image = f.hdr ? scene.attachments[0] : bloom.apply(scene.attachments[0],w,h,.39)
        gl.bindFramebuffer(gl.FRAMEBUFFER,out)
        gl.viewport(0,0,w,h)
        finish({ uSrc:image, uRes:[w,h], uHDR:f.hdr ? 1 : 0 })
      },
      dispose() {
        for (const target of [scene, mirror]) {
          gl.deleteFramebuffer(target.framebuffer)
          gl.deleteTexture(target.attachments[0])
          gl.deleteRenderbuffer(target.attachments[1])
        }
        gl.deleteVertexArray(vao)
        gl.deleteBuffer(parts)
        gl.deleteBuffer(indices)
        gl.deleteTexture(grain)
        bloom.dispose()
      },
    }
  },
}
