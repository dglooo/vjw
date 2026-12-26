// Short Circuit · VeeJay Wizard. Original procedural Tesla coils and discharge.
import { bindFramebufferInfo, createFramebufferInfo, createTexture, resizeFramebufferInfo, setUniforms } from 'twgl.js'
import { cam } from '../camera/camera'
import { AREA_MAX } from '../camera/smooth'
import * as users from '../camera/users'
import { fullscreenProgram, program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { smooth } from './flight'
import { irisCoreBind, irisDischarge, irisPortrait } from './irisCoreMotion'
import { musicTail, visibleReturn } from './musicTail'
import { circuitTree } from './shortCircuitMotion'
import fs from './shortCircuit.frag?raw'

const target = ['VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING']
const state = [...PASS_LIST, 'unit2.TEXTURE_2D', 'unit3.TEXTURE_2D', 'BLEND', 'blendEquation', 'VERTEX_ARRAY_BINDING']

const arcVS = `#version 300 es
precision highp float;
layout(location=0) in vec4 ends;
layout(location=1) in float power;
uniform vec2 res;
out vec2 local;
flat out vec3 stroke;
void main(){
  vec2 scale = res * vec2(.5625,1.);
  vec2 a = ends.xy * scale;
  vec2 axis = ends.zw * scale - a;
  float len = length(axis);
  vec2 dir = len > .001 ? axis/len : vec2(1.,0.);
  float radius = max(.44, (.00026 + .00337*power*power)*res.y);
  stroke = vec3(len,radius,power);
  float extent = radius + 1.;
  local = vec2((gl_VertexID&1)==0 ? -extent : len+extent, (gl_VertexID&2)==0 ? -extent : extent);
  vec2 p = a + mat2(dir,vec2(-dir.y,dir.x))*local;
  gl_Position = vec4(2.*p/res,0.,1.);
}`

const arcFS = `#version 300 es
precision highp float;
in vec2 local;
flat in vec3 stroke;
out vec4 color;
void main(){
  vec2 d = local - vec2(clamp(local.x,0.,stroke.x),0.);
  float cover = clamp(.64+stroke.y-length(d),0.,1.);
  color = vec4(cover*stroke.z,0.,0.,1.);
}`

export const shortCircuit: NativeDef = {
  id: 'native/short-circuit', name: 'Short Circuit', kind: 'generator', credit: 'VeeJay Wizard',
  tags: ['camera', 'Tesla', 'electricity', 'lightning', 'DJ'],
  inputs: [
    { name: 'rate', label: 'dive speed', type: 'float', min: .5, max: 2, default: 1 },
    { name: 'hold', label: 'weak beats to close', type: 'float', min: 1, max: 16, default: 3 },
    { name: 'reveal', label: 'reveal', type: 'float', bindable: false, min: 0, max: 1, default: 0 },
    { name: 'bolts', label: 'voltage', type: 'float', bindable: false, min: 0, max: 1.5, default: 1 },
    { name: 'forks', label: 'branches', type: 'float', bindable: false, min: 0, max: 1.5, default: 1 },
    { name: 'mist', label: 'mist', type: 'float', bindable: false, min: 0, max: 1.5, default: 1 },
    { name: 'corona', label: 'full corona', type: 'bool', bindable: false, default: false },
    { name: 'overhead', label: 'halo → overhead', type: 'float', bindable: false, min: 0, max: 1, default: 0 },
    { name: 'braid', label: 'double overhead arcs', type: 'bool', bindable: false, default: false },
    { name: 'ringSize', label: 'corona ring size', type: 'float', bindable: false, min: .65, max: 1, default: 1 },
    { name: 'camera', label: 'live performer', type: 'bool', bindable: false, default: true },
    { name: 'portrait', label: 'silhouette → video', type: 'float', bindable: false, min: 0, max: 1, default: .12 },
    ...Object.keys(irisCoreBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: irisCoreBind, flash: ['snare'],
  create(gl, size) {
    const draw = fullscreenProgram(fs), arc = program(arcVS, arcFS)
    const tail = musicTail(), returning = visibleReturn(), portrait = irisPortrait(), tree = circuitTree()
    const spark = irisDischarge(), jolt = irisDischarge()
    const release = users.use(!size)
    const keep = glState(gl, [...state, ...target])
    gl.activeTexture(gl.TEXTURE0)
    const format = [{ internalFormat: gl.R8, format: gl.RED, type: gl.UNSIGNED_BYTE, min: gl.LINEAR_MIPMAP_LINEAR }]
    const field = createFramebufferInfo(gl, format, 1, 1)
    const vao = gl.createVertexArray(), buffer = gl.createBuffer()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    for (let i = 0; i < 2; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, i ? 1 : 4, gl.FLOAT, false, 20, i * 16)
      gl.vertexAttribDivisor(i, 1)
    }
    let seed = 526, travel = 0, dive = 0
    const src = Uint8Array.from({ length: 256 * 256 * 2 }, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24)
    const noise = createTexture(gl, { width: 256, height: 256, internalFormat: gl.RG8, format: gl.RG, src, wrap: gl.REPEAT, minMag: gl.LINEAR })
    restore(gl, keep)
    return {
      draw(f, v, _src, s) {
        const dt = f.maskDt ?? f.dt, w = f.width, h = f.height
        const level = f.energy.level
        const sustained = tail({
          manualDrop: f.manualDrop,
          now: f.audioNow, dt, bpm: f.sync.bpm, drop: +v.drop, kick: +v.kick,
          bass: +v.bass, energy: s?.energy ?? +v.bass, hold: +v.hold, silent: level.bass + level.mid + level.treb === 0,
        })
        const beats = Math.min(.1, dt) * Math.min(240, Math.max(60, f.sync.bpm || 150)) / 60 * +v.rate
        dive = Math.max(0, Math.min(1, dive + beats / (sustained ? .72 : -2.5)))
        const reveal = Math.max(smooth(dive), +v.reveal)
        returning(f.manualDrop, reveal > +v.reveal)
        const hit = spark(dt, 0, +v.snare), kick = jolt(dt, +v.kick, 0)
        const live = !size && v.camera && cam.live && cam.video && !cam.error && cam.stats.area <= AREA_MAX && cam.w && cam.h
        const xf = portrait(cam.stats, live ? cam.w / cam.h : 0, cam.xf[0] < 0, dt)
        travel += f.dt * (.86 + .43 * +v.bass + .46 * +v.hats)
        const corona = !!v.corona
        // Shrink each ring around its shaft. Its inner edge anchors the lightning and the reflected light.
        const gap = corona ? .466 + .008 * reveal * kick.recoil + (1 - +v.ringSize) * (.167 + .024 * reveal)
          : .304 + .291 * reveal + .012 * reveal * kick.recoil
        const data = tree(travel, gap, reveal, hit.phase, kick.recoil, +v.hats, +v.forks, !!xf, corona, +v.overhead, !!v.braid)
        const before = glState(gl, state), out = glState(gl, target)
        gl.activeTexture(gl.TEXTURE0)
        if (field.width !== w || field.height !== h) resizeFramebufferInfo(gl, field, format, w, h)
        bindFramebufferInfo(gl, field)
        gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0])
        gl.enable(gl.BLEND)
        gl.blendEquation(gl.MAX)
        gl.useProgram(arc.program)
        gl.bindVertexArray(vao)
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW)
        setUniforms(arc, { res: [w, h] })
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, data.length / 5)
        restore(gl, out)
        gl.disable(gl.BLEND)
        gl.bindVertexArray(null)
        gl.bindTexture(gl.TEXTURE_2D, field.attachments[0])
        gl.generateMipmap(gl.TEXTURE_2D)
        draw({
          uRes: [w, h], uTime: travel, uReveal: reveal, uGap: gap, uFlare: hit.flare, uCorona: corona,
          uField: field.attachments[0], uNoise: noise, uPower: v.bolts, uMist: v.mist, uRingSize: v.ringSize,
          uCamera: xf ? cam.tex : noise, uMask: xf ? cam.mask : noise, uFit: xf ?? [0, 0, 0, 0], uPortrait: v.portrait,
        })
        restore(gl, before)
      },
      dispose() {
        release()
        gl.deleteVertexArray(vao)
        gl.deleteBuffer(buffer)
        gl.deleteTexture(noise)
        gl.deleteTexture(field.attachments[0])
        gl.deleteFramebuffer(field.framebuffer)
      },
    }
  },
}
