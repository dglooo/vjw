// Galaxy Trip V2. Original WebGL2. All light sources are steady. Audio drives the flight and the geometry.
import { bindFramebufferInfo, createTexture, setUniforms } from 'twgl.js'
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, program, renderTarget } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { galaxyBind, galaxyFlight } from './galaxyFlight'

const VIEW = `#version 300 es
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

// A broken wave curls along +Z. Both lips weave in and out of the sheet.
// Eight strips per turn, two turns per world unit. Overlap the near plane, fade the last turns into the core.
const SHEET = VIEW + `
out vec3 vArc;
out float vDepth;
void main(){
  float side = float(gl_VertexID%2);
  float u = float(gl_VertexID/2)/384.;
  float v = (float(gl_InstanceID%8)+side)/8.;
  float t = float(gl_InstanceID/8)-1.+u;
  float s = t+floor(2.*uTravel);
  float z = .5*(t-fract(2.*uTravel));
  float a = u*TAU;
  vec2 dir = vec2(cos(a),sin(a));
  vec2 seed = s*vec2(32.,16.)+vec2(.0,.14*uTime);
  vec2 n = noiseAt(seed*.25)+.45*noiseAt(seed)+.19*noiseAt(seed*4.)+.065*noiseAt(seed*16.);
  float turn = TAU*(s*(11./64.))-.21*uTime;
  float w = 3.*a+turn;
  float pulse = sin(2.86*z-uWave+.53*sin(2.*a+turn));
  float radius = 1.+.054*cos(w)+.034*cos(5.*a-turn)+.151*n.x;
  radius *= 1.-.21*uLoad + uPressure*(.091*pulse-.035);
  float curl = 2.*a-turn+n.y*.68;
  float across = v-.48;
  radius += across*(.132+.098*sin(curl))+.036*sin(5.*v+w);
  z += .127*sin(curl)+.054*sin(w)+.157*n.y+across*(.23+.184*cos(w));
  dir = spin(turn+.475*across+.049*n.y+.05*pulse*uPressure)*dir;
  vec2 p = radius*dir + vec2(.06*cos(turn),.059*sin(turn));
  vArc = vec3(s*12.,v,n.x);
  vDepth = z;
  // Spread the last turns out to the vanishing point without more geometry.
  float farZ = max(0.,z-4.);
  gl_Position = project(p,z+.29*farZ*farZ);
}`

const ICE = VIEW + `
in vec3 vArc;
in float vDepth;
out vec4 color;
void main(){
  vec2 st = vArc.xy;
  vec2 p = st*vec2(4.,2.6)+vec2(.0,uTime*.15);
  vec2 flow = noiseAt(p)+.5*noiseAt(p*3.)+.25*noiseAt(p*7.);
  vec2 q = p*3.+flow*.69;
  vec2 f = noiseAt(q)+.53*noiseAt(q*2.)+.29*noiseAt(q*5.)+.18*noiseAt(q*12.);
  vec2 fractures = noiseAt(st*vec2(12.,2.4)+.38*f+.22*flow)+.37*f;
  float crack = abs(fractures.x+.091*flow.y);
  float fine = abs(noiseAt(q*4.+f).y+.27*flow.x);
  float cells = exp(-crack*39.)+.32*exp(-fine*36.);
  float branches = exp(-abs(fractures.y)*44.)*exp(-crack*4.);
  float d = st.y-.5+.128*flow.x+.068*f.y+.042*fractures.y;
  float rim = abs(abs(d)-.309-.095*flow.y);
  float aa = clamp(fwidth(d),.009,.19);
  float edge = .012/(aa+rim*rim/aa);
  float body = 1.-smoothstep(.29,.45,abs(d));
  float flare = 1./(1.+2710.*rim*rim);
  float sparks = smoothstep(.30,.51,noiseAt(q*17.).x);
  float depth = (1.-smoothstep(7.,15.,vDepth))/(1.+.034*vDepth*vDepth);
  float tears = smoothstep(-.47,.32,.13+flow.y+vArc.z+.61*f.x);
  float mask = smoothstep(.0,.101,min(st.y,1.-st.y));
  float hue = smoothstep(-.24,.34,flow.y-.75*vArc.z+.18*f.y);
  vec3 ice = mix(vec3(.245,.009,1.52),vec3(.002,.78,2.08),sqrt(hue));
  vec3 web = ice*(.068+.36*sparks+.79*cells)+vec3(.43,.45,.69)*cells*cells;
  web += (ice+vec3(.16,.44,.55))*branches;
  vec3 lip = ice*(1.5*flare+.18*exp(-rim*16.))+vec3(.94,1.14,1.1)*edge;
  color = vec4((web*body+lip)*max(.0,1.+1.77*f.x)*tears*mask*depth,0.);
}`

// Each star owns a place in the volume and projects both ends of its exposure.
const STAR = VIEW + `
out vec2 vUv;
out vec3 vColor;
vec3 random3(float x){
  vec3 p = fract(vec3(x)*vec3(.1031,.11369,.13787));
  p += dot(p,p.yxz+19.19);
  return fract((p.xxy+p.yzz)*p.zyx);
}
void main(){
  vec3 n = random3(float(gl_InstanceID)+41.);
  vec3 m = random3(float(gl_InstanceID)+1781.7);
  float a = n.x*TAU;
  float r = .17+1.38*sqrt(n.y);
  vec2 p = r*vec2(cos(a),sin(a));
  float z = mod(n.z*16.-uTravel,16.);
  vec2 uv = vec2(float(gl_VertexID%2)*2.-1.,float(gl_VertexID/2));
  float hero = pow(m.x,10.);
  float giant = pow(m.x,49.)*m.y*m.y;
  float lengthZ = (.014+.62*hero+.114*m.x*m.y)*uTrail;
  float head = max(z,.048);
  float tail = head+lengthZ;
  vec4 point = project(p,head), end = project(p,tail);
  vec2 axis = normalize(spin(uRoll)*(p-uEye));
  float width = 1.02/uRes.y+(.00062+.006*hero+.069*giant)/head;
  float y = uv.y;
  vec2 q = mix(point.xy/point.w,end.xy/end.w,y);
  q += 2.*width*vec2(uRes.y/uRes.x,1.)*(vec2(-axis.y,axis.x)*uv.x+.74*axis*(1.-2.*y));
  gl_Position = vec4(q,0.,1.);
  vUv = uv;
  vec3 tint = mix(vec3(.006,.32,1.),vec3(.36,.017,1.),smoothstep(.63,.92,m.z));
  if(m.z>.968) tint = vec3(1.45,.197,.008);
  else if(m.z<.28) tint = vec3(.61,.85,1.);
  else if(giant>.04) tint = vec3(.137,.87,1.43);
  vColor = tint*(.32+2.79*m.y+5.5*hero)*smoothstep(.0,.23,z)
    * (1.-smoothstep(3.,13.,z)) / (1.+.084*z*z);
}`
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

const NEBULA = VIEW + `
out vec4 color;
void main(){
  vec2 q = (gl_FragCoord.xy-.5*uRes)/uRes.y-uAim;
  float r = max(.0001,length(q));
  vec2 dir = spin(-uRoll)*(q/r);
  float z = 1.65*uLens/r;
  vec2 p = dir*vec2(47.,36.)+vec2(.0,(z+uTravel)*4.);
  vec2 a = noiseAt(p);
  vec2 b = noiseAt(p*2.+a*.7);
  vec2 c = noiseAt(p*3.+b)+.48*noiseAt(p*9.);
  float ripple = .56*a.x+.36*b.x+.21*c.x;
  float filaments = noiseAt(dir*247.+b*.4).y+.5*noiseAt(dir*895.).r;
  float dust = smoothstep(-.15,.63,ripple+.27*filaments);
  vec3 cobalt = mix(vec3(.098,.012,.66),vec3(.005,.31,.91),smoothstep(-.21,.28,a.y+b.y));
  vec3 nebula = vec3(.001,.002,.009)+cobalt*(dust*dust*1.48+.011+.04*max(0.,filaments))*smoothstep(.035,.16,r);
  vec3 core = vec3(.034,.33,.68)*(.15*exp(-r*7.)+1.31*exp(-r*53.));
  core += vec3(.9,1.8,2.8)*(.000024/(.000002+r*r));
  color = vec4(nebula+core,1.);
}`

const FINISH = VIEW + `
uniform sampler2D uSrc;
uniform bool uHdr;
out vec4 color;
void main(){
  vec2 uv = gl_FragCoord.xy/uRes;
  vec2 d = uv-.5-uAim*vec2(uRes.y/uRes.x,1.);
  vec2 stepUV = d*dot(d,d)*.036;
  vec3 c = texture(uSrc,uv).rgb * .5;
  c += texture(uSrc,uv+stepUV).rgb*vec3(.36,.2,.04);
  c += texture(uSrc,uv-stepUV).rgb*vec3(.04,.2,.36);
  c += .1*texture(uSrc,uv-2.*stepUV).rgb;
  c = max(vec3(0.),c);
  if(!uHdr) c=pow(1.-exp(-1.45*c),vec3(.68));
  color = vec4(c,1.);
}`

export const galaxyTripV2: NativeDef = {
  id: 'native/galaxy-trip-v2', name: 'Galaxy Trip V2', kind: 'generator', category: 'geometry',
  tags: ['space', 'warp', '3d'], credit: 'VeeJay Wizard',
  inputs: [
    ...Object.keys(galaxyBind).map(name => ({ name, type: 'float' as const, min: 0, max: 1, default: 0 })),
    { name: 'camera', label: 'Camera motion', type: 'float', min: 0, max: 1, default: 1 },
  ],
  bind: galaxyBind,
  create(gl, size) {
    const advance = galaxyFlight()
    const sky = fullscreenProgram(NEBULA), finish = fullscreenProgram(FINISH)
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
        const pose = advance(f.dt, f.sync.bpm, +v.bass, +v.kick, +v.hats, +v.build, +v.drop, +v.camera)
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
        gl.blendFunc(gl.ONE, gl.ONE)
        gl.bindVertexArray(vao)
        gl.useProgram(sheet.program)
        setUniforms(sheet, u)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 770, (size ? 19 : 33) * 8)
        gl.useProgram(stars.program)
        setUniforms(stars, u)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, size ? 1700 : 15600)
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
}
