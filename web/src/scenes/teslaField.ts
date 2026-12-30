// АТЛЕТИКА ЗВУКА · DJ Тесла 2 · the current as light: channels R deep blue, G cyan, B the white core, A red-hot metal. HDR, by MAX,
// over what burned a moment ago: the white goes first, the blue last. The poster (atletikaDj.frag) reads it at every width.
import { bindFramebufferInfo, setUniforms } from 'twgl.js'
import { fullscreenProgram, program, renderTarget } from '../gl/engine'
import { GREAT, SLOTS, SMALL, STRIDE, MOST } from '../three/volt/tree'
import { HITS, TREES, type Storm } from './teslaStorm'

const flat = `#version 300 es
precision highp float;
precision highp int;
`
// One step of the current (three/volt/bolt.vert without a lens): the stage is 2 high, y up in the plane and down in the texture.
const boltVS = `${flat}
layout(location=0) in vec4 aFrom; // place and power
layout(location=1) in vec4 aTo;
layout(location=2) in vec4 aFork; // leader time, 1 = a fork, how far along it, its phase
uniform vec2 uRes;
uniform float uClock, uTorn;
uniform vec4 uArc[${SLOTS}], uRun[${SLOTS}], uPull[${SLOTS}]; // light, leader, tail, girth · pulse, its strength, how it writhes, hue (+2: ends on metal) · how far both ends moved
out vec2 vLocal;
flat out vec3 vRod, vBright; // length, core, halo · core, halo, how white it may be
flat out float vHue, vHot;
vec3 stir(vec3 p, float x, float wild, vec4 pull) {
  vec3 w = .5*sin(p.yzx*vec3(5.1,4.3,4.7)+uClock*vec3(2.1,-1.7,1.9))+.27*sin(p.zxy*vec3(11.,13.,12.)+uClock*vec3(-4.1,3.6,4.4))+.1*sin(p.yzx*39.+uClock*vec3(9.,-8.,11.));
  return p+w*wild*smoothstep(0.,.14,x)*smoothstep(1.,.86,x)+vec3(mix(pull.xy,pull.zw,clamp(x,0.,1.)),0.);
}
void main() {
  int id = gl_InstanceID, slot = id < ${2 * GREAT} ? id/${GREAT} : 2+(id-${2 * GREAT})/${SMALL};
  vec4 arc = uArc[slot], run = uRun[slot];
  vec3 a = stir(aFrom.xyz,aFork.x,run.z,uPull[slot]), b = stir(aTo.xyz,aFork.x,run.z,uPull[slot]);
  // Forks grow and die back, each in its own time.
  float reach = .9+.5*sin(uClock*(1.3+2.6*aFork.w)+aFork.w*43.);
  float there = step(.0005,arc.x*aTo.w)*smoothstep(arc.y+.004,arc.y-.03,aFork.x)*smoothstep(arc.z-.12,arc.z,aFork.x+.0001)
    *mix(1.,smoothstep(-.02,.14,reach-aFork.z),aFork.y*step(.03,aFork.z))*smoothstep(uTorn-.12,uTorn,abs(aFork.x-.5)*2.+.001);
  float d1 = (aFork.x-run.x)*8., pulse = run.y*exp(-d1*d1), near = 1.+1.1*.5*(a.z+b.z);
  float still = .5*(aFrom.w+aTo.w)*(1.+.45*aFork.y*sin(aFork.z*13.+aFork.w*40.-uClock*7.)), q = still*arc.w*near*(1.+.85*pulse);
  float px = .5*uRes.y, wide = (.0007+.0125*pow(max(q,0.),1.2))*px, core = max(wide,.55), foot = (1.-aFork.y)*(smoothstep(.05,0.,aFork.x)+smoothstep(.95,1.,aFork.x));
  vec2 pa = vec2(a.x,-a.y)*px+.5*uRes, pb = vec2(b.x,-b.y)*px+.5*uRes, d = pb-pa;
  float span = length(d), halo = (px*(.0014+.0052*q+q*q*.016)+1.)*(1.+.4*foot+.5*pulse);
  vec2 dir = span > .001 ? d/span : vec2(1.,0.);
  vBright = vec3((1.+.4*foot+.6*pulse)*(.38+.8*q)*min(1.,.4+wide/.8)*wide/core,(.07+.4*q)*(1.+.5*foot+.8*pulse),0.)*min(1.2,.25+1.1*arc.x)*there;
  vBright.z = smoothstep(.1,.85,still*(1.+pulse));
  vRod = vec3(span,core,halo);
  float metal = step(1.5,run.w);
  vHue = run.w-2.*metal;
  vHot = metal*smoothstep(.955,1.,aFork.x)*(1.-.6*aFork.y)*min(1.,arc.x)*there; // red-hot where it enters the steel
  float r = core+2.6*halo+1.;
  vLocal = r*vec2((gl_VertexID & 1)==0 ? -1. : 1.,(gl_VertexID & 2)==0 ? -1. : 1.)+vec2((gl_VertexID & 1)==0 ? 0. : span,0.);
  gl_Position = there*arc.x < .002 || r > uRes.y ? vec4(2.,2.,2.,1.) : vec4(2.*(pa+mat2(dir,vec2(-dir.y,dir.x))*vLocal)/uRes-1.,0.,1.);
}`
const boltFS = `${flat}
in vec2 vLocal;
flat in vec3 vRod, vBright;
flat in float vHue, vHot;
out vec4 color;
void main() {
  float d = length(vLocal-vec2(clamp(vLocal.x,0.,vRod.x),0.)), core = smoothstep(vRod.y+.8,vRod.y-.8,d);
  float edge = exp(-max(0.,d-vRod.y*.6)/vRod.z*1.7)*smoothstep(vRod.y+2.6*vRod.z,vRod.y+1.4*vRod.z,d), air = vBright.x*core*.55+vBright.y*edge;
  color = vec4(air*(1.-vHue),air*vHue,vBright.x*core*vBright.z,vHot*(.3*core+.6*edge));
}`
// Drops of metal: white, then blue or red. They fall with weight and jump on the tops of the letters (three/volt/spark.vert, flat).
const sparkVS = `${flat}
uniform vec2 uRes;
uniform vec4 uHit[${HITS}], uOut[${HITS}]; // where, seconds since, how many · which way, where the ground is
out vec2 vLocal;
flat out vec2 vRod;
flat out vec4 vTint;
uvec4 pcg(uvec4 v) {
  v = v*1664525u+1013904223u;
  v += v.yzxy*v.wxyz; v ^= v>>16u; v += v.yzxy*v.wxyz;
  return v;
}
vec4 dice(uint a, uint b) { return vec4(pcg(uvec4(a,b,a^b,a+7u*b))>>8)/16777216.; }
const float G = 4.6, DRAG = 1.7;
vec2 fly(vec2 a, vec2 v, float t, float bounce, float ground) {
  float x = a.x+v.x*(1.-exp(-DRAG*t))/DRAG, y = max(0.,a.y-ground), u = v.y;
  for (int i=0; i<3; i++) {
    float hit = (u+sqrt(max(0.,u*u+2.*G*y)))/G;
    if (t < hit || i == 2) return vec2(x,ground+(i == 2 && t > hit ? 0. : y+u*t-.5*G*t*t));
    t -= hit;
    u = bounce*(G*hit-u);
    y = 0.;
  }
  return vec2(x,ground);
}
void main() {
  uint id = uint(gl_InstanceID);
  int h = int(id)%${HITS};
  vec4 at = uHit[h], n = uOut[h], r = dice(id,41u+uint(h)), q = dice(id,57u);
  float turn = atan(n.y,n.x)+2.5*(q.x-.5)*(.4+q.y), born = r.y < .5 ? .02*r.z : .4*r.z*r.z, age = at.z-born, life = .3+1.2*r.w*r.w, t = max(age,0.);
  vec2 v = vec2(cos(turn),sin(turn))*(.25+2.7*q.z*q.z*q.z)+vec2(0.,.35);
  float show = step(0.,age)*smoothstep(life,life*.5,age)*step(r.x,at.w), heat = 1.4*exp(-t*(1.+1.8*r.z)), big = pow(q.w,9.), px = .5*uRes.y, w = max((.0007+.0024*big)*px,.5);
  vec2 p = fly(at.xy,v,t,.42*q.w,n.z), o = fly(at.xy,v,max(t-.03,0.),.42*q.w,n.z), pa = vec2(p.x,-p.y)*px+.5*uRes, pb = vec2(o.x,-o.y)*px+.5*uRes, d = pa-pb;
  float span = min(length(d),.12*uRes.y), s = w+1.5;
  vec2 dir = span > .001 ? normalize(d) : vec2(1.,0.);
  bool red = fract(q.y*7.) < .3;
  float cool = heat*(1.2+1.4*big)*show;
  vTint = vec4(red ? 0. : .5*cool,red ? 0. : .35*cool,1.3*smoothstep(.55,1.2,heat)*show*(.6+big),red ? 1.1*cool : 0.);
  vRod = vec2(span,w);
  vLocal = s*vec2((gl_VertexID & 1)==0 ? -1. : 1.,(gl_VertexID & 2)==0 ? -1. : 1.)+vec2((gl_VertexID & 1)==0 ? 0. : span,0.);
  gl_Position = show*heat < .01 ? vec4(2.,2.,2.,1.) : vec4(2.*(pb+mat2(dir,vec2(-dir.y,dir.x))*vLocal)/uRes-1.,0.,1.);
}`
const sparkFS = `${flat}
in vec2 vLocal;
flat in vec2 vRod;
flat in vec4 vTint;
out vec4 color;
void main() {
  float d = length(vLocal-vec2(clamp(vLocal.x,0.,vRod.x),0.));
  color = vTint*mix(.25,1.,clamp(vLocal.x/max(vRod.x,1.),0.,1.))*smoothstep(vRod.y+.8,vRod.y-.8,d);
}`
// The trail does not only fade, it drifts up and curls like smoke.
const pastFS = `${flat}
uniform sampler2D uPast;
uniform vec2 uRes;
uniform vec4 uFade;
uniform float uClock, uDrift;
out vec4 color;
void main() {
  vec2 uv = gl_FragCoord.xy/uRes, p = vec2(uv.x*uRes.x/uRes.y,uv.y);
  vec2 way = vec2(sin(p.y*19.+uClock*1.7)+.7*sin(p.y*43.-p.x*21.+uClock*3.1),.9+sin(p.x*17.-uClock*1.3)+.7*sin(p.x*39.+p.y*27.+uClock*2.7));
  vec2 at = uv+way*uDrift*vec2(uRes.y/uRes.x,1.), d = .8/uRes; // softer with every frame: no comb of old lines behind a bolt that moves
  color = max(.25*(textureLod(uPast,at+d,0.)+textureLod(uPast,at-d,0.)+textureLod(uPast,at+vec2(d.x,-d.y),0.)+textureLod(uPast,at+vec2(-d.x,d.y),0.))*uFade-.0004,0.);
}`
const LAST = [.2, .13, .045, .05] // s: how long blue, cyan, white and red stay

/** The programs, compiled with the scene and not at its first bolt. */
export const stormPrograms = () => ({ bolt: program(boltVS, boltFS), spark: program(sparkVS, sparkFS), past: fullscreenProgram(pastFS) })

/** Every caller saves and restores the GL state around `render`. */
export function teslaField(gl: WebGL2RenderingContext, trees: Storm['trees'], tile: boolean) {
  const { bolt, spark, past } = stormPrograms(), size = MOST * STRIDE * 4
  const field = [0, 1].map(() => renderTarget(true, false, { min: gl.LINEAR_MIPMAP_LINEAR, wrap: gl.CLAMP_TO_EDGE }))
  const none = gl.createVertexArray(), sets = trees.map(t => {
    const vao = gl.createVertexArray(), buffer = gl.createBuffer()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, size, gl.DYNAMIC_DRAW)
    for (let i = 0; i < 3; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, i * 16)
      gl.vertexAttribDivisor(i, 1)
    }
    return { vao, buffer, data: t.data }
  })
  let first = true
  return {
    /** Leaves its own target bound, and unit 0. */
    render(w: number, h: number, dt: number, s: Storm) {
      gl.activeTexture(gl.TEXTURE0)
      const fresh = first || field[1].width !== w || field[1].height !== h
      if (fresh) for (const f of field) f.fit(w, h)
      field.reverse()
      const [was, now] = field
      bindFramebufferInfo(gl, now)
      gl.disable(gl.BLEND)
      if (fresh) gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0])
      else past({ uPast: was.attachments[0], uRes: [w, h], uFade: LAST.map(t => Math.exp(-dt / t)), uClock: s.clock, uDrift: .035 * dt })
      first = false
      gl.enable(gl.BLEND)
      gl.blendEquation(gl.MAX)
      gl.useProgram(bolt.program)
      for (const [tree, start, count] of s.wrote) {
        gl.bindBuffer(gl.ARRAY_BUFFER, sets[tree].buffer)
        gl.bufferSubData(gl.ARRAY_BUFFER, start * STRIDE * 4, sets[tree].data, start * STRIDE, count * STRIDE)
      }
      const part = (a: Float32Array, i: number) => a.subarray(4 * SLOTS * i, 4 * SLOTS * (i + 1))
      for (let i = 0; i < TREES; i++) {
        const uArc = part(s.arc, i)
        if (!uArc.some((x, k) => k % 4 === 0 && x > 0)) continue
        gl.bindVertexArray(sets[i].vao)
        setUniforms(bolt, { uRes: [w, h], uClock: s.clock, uTorn: s.torn, uArc, uRun: part(s.run, i), uPull: part(s.pull, i) })
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, MOST)
      }
      gl.bindVertexArray(none)
      gl.useProgram(spark.program)
      setUniforms(spark, { uRes: [w, h], uHit: s.hit, uOut: s.out })
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, tile ? 300 : 2400)
      gl.disable(gl.BLEND)
      gl.bindTexture(gl.TEXTURE_2D, now.attachments[0])
      gl.generateMipmap(gl.TEXTURE_2D)
      return now.attachments[0]
    },
    dispose() {
      gl.deleteVertexArray(none)
      for (const s of sets) { gl.deleteVertexArray(s.vao); gl.deleteBuffer(s.buffer) }
      for (const f of field) { gl.deleteTexture(f.attachments[0]); gl.deleteFramebuffer(f.framebuffer) }
    },
  }
}
