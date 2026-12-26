// First Light. Original VeeJay Wizard scene. +Z runs down the strait, Y=0 is the mean water plane.
// Serpent's private depth target and Portal's bloom. All instruments move geometry only.
import { bindFramebufferInfo, createFramebufferInfo, createTexture, resizeFramebufferInfo, setUniforms, type AttachmentOptions } from 'twgl.js'
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, program } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { firstLightBind, flight, smooth } from './flight'

const VIEW = `#version 300 es
precision highp float;
uniform float uAspect, uTravel, uWind, uAge, uFold, uFlutter, uSwell;
uniform vec3 uEye;
uniform mat3 uCam;
const float TAU = 6.28318531;
const vec3 SUN = vec3(.062, .132, .9893);
const vec3 GOLD = vec3(1., .38, .115);
const vec3 HAZE = vec3(1., .395, .308);
vec4 project(vec3 p) {
  vec3 q = (p-uEye)*uCam;
  return vec4(1.6*q.xy/vec2(uAspect,1.), q.z*1.0004-.16, q.z);
}
`

const LIGHT = `
precision highp sampler2D;
uniform sampler2D uGrain;
uniform vec2 uRes;
out vec4 color;
float noiseAt(vec2 p) { return texture(uGrain,p/256.).r; }
vec3 sun(vec3 d) {
  float a = length(d-SUN);
  return GOLD*(.19*exp(-4.*a)+1.21*exp(-9.4*a))
    + vec3(7.1,5.2,2.6)*(1.-smoothstep(.082,.086,a));
}
vec3 sky(vec3 d) {
  float h = max(d.y,0.);
  vec3 c = mix(HAZE,vec3(1.,.178,.252),smoothstep(.02,.26,h));
  c = mix(c,vec3(.152,.057,.446),smoothstep(.15,.435,h));
  c = mix(c,vec3(.011,.076,.43),smoothstep(.34,.71,h));
  return c + sun(d);
}
`

const SKY = VIEW + LIGHT + `
float ridge(float x) {
  vec2 p = vec2(x,4.5);
  p.x = floor(p.x)+smoothstep(.0,1.,fract(p.x));
  return .48*noiseAt(p)+.25*noiseAt(p*2.4)+.14*noiseAt(p*5.3)+.08*noiseAt(p*13.)+.05*noiseAt(p*29.);
}
void main() {
  vec2 screen = gl_FragCoord.xy/uRes*2.-1.;
  vec3 d = normalize(uCam*vec3(screen*vec2(uAspect,1.),1.6));
  vec3 c = sky(d);
  vec2 p = d.xz/(.095+max(d.y,0.))*vec2(1.55,4.2)+.11*vec2(sin(TAU*uTravel/216.),0.);
  p.x += .6*noiseAt(.58*p);
  float cloud = .53*noiseAt(p)+.26*noiseAt(p*2.1)+.14*noiseAt(p*4.3)+.07*noiseAt(p*9.);
  float mask = smoothstep(.035,.16,d.y)*smoothstep(.085,.23,length(d-SUN));
  c = mix(c,vec3(1.21,.55,.41),smoothstep(.45,.69,cloud)*mask*.72);
  c = mix(c,vec3(.51,.19,.39),smoothstep(.62,.81,cloud)*mask*.8);
  // Back-lit, layered islands. The nearest wall slides fastest past the camera.
  if(d.y<.32) {
    for(int i=0;i<3;i++){
      float k=float(i);
      float x = d.x-.06 + .0012*uEye.x*(k+1.);
      float h = ridge(x*(8.+k*2.)+52.*k)*(.37-.035*k);
      h *= smoothstep(.064+k*.138,.44+k*.21,abs(x));
      float y = d.y+uEye.y*(.0012+k*.0017);
      vec3 hill = mix(vec3(.37,.089,.245),vec3(.025,.018,.116),k*.5);
      hill += vec3(.32,.103,.108)*exp(-23.*max(y,0.));
      hill += GOLD*.53*exp(-4.*abs(x));
      hill = mix(hill, HAZE, .056*(2.4-k)+.26*exp(-31.*max(y,0.)));
      c = mix(c,hill,(1.-smoothstep(h-.002,h+.002,y))*smoothstep(.001,.01,h));
    }
  }
  color = vec4(c,1.);
}`

// Each wing is a twisted, pleated sail and two detached streamers. Its tip curls across
// the route in the build. The opening wave outruns the camera after the drop.
const SAIL = VIEW + `
uniform float uMirror;
out vec3 pos;
out vec4 v;
void main() {
  int pair = gl_InstanceID/6;
  float side = float((gl_InstanceID/3)%2)*2.-1.;
  float fin = float(gl_InstanceID%3);
  float z = (floor(uTravel/36.)+float(pair)-1.)*36.+18.;
  float id = mod(floor(z/36.),6.);
  float phi = TAU*id/6. + side*.46;
  float spread = sin(2.*phi);
  float base = z + side*(2.+4.*cos(phi));
  float lane = 4.1*sin(TAU*z/108.);
  float age = uAge - max(0.,z-uTravel)/28.;
  float open = smoothstep(-.2,2.1,age)*(1.-smoothstep(7.,11.,age));
  float fold = uFold*(1.-open);
  int strip = gl_VertexID/130;
  int i = gl_VertexID%130;
  float t = float((strip%2==0) ? i/2 : 64-i/2)/64.;
  float w = float(strip+i%2)/14.;
  float arch = sin(3.14159*t);
  float wind = sin(phi+8.*t-uTravel*TAU/54.);
  float s = w-.5;
  float blade = step(.5,fin);
  float f = (fin-1.5)*2.;
  float width = mix(1.,.087,blade)*(.16+arch+.29*(1.-t));
  float fan = s*width + blade*f*(.55+.28*arch*(wind-uFlutter));
  float bend = 10.8+spread*2.9+2.*arch-(7.8+spread*2.8+4.4*fold)*t*t;
  bend += (open*18.+wind*.74)*t*t + fan*(6.4+3.3*cos(5.8*t));
  float y = -.57+t*(17.+2.8*cos(phi)-3.5*fold-6.*open)+arch*(.6*wind-2.*fan);
  float depth = base+arch*6.-10.*t*t+9.*fan+arch*sin(5.*fan+4.*t);
  pos = vec3(lane+side*bend,y,depth-uTravel);
  v = vec4(t,w,blade,side);
  gl_Position = project(pos*vec3(1.,uMirror,1.));
}`
const OPAL = VIEW + LIGHT + `
in vec3 pos;
in vec4 v;
uniform float uMirror;
void main() {
  if(uMirror<0. && pos.y<0.) discard;
  float t=v.x, w=v.y;
  vec3 eye = normalize(uEye-pos);
  vec3 n = normalize(cross(dFdx(pos),dFdy(pos)));
  float F = abs(dot(eye,n));
  float rib = w*TAU*5.+t*7.+sin(4.*t);
  float shift = t*4.-w*1.1+F*3.9+v.w*.67;
  vec3 tint = .53+.46*cos(shift+vec3(.4,2.5,4.4));
  vec3 c = mix(vec3(.055,.036,.215),tint,.52+.43*cos(rib*.23+F*4.));
  c = mix(c,vec3(.86,.85,1.),.21+.18*sin(rib)+.13*cos(shift*4.));
  vec3 nacre = .5+.5*cos(2.*shift+.12*rib+vec3(.0,2.1,4.2));
  c += .58*nacre*pow(max(0.,cos(.72*rib+F*4.)),3.);
  c += .47*vec3(1.,.61,.28)*pow(abs(dot(n,SUN)),3.);
  c += pow(max(.0,1.-F),3.)*vec3(1.32,1.2,.95);
  c += vec3(.12,.087,.125)*cos(rib*5.)*(1.-smoothstep(.09,.65,fwidth(rib)));
  float edge = min(w,1.-w);
  vec3 neon = mix(vec3(.002,1.89,1.87),vec3(2.86,.045,.29),
      smoothstep(-.55,.65,sin(5.*t+3.3*w+v.w-.38)));
  float rim = 1.-smoothstep(.038,.047+fwidth(w),edge);
  c = mix(c,neon*1.45,max(rim,v.z));
  c += .45*neon*exp(-18.*edge);
  c += vec3(.82,.7,.53)*pow(max(0.,cos(1.6*rib)),23.)*(1.-smoothstep(.2,1.,fwidth(rib)));
  float fog = smoothstep(23.,176.,pos.z);
  c = mix(c,HAZE+.18*vec3(.15,.05,.3),fog);
  color = vec4(c,uMirror<0.?clamp(1.-pos.y*.059,.15,1.):(.76+.2*rim+.04*v.z)*(1.-fog));
}`

const SEA = VIEW + `
uniform highp sampler2D uGrain;
out vec3 pos;
out vec2 slope;
void main(){
  float u = float(gl_VertexID/2)/128.-1.;
  float v = float(gl_InstanceID+gl_VertexID%2)/180.;
  float z = .32*uEye.y + 10.*v/(1.018-v);
  vec2 p = vec2(u*(z+uEye.y)*1.8*max(1.,.72*uAspect)+uEye.x, z+uTravel);
  // Distort the long wavefronts with two slower cross seas. All Z drifts close at 216 m.
  vec2 q = vec2(sin(TAU*p.y/216.),cos(TAU*p.y/216.));
  vec2 bend = textureLod(uGrain,q*.0123+p.x*vec2(.00046,0.),0.).rg-.5;
  vec2 chop = textureLod(uGrain,q*.0051+p.x*vec2(.0,.00019)+.37,0.).rg-.5;
  vec4 a = vec4(.33,.54,1.26,-.92);
  vec4 b = vec4(26.,-33.,19.,57.)*TAU/216.;
  vec4 amp = vec4(.119,.051,.042,.021)*(1.+.39*uSwell);
  vec4 phase = p.x*a + p.y*b + vec4(-3.,4.,2.,-5.)*TAU*uTravel/216.
    + bend.xyyx*3.9 + chop.yxxy*7.;
  slope = vec2(dot(a,cos(phase)*amp),dot(b,cos(phase)*amp));
  pos = vec3(p.x,dot(sin(phase),amp),z);
  gl_Position = project(pos);
}`
const WATER = VIEW + LIGHT + `
uniform sampler2D uMirrorTex;
in vec3 pos;
in vec2 slope;
vec2 chop(vec2 p) { return texture(uGrain,p/256.).rg-.5; }
void main() {
  vec2 p = pos.xz+vec2(0.,uTravel);
  vec2 uv = gl_FragCoord.xy/uRes;
  vec2 drift = vec2(sin(TAU*uTravel/216.),0.);
  vec2 ripples = .14*chop(p*vec2(.35,32./27.)+.38*drift)
               + .16*chop(p*vec2(1.52,96./27.)+.91*drift)
               + .14*chop(p*vec2(4.,256./27.)-3.*drift)
               + .135*chop(p*vec2(13.,672./27.)+5.*drift);
  vec2 warp = ripples+slope*(1.-smoothstep(35.,153.,pos.z));
  warp += .115*chop(vec2(.116*p.x,0.)+6.3*vec2(sin(TAU*p.y/216.),cos(TAU*p.y/216.)));
  vec3 view = normalize(pos-uEye);
  vec3 n = normalize(vec3(-warp.x,1.,-warp.y));
  vec3 r = reflect(view,n);
  float facing = clamp(-dot(view,n),.0,1.);
  vec3 body = mix(vec3(.019,.009,.091),vec3(.026,.14,.26),.47+pos.y*1.8);
  vec3 skyColor = sky(r);
  float glint = dot(r,SUN);
  vec3 c = mix(body,skyColor,.12+.39*pow(1.-facing,4.));
  c += GOLD*(1.75*pow(max(glint,0.),325.)+.41*pow(max(glint,0.),34.));
  float path = abs(view.x-SUN.x+.34*warp.x);
  c += vec3(1.3,.415,.047)*exp(-14.*path)*(.28+.72*smoothstep(.68,.99,glint));
  // The mirrored surface stores a short path near a contact and a long path above it.
  vec4 anchor = texture(uMirrorTex,uv);
  vec2 d = vec2(.143,.44)*warp*(1.-.94*anchor.a);
  vec4 mirror = texture(uMirrorTex,uv+d);
  c = mix(c,mirror.rgb*vec3(.8,.83,.98),smoothstep(.0,.145,mirror.a)*(.93-.54*facing)*(1.-smoothstep(69.,146.,pos.z)));
  c += vec3(.005,.11,.186)*smoothstep(.033,.21,pos.y);
  c = mix(c,HAZE,smoothstep(72.,335.,pos.z)*.91);
  color = vec4(c,1.);
}`

const FLECKS = VIEW + `
out vec4 ink;
out vec2 uv;
float rnd(float i) { return fract(sin(i)*4375.54); }
void main() {
  float i = float(gl_InstanceID);
  float s = rnd(i*.39);
  float x = rnd(i+.9);
  float z = mod(rnd(i+.3)*54.-uTravel+5.,54.)-5.;
  vec3 p = vec3(38.*x-19.+sin(uWind+i), .15+s*s*8.+.65*sin(i+uWind*2.), z);
  gl_Position = project(p);
  uv = vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;
  gl_Position.xy += uv * vec2(1./uAspect,1.) * (.013+.035*x);
  ink = vec4(mix(vec3(1.,.58,.12),vec3(.55,.96,1.),s)*2.5,
    (1.-smoothstep(13.,43.,z))*smoothstep(1.,5.,z));
}`
const SPRAY = VIEW + `
in vec4 ink;
in vec2 uv;
out vec4 color;
void main(){ color = vec4(ink.rgb,ink.a*(1.-smoothstep(.1,1.,dot(uv,uv)))); }
`
const FINISH = VIEW + LIGHT + `
uniform sampler2D uSrc;
uniform float uHDR;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 c = texture(uSrc,uv).rgb;
  c *= 1.-.92*dot(uv-.5,uv-.5);
  if(uHDR<.5) c = pow(max(c/(.63+c),vec3(.0)),vec3(.635));
  color = vec4(c,1.);
}`

export const firstLight: NativeDef = {
  id: 'native/breakline', name: 'First Light', kind: 'generator', category: 'liquid',
  tags: ['ocean', '3d', 'sunrise'], credit: 'VeeJay Wizard',
  inputs: Object.keys(firstLightBind).map(name => ({ name, type: 'float', min: 0, max: 1, default: 0 })),
  bind: firstLightBind,
  create(gl, size) {
    const advance = flight()
    const sky = fullscreenProgram(SKY), finish = fullscreenProgram(FINISH)
    const opal = program(SAIL, OPAL), sea = program(SEA, WATER), flecks = program(FLECKS, SPRAY)
    const bloom = createBloom(gl)
    const fmt: AttachmentOptions = gl.getExtension('EXT_color_buffer_float')
      ? { internalFormat: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT }
      : { format: gl.RGBA, type: gl.UNSIGNED_BYTE }
    const attachments = [fmt, { format: gl.DEPTH_COMPONENT24, samples: 1 }]
    const mirror = createFramebufferInfo(gl, attachments, 1, 1)
    const scene = createFramebufferInfo(gl, attachments, 1, 1)
    let seed = 93
    const src = Uint8Array.from({ length: 256 * 256 * 2 }, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24)
    const grain = createTexture(gl, { width: 256, height: 256, internalFormat: gl.RG8, format: gl.RG, src, wrap: gl.REPEAT, min: gl.LINEAR_MIPMAP_LINEAR })
    const vao = gl.createVertexArray()
    return {
      draw(f, v) {
        const { beat, age, wind, fold } = advance(f.dt, f.sync.bpm, f.sync.beat, +v.soar, +v.spray, +v.fold, f.manualDrop)
        const { sin, cos, PI } = Math
        const rise = smooth(age / 4.7) * (1 - smooth((age - 6.2) / 5.8))
        const phase = beat * PI / 6
        const altitude = 2.72 - fold * 1.72 + 20 * rise + .46 * +v.buoyancy
        const yaw = .15 * cos(phase + .88)
        const pitch = -.022 + .144 * sin(PI * smooth(age / 3.6)) - .29 * rise
        const roll = .085 * sin(phase) + rise * .175 * sin(phase - .6)
        const cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch), cr = cos(roll), sr = sin(roll)
        const w = f.width, h = f.height
        const u = {
          uAspect: w / h, uTravel: beat * 9, uAge: age, uFold: fold, uSwell: v.swell, uFlutter: v.flutter, uWind: wind,
          uRes: [w, h], uGrain: grain, uEye: [4.7 * sin(phase - .18), altitude, 0],
          uCam: [cr*cy-sr*sy*sp, sr*cp, -cr*sy-sr*cy*sp, -sr*cy-cr*sy*sp, cr*cp, sr*sy-cr*cy*sp, sy*cp, sp, cy*cp],
        }
        const out = gl.getParameter(gl.FRAMEBUFFER_BINDING)
        const pass = (target: typeof scene, width: number, height: number) => {
          if (target.width !== width || target.height !== height) resizeFramebufferInfo(gl, target, attachments, width, height)
          bindFramebufferInfo(gl, target)
          gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0])
          gl.clear(gl.DEPTH_BUFFER_BIT)
        }
        const wings = (sign: number) => {
          gl.useProgram(opal.program)
          setUniforms(opal, { ...u, uMirror: sign })
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 130 * 14, 6 * (size ? 5 : 7))
        }
        pass(mirror, Math.max(1, w >> 1), Math.max(1, h >> 1))
        gl.enable(gl.DEPTH_TEST)
        gl.bindVertexArray(vao)
        wings(-1)
        gl.disable(gl.DEPTH_TEST)
        gl.bindVertexArray(null)
        pass(scene, w, h)
        sky(u)
        gl.enable(gl.DEPTH_TEST)
        gl.bindVertexArray(vao)
        gl.useProgram(sea.program)
        setUniforms(sea, { ...u, uMirrorTex: mirror.attachments[0] })
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 514, 180)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
        wings(1)
        gl.depthMask(false)
        gl.useProgram(flecks.program)
        setUniforms(flecks, u)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, size ? 120 : 560)
        gl.depthMask(true)
        gl.disable(gl.BLEND)
        gl.disable(gl.DEPTH_TEST)
        gl.bindVertexArray(null)
        const image = f.hdr ? scene.attachments[0] : bloom.apply(scene.attachments[0], w, h, .093)
        gl.bindFramebuffer(gl.FRAMEBUFFER, out)
        gl.viewport(0, 0, w, h)
        finish({ uSrc: image, uRes: [w, h], uHDR: f.hdr ? 1 : 0 })
      },
      dispose() {
        for (const fb of [mirror, scene]) {
          gl.deleteFramebuffer(fb.framebuffer)
          gl.deleteTexture(fb.attachments[0])
          gl.deleteRenderbuffer(fb.attachments[1])
        }
        gl.deleteVertexArray(vao)
        gl.deleteTexture(grain)
        bloom.dispose()
      },
    }
  },
}
