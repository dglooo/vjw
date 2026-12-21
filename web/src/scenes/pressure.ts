// Pressure · VeeJay Wizard. ICT FaceKit by USC Institute for Creative
// Technologies (MIT, public/vs3/visage/LICENSE.txt). Same rig as The Choir.
import { bindFramebufferInfo, createFramebufferInfo, setUniforms } from 'twgl.js'
import { fullscreenProgram, program, VS } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import fs from './pressure.frag?raw'
import { pressureBind, pressureMotion } from './pressureMotion'

interface Block { name: string; offset: number; length: number; q: number }
let head: { bytes: Uint8Array; blocks: Record<string, Block> } | undefined
let loading: Promise<void> | undefined
function load() {
  return loading ??= fetch(import.meta.env.BASE_URL + 'vs3/visage/head.bin').then(async r => {
    if (!r.ok) throw new Error('FaceKit HTTP ' + r.status)
    const raw = await r.arrayBuffer()
    const view = new DataView(raw)
    if (view.getUint32(0, true) !== 0x48475356) throw new Error('Invalid FaceKit file')
    const n = view.getUint32(4, true)
    const header: { blocks: Block[] } = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 8, n)))
    const blocks = Object.fromEntries(header.blocks.map(b => [b.name, b]))
    head = { bytes: new Uint8Array(raw, 8 + n), blocks }
  }).catch((e: unknown) => {
    console.error('Pressure could not load the head', e)
    loading = undefined
  })
}

// Project the posed mesh into a relief map once. The sheet wraps a soft
// average of that surface. The exposed filaments follow the fine one.
const faceVS = `#version 300 es
layout(location=0) in vec3 pos;
layout(location=1) in vec3 shape;
layout(location=2) in vec3 blink;
layout(location=3) in float ao;
uniform vec3 quant;
out vec3 vFace;
void main(){
  vec3 p=pos*quant.x+shape*quant.y*.51+blink*quant.z*1.27;
  p.x*=float(gl_InstanceID*2-1);
  vec2 yz=mat2(.949,-.316,.316,.949)*p.yz;
  gl_Position=vec4(p.x,yz.x,-yz.y*.65,1.);
  vFace=vec3(yz.y*.65,ao,p.y);
}`
const faceFS = `#version 300 es
precision highp float;
in vec3 vFace;
out vec4 color;
void main(){
  if(vFace.z < -1.23 || vFace.x <= 0.) discard;
  float lo=fract(255.*vFace.x);
  color=vec4(vFace.x-lo/255.,lo,vFace.y,1.);
}`

function project(gl: WebGL2RenderingContext, size: number, mesh: NonNullable<typeof head>) {
  const keep = glState(gl, [...PASS_LIST, 'DEPTH_TEST', 'CULL_FACE', 'BLEND', 'VIEWPORT',
    'VERTEX_ARRAY_BINDING', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING', 'RENDERBUFFER_BINDING'])
  const skin = program(faceVS, faceFS)
  gl.activeTexture(gl.TEXTURE0)
  const target = createFramebufferInfo(gl, [{ format: gl.RGBA }, { format: gl.DEPTH_COMPONENT24, samples: 1 }], size, size)
  const vao = gl.createVertexArray(), data = gl.createBuffer(), index = gl.createBuffer()
  const { bytes, blocks } = mesh
  const { pos, dFem, dBlink, ao, idx } = blocks
  bindFramebufferInfo(gl, target)
  gl.disable(gl.CULL_FACE)
  gl.disable(gl.BLEND)
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(0, 0, 0, 0)
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, data)
  gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(bytes.buffer, bytes.byteOffset + idx.offset, idx.length), gl.STATIC_DRAW)
  for (const [i, block] of [pos, dFem, dBlink, ao].entries()) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, i === 3 ? 1 : 3, i === 3 ? gl.UNSIGNED_BYTE : gl.SHORT, i === 3, 0, block.offset)
  }
  gl.useProgram(skin.program)
  setUniforms(skin, { quant: [pos.q, dFem.q, dBlink.q] })
  gl.drawElementsInstanced(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0, 2)
  const texture = target.attachments[0]
  gl.deleteFramebuffer(target.framebuffer)
  gl.deleteRenderbuffer(target.attachments[1])
  gl.deleteVertexArray(vao)
  gl.deleteBuffer(data)
  gl.deleteBuffer(index)
  restore(gl, keep)
  return texture
}

export const pressure: NativeDef = {
  id: 'native/pressure', name: 'Pressure', kind: 'generator', category: 'geometry',
  tags: ['3d', 'portrait', 'wireframe'], credit: 'VeeJay Wizard · ICT FaceKit (MIT)',
  bind: pressureBind,
  inputs: [
    { name: 'rate', label: 'tear speed', type: 'float', min: .5, max: 2, default: 1 },
    { name: 'hold', label: 'hold (beats)', type: 'float', min: 8, max: 16, default: 12, bindable: false },
    { name: 'reveal', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { name: 'intensity', label: 'wire motion', type: 'float', min: 0, max: 1.5, default: 1 },
    ...Object.keys(pressureBind).map(name => ({ name, type: 'float' as const, min: 0, max: 1, default: 0 })),
  ],
  warm() {
    program(faceVS, faceFS)
    program(VS, fs)
    return load()
  },
  create(gl, size) {
    void load()
    const material = fullscreenProgram(fs), motion = pressureMotion()
    let relief: WebGLTexture | undefined
    return {
      hidden: () => !head,
      draw(f, v) {
        if (!head) return
        relief ??= project(gl, size ? 512 : 1024, head)
        const pose = motion(f.maskDt ?? f.dt, f.dt, f.sync.bpm, +v.drop, +v.hold, +v.rate, +v.reveal, +v.hats, +v.kick)
        const keep = glState(gl, PASS_LIST)
        material({
          uRes: [f.width, f.height], uTime: pose.phase, uTear: pose.open, uFace: relief,
          uBass: +v.bass, uSnare: +v.snare, uTile: !!size,
          uIntensity: +v.intensity, uTravel: pose.travel, uImpact: pose.impact,
        })
        restore(gl, keep)
      },
      dispose() { if (relief) gl.deleteTexture(relief) },
    }
  },
}
