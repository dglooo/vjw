// ХРЕБЕТ · Three.js r187 (MIT). The projection is the unmodified, artist-approved
// ImageGen study from Dark Forest 09. The geometry is native to this scene.
import {
  BufferGeometry, DataTexture, DoubleSide, GLSL3, LinearFilter, Mesh, PerspectiveCamera,
  Points, RawShaderMaterial, RepeatWrapping, Scene, Texture,
} from 'three'
import type { Value } from '../fx/types'
import type { MusicFrame } from '../scenes/musicTail'
import { noiseBytes } from '../scenes/echo'
import { MODEL_SPIKE } from '../scenes/model'
import { fit, RENDER_LIST, three } from './host'
import { type Pose, ascent, distance, gait } from './bison/gait'
import { wisent } from './bison/wisent'
import { valley, valleyVertex } from './bison/valley'
import { breath } from './bison/vapor'
import source from './bison/09-bison.png?url'
import bodyVertex from './bison/wisent.vert?raw'
import bodyFragment from './bison/wisent.frag?raw'
import clouds from './bison/cloud.glsl?raw'
import mountains from './bison/valley.frag?raw'
import vaporVertex from './bison/vapor.vert?raw'
import vapor from './bison/vapor.frag?raw'
import snow from './bison/snow.vert?raw'

const snowFragment = `
precision highp float;
in vec4 vFlake;
out vec4 frag;
void main(){
    vec2 p = gl_PointCoord-.5;
    p.x += vFlake.y*p.y;
    p.x *= 1.+vFlake.z;
    float flake = exp(-13.*dot(p,p))*vFlake.x;
    frag = vec4(mix(vec3(.59,.74,.89),vec3(.96,.88,.78),vFlake.w),flake);
}`

let study: HTMLImageElement
export async function decodeBison() {
  study = new Image()
  study.src = source
  await study.decode()
}

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'unit1.TEXTURE_2D']
export function bisonStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new PerspectiveCamera(32,1,10,12000), scene = new Scene()
  const target = fit(null,16,16,1)
  const art = new Texture(study)
  art.flipY = false
  art.needsUpdate = true
  const noise = new DataTexture(noiseBytes(),256,256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.magFilter = noise.minFilter = LinearFilter
  noise.needsUpdate = true
  const uniforms: Record<string,{ value: unknown }> = {
    uArt: { value: art }, uNoise: { value: noise },
  }
  const material = (vertexShader: string, fragmentShader: string, transparent = false, defines = {}) =>
    new RawShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader, uniforms, defines,
      transparent, side: DoubleSide, depthWrite: !transparent, forceSinglePass: true })
  const mist = breath(tile), progress = ascent()
  const powder = new BufferGeometry(), flakes = new BufferGeometry()
  powder.setDrawRange(0,tile ? 46 : 194)
  flakes.setDrawRange(0,tile ? 1400 : 19600)
  const hide = material(bodyVertex,bodyFragment,true)
  hide.depthWrite = true
  const layers = [
    new Mesh(wisent(tile),hide),
    new Mesh(valley(false),material(valleyVertex,clouds+mountains)),
    new Points(mist.puffs,material(vaporVertex,clouds+vapor,true)),
    new Points(powder,material(vaporVertex,clouds+vapor,true,{ POWDER: 1 })),
    new Mesh(valley(true),material(valleyVertex,clouds+mountains,true,{ NEAR: 1 })),
    new Points(flakes,material(snow,snowFragment,true)),
  ]
  layers.forEach((layer,i) => {
    layer.renderOrder = i
    layer.frustumCulled = false
    scene.add(layer)
  })

  function draw(w: number, h: number, p: Pose, orbit: number, wind: number, snare: number) {
    const rig = gait(p,wind)
    mist.emit(p,rig)
    camera.aspect = w/h
    const height = 941*Math.max(1,1.59/camera.aspect)
    camera.fov = 360/Math.PI*Math.atan(.5*height/distance)
    camera.updateProjectionMatrix()
    const t = p.uClock
    camera.position.set(orbit*(63*Math.sin(.365*t)+11*Math.sin(.61*p.uFlow)),
      orbit*16*Math.sin(.41*t),distance-orbit*(20*Math.sin(.257*t)+40*p.uWake))
    camera.lookAt(0,0,0)
    const inputs = {
      uBody: rig.body, uHead: rig.head, uUpper: rig.upper, uLower: rig.lower,
      uMuzzle: rig.muzzle, uHoof: rig.hoof, uBlast: rig.blast, uSnare: snare,
      uRise: rig.rise, uAlert: rig.alert,
      uHeight: h, uSpan: height*camera.aspect, uClock: t, uFlow: p.uFlow,
      uFlutter: p.uFlutter, uOpen: p.uOpen, uWake: p.uWake,
    }
    for (const [k,value] of Object.entries(inputs)) (uniforms[k] ??= { value }).value = value
    gl.bindVertexArray(null)
    target.setSize(w,h)
    R.setRenderTarget(target)
    R.render(scene,camera)
    return texture(target)
  }
  return {
    warm() {
      guard('upload', () => draw(16,16,{ uClock: 0, uOpen: 0, uWake: 0, uFlow: 0, uWave: 0,
        uPressure: 0, uFlutter: 0, uStrokes: new Float32Array(4).fill(2) },1,1,0))
    },
    render(w: number, h: number, p: Pose, v: Readonly<Record<string, Value>>, time: number, music: MusicFrame) {
      const pose = { ...p, uWake: progress(time,music.now,p.uOpen,+v.riseSeconds,+v.reveal,music.manualDrop) }
      return guard('render',() => draw(w,h,pose,+v.orbit,+v.stroke,+v.snare),
        target.width===w && target.height===h ? state : undefined)
    },
    dispose() {
      guard('dispose',() => {
        for (const layer of layers) {
          layer.geometry.dispose()
          layer.material.dispose()
        }
        art.dispose()
        noise.dispose()
        target.dispose()
      })
    },
  }
}
