// ПАУТИНА · original VeeJay Wizard geometry. silkWeb.png is the artist's
// selected study. Only material samples from inside the shell are mapped.
import { bindFramebufferInfo, createFramebufferInfo, createTexture, resizeFramebufferInfo, setUniforms } from 'twgl.js'
import { fullscreenProgram, program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { silkWebBind, silkWebMotion } from './silkWebMotion'
import { lens, spiderRig } from './silkWebRig'
import art from './silkWeb.png'
import meshVS from './silkWeb.vert?raw'
import meshFS from './silkWeb.frag?raw'
import silkVS from './silkThreads.vert?raw'
import silkFS from './silkThreads.frag?raw'

// Keep the eyes in the focal plane. Only the advancing front legs pass
// through it. The offscreen colour alpha records their circle of confusion.
const finishFS = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform vec2 uSize;
out vec4 pixel;
void main() {
  vec2 q = gl_FragCoord.xy;
  vec4 c = texture(uScene,q/uSize);
  vec3 col = c.rgb;
  float radius = .48+c.a*min(3.4,uSize.y*.0038);
  for (int i=0;i<6;i++){
    float a = float(i)*2.4;
    vec2 d = vec2(cos(a),sin(a))*radius*sqrt((float(i)+.5)/6.);
    col += texture(uScene,(q+d)/uSize).rgb;
  }
  pixel = vec4(col/7.,1.);
}`

const state = [
  ...PASS_LIST, 'BLEND', 'CULL_FACE', 'DEPTH_TEST', 'DEPTH_WRITEMASK', 'VERTEX_ARRAY_BINDING',
  'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING', 'RENDERBUFFER_BINDING',
]
let study: HTMLImageElement | undefined
export const silkWeb: NativeDef = {
  id: 'native/silk-web', name: 'ПАУТИНА', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard', tags: ['spider', 'web', 'dnb', '3d', 'паук'],
  inputs: [
    { name: 'rate', label: 'Скорость броска', type: 'float', min: .5, max: 2, default: 1 },
    { ...weakHold, label: 'Слабых долей до отхода' },
    { name: 'reveal', label: 'Приближение вручную', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { name: 'range', label: 'Дальность прыжка', type: 'float', min: .3, max: 1.18, default: 1, bindable: false },
    { name: 'legs', label: 'Хэты · движение лап', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'silk', label: 'Вибрация нитей', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    ...Object.keys(silkWebBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: silkWebBind, flash: ['drop'],
  create(gl, size) {
    if (!study) {
      study = new Image()
      study.src = art
    }
    const image = study
    const motion = silkWebMotion()
    const mesh = program(meshVS, meshFS), silk = program(silkVS, silkFS), finish = fullscreenProgram(finishFS)
    const keep = glState(gl, state)
    const attachments = [{ format: gl.RGBA, type: gl.UNSIGNED_BYTE }, { format: gl.DEPTH_COMPONENT24, samples: 1 }]
    const scene = createFramebufferInfo(gl, attachments, 1, 1)
    const vao = gl.createVertexArray(), vertices = gl.createBuffer(), index = gl.createBuffer()
    const data = new Float32Array(128*10)
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices)
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW)
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, i === 2 ? 2 : 4, gl.FLOAT, false, 40, 16*i)
      gl.vertexAttribDivisor(i, 1)
    }
    const cols = size ? 15 : 33, rows = size ? 10 : 20, faces = []
    for (let i = 0; i < rows*cols; i++) {
      if (i%cols !== cols-1) faces.push(i, i+1, i+cols, i+1, i+1+cols, i+cols)
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces), gl.STATIC_DRAW)
    restore(gl, keep)

    let texture: WebGLTexture | undefined
    return {
      hidden: () => !image.complete || !image.naturalWidth,
      draw(f, v, _src, s) {
        const pose = motion(f.layerTime ?? f.time, f.sync.bpm, frameMusic(f, s), v)
        if (!image.complete || !image.naturalWidth) return
        const rig = spiderRig(data, pose, +v.range, +v.silk)
        const saved = glState(gl, state), w = f.width, h = f.height
        const scale = Math.min(w/1672, h/941) * .951
        gl.activeTexture(gl.TEXTURE0)
        if (!texture) {
          const preview = size && new OffscreenCanvas(512, 288)
          preview?.getContext('2d')?.drawImage(image, 0, 0, preview.width, preview.height)
          texture = createTexture(gl, { src: preview ?? image, flipY: 0, wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR })
        }
        if (w !== scene.width || h !== scene.height) resizeFramebufferInfo(gl, scene, attachments, w, h)
        bindFramebufferInfo(gl, scene)
        gl.bindVertexArray(null)
        gl.disable(gl.CULL_FACE)
        gl.disable(gl.DEPTH_TEST)
        gl.depthMask(true)
        gl.clearColor(.835,.973,.004,0)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        gl.enable(gl.BLEND)
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE)
        const camera = { uFrame: [2*scale/w,-2*scale/h], uLens: lens }
        gl.useProgram(silk.program)
        setUniforms(silk, {
          ...camera, uSilk: +v.silk, uShock: pose.uShock, uTime: pose.time, uOpen: pose.uOpen,
          uLeap: pose.uLeap, uPluck: Array.from(pose.uPluck), uFeet: rig.feet, uPixel: 1/scale, uDew: false,
        })
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 82, 56)
        setUniforms(silk, { uDew: true })
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 56*7)

        gl.disable(gl.BLEND)
        gl.enable(gl.DEPTH_TEST)
        gl.bindVertexArray(vao)
        gl.bindBuffer(gl.ARRAY_BUFFER, vertices)
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, 10*rig.count)
        gl.useProgram(mesh.program)
        setUniforms(mesh, { ...camera, uGrid: [cols,rows,1/scale], uHair: false, uArt: texture, uFocus: rig.focus })
        gl.drawElementsInstanced(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0, rig.count)
        gl.enable(gl.BLEND)
        gl.depthMask(false)
        setUniforms(mesh, { uHair: true })
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6*(size ? 34 : 194), rig.count)
        gl.disable(gl.BLEND)
        gl.disable(gl.DEPTH_TEST)
        gl.depthMask(true)
        gl.bindVertexArray(null)
        gl.bindFramebuffer(gl.FRAMEBUFFER, saved.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
        gl.viewport(0,0,w,h)
        finish({ uScene: scene.attachments[0], uSize: [w,h] })
        restore(gl, saved)
      },
      dispose() {
        if (texture) gl.deleteTexture(texture)
        gl.deleteVertexArray(vao)
        gl.deleteBuffer(vertices)
        gl.deleteBuffer(index)
        gl.deleteFramebuffer(scene.framebuffer)
        gl.deleteTexture(scene.attachments[0])
        gl.deleteRenderbuffer(scene.attachments[1])
      },
    }
  },
}
