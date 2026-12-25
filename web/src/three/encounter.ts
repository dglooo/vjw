// ВСТРЕЧНЫЕ · Three.js r187 (MIT)
import {
  AdditiveBlending, BufferGeometry, DataTexture, DoubleSide, GLSL3, LinearFilter, Mesh,
  PerspectiveCamera, PlaneGeometry, Points, RawShaderMaterial, RepeatWrapping, Scene,
} from 'three'
import type { Value } from '../fx/types'
import { noiseBytes } from '../scenes/echo'
import { MODEL_SPIKE } from '../scenes/model'
import type { pelagiaMotion } from '../scenes/pelagiaMotion'
import { fit, RENDER_LIST, three } from './host'
import { grove, strangers, turn } from './encounterGrove'
import vertexShader from './encounter.vert?raw'
import fragmentShader from './encounter.frag?raw'
import scatter from './encounterAir.frag?raw'

type Pose = ReturnType<ReturnType<typeof pelagiaMotion>>
const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'unit1.TEXTURE_2D']

export function track(camera: InstanceType<typeof PerspectiveCamera>, w: number, h: number,
  t: number, flow: number, orbit: number) {
  camera.aspect = w/h
  camera.fov = 360/Math.PI * Math.atan(.45 * Math.max(1, 1.67/camera.aspect))
  const x = .265*Math.sin(.326*t) + .047*Math.sin(.52*flow)
  camera.position.set(orbit*x, orbit*.023*Math.sin(.68*t), orbit*.087*Math.sin(.44*t))
  camera.updateProjectionMatrix()
}

const rainVertex = `
precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uClock, uFlow, uFlutter, uSnare;
uniform vec2 uRes;
out vec4 vDrop;
void main() {
  float i = float(gl_VertexID);
  vec4 h = fract(i * vec4(.1031, .11369, .13787, .1099));
  h += dot(h, h.wzxy + 19.19);
  h = fract((h.xyzw + h.zwxy) * h.ywzx);
  float d = 1.4 + 24.*h.z*h.z;
  float spray = step(.64, h.w);
  float wind = sin(.57*uFlow + i);
  float drift = (.058 + .082*spray)*wind + min(d,12.)*(.002*uSnare + .003*uFlutter*sin(i));
  float speed = mix(2.9 + h.w*5., .125 + h.z*.43, spray);
  float y = fract(h.y - uClock*speed/(1.64*d));
  vec3 p = vec3((h.x-.5)*2.52*d + drift,(y-.5)*1.64*d,-d);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
  float size = mix(.0015+.117/d,.0012+.008/d,spray)*uRes.y*(.5+fract(i*.179));
  gl_PointSize = clamp(size,1.,32.);
  float crossing = ((p.y + .29*p.x)/d - .02)*3.1;
  float energy = min(size,1.) * (.21 + 1.55*pow(fract(i*.823),4.))/(.93+d*.035);
  energy *= .34 + .66*exp2(-crossing*crossing);
  float width = mix(max(.047,2.08/gl_PointSize),.91,spray);
  width *= 1.-.135*smoothstep(.71,1.46,energy);
  vDrop = vec4(energy,width,wind*.04 + .068*uSnare,spray);
}`
const rainFragment = `
precision highp float;
in vec4 vDrop;
out vec4 frag;
void main() {
  vec2 p = gl_PointCoord-.5;
  p.x = (p.x + p.y*vDrop.z)/vDrop.y;
  float streak = exp(-10.*dot(p,p));
  p.y -= .26;
  streak += (1.-vDrop.w)*exp(-16.*p.x*p.x-137.*p.y*p.y);
  frag = vec4(streak*vDrop.x,0.,0.,0.);
}`

export function encounterStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const forest = new Scene(), air = new Scene(), camera = new PerspectiveCamera(50,1,.08,85)
  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = noise.minFilter = LinearFilter
  noise.needsUpdate = true
  const trees = fit(null,16,16,1), target = fit(null,16,16,1)
  const uRes = { value: [16,16] }, uStrokes = { value: new Float32Array(4).fill(2) }
  const floats = ['uClock', 'uFlow', 'uOpen', 'uWake', 'uWave', 'uFlutter', 'uPressure', 'uStroke', 'uSnare', 'uEncounter']
  const levels = Object.fromEntries(floats.map(k => [k, { value: 0 }]))
  const uniforms = { ...levels, uStrokes, uRes, uNoise: { value: noise } }
  const material = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader, fragmentShader, uniforms, side: DoubleSide,
  })
  const slope = new Mesh(grove(tile), material)
  const people = strangers(material)
  forest.add(slope)
  for (const { body, head } of people) forest.add(body,head)
  const drops = new BufferGeometry()
  drops.setDrawRange(0, tile ? 800 : 15700)
  const rain = new Points(drops, new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader: rainVertex, fragmentShader: rainFragment, uniforms,
    transparent: true, premultipliedAlpha: true, blending: AdditiveBlending, depthWrite: false,
  }))
  const mist = new Mesh(new PlaneGeometry(2,2), new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader: 'in vec3 position; void main(){gl_Position=vec4(position,1.);}',
    fragmentShader: scatter, uniforms: { ...uniforms, uForest: { value: trees.texture } },
    depthWrite: false, depthTest: false,
  }))
  slope.frustumCulled = rain.frustumCulled = mist.frustumCulled = false
  forest.add(rain)
  air.add(mist)

  function render(w: number, h: number) {
    gl.bindVertexArray(null)
    uRes.value[0] = w
    uRes.value[1] = h
    trees.setSize(w,h)
    target.setSize(w,h)
    R.setRenderTarget(trees)
    R.render(forest,camera)
    R.setRenderTarget(target)
    R.render(air,camera)
    return texture(target)
  }
  return {
    warm() {
      guard('upload', () => render(16,16))
    },
    render(w: number, h: number, pose: Pose, v: Readonly<Record<string, Value>>) {
      track(camera,w,h,pose.uClock,pose.uFlow,+v.orbit)
      turn(people,camera.position,pose.uOpen)
      const { uStrokes: ages, ...motion } = pose
      uStrokes.value = ages
      const uEncounter = .524 - .342*Math.cos(.297 + .196*pose.uClock + .039*pose.uFlow)
      const inputs = { ...motion, uEncounter, uStroke: +v.stroke, uSnare: +v.snare }
      for (const [name, x] of Object.entries(inputs)) levels[name].value = x
      return guard('render', () => render(w,h), target.width === w && target.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const { body, head } of people) {
          body.geometry.dispose()
          head.geometry.dispose()
        }
        for (const o of [slope, rain, mist]) {
          o.geometry.dispose()
          o.material.dispose()
        }
        noise.dispose()
        trees.dispose()
        target.dispose()
      })
    },
  }
}
