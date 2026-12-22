// МОЛНИЯ · VeeJay Wizard. Original materials from the selected 08 study.
// Meshes are measured at the tape plane. Keep the portrait entirely behind it.
import { bindFramebufferInfo, createFramebufferInfo, createTexture, resizeFramebufferInfo, setUniforms } from 'twgl.js'
import { cam, clipStatus } from '../camera/camera'
import { coverFit } from '../camera/xf'
import { fullscreenProgram, program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { unzipHardware } from './unzipHardware'
import { unzipBind, unzipMotion } from './unzipMotion'
import nylonURL from './unzip.png'
import portraitURL from './unzipPortrait.png'
import vs from './unzip.vert?raw'
import fs from './unzip.frag?raw'
import backgroundFS from './unzipBackdrop.frag?raw'

// Subpixel edge softening. The depth target contains only opaque objects
// and clear black, so the filtered colour already includes coverage.
const resolveFS = `#version 300 es
precision highp float;
uniform highp sampler2D uScene;
uniform vec2 uSize;
uniform bool uStraight;
out vec4 pixel;
void main() {
  vec2 uv = gl_FragCoord.xy/uSize;
  vec2 d = .52/uSize;
  vec4 c = texture(uScene,uv);
  vec4 a = texture(uScene,uv+d);
  vec4 b = texture(uScene,uv-d);
  vec4 l = texture(uScene,uv+vec2(-d.x,d.y));
  vec4 r = texture(uScene,uv+vec2(d.x,-d.y));
  float edge = max(length(a-b),length(l-r));
  c = mix(c,.25*(a+b+l+r),.47*smoothstep(.36,.85,edge));
  pixel = uStraight ? vec4(c.rgb/max(.001,c.a),c.a) : c;
}`

const state = [
  ...PASS_LIST, 'BLEND', 'CULL_FACE', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'VERTEX_ARRAY_BINDING',
  'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING', 'RENDERBUFFER_BINDING',
  'unit0.SAMPLER', 'unit1.SAMPLER',
]
let pictures: HTMLImageElement[] | undefined

export const unzip: NativeDef = {
  id: 'native/unzip', name: 'МОЛНИЯ', kind: 'generator', category: 'geometry',
  tags: ['camera', 'zipper', 'portrait', 'techno', '3d'], credit: 'VeeJay Wizard',
  alpha: 'straight', bind: unzipBind, flash: ['drop'],
  inputs: [
    { name: 'camera', label: 'Камера или клип', type: 'float', min: 0, max: 1, default: 1, bindable: false },
    { name: 'transparent', label: 'Показать нижний слой', type: 'bool', default: false, bindable: false },
    { name: 'rate', label: 'Скорость движения', type: 'float', min: .25, max: 2, default: 1 },
    { ...weakHold, label: 'Слабых долей до закрытия', bindable: false },
    { name: 'reveal', label: 'Раскрытие вручную', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { name: 'tension', label: 'Натяжение', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'drop', label: 'Дроп', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
    { name: 'kick', label: 'Бочка', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
    { name: 'bass', label: 'Бас', type: 'float', group: 'rhythm', min: 0, max: 1, default: 0 },
  ],
  create(gl, size) {
    pictures ??= [nylonURL, portraitURL].map(url => {
      const pending = new Image()
      pending.src = url
      return pending
    })
    const [study, face] = pictures
    const hidden = () => !study.complete || !study.naturalWidth || !face.complete || !face.naturalWidth
    const move = unzipMotion(), hardware = unzipHardware()
    const mesh = program(vs, fs), background = fullscreenProgram(backgroundFS), resolve = fullscreenProgram(resolveFS)
    const init = glState(gl, state)
    const attachments = [{ format: gl.RGBA, type: gl.UNSIGNED_BYTE }, { format: gl.DEPTH_COMPONENT24, samples: 1 }]
    gl.activeTexture(gl.TEXTURE0)
    const scene = createFramebufferInfo(gl, attachments, 1, 1)
    const empty = gl.createVertexArray(), vao = gl.createVertexArray(), buffer = gl.createBuffer()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, hardware.vertices, gl.STATIC_DRAW)
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, i === 2 ? 1 : 3, gl.FLOAT, false, 28, i*12)
    }
    restore(gl, init)

    let weave: WebGLTexture | undefined, portrait: WebGLTexture | undefined, heat = 0
    return {
      hidden,
      draw(f, v, _src, s, blend) {
        if (!mesh || hidden() || gl.isContextLost()) return
        const music = frameMusic(f, s)
        const pose = move(music, f.dt, f.sync.bpm, v)
        heat = heatStep(heat, +v.drop, music.dt)
        const live = !size && +v.camera > 0 && clipStatus().videoReady && cam.w > 0 && cam.h > 0
        const saved = glState(gl, state), w = f.width, h = f.height
        try {
          gl.activeTexture(gl.TEXTURE0)
          const options = { flipY: 0, wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR }
          weave ??= createTexture(gl, { ...options, wrap: gl.MIRRORED_REPEAT, src: study })
          portrait ??= createTexture(gl, { ...options, src: face })
          if (w !== scene.width || h !== scene.height) resizeFramebufferInfo(gl, scene, attachments, w, h)
          bindFramebufferInfo(gl, scene)
          gl.bindVertexArray(null)
          gl.disable(gl.BLEND)
          gl.disable(gl.CULL_FACE)
          gl.disable(gl.DEPTH_TEST)
          gl.depthMask(true)
          gl.clearColor(0, 0, 0, 0)
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
          const common = {
            uTime: pose.time, uOpen: pose.uOpen, uSlider: pose.slider, uAngle: pose.angle,
            uHeat: heat, uBass: pose.bass,
          }
          if (!v.transparent) background({
            ...common, uSize: [w,h], uPortrait: portrait, uCamera: live ? cam.tex : portrait,
            uXf: live ? coverFit(w, h, cam.w, cam.h, cam.xf[0] < 0) : [1,1,0,0],
            uLive: live ? +v.camera : 0,
          })
          gl.enable(gl.DEPTH_TEST)
          gl.useProgram(mesh.program)
          gl.bindVertexArray(empty)
          setUniforms(mesh, {
            ...common, uStudy: weave, uAspect: w/h, uPitch: pose.pitch, uSwing: pose.swing,
            uKick: pose.kick, uPhase: pose.phase,
          })
          const sheets = (kind: number, cols: number, rows: number) => {
            setUniforms(mesh, { uMesh: kind, uGrid: [cols, rows] })
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2*(cols+1), 2*rows)
          }
          sheets(0, size ? 48 : 128, size ? 52 : 160)
          sheets(1, 16, size ? 90 : 296)
          gl.bindVertexArray(vao)
          setUniforms(mesh, { uMesh: 2 })
          gl.drawArraysInstanced(gl.TRIANGLES, hardware.firstTooth, hardware.toothCount, 72)
          setUniforms(mesh, { uMesh: 3 })
          gl.drawArrays(gl.TRIANGLES, 0, hardware.firstTooth)
          gl.bindVertexArray(null)
          gl.disable(gl.DEPTH_TEST)
          gl.bindFramebuffer(gl.FRAMEBUFFER, saved.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
          gl.viewport(0,0,w,h)
          resolve({ uScene: scene.attachments[0], uSize: [w,h], uStraight: !blend || blend === 'normal' })
        } finally {
          restore(gl, saved)
        }
      },
      dispose() {
        if (weave) gl.deleteTexture(weave)
        if (portrait) gl.deleteTexture(portrait)
        gl.deleteVertexArray(empty)
        gl.deleteVertexArray(vao)
        gl.deleteBuffer(buffer)
        gl.deleteFramebuffer(scene.framebuffer)
        gl.deleteTexture(scene.attachments[0])
        gl.deleteRenderbuffer(scene.attachments[1])
      },
    }
  },
}
