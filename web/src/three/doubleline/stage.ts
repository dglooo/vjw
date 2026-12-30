import {
  BufferAttribute, BufferGeometry, CustomBlending, DataTexture, DoubleSide, GLSL3, IcosahedronGeometry,
  InstancedBufferGeometry, LinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera,
  PlaneGeometry, RawShaderMaterial, RepeatWrapping, Scene, SrcAlphaFactor, ZeroFactor,
} from 'three'
import { MODEL_SPIKE } from '../../scenes/model'
import { noiseBytes } from '../../scenes/echo'
import { smooth } from '../../scenes/flight'
import { fit, RENDER_LIST, three } from '../host'
import { BONES } from '../twice/skeleton'
import type { Raw, Skin } from '../twice/flesh'
import { frame } from './shots'
import { walk, wardrobe } from './walker'
import type { Take } from './score'
import { blade } from '../rustle/foliage'
import { hang } from '../twice/cloth'
import hairVert from './hair.vert?raw'
import rubbleVert from './rubble.vert?raw'
import rubbleFrag from './rubble.frag?raw'
import waterVert from './water.vert?raw'
import waterFrag from './water.frag?raw'
import sky from './sky.frag?raw'
import walkerVert from './walker.vert?raw'
import walkerFrag from './walker.frag?raw'
import road from './road.glsl?raw'
import roadVert from './road.vert?raw'
import roadFrag from './road.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'unit1.TEXTURE_2D']
const { min, max } = Math
const quad = 'in vec3 position; void main(){gl_Position=vec4(position.xy,.99999,1.);}'
const header = 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition;\n'

function skin(part: Skin) {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(part.pos, 3))
  g.setAttribute('aBones', new BufferAttribute(part.bones, 3))
  g.setIndex(new BufferAttribute(part.idx, 1))
  g.computeVertexNormals()
  return g
}

// A continuous top, the broken edge and the underside. The shader bends all three together.
function pavement(tile: boolean) {
  const nx = tile ? 54 : 203, ny = tile ? 100 : 329
  const g = new PlaneGeometry(1, 1, nx, 2 * ny + 6)
  const a = g.getAttribute('position')
  for (let y = 0; y <= 2 * ny + 6; y++) for (let x = 0; x <= nx; x++) {
    const row = min(y, 2 * ny + 6 - y)
    a.setXYZ(y * (nx + 1) + x, -3.93 + 6.7 * x / nx, min(10.8, -6 + 16.8 * row / ny), .226 * max(0, min(1, (y - ny) / 6)))
  }
  return g
}

export function doublelineStage(gl: WebGL2RenderingContext, tile: boolean, scan: { hand: Raw; head: Raw }) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new PerspectiveCamera(42, 16 / 9, .025, 65)
  const scene = new Scene(), world = fit(null, 16, 16, 1), mirror = fit(null, 16, 16, 1)
  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.magFilter = noise.minFilter = LinearFilter
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.needsUpdate = true
  const lens = [4, 4]
  const bones = new Float32Array(BONES * 12)
  const val = <T>(value: T) => ({ value })
  const u = {
    uNoise: val(noise), uReflection: val(mirror.texture), uMirror: val(1), uRes: val([16, 16]),
    uSim: val(0), uCurl: val(0), uBass: val(0), uTaut: val(0), uSweep: val(0), uKicks: val(new Float32Array(4).fill(9)),
    uHit: val(9), uSpray: val(9), uAge: val(9), uBones: val(bones), uFeet: val([.4, -.45]),
  }
  const add = (g: InstanceType<typeof BufferGeometry>, vs: string, fs: string, reflect = false) => {
    const mat = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: header + vs, fragmentShader: header + fs, uniforms: u, side: DoubleSide })
    const mesh = new Mesh(g, mat)
    mesh.frustumCulled = false
    if (reflect) mesh.layers.enable(1)
    scene.add(mesh)
    return mesh
  }
  const dress = wardrobe(scan)
  add(new PlaneGeometry(2, 2), quad, sky, true).renderOrder = 4
  add(skin(dress.skin), walkerVert, '#define SKIN\n' + walkerFrag, true)
  add(skin(dress.cloth), walkerVert, walkerFrag, true)
  add(pavement(tile), road + roadVert, roadFrag)
  // Put the root of each lock on the actual scalp, down to the nape and around both temples.
  const hair = hang(tile ? 87 : 659, 1, 17, 547, 'hair')
  const roots = hair.getAttribute('aRest'), skull = dress.skull.pos, scalp = []
  for (let i = 0; i < skull.length; i += 3) {
    const y = skull[i + 1], z = skull[i + 2]
    if (y > 1.71 + .81 * z + .011 * Math.sin(skull[i] * 106) && y > 1.626 && z < .058) scalp.push(i)
  }
  for (let i = 0; i < roots.count; i++) {
    const j = scalp[(i * 9973) % scalp.length]
    roots.setXYZ(i, skull[j], skull[j + 1], skull[j + 2])
  }
  add(hair, hairVert, '#define HAIR\n' + walkerFrag, true)
  const rubble = new InstancedBufferGeometry()
  rubble.setAttribute('position', new IcosahedronGeometry(1).getAttribute('position'))
  rubble.instanceCount = tile ? 1000 : 8200
  add(rubble, road + rubbleVert, rubbleFrag)
  const water = add(blade(1, 1, tile ? 2900 : 28300), road + waterVert, waterFrag)
  Object.assign(water.material, {
    transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneMinusSrcAlphaFactor,
    blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, forceSinglePass: true,
  })

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    world.setSize(w, h)
    const mw = Math.ceil(w / 2), mh = Math.ceil(h / 2)
    mirror.setSize(mw, mh)
    camera.layers.set(1)
    u.uMirror.value = -1
    u.uRes.value = [mw, mh]
    R.setRenderTarget(mirror)
    R.render(scene, camera)
    camera.layers.set(0)
    u.uMirror.value = 1
    u.uRes.value = [w, h]
    R.setRenderTarget(world)
    R.render(scene, camera)
    return texture(world)
  }

  return {
    lens,
    warm() { guard('upload', () => draw(16, 16)) },
    render(w: number, h: number, t: Take) {
      const feet = walk(t, bones)
      u.uFeet.value = [feet.ahead, feet.back]
      u.uCurl.value = t.curl
      u.uSim.value = t.sim
      u.uBass.value = t.pressure
      u.uKicks.value = t.kicks
      u.uHit.value = t.hit
      u.uSpray.value = t.spray
      u.uAge.value = t.age
      u.uTaut.value = t.build
      u.uSweep.value = t.curl * smooth((t.age - .93) / 1.5)
      camera.up.set(0, 1, 0)
      frame(camera, lens, w / h, t, bones)
      return guard('render', () => draw(w, h), world.width === w && world.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const o of scene.children) {
          o.geometry.dispose()
          o.material.dispose()
        }
        world.dispose()
        mirror.dispose()
        noise.dispose()
      })
    },
  }
}
