// Iris Core · VeeJay Wizard. Original shader and generated close-up.
import { bindFramebufferInfo, createTexture, setUniforms } from 'twgl.js'
import { cam, clipStatus } from '../camera/camera'
import * as users from '../camera/users'
import { fullscreenProgram, program, renderTarget } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { alterTurn } from './alterEgoMotion'
import { irisCharge, irisCoreBind, irisDischarge, irisPortrait } from './irisCoreMotion'
import { irisRig, irisStorm } from './irisCoreStorm'
import fs from './irisCore.frag?raw'
import photoURL from './irisCore.png'

let image: HTMLImageElement | undefined
const state = [...PASS_LIST, 'unit2.TEXTURE_2D', 'unit3.TEXTURE_2D', 'BLEND', 'blendEquation',
  'VERTEX_ARRAY_BINDING', 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING']

const arcVS = `#version 300 es
precision highp float;
layout(location=0) in vec4 ends;
layout(location=1) in vec2 current;
uniform vec2 uRes;
uniform vec3 uBore,uEye;
out vec2 p;
flat out vec3 rod;
flat out highp int kind;
void main(){
  kind=int(current.y);
  vec3 plane=kind==3 ? uEye : uBore;
  float scale=uRes.y/max(.01,plane.z);
  vec2 a=(ends.xy-plane.xy)*scale;
  vec2 axis=(ends.zw-ends.xy)*scale;
  float len=length(axis);
  vec2 d=len>.001 ? axis/len : vec2(1.,0.);
  float power=current.x;
  float r=max(.44,(.00019+(kind==3?.00161:.00284)*power*power)*scale);
  if(kind==1)r=max(1.,scale*.081*power);
  if(kind==2)r=max(.48,(.00026+.00147*power)*scale);
  rod=vec3(len,r,power);
  p=vec2((gl_VertexID&1)==0 ? -r-1. : len+r+1., (gl_VertexID&2)==0 ? -r-1. : r+1.);
  vec2 pos=a+mat2(d,vec2(-d.y,d.x))*p;
  gl_Position=vec4(2.*pos/uRes,0.,1.);
}`

const arcFS = `#version 300 es
precision highp float;
in vec2 p;
flat in vec3 rod;
flat in highp int kind;
out vec4 color;
void main(){
  float d=length(p-vec2(clamp(p.x,0.,rod.x),0.));
  float coverage=clamp(.65+rod.y-d,0.,1.);
  if(kind==1){
    float r=d/rod.y;
    color=vec4(0.,rod.z*max(0.,1.-r)/(1.+26.*r*r),0.,0.);
  }else if(kind==2){
    float head=clamp(p.x/max(.01,rod.x),0.,1.);
    color=vec4(0.,0.,rod.z*coverage*(.24+.98*head),0.);
  }else{
    float hot=clamp(.65+min(rod.y,.37+.29*rod.y)-d,0.,1.);
    float c=rod.z*(.39*coverage+.61*hot);
    color=vec4(kind==0 ? c : 0.,0.,0.,kind==3 ? c : 0.);
  }
}`

export const irisCore: NativeDef = {
  id: 'native/iris-core', name: 'Iris Core', kind: 'generator', credit: 'VeeJay Wizard',
  tags: ['eye', 'DJ', 'reactor', 'camera'],
  inputs: [
    { name: 'rate', label: 'dive speed', type: 'float', min: .5, max: 2, default: 1 },
    weakHold,
    { name: 'reveal', label: 'reveal', type: 'float', bindable: false, min: 0, max: 1, default: 0 },
    { name: 'bolts', label: 'bolt power', type: 'float', bindable: false, min: 0, max: 1.5, default: 1 },
    { name: 'shake', label: 'reactor shake', type: 'float', min: 0, max: 1.5, default: 1 },
    ...Object.keys(irisCoreBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: irisCoreBind, flash: ['snare'],
  create(gl, size) {
    if (!image) {
      image = new Image()
      image.src = photoURL
    }
    const photo = image
    const draw = fullscreenProgram(fs), dive = alterTurn(), portrait = irisPortrait(), discharge = irisDischarge()
    const storm = irisStorm(), arc = program(arcVS, arcFS)
    const release = users.use(!size)
    let seed = 741, spark = 0, engaged = 0
    const before = glState(gl, state)
    gl.activeTexture(gl.TEXTURE0)
    const field = renderTarget(false, false, { min: gl.LINEAR_MIPMAP_LINEAR, wrap: gl.CLAMP_TO_EDGE })
    const vao = gl.createVertexArray(), buffer = gl.createBuffer()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    for (let i = 0; i < 2; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, i ? 2 : 4, gl.FLOAT, false, 24, i * 16)
      gl.vertexAttribDivisor(i, 1)
    }
    const src = Uint8Array.from({ length: 256 * 256 * 2 }, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24)
    const noise = createTexture(gl, { width: 256, height: 256, internalFormat: gl.RG8, format: gl.RG, src, wrap: gl.REPEAT, minMag: gl.LINEAR })
    restore(gl, before)
    let plate: WebGLTexture | undefined
    return {
      draw(f, v, _src, s) {
        const dt = f.maskDt ?? f.dt
        const reveal = dive(f.layerTime ?? f.time, f.sync.bpm, +v.drop, +v.rate, +v.hold, +v.reveal, frameMusic(f, s))
        engaged = irisCharge(engaged, reveal)
        const pulse = discharge(dt, +v.kick, +v.snare)
        spark = heatStep(spark, +v.snare, dt)
        const live = !size && cam.live && cam.video && !cam.error && cam.w && cam.h
        const xf = portrait(cam.stats, live ? cam.w / cam.h : 0, cam.xf[0] < 0, dt, f.width / f.height, live ? clipStatus().generation : 0)
        const w = f.width, h = f.height
        const rig = irisRig(f.time, w / h, reveal, +v.bass, engaged * +v.shake, pulse.recoil, pulse.snap)
        const projection = { uRes: [w, h], uBore: rig.bore, uEye: rig.eye }
        const keep = glState(gl, state)
        try {
          gl.activeTexture(gl.TEXTURE0)
          // Upload only during draw. A late decode cannot resurrect a disposed scene.
          if (!plate && photo.complete && photo.naturalWidth) {
            plate = createTexture(gl, { src: photo, flipY: 0, wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR })
          }
          if (+v.bolts > 0) {
            const data = storm(f.time, rig, reveal, pulse.snap * engaged, +v.hats)
            field.fit(w, h)
            bindFramebufferInfo(gl, field)
            gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0])
            gl.enable(gl.BLEND)
            gl.blendEquation(gl.MAX)
            gl.useProgram(arc.program)
            gl.bindVertexArray(vao)
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW)
            setUniforms(arc, projection)
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, data.length / 6)
            gl.disable(gl.BLEND)
            gl.bindVertexArray(null)
            gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
            gl.viewport(...(keep.get('VIEWPORT') as [number, number, number, number]))
            gl.bindTexture(gl.TEXTURE_2D, field.attachments[0])
            gl.generateMipmap(gl.TEXTURE_2D)
          }
          draw({
            ...projection, uHousing: rig.housing, uPupil: rig.pupil, uTime: f.time, uDive: reveal,
            uBass: v.bass, uSpark: spark, uPower: v.bolts, uCharge: engaged, uFlare: pulse.flare,
            uField: +v.bolts > 0 ? field.attachments[0] : noise, uPlate: plate ?? noise, uReady: !!plate, uNoise: noise,
            uMask: xf ? cam.mask : noise, uXf: xf ?? [0, 0, 0, 0],
          })
        } finally {
          restore(gl, keep)
        }
      },
      dispose() {
        release()
        gl.deleteVertexArray(vao)
        gl.deleteBuffer(buffer)
        gl.deleteTexture(field.attachments[0])
        gl.deleteFramebuffer(field.framebuffer)
        gl.deleteTexture(noise)
        if (plate) gl.deleteTexture(plate)
      },
    }
  },
}
