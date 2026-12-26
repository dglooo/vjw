// Wildform — Spirit, Chase and Abyss in one volume. A point keeps its mass
// quantile through the procession, entering and leaving on the same helix.
import { bindFramebufferInfo, setUniforms } from 'twgl.js'
import type { Sync } from '../audio/sync'
import type { ManualDrop } from '../frame'
import { fullscreenProgram, program, renderTarget, tint } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { FOCAL, orbitVP } from '../gl/view'
import { COMPOSITE_FS, LINEAR_FS } from './particles'
import { HASH } from './points'
import { trailKeep } from './scope'
import { bodies, wildBind, wildPoints } from './wildformData'

export function procession() {
  let from = 0, to = 0, age = 0, duration = 0, slot = NaN
  let dropFlight = false
  return (dt: number, sync: Sync, drop: boolean, hold: number, hand?: ManualDrop) => {
    age += dt
    if (hand?.reset) dropFlight = false
    const bar = Math.floor(sync.bar)
    const locked = sync.confidence >= 0.3 && sync.bpm > 0
    if (!locked) slot = NaN
    else if (!Number.isFinite(slot) || slot > bar) slot = bar
    const due = locked ? bar - slot >= hold : age >= 2.5 * hold
    // Ignore edges inside the flight and reserve a clear hold after landing.
    if (age >= duration + 0.65 && (due || drop)) {
      from = to
      to = (to + 1) % bodies.length
      duration = drop ? 0.95 : 1.25
      dropFlight = drop
      age = 0
      slot = locked ? bar : NaN
    }
    if (hand && dropFlight && age < duration) hand.busy = true
    return { from, to, progress: duration ? Math.min(1, age / duration) : 1 }
  }
}

export const wildVertex = `#version 300 es
layout(location=0) in vec4 a;
layout(location=1) in vec4 b;
uniform mat4 uVP;
uniform float uTime, uMix, uSurge, uRing, uScatter, uShimmer, uPx, uGain, uFit, uCount;
uniform int uFrom, uTo;
out vec3 color;
${HASH}
const float TAU = 6.2831853;

vec3 pose(vec3 p, int form, float t) {
  float breath = sin(4.0*t + 2.0*p.x);
  if (form == 0) {
    p.z += smoothstep(.5,1.1,p.x) * .19 * breath;
    p.y += .024 * breath * smoothstep(-.32,.1,p.y);
  } else if (form == 1) {
    float span = smoothstep(.12,1.4,abs(p.x));
    p.y += .21 * span * sin(6.0*t - span) - .055;
    p.z += .32 * span * cos(6.0*t - span);
  } else if (form == 2) {
    p.x += .11;
    p.z += .18 * smoothstep(.55,1.3,-p.x) * breath;
    p.y += .045 * sin(7.0*t - 2.0*p.x);
    p.x += .9 * p.z * sin(7.0*t) * smoothstep(.05,.48,-p.y);
  } else if (form == 3) {
    p.x += .045 * breath * (p.y + .75);
  } else if (form == 4) {
    p.z += .29 * pow(clamp(.47-.45*p.x,0.,1.),2.) * sin(6.0*t + 3.4*p.x);
    p.y += .055 * breath;
  } else {
    p.xz *= 1.0 + .1 * sin(5.0*t + 3.0*p.y);
    p.xz += .13 * smoothstep(.2,.85,-p.y) * sin(5.0*t + 6.0*p.y + p.zx*3.);
    p.y += .04 + .055 * cos(5.0*t);
  }
  return p;
}

vec3 pigment(int form, vec4 samplePt) {
  const vec3 base[6] = vec3[6](
    vec3(.055,.5,1.), vec3(1.,.34,.06), vec3(.36,.085,1.),
    vec3(.02,.65,.47), vec3(.02,.33,.88), vec3(.24,.03,.82));
  const vec3 high[6] = vec3[6](
    vec3(.24,.98,1.), vec3(1.,.73,.26), vec3(1.,.06,.31),
    vec3(.88,.89,.32), vec3(.03,.96,.91), vec3(1.,.14,.44));
  float key = .48 + samplePt.y*.85 + samplePt.z*.7 - samplePt.x*.29;
  key += floor(samplePt.w)*.56 + .32*fract(samplePt.w);
  vec3 c = mix(base[form], high[form], smoothstep(.14,1.12,key));
  if (form == 1 && samplePt.z > .14 && samplePt.y > .19 && samplePt.w < 2.)
    c = mix(c,vec3(.8,.91,1.),smoothstep(.18,.39,samplePt.y));
  if (samplePt.w >= 2.) return samplePt.z < 0. ? c*.1 : vec3(1.,.54,.12)*1.8;
  return c * (.72 + fract(samplePt.w)*2.0);
}

`
const VS = `${wildVertex}
void main() {
  uint id = uint(gl_VertexID);
  float x = float(id)/uCount;
  float r = hash(id), q = hash(id + 0x7f4a7c15u), h = hash(id + 0x2545f491u);
  float phase = uTime * TAU/12.;
  vec3 p0 = pose(a.xyz,uFrom,phase), p1 = pose(b.xyz,uTo,phase);
  float wave = .27*x + .035*q;
  float m = smoothstep(wave,wave+.695,uMix);
  float lift = 4.*m*(1.-m);
  float angle = 5.4*m + x*(9. + 3.*sin(float(uTo)*2.)) + float(uTo)*1.1 + floor(3.*r)*2.095 + .08*h;
  float radius = .46 + .13*h;
  vec3 spiral = vec3(2.74*x-1.37 + .26*sin(angle + x*3.),
                      radius*sin(angle) + .14*sin(x*9. + float(uTo)),
                      1.25*radius*cos(angle));
  vec3 p = mix(p0,p1,m);
  p = mix(p,spiral,.98*lift);

  // Bass and the kick only displace. Treble detaches a few glitter grains.
  float d = length(p);
  float band = (d-1.5*(1.-uRing))/.1;
  p *= 1. + .075*uSurge + .105*exp(-band*band)*smoothstep(0.,.2,uRing);
  float wisp = pow(q,12.);
  float loose = .002 + .39*uScatter*(.18+wisp) + .21*wisp*(.62 + uShimmer + uSurge);
  p += loose * sin(phase*vec3(5.,3.,4.) + p.yzx*5. + r*TAU + h);
  // The last few glints drift out into deep space, beyond the focal plane.
  if (q>.975) p += vec3(1.55,1.1,.91)*sin(phase*vec3(1.,2.,1.) + vec3(r,h,x)*TAU);
  gl_Position = uVP * vec4(p*uFit,1.);
  float near = clamp(${FOCAL.toFixed(8)}/max(gl_Position.w,.01),.45,1.85);
  float star = pow(r,16.);
  float sz = uPx * (2.35 + 1.95*h + 2.45*star) * near;
  gl_PointSize = max(1.5,sz);
  vec3 ink = mix(pigment(uFrom,a),pigment(uTo,b),m);
  if (q>.90) ink = vec3(1.,.33,.047);
  ink = mix(ink,vec3(1.,.94,.88),star*.6);
  color = ink * (.47 + 1.26*star) * uGain * sqrt(near) * pow(sz/gl_PointSize,2.);
}
`

const FS = `#version 300 es
precision highp float;
in vec3 color;
out vec4 outColor;
void main() {
  vec2 q = gl_PointCoord*2.-1.;
  float k = max(0.,1.-dot(q,q));
  outColor = vec4(color*k*k,1.);
}`

export const N = 40960
const cache = new Map<number, Float32Array[]>()

export function wildGeometry(gl: WebGL2RenderingContext, size?: readonly [number, number], normals = false) {
  const n = size ? N / 8 : N
  const key = normals ? -n : n
  if (!cache.has(key)) cache.set(key, bodies.map(body => wildPoints(body, n, normals)))
  const buffers = cache.get(key)!.map(data => {
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
    return buf
  })
  const vao = gl.createVertexArray()
  const pointAt = (index: number, body: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[body])
    gl.enableVertexAttribArray(index)
    gl.vertexAttribPointer(index, 4, gl.FLOAT, false, normals ? 28 : 0, 0)
    if (normals) {
      gl.enableVertexAttribArray(index + 2)
      gl.vertexAttribPointer(index + 2, 3, gl.FLOAT, false, 28, 16)
    }
  }
  return {
    n,
    bind(from: number, to: number) {
      gl.bindVertexArray(vao)
      pointAt(0, from)
      pointAt(1, to)
    },
    dispose() {
      gl.deleteVertexArray(vao)
      for (const buffer of buffers) gl.deleteBuffer(buffer)
    },
  }
}

export const wildform: NativeDef = {
  id: 'native/wildform', name: 'Wildform', kind: 'generator', category: 'geometry',
  tags: ['particles', 'animals', '3d'], credit: 'VeeJay Wizard',
  inputs: [
    { name: 'hold', label: 'Hold (bars)', type: 'float', min: 1, max: 16, default: 2 },
    { name: 'surge', type: 'float', min: 0, max: 1, default: 0 },
    { name: 'ring', type: 'float', min: 0, max: 1, default: 0 },
    { name: 'shimmer', type: 'float', min: 0, max: 1, default: 0 },
    { name: 'scatter', type: 'float', min: 0, max: 1, default: 0 },
    { name: 'next', type: 'event' },
  ],
  bind: wildBind,
  create(gl, size) {
    const prog = program(VS, FS)
    const composite = fullscreenProgram(COMPOSITE_FS)
    const linear = fullscreenProgram(LINEAR_FS)
    const trail = renderTarget(true, true)
    const { n, bind, dispose } = wildGeometry(gl, size)
    const step = procession()
    return {
      draw(f, v) {
        const dt = Math.min(f.dt, 0.1)
        const { from, to, progress } = step(dt, f.sync, !!v.next, v.hold as number, f.manualDrop)
        const keep = trailKeep(0.45 + 0.19 * Math.sin(Math.PI * progress), dt)
        const out = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
        trail.fit(f.width, f.height)
        bindFramebufferInfo(gl, trail)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ZERO, gl.SRC_ALPHA)
        tint({ uColor: [0, 0, 0, keep] })
        gl.blendFunc(gl.ONE, gl.ONE)
        bind(from, to)
        gl.useProgram(prog.program)
        const phase = f.time * Math.PI / 6, aspect = f.width / f.height
        setUniforms(prog, {
          uFrom: from, uTo: to, uMix: progress, uCount: n, uTime: f.time,
          uVP: orbitVP(0.31 * Math.sin(phase * 2), 0.14 * Math.cos(phase * 3), aspect),
          uFit: Math.min(0.88, aspect / 1.95), uPx: f.height / 1000, uGain: 2.1 * (1 - keep) * N / n,
          uRing: v.ring, uSurge: v.surge, uShimmer: v.shimmer, uScatter: v.scatter,
        })
        gl.drawArrays(gl.POINTS, 0, n)
        gl.bindVertexArray(null)
        gl.disable(gl.BLEND)
        gl.bindFramebuffer(gl.FRAMEBUFFER, out)
        gl.viewport(0, 0, f.width, f.height)
        ;(f.hdr ? linear : composite)({ uSrc: trail.attachments[0], uRes: [f.width, f.height] })
      },
      dispose() {
        dispose()
        gl.deleteFramebuffer(trail.framebuffer)
        gl.deleteTexture(trail.attachments[0])
      },
    }
  },
}
