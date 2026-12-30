// АТЛЕТИКА ЗВУКА · DJ Тесла 2 · the current as light: channels R deep blue, G cyan, B the white core, A red-hot metal. HDR, by MAX.
// Nothing burns longer than its stroke. The poster (atletikaDj.frag) reads it at every width.
import { bindFramebufferInfo, setUniforms } from 'twgl.js'
import { program, renderTarget } from '../gl/engine'
import currentGlsl from '../three/volt/current.glsl?raw'
import { GREAT, SLOTS, SMALL, STRIDE, MOST } from '../three/volt/tree'
import { HITS, TREES, type Storm } from './teslaStorm'

const flat = `#version 300 es
precision highp float;
precision highp int;
`
// One straight piece of the current (three/volt/bolt.vert without a lens): the stage is 2 high, y up in the plane and down in the texture.
const boltVS = `${flat}${currentGlsl}
layout(location=0) in vec4 aFrom; // place and power
layout(location=1) in vec4 aTo;
layout(location=2) in vec4 aFork; // leader time, what it is, how far along its branch, a die
uniform vec2 uRes;
uniform vec4 uArc[${SLOTS}], uRun[${SLOTS}], uPull[${SLOTS}]; // see burns(); run.w = hue · how far both ends have moved
out vec2 vLocal;
flat out vec3 vRod, vBright; // length, core, halo · core, halo, how white it may be
flat out float vHue;
void main() {
  int id = gl_InstanceID, slot = id < ${2 * GREAT} ? id/${GREAT} : 2+(id-${2 * GREAT})/${SMALL};
  vec4 arc = uArc[slot], run = uRun[slot];
  vec2 now = burns(arc,run,aFork,slot), off = mix(uPull[slot].xy,uPull[slot].zw,clamp(aFork.x,0.,1.));
  float q = .5*(aFrom.w+aTo.w)*arc.w, own = now.x, there = now.y*step(.0005,aFrom.w), px = .5*uRes.y;
  float wide = (.0009+.0072*q)*(.65+.5*min(own,1.4))*px, core = max(wide,.55), halo = px*(.0014+.003*q+.012*q*q*own)+1.;
  vec2 pa = (aFrom.xy+off)*vec2(1.,-1.)*px+.5*uRes, pb = (aTo.xy+off)*vec2(1.,-1.)*px+.5*uRes, d = pb-pa;
  float span = length(d);
  vec2 dir = span > .001 ? d/span : vec2(1.,0.);
  vBright = vec3((.4+1.1*q)*min(1.,.4+wide/.8)*wide/core*min(own,1.6)*there,(.06+.34*q)*min(own,1.3)*there,smoothstep(.1,.6,q));
  vRod = vec3(span,core,halo);
  vHue = run.w;
  float r = core+2.6*halo+1.;
  vLocal = r*vec2((gl_VertexID & 1)==0 ? -1. : 1.,(gl_VertexID & 2)==0 ? -1. : 1.)+vec2((gl_VertexID & 1)==0 ? 0. : span,0.);
  gl_Position = there*own < .002 || r > uRes.y ? vec4(2.,2.,2.,1.) : vec4(2.*(pa+mat2(dir,vec2(-dir.y,dir.x))*vLocal)/uRes-1.,0.,1.);
}`
const boltFS = `${flat}
in vec2 vLocal;
flat in vec3 vRod, vBright;
flat in float vHue;
out vec4 color;
void main() {
  float d = length(vLocal-vec2(clamp(vLocal.x,0.,vRod.x),0.)), core = smoothstep(vRod.y+.8,vRod.y-.8,d);
  float edge = exp(-max(0.,d-vRod.y*.6)/vRod.z*1.7)*smoothstep(vRod.y+2.6*vRod.z,vRod.y+1.4*vRod.z,d), air = vBright.x*core*.55+vBright.y*edge;
  color = vec4(air*(1.-vHue),air*vHue,vBright.x*core*vBright.z,0.);
}`
// Drops of metal: white, then red. They fall with weight and jump on the tops of the letters (three/volt/spark.vert, flat).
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
const float G = 6.5, DRAG = 1.7;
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
  float turn = atan(n.y,n.x)+1.5*(q.x-.5)*(.4+q.y), born = r.y < .8 ? .07*r.z : .4*r.z, age = at.z-born, life = .3+1.2*r.w*r.w, t = max(age,0.);
  vec2 v = vec2(cos(turn),sin(turn))*(.4+2.4*q.z*q.z*q.z)+vec2(0.,.2);
  float show = smoothstep(.01,.05,age)*smoothstep(life,life*.5,age)*step(r.x,at.w), heat = 1.4*exp(-t*(1.+1.8*r.z)), big = pow(q.w,9.), px = .5*uRes.y, w = max((.0007+.0016*big)*px,.45);
  vec2 p = fly(at.xy,v,t,.42*q.w,n.z), o = fly(at.xy,v,max(t-.018,0.),.42*q.w,n.z), pa = vec2(p.x,-p.y)*px+.5*uRes, pb = vec2(o.x,-o.y)*px+.5*uRes, d = pa-pb;
  float span = min(length(d),.12*uRes.y), s = w+1.5;
  vec2 dir = span > .001 ? normalize(d) : vec2(1.,0.);
  float white = smoothstep(.6,1.15,heat);
  vTint = vec4(.2*white,.1*white,1.1*white*(.6+big),1.1*heat*(1.-.6*white)*(1.+big))*show;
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
/** The programs, compiled with the scene and not at its first bolt. */
export const stormPrograms = () => ({ bolt: program(boltVS, boltFS), spark: program(sparkVS, sparkFS) })

/** Every caller saves and restores the GL state around `render`. */
export function teslaField(gl: WebGL2RenderingContext, trees: Storm['trees'], tile: boolean) {
  const { bolt, spark } = stormPrograms(), size = MOST * STRIDE * 4
  const field = renderTarget(true, false, { min: gl.LINEAR_MIPMAP_LINEAR, wrap: gl.CLAMP_TO_EDGE })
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
  return {
    /** Leaves its own target bound, and unit 0. */
    render(w: number, h: number, s: Storm) {
      gl.activeTexture(gl.TEXTURE0)
      field.fit(w, h)
      bindFramebufferInfo(gl, field)
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0])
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
        setUniforms(bolt, { uRes: [w, h], uArc, uRun: part(s.run, i), uPull: part(s.pull, i) })
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, MOST)
      }
      gl.bindVertexArray(none)
      gl.useProgram(spark.program)
      setUniforms(spark, { uRes: [w, h], uHit: s.hit, uOut: s.out })
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, tile ? 300 : 2400)
      gl.disable(gl.BLEND)
      gl.bindTexture(gl.TEXTURE_2D, field.attachments[0])
      gl.generateMipmap(gl.TEXTURE_2D)
      return field.attachments[0]
    },
    dispose() {
      gl.deleteVertexArray(none)
      for (const s of sets) { gl.deleteVertexArray(s.vao); gl.deleteBuffer(s.buffer) }
      gl.deleteTexture(field.attachments[0])
      gl.deleteFramebuffer(field.framebuffer)
    },
  }
}
