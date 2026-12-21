import { setUniforms } from 'twgl.js'
import { program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { alterEgoBind, alterTurn } from './alterEgoMotion'
import { falseFlatWires, orbit } from './falseFlatGeometry'

const VS = `#version 300 es
layout(location=0) in vec4 a;
layout(location=1) in vec4 b;
layout(location=2) in float layer;
uniform vec2 res, pitch, roll;
uniform float turn, time, bass, hats, spark;
out vec2 uv;
flat out float len, width;
flat out vec3 ink;
flat out vec2 taper;

vec2 project(vec3 p) {
  float frame = float(layer < 0.);
  float ripple = sin(9.*layer - time*2.);
  // Focus rolls through the stack. The six rear frames recede with the turn.
  p.x *= mix(1.,.90-.26*(1.+layer),frame*turn);
  p.y += 1.7*layer*hats + turn*ripple*(2.+3.*bass);
  vec2 q = vec2(p.x, dot(p.yz,pitch));
  return mat2(roll.x,-roll.y,roll.y,roll.x)*q;
}

vec3 spectral(float x) {
  float hue = smoothstep(370.,1020.,x);
  float t = clamp(.52*layer+.48*hue,0.,1.);
  vec3 violet = vec3(.35,.024,1.);
  vec3 c = mix(violet,vec3(.99,.032,.39),smoothstep(.21,.7,t));
  c = mix(c,vec3(1.,.035,.026),smoothstep(.68,.88,t));
  c += vec3(.34,.32,.025)*smoothstep(.9,1.,layer);
  if(layer<0.) c = mix(vec3(.66,.14,1.),violet,1.+layer);
  vec3 band = mix(vec3(.05,.05,1.),violet,smoothstep(-.86,-.6,layer));
  band += vec3(.9,1.,.36)*(1.-smoothstep(.0,.17,abs(layer+.72)));
  band = mix(band,vec3(1.,.04,.04),smoothstep(.04,.34,layer));
  band += vec3(.33,.43,0.)*(1.-smoothstep(0.,.25,abs(layer-.55)));
  return mix(band,c,smoothstep(.0,.55,turn));
}

void main() {
  float px = min(res.y/666.,res.x/1184.);
  float scale = px * (1.-.30*sin(3.141593*turn)) * (.98+.029*bass+.008*sin(time));
  vec2 start = scale*project(a.xyz);
  vec2 d = scale*project(b.xyz)-start;
  len = length(d);
  vec2 dir = len < .0001 ? vec2(1.,0.) : d/len;
  float rim = layer < 0. ? 1.-.67*(1.+layer) : smoothstep(.9,1.,layer);
  width = max(.38,px*mix(1.,.49+.53*rim,turn));
  float pad = 1. + 7.*width;
  uv = vec2((gl_VertexID&1)==0 ? -pad : len+pad, gl_VertexID<2 ? -pad : pad);
  gl_Position = vec4((start + mat2(dir,vec2(-dir.y,dir.x))*uv)*2./res,0.,1.);
  float x = 592.+dot((a.yz+b.yz)*.5,vec2(.258819,.965926));
  float glint = .75+.25*abs(dir.x);
  float gain = layer<0. ? .53+.61*rim : .83+.37*rim;
  ink = spectral(x) * mix(1.,gain*glint,turn) * (1.+.36*spark);
  taper = mix(vec2(1.),vec2(a.w,b.w),turn);
}`

const FS = `#version 300 es
precision highp float;
in vec2 uv;
flat in float len, width;
flat in vec3 ink;
flat in vec2 taper;
out vec4 color;
void main() {
  float along = clamp(uv.x,0.,len);
  float r = length(uv-vec2(along,0.));
  float core = 1.-smoothstep(width-.6,width+.6,r);
  float halo = .32*exp(-.47*r/width);
  float strength = mix(taper.x,taper.y,along/max(len,.0001));
  color = vec4(strength*(ink*(core+halo)+.10*core*core*ink.b),1.);
}`

const STATE = [...PASS_LIST, 'BLEND', 'blendEquation', 'VERTEX_ARRAY_BINDING', 'DEPTH_TEST']

export const falseFlat: NativeDef = {
  id: 'native/false-flat', name: 'PRIMITIV · False Flat', kind: 'generator', credit: 'VeeJay Wizard',
  tags: ['portrait','triangle','wireframe','3d'],
  inputs: [
    { name: 'rate', label: 'turn speed', type: 'float', min: .5, max: 2, default: 1 },
    weakHold,
    { name: 'reveal', label: 'reveal', type: 'float', bindable: false, min: 0, max: 1, default: 0 },
    ...Object.keys(alterEgoBind).map(name => ({ name, type: 'float' as const, min: 0, max: 1, default: 0 })),
  ],
  bind: alterEgoBind, flash: ['snare'],
  create(gl,size) {
    const wires = program(VS,FS)
    const turn = alterTurn()
    const data = falseFlatWires(!!size)
    const count = data.length / 9
    const vao = gl.createVertexArray(), buffer = gl.createBuffer()
    const before = glState(gl,['VERTEX_ARRAY_BINDING','ARRAY_BUFFER_BINDING'])
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
    for (let i=0; i<3; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,i===2 ? 1 : 4,gl.FLOAT,false,36,i*16)
      gl.vertexAttribDivisor(i,1)
    }
    restore(gl,before)
    let spark = 0
    return {
      draw(f, v, _src, s) {
        const time = f.layerTime ?? f.time
        const pose = turn(time,f.sync.bpm,+v.drop,+v.rate,+v.hold,+v.reveal, frameMusic(f, s))
        const pitch = pose*(orbit+.022*Math.sin(.88*time))
        const roll = pose*Math.PI/2
        spark = heatStep(spark,+v.snare,f.maskDt ?? f.dt)
        const keep = glState(gl,STATE)
        gl.disable(gl.DEPTH_TEST)
        gl.clearColor(0,0,0,1)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.enable(gl.BLEND)
        // A bundle viewed end-on must retain its colour at any wire count.
        gl.blendEquation(gl.MAX)
        gl.useProgram(wires.program)
        gl.bindVertexArray(vao)
        setUniforms(wires,{
          res:[f.width,f.height], pitch:[Math.cos(pitch),Math.sin(pitch)],
          roll:[Math.cos(roll),Math.sin(roll)], time, turn:pose, bass:v.bass, hats:v.hats, spark,
        })
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count)
        restore(gl,keep)
      },
      dispose() {
        gl.deleteVertexArray(vao)
        gl.deleteBuffer(buffer)
      },
    }
  },
}
