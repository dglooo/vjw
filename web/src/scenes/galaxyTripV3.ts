// Original WebGL2. Galaxy Trip V2's flight and projection, Wisp's idea of a moving
// knot shedding a wake. Integrated and drawn in one pass using points.ts's TF pair.
// Audio only shapes the motion. No triggered light.
import { bindFramebufferInfo, createProgramInfo, createTexture, setUniforms, type ProgramInfo } from 'twgl.js'
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, program, renderTarget } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { galaxyBind, galaxyFlight } from './galaxyFlight'
import { RANDOM, VIEW } from './galaxyTrip'
import { galaxyTripV2 } from './galaxyTripV2'
import { HASH, tfPoints } from './points'

// Depth, twists and ages all close on galaxyFlight's 64-unit wrap. The two
// ribbons share a spine near the head, then split into separate currents.
const FIELD = VIEW + `
uniform float uSurge;
vec2 unitAt(float a){return vec2(cos(a),sin(a));}
vec2 normal(vec2 p){return vec2(-p.y,p.x);}
float helm(){return .38*uTime+TAU*uTravel/16.+.53*sin(.73*uTime)-.69;}
float depth(float s){return .28+.58*s+.097*s*s;}
vec2 river(float s, float arm, float across){
  float x=s-1.7;
  float a=helm()+x*(2.32+.52*uLoad)+arm*(2.71+.61*cos(x*1.8-.58*uTime));
  float fold=3.18*x-.63*uTime+arm*2.6;
  float crest=sin(5.2*x-.49*uWave+1.17*arm);
  float turn=fold+1.14*sin(fold*.72+.24*uTime)+.44*crest*uPressure;
  a+=.37*sin(2.4*x+.6*uTime)+.31*cos(1.1*x-.38*uTime)+.19*sin(turn);
  float r=.766+.131*sin(1.4*x+.63*uTime)+.112*cos(turn+arm)+.049*crest*uPressure;
  r*=1.-.26*uLoad+.14*uSurge;
  vec2 axis=unitAt(a);
  vec2 bend=.14*vec2(cos(.83*s+.6*uTime),sin(1.46*s-.47*uTime));
  return bend+r*axis+across*(axis*cos(turn)+normal(axis)*.84*sin(turn));
}
`

const DUST = FIELD + HASH + `
in vec4 state;
out vec4 stateOut;
out vec3 light;
out vec3 brush;
uniform float uDt, uStep;
void main(){
  uint id=uint(gl_VertexID);
  float h=hash(id+1u), j=hash(id+367u), k=hash(id+85663u), role=hash(id+79001u);
  float born=hash(id+9531u);
  vec2 scatter=unitAt(TAU*k)*sqrt(j);
  vec2 p=state.xy, v=state.zw;
  vec2 home;
  float z, vz, age, delta, pull, drift, density, tint;
  if(role<.44){
    // Forward flight through a broken, folded sheet of interleaved strands.
    age=fract(born+uTravel*(3./64.));
    delta=uStep*(3./64.);
    float s=(1.-age)*8.;
    float arm=step(.56,h);
    float band=floor(k*9.);
    float phase=band*2.4+1.6*s-.52*uTime;
    float lane=(k-.5)*.65+.12*sin(phase)+.071*cos(2.8*phase);
    lane*=1.-.56*uLoad;
    home=river(s,arm,lane)+scatter*(.036+.38*j*j);
    z=depth(s)+.21*lane;
    vz=-(.58+.194*s)*.375;
    pull=6.+6.*h;
    drift=.22+.57*j;
    density=.34+1.05*(1.-j);
    tint=.5+.48*sin(phase+1.3*arm);

  }else if(role<.83){
    // A comet curls back on itself. Follow different ages of the head's path
    // at different depths, drawing up into two braided arcs during the build.
    age=fract(born+.105*uTime+uTravel/16.);
    delta=.105*uDt+uStep/16.;
    float braid=step(.49,h)*2.-1.;
    float lag=mix(8.6*age*age,TAU*age,uLoad);
    float freq=2.4*lag+2.3*uTime;
    float radius=.24+.56*age+.15*cos(freq);
    float knot=1.-smoothstep(.02,.49,age);
    float spread=(.038+.39*age+.28*j*j)*(1.-.74*uLoad);
    vec2 head=river(1.7,0.,0.);
    float twist=.14*sin(freq)+.12*braid*sin(freq*.56);
    home=spin(-lag+twist*(1.-knot))*(head+unitAt(helm())*(radius-.44)*age);
    home+=scatter*(spread+uSurge*(.24+1.31*h));
    z=1.78-.97*age+.21*sin(lag+2.1*uTime)*age+.32*scatter.x;
    z-=uSurge*(.42+.44*j);
    vz=-.061;
    pull=5.+10.*knot+3.*uLoad;
    drift=.38+.91*age;
    density=.22+.64*(1.-age);
    tint=.58+.39*cos(4.*lag+.7*uTime+braid);
  }else{
    age=fract(born+uTravel/8.);
    delta=uStep/8.;
    home=2.*scatter;
    z=8.*(1.-age);
    vz=-1.;
    pull=.94;
    drift=.37;
    density=.7;
    tint=h;
  }
  if(age<delta || state==vec4(0.) || !(dot(state,state)<4096.)){
    p=home;
    v=vec2(0.);
  }
  // Advect neighbours through the same eddies. Their different response
  // times leave coherent, curling wakes when a stream changes direction.
  vec2 w=vec2(p.y,-p.x);
  vec2 flow=sin(5.*w+.95*z+vec2(.47,-.41)*uTime);
  flow+=.53*cos(11.*w+flow*1.6+vec2(.7,.9)*uTime);
  flow+=.22*sin(32.*w+2.2*flow-1.4*uTime);
  vec2 wind=drift*(1.-.72*uLoad)*flow;
  v=mix(v,(home-p)*pull+wind,1.-exp(-uDt*(7.+9.*h)));
  p+=v*uDt;
  stateOut=vec4(p,v);

  float safeZ=max(.23,z);
  vec2 vel=spin(uRoll)*(v-(p-uEye)*(vz*uStep/max(uDt,.0001))/safeZ);
  float speed=length(vel)/safeZ;
  float scale=max(.62,uRes.y/720.);
  float stretch=min(4.4,speed*(.42+1.7*h)*(.6+uTrail));
  float size=1.36+.89*j+stretch;
  brush=vec3(vel/max(.00001,length(vel)),size);
  gl_PointSize=size*scale;
  gl_Position=project(p,z);
  float fade=smoothstep(.0,.043,age)*(1.-smoothstep(.96,1.,age));
  fade*=smoothstep(.19,.43,z)/(1.+.056*z*z);
  vec3 ice=mix(vec3(.287,.028,1.24),vec3(.014,.688,1.18),smoothstep(.14,.83,tint));
  if(h>.953)ice=vec3(.8,1.22,1.6);
  if(k>.997)ice=vec3(1.35,.21,.038);
  light=ice*(.15+1.27*pow(j,4.))*density*fade*2.2/size;
}`
const INK = `#version 300 es
precision highp float;
in vec3 light, brush;
out vec4 color;
void main(){
  vec2 p=(gl_PointCoord-.5)*vec2(2.,-2.);
  vec2 d=vec2(dot(p,brush.xy),dot(p,vec2(-brush.y,brush.x)));
  float radius=dot(p,p)+d.y*d.y*brush.z*brush.z*.21;
  float taper=max(0.,1.-radius);
  color=vec4(light*taper*taper*(1.+.54*d.x),0.);
}`

// Gossamer membranes through the particle streams. The folds face the eye
// edge-on for an instant and stack into hot threads.
const VEIL = FIELD + `
out vec3 layer;
out float distanceZ;
void main(){
  float across=(float(gl_InstanceID%16+gl_VertexID%2)/16.-.5)*2.;
  float arm=float((gl_InstanceID/16)%2);
  float piece=float(gl_InstanceID/32)-1.;
  float s=float(gl_VertexID/2)/64.;
  float shift=s+.375*uTravel;
  vec2 n=noiseAt(vec2(shift*32.,piece+across*1.5-.33*uTime)+arm*83.);
  n+=.42*noiseAt(vec2(shift*128.,across*3.+.57*uTime));
  float fold=sin(3.1*s+.76*uTime+piece)+.46*cos(7.5*s+1.68*arm-.87*uTime);
  float film=piece*.21+.14*fold+.072*n.y;
  float lane=film+across*(.13+.072*cos(4.*s+6.*piece+.28*uTime));
  lane*=1.-.55*uLoad;
  float z=depth(s)+.182*lane+.149*fold+.17*n.x;
  vec2 p=river(s,arm,lane)+.14*n+.076*across*normal(n);
  gl_Position=project(p,z);
  layer=vec3(shift,across,arm+piece*2.);
  distanceZ=z;
}`

const SILK = VIEW + `
in vec3 layer;
in float distanceZ;
out vec4 color;
void main(){
  vec2 uv=vec2(layer.x*32.,layer.y*2.2+layer.z*31.-.48*uTime);
  vec2 n=noiseAt(uv)+.58*noiseAt(uv*2.+.6)+.31*noiseAt(uv*5.);
  vec2 fine=noiseAt(uv*vec2(5.,4.)+n*1.3)+.4*noiseAt(uv*vec2(23.,17.));
  float band=layer.y+.24*n.x+.146*fine.y;
  float edge=abs(abs(band)-.49-.26*n.y);
  float width=clamp(fwidth(band),.012,.28);
  float line=.019/(width+edge*edge/width);
  float veins=exp(-31.*abs(fine.x+.46*n.y));
  float fibre=exp(-8.*edge)+.47*veins+.21*exp(-39.*abs(n.x));
  float breakup=smoothstep(-.42,.46,n.y+.45*fine.x+.06);
  float fade=(1.-smoothstep(.64,1.,abs(layer.y)))*smoothstep(.24,.53,distanceZ)
    *(1.-smoothstep(9.,15.,distanceZ))/(1.+.063*distanceZ*distanceZ);
  vec3 hue=mix(vec3(.247,.01,1.18),vec3(.005,.62,1.36),smoothstep(-.33,.64,n.x+.4*fine.y+.28));
  vec3 dust=hue*(.04+.51*fibre+.47*line)+vec3(.92,.96,1.)*(line+.24*veins*veins);
  color=vec4(dust*fade*breakup*(.52+.66*max(.0,1.+2.*fine.x)),0.);
}`

// Foreground skimmers have enough parallax to outgrow point sprites. Project
// each end of the exposure, with a small sideways slip along the whirl.
const RUSH = FIELD + RANDOM + `
out vec2 uv;
out vec3 light;
void main(){
  vec3 h=random3(float(gl_InstanceID)+31.);
  vec3 m=random3(float(gl_InstanceID)+9751.1);
  float z=mod(h.z*8.-uTravel,8.);
  float y=float(gl_VertexID/2)*.5;
  float rare=pow(m.x,14.);
  float beam=pow(m.y,9.)*rare;
  float reach=(.013+.13*m.y+.72*rare)*uTrail;
  float depthZ=max(.073,z)+reach*y;
  float theta=h.x*TAU+.24*uTime+.064*depthZ;
  vec2 p=unitAt(theta)*(.14+1.52*sqrt(h.y));
  vec2 side=spin(uRoll)*(p-uEye);
  side/=max(length(side),.001);
  float width=1.51/uRes.y+(.00081+.0067*rare+.024*beam)/depthZ;
  uv=vec2(float(gl_VertexID%2)*2.-1.,y);
  vec4 point=project(p,depthZ);
  vec2 delta=width*(normal(side)*uv.x+(1.-2.*y)*side);
  gl_Position=vec4(point.xy/point.w+2.*delta*vec2(uRes.y/uRes.x,1.),0.,1.);
  vec3 hue=mix(vec3(.009,.24,1.32),vec3(.36,.027,1.17),smoothstep(.42,.83,m.z));
  if(m.z<.29)hue=vec3(.14,.89,1.65);
  if(m.z<.115)hue=vec3(.83,1.18,1.41);
  if(m.z>.98)hue=vec3(1.59,.243,.012);
  light=hue*(.47+.79*m.y+3.*rare+7.*beam)*smoothstep(.02,.32,z)
    *(1.-smoothstep(4.,8.,z))/(1.+.28*z*z);
}`

const SPARK = `#version 300 es
precision highp float;
in vec2 uv;
in vec3 light;
out vec4 color;
void main(){
  float x=uv.x/(1.-.76*uv.y);
  float bead=exp(-38.*x*x-84.*(uv.y-.26)*(uv.y-.26));
  float taper=smoothstep(.0,.24,uv.y)*(1.-smoothstep(.28,1.,uv.y));
  float tail=(exp(-26.*x*x)+.09*exp(-3.*x*x))*taper;
  color=vec4(light*(tail+.55*bead),0.);
}`

const SKY = FIELD + `
out vec4 color;
void main(){
  vec2 q=(gl_FragCoord.xy-.5*uRes)/uRes.y-uAim;
  float r=max(.0001,length(q));
  vec2 dir=spin(-uRoll-.25*helm()-.18*log(r))*q/r;
  float d=uLens/(.014+r);
  vec2 p=dir*vec2(18.,26.)+vec2(d+uTravel,0.)*4.;
  vec2 n=noiseAt(p)+.62*noiseAt(p*3.);
  vec2 wisps=noiseAt(p*5.+n)+.51*noiseAt(p*9.);
  float fog=smoothstep(.08,.94,n.x+.44*wisps.x);
  vec3 haze=mix(vec3(.089,.006,.49),vec3(.0,.19,.73),smoothstep(-.39,.51,n.y+wisps.y));
  vec3 c=vec3(.00065,.001,.006)+.14*haze*fog*fog;
  c+=vec3(.035,.39,.73)*(.146*exp(-r*11.)+.91*exp(-r*66.));
  c+=vec3(.8,1.8,2.5)*.000016/(.000002+r*r);
  color=vec4(c,1.);
}`

const FINISH = VIEW + `
uniform sampler2D uSrc;
uniform bool uHdr;
out vec4 color;
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  vec2 q=uv-.5-uAim*vec2(uRes.y/uRes.x,1.);
  vec2 smear=q*dot(q,q)*.019;
  vec3 c=.62*texture(uSrc,uv).rgb;
  c+=texture(uSrc,uv+smear).rgb*vec3(.31,.19,.07);
  c+=texture(uSrc,uv-smear).rgb*vec3(.07,.19,.31);
  if(!uHdr)c=pow(1.-exp(-max(c,vec3(0.))*1.52),vec3(.72));
  color=vec4(c,1.);
}`

let simulation: ProgramInfo | undefined // shared like points.ts; program() has no TF varyings
const STATE = [...PASS_LIST, 'BLEND', 'VERTEX_ARRAY_BINDING', 'TRANSFORM_FEEDBACK_BINDING']

export const galaxyTripV3: NativeDef = {
  id: 'native/galaxy-trip-v3', name: 'Galaxy Trip V3', kind: 'generator', category: 'geometry',
  tags: ['space', 'warp', 'particles', '3d'], credit: 'VeeJay Wizard',
  inputs: galaxyTripV2.inputs, bind: galaxyBind,
  create(gl, size) {
    const sim = simulation ??= createProgramInfo(gl, [DUST, INK], { transformFeedbackVaryings: ['stateOut'] })
    const silk = program(VEIL, SILK), stars = program(RUSH, SPARK)
    if (!sim || !silk || !stars) return galaxyTripV2.create(gl, size)
    const dust = tfPoints(gl, sim, size ? 6144 : 155648)
    const sky = fullscreenProgram(SKY), finish = fullscreenProgram(FINISH)
    const scene = renderTarget(true), bloom = createBloom(gl)
    const vao = gl.createVertexArray()
    let seed = 382
    const src = Uint8Array.from({ length: 256 * 256 * 2 }, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24)
    const grain = createTexture(gl, { width: 256, height: 256, internalFormat: gl.RG8, format: gl.RG, src, wrap: gl.REPEAT, min: gl.LINEAR_MIPMAP_LINEAR })
    const advance = galaxyFlight()
    const u = {
      uRes: [0, 0], uEye: [0, 0], uAim: [0, 0], uLens: 0, uRoll: 0, uTravel: 0, uTime: 0,
      uTrail: 0, uSurge: 0, uLoad: 0, uWave: 0, uPressure: 0, uGrain: grain, uSrc: grain, uHdr: false,
      uDt: 0, uStep: 0,
    }
    return {
      draw(f, v) {
        const pose = advance(f.dt, f.sync.bpm, +v.bass, +v.kick, +v.hats, +v.build, +v.drop, +v.camera)
        const w = f.width, h = f.height
        u.uRes[0] = w
        u.uRes[1] = h
        u.uEye[0] = pose.x
        u.uEye[1] = pose.y
        u.uAim[0] = 1.75 * pose.aimX
        u.uAim[1] = 2.8 * (pose.aimY - .106)
        u.uLens = pose.lens * Math.min(1, w / h)
        u.uRoll = pose.roll
        u.uTravel = pose.travel
        u.uTime = pose.clock
        u.uTrail = pose.trail
        u.uSurge = pose.surge
        u.uLoad = pose.load
        u.uWave = pose.wave
        u.uPressure = pose.pressure
        u.uDt = Math.min(.08, Math.max(0, f.dt))
        u.uStep = pose.speed * u.uDt
        u.uHdr = !!f.hdr
        const keep = glState(gl, STATE)
        const out = gl.getParameter(gl.FRAMEBUFFER_BINDING)
        scene.fit(w, h)
        bindFramebufferInfo(gl, scene)
        gl.bindVertexArray(null)
        gl.disable(gl.BLEND)
        sky(u)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE)
        gl.bindVertexArray(vao)
        gl.useProgram(silk.program)
        setUniforms(silk, u)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, size ? 578 : 1026, size ? 32 : 96)
        gl.useProgram(stars.program)
        setUniforms(stars, u)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 6, size ? 750 : 12300)
        dust.run(u)
        gl.disable(gl.BLEND)
        u.uSrc = f.hdr ? scene.attachments[0] : bloom.apply(scene.attachments[0], w, h, .52)
        gl.bindFramebuffer(gl.FRAMEBUFFER, out)
        gl.viewport(0, 0, w, h)
        finish(u)
        restore(gl, keep)
      },
      dispose() {
        dust.dispose()
        gl.deleteVertexArray(vao)
        gl.deleteFramebuffer(scene.framebuffer)
        gl.deleteTexture(scene.attachments[0])
        gl.deleteTexture(grain)
        bloom.dispose()
      },
    }
  },
}
