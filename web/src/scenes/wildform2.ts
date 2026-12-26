// Wildform 2.0 — two views of the same displaced beads, direct and through water.
import { bindFramebufferInfo, m4, setUniforms } from 'twgl.js'
import type { Sync } from '../audio/sync'
import type { ManualDrop } from '../frame'
import { fullscreenProgram, program, renderTarget, tint } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { FOCAL, orbitVP } from '../gl/view'
import { COMPOSITE_FS, LINEAR_FS } from './particles'
import { trailKeep } from './scope'
import { N, wildform, wildGeometry, wildVertex } from './wildform'
import { cameraDirector } from './wildformDirection'
import { bodies } from './wildformData'

export function flight() {
  let from = 0, to = 0, age = 0, duration = 0, slot = NaN, held = false
  let dropFlight = false, pendingDrop = false
  return (dt: number, sync: Sync, drop: boolean, hold: number, hand?: ManualDrop) => {
    age += dt
    if (hand?.reset) pendingDrop = dropFlight = false
    const bar = Math.floor(sync.bar)
    const grid = sync.confidence >= 0.3 && sync.bpm > 0
    if (!grid) slot = NaN
    else if (!Number.isFinite(slot) || bar < slot) slot = bar
    const left = grid ? (slot + hold - sync.bar) * 240 / sync.bpm : 2.5 * hold - age
    const ready = age >= duration + 0.65
    // Only a musical cue can wait for a scheduled landing. A key never queues.
    const latched = drop && !held && !pendingDrop && (!dropFlight || ready) && (hand?.action !== 'start' || age >= duration)
    if (latched) pendingDrop = true
    if ((pendingDrop && age >= duration) || (ready && left <= 0)) {
      dropFlight = pendingDrop
      pendingDrop = false
      from = to
      to = (to + 1) % bodies.length
      duration = grid ? Math.min(1.9, Math.max(1.22, 210 / sync.bpm)) : 1.75
      age = 0
      slot = grid ? bar : NaN
    }
    held = drop
    const progress = duration ? Math.min(1, age / duration) : 1
    if (hand && (pendingDrop || (dropFlight && progress < 1))) hand.busy = true
    return { from, to, progress, latched, dropFlight, windup: progress === 1 ? Math.max(0, 1 - Math.max(0, left)) : 0 }
  }
}

const VS = `${wildVertex}
layout(location=2) in vec3 na;
layout(location=3) in vec3 nb;
uniform vec3 uEye;
uniform float uBuild, uFloor;
out vec3 shine;
flat out float water;

// Align the lowest point of each posed animal before orbiting the camera.
vec3 place(vec3 p, int form, float t) {
  const float scale[6] = float[6](.90,.74,.99,.74,.97,.78);
  const float foot[6] = float[6](.70,.85,.59,.91,.60,.83);
  p = pose(p,form,t);
  p.y += foot[form];
  p *= scale[form];
  p.y += uFloor;
  return p;
}

float fill(int form, vec4 samplePt) {
  const float key[6] = float[6](1.04,1.14,1.48,.93,1.28,1.59);
  if (form != 3 || samplePt.w>=1.) return key[form];
  float socket = length(vec2(abs(samplePt.x)-.15,samplePt.y+.07));
  return .11 + .61*smoothstep(.032,.118,socket);
}

void main() {
  uint id = uint(gl_VertexID);
  float x = float(id)/uCount;
  float r = hash(id), q = hash(id + 0x7f4a7c15u), h = hash(id + 0x2545f491u);
  float t = uTime * TAU/12.;
  vec3 start = place(a.xyz,uFrom,t), end = place(b.xyz,uTo,t);
  float form = float(uTo);
  float side = mod(form,2.)*2.-1.;
  float sweep = side*(x-.5)+.5;
  float m = smoothstep(.19,.71,uMix);
  float eyeMark = mix(step(2.,a.w)*step(0.,a.z),step(2.,b.w)*step(0.,b.z),m);
  float loose = pow(q,8.)*(1.-eyeMark);
  float launch = smoothstep(.06*x,.245+.07*q,uMix);
  float settle = smoothstep(.38+.26*sweep,.72+.23*sweep+.05*q,uMix);
  float air = launch*(1.-settle);
  float impact = launch*(1.-smoothstep(.23,.49,uMix));

  // Explode along the old silhouette, then comb the mass quantiles into twisting strands.
  float strand = floor(6.*r);
  float angle = strand*TAU/6. + form*.82 + side*5.2*uMix;
  float twist = angle + x*(6. + 5.*sin(2.*form));
  float spread = .47 + .06*h + .094*loose;
  vec3 path = vec3(2.9*x-1.45 + .29*sin(angle+5.*x),
                   .17+.22*sin(6.*x+form)+spread*sin(twist),
                   1.65*spread*cos(twist));
  path += (.015+.09*loose)*vec3(sin(h*TAU),cos(h*TAU),sin(q*TAU));
  vec3 blast = start * vec3(1.32,1.14,1.) + vec3(.29*sin(twist),.09+.17*cos(twist),1.13*cos(angle)+.46*(h-.5));
  vec3 p = mix(mix(start,mix(path,blast,impact),launch),end,settle);
  float wave = (length(p)-1.62*(1.-uRing))/.126;
  float kick = .068*exp(-wave*wave)*smoothstep(0.,.25,uRing);
  p *= 1.+kick+.037*uSurge;
  p += vec3(.21,.18,.39)*loose*(.28+uShimmer+.54*uSurge+2.*uScatter)
     * sin(t*vec3(5.,3.,4.)+p.yzx*5.+r*TAU+h);
  if (q>.987 && eyeMark<.5) p += vec3(1.8,1.12,1.46)*sin(t*vec3(1.,2.,1.)+vec3(r,h,x)*TAU);
  p.y = uFloor + abs(p.y-uFloor);

  // Long white and amber studio cards cross the form as the viewpoint changes.
  vec3 eye = normalize(uEye-p);
  float rim = mix(fract(a.w),fract(b.w),m);
  vec3 ink = mix(pigment(uFrom,a),pigment(uTo,b),m);
  float stripe = dot(p,vec3(.85,.43,.49)) + .19*sin(7.*p.y + 2.*p.z);
  stripe += .56*eye.x - .91*sin(2.*t+.65) + .47*uBuild;
  float card = exp(-43.*stripe*stripe) + .44*exp(-14.*pow(abs(stripe+.75),2.));
  float star = pow(r,15.);
  vec3 normal = mix(na,nb,m);
  normal = dot(normal,normal) > .0001 ? normalize(normal) : nb;
  float front = dot(eye,normal);
  float visible = mix(.16,1.,smoothstep(-.4,.15,front));
  vec3 ray = reflect(-eye,normal);
  float rail = exp(-26.*pow(abs(ray.y-.43+.23*ray.x),2.));
  float edgeLight = 1.-smoothstep(0.,.48,abs(front));
  float glint = .036 + rail*(.28+1.53*card) + card*(.26+.41*max(0.,front));
  glint *= (.14 + 1.18*h + 2.32*star)*mix(visible,1.,air);
  vec3 metal = mix(vec3(.83,.92,1.),vec3(1.,.68,.32),smoothstep(.4,1.,ink.r));
  float body = (.25+.16*rim+.48*star) * (.51+.8*edgeLight+.42*rail)*visible;
  vec3 edge = ink*mix(body,.43+.6*star,air);
  edge += vec3(1.,.24,.01)*1.61*eyeMark;
  if (q>.96 && eyeMark==0.) edge = vec3(.87,.43,.16)*(.27+.31*star);
  float height = p.y-uFloor;
  bool mirror = gl_InstanceID == 1;
  float fade = mix(mix(fill(uFrom,a),fill(uTo,b),m),1.,air);
  if (mirror) {
    p.y = uFloor-height;
    vec2 hit = mix(uEye.xz,p.xz,(uEye.y-uFloor)/(uEye.y-p.y));
    float rip = sin(hit.y*96.+sin(hit.x*12.+t*2.)+5.*t);
    rip += .63*sin(hit.y*163.+3.*sin(hit.x*3.)-t*4.);
    p.x += (.012+.063*height)*(rip+.87*(q-.5));
    p.y += (.007+.062*height)*rip;
    fade *= .86*exp(-height*.78)*(.84+.33*rip);
    // A rough lobe from shallow wave facets scatters body colour across the contact patch.
    if (r<.32) {
      p.y = uFloor;
      p.z += (h-.42)*1.5;
      p.x += .20*rip + .23*(q-.5);
      fade = (.14+.071*rip)*exp(-.46*height);
      edge += ink*.34;
    }
  }
  gl_Position = uVP * vec4(p*uFit,1.);
  float near = clamp(${FOCAL.toFixed(8)}/max(gl_Position.w,.01),.45,2.);
  float sz = uPx*(2.05+2.16*h+3.26*star)*near;
  gl_PointSize = max(1.6,sz)*(mirror ? 2.24 : 1.);
  float gain = uGain*fade*sqrt(near)*pow(sz/gl_PointSize,2.);
  color = edge * gain;
  shine = metal * glint * gain;
  water = mirror ? 1. : 0.;
}
`

const FS = `#version 300 es
precision highp float;
in vec3 color;
in vec3 shine;
flat in float water;
out vec4 outColor;
void main() {
  vec2 q = gl_PointCoord*2.-1.;
  if (water > .5) {
    q.y *= 2.65;
    float f = max(0.,1.-dot(q,q));
    outColor = vec4((color+shine*.28)*f*f*4.6,1.);
    return;
  }
  float k = max(0.,1.-dot(q,q));
  vec3 n = vec3(q,sqrt(k));
  vec3 ray = reflect(vec3(0.,0.,-1.),n);
  float key = smoothstep(.24,.48,-ray.y) * (1.-smoothstep(.76,.94,abs(ray.x)));
  float strip = 1.-smoothstep(.05,.28,abs(ray.x-.67));
  outColor = vec4((color*(.57+.8*k)+shine*(.24+key*2.35+.72*strip))*k,1.);
}`

export const wildform2: NativeDef = {
  ...wildform,
  id: 'native/wildform2', name: 'Wildform 2.0',
  inputs: [
    ...wildform.inputs,
    { name: 'directed', label: 'AI camera', type: 'bool', default: false, bindable: false },
    { name: 'cameraEnergy', label: 'Camera energy', type: 'float', min: 0, max: 1, default: 0 },
  ],
  create(gl, size) {
    const prog = program(VS, FS)
    const composite = fullscreenProgram(COMPOSITE_FS)
    const linear = fullscreenProgram(LINEAR_FS)
    const trail = renderTarget(true, true)
    const { n, bind, dispose } = wildGeometry(gl, size, true)
    const step = flight()
    let direct: ReturnType<typeof cameraDirector> | undefined
    let build = 0
    return {
      draw(f, v) {
        const dt = Math.min(f.dt, 0.1)
        const path = step(dt, f.sync, !!v.next, v.hold as number, f.manualDrop)
        const { from, to, progress, windup } = path
        build += (Math.max(v.scatter as number, windup) - build) * (1 - Math.exp(-dt * 6))
        const travel = Math.sin(Math.PI * progress)
        const keep = trailKeep(0.16 + 0.48 * travel, dt)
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
        const blend = progress * progress * (3 - 2 * progress)
        const camera = (id: number) =>
          [-0.13, 0, 0.14, 0, 0.13, 0][id] +
          [0.26, 0.16, 0.25, 0.105, 0.27, 0.46][id] * Math.sin(phase * 2 + id)
        const stock = {
          x: 0, y: 0,
          yaw: camera(from) * (1 - blend) + camera(to) * blend + (to % 2 ? 0.55 : -0.55) * travel ** 2,
          pitch: 0.066 + 0.045 * Math.cos(phase * 3) - 0.145 * travel ** 2,
          fit: Math.min(0.94, aspect / 1.83) * (1 + 0.085 * build - 0.25 * travel),
        }
        const directed = !!v.directed
        if (directed) direct ??= cameraDirector()
        const result = direct?.(f, dt, path, stock, directed, v.cameraEnergy as number, v.scatter as number)
        const pose = result?.pose ?? stock
        const { yaw, pitch, fit, x, y } = pose
        const r = FOCAL / fit
        const flat = r * Math.cos(pitch)
        const eye = [flat * Math.sin(yaw) + x, r * Math.sin(pitch) + y, flat * Math.cos(yaw)]
        const vp = orbitVP(yaw, pitch, aspect)
        if (x || y) m4.translate(vp, [-x * fit, -y * fit, 0], vp)
        setUniforms(prog, {
          uFrom: from, uTo: to, uMix: progress, uCount: n, uTime: f.time,
          uVP: vp, uFit: fit, uFloor: -0.515, uBuild: build,
          uEye: eye,
          uPx: f.height / 1000, uGain: 1.65 * (1 - keep) * N / n * Math.min(1, aspect / 1.25),
          uRing: v.ring, uSurge: v.surge, uShimmer: v.shimmer, uScatter: v.scatter,
        })
        gl.drawArraysInstanced(gl.POINTS, 0, n, 2)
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
