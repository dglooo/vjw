// Galaxy Trip. Original WebGL2. All light sources are steady. Audio drives the flight and the geometry.
import { bindFramebufferInfo, createTexture, setUniforms } from 'twgl.js'
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, program, renderTarget } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { galaxyBind, galaxyFlight } from './galaxyFlight'

export const VIEW = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 uRes, uEye, uAim;
uniform float uLens, uRoll, uTravel, uTime, uTrail, uLoad, uWave, uPressure;
uniform sampler2D uGrain;
const float TAU = 6.2831853;
mat2 spin(float a){float c=cos(a), s=sin(a);return mat2(c,s,-s,c);}
vec2 noiseAt(vec2 uv){return texture(uGrain,uv/256.).rg-.5;}
vec4 project(vec2 p,float z){
  vec2 q = spin(uRoll)*(p-uEye)*uLens + uAim*z;
  return vec4(2.*q*vec2(uRes.y/uRes.x,1.),z-.06,z);
}
`

export const RANDOM = `vec3 random3(float x){
  vec3 p = fract(vec3(x)*vec3(.1031,.11369,.13787));
  p += dot(p,p.yxz+19.19);
  return fract((p.xxy+p.yzz)*p.zyx);
}
`
const TRAIL = VIEW + `
in vec2 vUv;
in vec3 vColor;
out vec4 color;
void main(){
  float y = vUv.y;
  float x = abs(vUv.x)/(.18+.92*smoothstep(.0,.2,y)*(1.-.75*y));
  float streak = (.22*exp(-x*3.)+exp(-x*x*49.))*smoothstep(.0,.24,y)*(1.-smoothstep(.41,1.,y));
  color = vec4(vColor*streak,0.);
}`

const finishShader = (version: 1 | 2) => VIEW + `
uniform sampler2D uSrc;
uniform bool uHdr;
out vec4 color;
void main(){
  vec2 uv = gl_FragCoord.xy/uRes;
  vec2 d = uv-.5-uAim*vec2(uRes.y/uRes.x,1.);
  vec2 stepUV = d*dot(d,d)*${version === 1 ? '.0022' : '.036'};
  vec3 c = texture(uSrc,uv).rgb * .5;
  c += texture(uSrc,uv+stepUV).rgb*vec3(.36,.2,.04);
  c += texture(uSrc,uv-stepUV).rgb*vec3(.04,.2,.36);
  c += .1*texture(uSrc,uv-2.*stepUV).rgb;
  c = max(vec3(0.),c);
  if(!uHdr) c=pow(1.-exp(-1.45*c),vec3(.68));
  color = vec4(c,1.);
}`

type Shaders = { SHEET: string, ICE: string, STAR: string, NEBULA: string }

export const galaxyTrip = (version: 1 | 2, { SHEET, ICE, STAR, NEBULA }: Shaders): NativeDef => ({
  id: `native/galaxy-trip-v${version}`, name: `Galaxy Trip V${version}`, kind: 'generator', category: 'geometry',
  tags: ['space', 'warp', '3d'], credit: 'VeeJay Wizard',
  inputs: [
    ...Object.keys(galaxyBind).map(name => ({ name, type: 'float' as const, min: 0, max: 1, default: 0 })),
    { name: 'camera', label: 'Camera motion', type: 'float', min: 0, max: 1, default: 1 },
  ],
  bind: galaxyBind,
  create(gl, size) {
    const advance = galaxyFlight()
    const sky = fullscreenProgram(NEBULA), finish = fullscreenProgram(finishShader(version))
    const sheet = program(SHEET, ICE), stars = program(STAR, TRAIL)
    const scene = renderTarget(true)
    const bloom = createBloom(gl)
    let seed = 38
    const src = Uint8Array.from({ length: 256 * 256 * 2 }, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24)
    const grain = createTexture(gl, { width: 256, height: 256, internalFormat: gl.RG8, format: gl.RG, src, wrap: gl.REPEAT, min: gl.LINEAR_MIPMAP_LINEAR })
    const vao = gl.createVertexArray()
    const u = {
      uRes: [0, 0], uEye: [0, 0], uAim: [0, 0], uLens: 0, uRoll: 0, uTravel: 0, uTime: 0,
      uTrail: 0, uLoad: 0, uWave: 0, uPressure: 0, uGrain: grain, uSrc: grain, uHdr: false,
    }
    return {
      draw(f, v) {
        const pose = advance(f.dt, f.sync.bpm, +v.bass, +v.kick, +v.hats, +v.build, +v.drop, +v.camera, f.dt, f.manualDrop)
        const w = f.width, h = f.height
        u.uRes[0] = w
        u.uRes[1] = h
        u.uEye[0] = pose.x
        u.uEye[1] = pose.y
        u.uAim[0] = pose.aimX
        u.uAim[1] = pose.aimY
        u.uLens = pose.lens * Math.min(1, w / h)
        u.uRoll = pose.roll
        u.uTravel = pose.travel
        u.uTime = pose.clock
        u.uTrail = pose.trail
        u.uLoad = pose.load
        u.uWave = pose.wave
        u.uPressure = pose.pressure
        u.uHdr = !!f.hdr
        const out = gl.getParameter(gl.FRAMEBUFFER_BINDING)
        scene.fit(w, h)
        bindFramebufferInfo(gl, scene)
        sky(u)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, version === 1 ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE)
        gl.bindVertexArray(vao)
        gl.useProgram(sheet.program)
        setUniforms(sheet, u)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 770, version === 1 ? 6 * 32 : (size ? 19 : 33) * 8)
        gl.useProgram(stars.program)
        setUniforms(stars, u)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, version === 1 ? 8 : 4, size ? 1700 : version === 1 ? 31500 : 15600)
        gl.bindVertexArray(null)
        gl.disable(gl.BLEND)
        u.uSrc = f.hdr ? scene.attachments[0] : bloom.apply(scene.attachments[0], w, h, .39)
        gl.bindFramebuffer(gl.FRAMEBUFFER, out)
        gl.viewport(0, 0, w, h)
        finish(u)
      },
      dispose() {
        gl.deleteVertexArray(vao)
        gl.deleteFramebuffer(scene.framebuffer)
        gl.deleteTexture(scene.attachments[0])
        gl.deleteTexture(grain)
        bloom.dispose()
      },
    }
  },
})
