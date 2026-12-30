// ПЕПЕЛ · Three.js r187 (MIT). A burnt wood made of its own ash, the smoke in it, and a lens.
import {
  CustomBlending, DataTexture, DoubleSide, FloatType, GLSL3, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NearestFilter, OneFactor, OneMinusSrcAlphaFactor,
  PerspectiveCamera, PlaneGeometry, RawShaderMaterial, RepeatWrapping, RGBAFormat, Scene, Vector3, WebGLRenderTarget,
} from 'three'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import { blade, paintBoughs } from '../rustle/foliage'
import { tall } from '../rustle/shots'
import opticFrag from '../twice/optic.frag?raw'
import { crowd, plant, ROWS, share, sheet, TREES } from './grove'
import type { Take } from './score'
import { SHOTS, type Shot } from './shots'
import air from './air.glsl?raw'
import clock from './clock.glsl?raw'
import path from './path.glsl?raw'
import trunkVert from './trunk.vert?raw'
import trunkFrag from './trunk.frag?raw'
import plateVert from './plate.vert?raw'
import plateFrag from './plate.frag?raw'
import flakeVert from './flake.vert?raw'
import flakeFrag from './flake.frag?raw'
import limbVert from './limb.vert?raw'
import limbFrag from './limb.frag?raw'
import ghostVert from './ghost.vert?raw'
import ghostFrag from './ghost.frag?raw'
import floorFrag from './floor.frag?raw'
import hazeFrag from './haze.frag?raw'
import lensFrag from './lens.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'SAMPLE_ALPHA_TO_COVERAGE', ...Array.from({ length: 7 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const quadVert = 'precision highp float;\nin vec3 position;\nvoid main() { gl_Position = vec4(position.xy,1.,1.); }'
const { sin, cos, max, exp, PI } = Math

export function ashStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new PerspectiveCamera(40, 16 / 9, .04, 260)
  const world = fit(null, 16, 16, tile ? 1 : 4), smoke = fit(null, 16, 16, 1), blurred = fit(null, 16, 16, 1)
  const optic = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter })
  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.minFilter = noise.magFilter = LinearFilter
  noise.needsUpdate = true
  const table = new Float32Array(4 * TREES * ROWS), trees = new DataTexture(table, TREES, ROWS, RGBAFormat, FloatType)
  trees.minFilter = trees.magFilter = NearestFilter
  const boughs = paintBoughs(4)

  const val = <T>(value: T) => ({ value })
  const u = {
    uNoise: val(noise), uTrees: val(trees), uBoughs: val(boughs), uKey: val(new Vector3(0, 0, -1)), uGlow: val(1), uHaze: val(.03), uClear: val(5), uHeat: val(1), uCrawl: val(0), uSheen: val(1), uSeal: val(0), uAge: val(0),
    uHit: val([0, 0, 0, 60]), uCrack: val([0, 0, 1, 1]), uTau: val(0), uStrike: val(0), uShare: val(.5), uRest: val(.3), uPush: val(new Vector3()), uForce: val(1), uAway: val(.2), uKnock: val(0),
    uKicks: val(new Float32Array(4).fill(9)), uTick: val(0), uFlutter: val(0), uBox: val([0, 1, 0, 1]), uSize: val(.05), uShutter: val(.01), uFlight: val(new Vector3()), uNear: val(1), uSmoke: val(1), uRings: val(0), uThick: val(.2), uAlive: val(.34), uMelt: val(1),
    uRes: val([16, 16]), uFocus: val([5, 10, 20]), uUnproject: val(new Matrix4()), uBeam: val(7), uLean: val(0), uLow: val(1),
  }
  const chunk = (src: string, more = '') => src.replace('precision highp float;\n', m => m + air + more)
  const make = (vert: string, frag: string, more: object = {}, own: object = {}) => new RawShaderMaterial({
    glslVersion: GLSL3, side: DoubleSide, uniforms: { ...u, ...own }, vertexShader: vert, fragmentShader: frag, ...more,
  })
  const veil = { transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, depthWrite: false }
  const quad = new PlaneGeometry(2, 2), vert = (src: string) => chunk(src, clock + path)
  const plates = crowd(...sheet(tile ? 4 : 6, tile ? 4 : 6, .5, true), tile ? 1600 : 9000), chips = crowd(...sheet(3, 3, .5, true), tile ? 4000 : 52000), flakes = crowd(...sheet(2, 3), tile ? 1600 : 15000), loose = crowd(...sheet(4, 6), tile ? 160 : 1400)
  const limbs = crowd(...sheet(1, 1, 0), tile ? 3000 : 14000), ghosts = crowd(...sheet(1, 1), TREES * 7), trunk = blade(tile ? 7 : 14, tile ? 12 : 30, TREES)
  loose.take(0, loose.room)
  const p = trunk.getAttribute('position')
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + .5, p.getY(i) + .5, 0)
  const cover = { alphaToCoverage: !tile }, air_ = { uSize: val(.05) }, bark = make(vert(plateVert), chunk(plateFrag))
  const solid = [
    new Mesh(quad, make(quadVert, chunk(floorFrag), { depthWrite: false, depthTest: false })),
    new Mesh(trunk, make(chunk(trunkVert, clock), chunk(trunkFrag, clock))),
    new Mesh(plates.g, bark), new Mesh(chips.g, bark),
    new Mesh(limbs.g, make(vert(limbVert), chunk(limbFrag), cover)),
    new Mesh(flakes.g, make(vert(flakeVert), chunk(flakeFrag), cover)),
    new Mesh(loose.g, make(vert(flakeVert), chunk(flakeFrag), { ...cover, defines: { LOOSE: 1 } }, air_)),
    new Mesh(ghosts.g, make(vert(ghostVert), chunk(ghostFrag), veil)),
  ]
  const stage = new Scene(), haze = new Scene(), iris = new Scene(), front = new Scene()
  solid.forEach((o, i) => {
    o.renderOrder = i
    stage.add(o)
  })
  const half = val([8, 8]), flat = { depthTest: false, depthWrite: false }
  const pass = (frag: string, uniforms: object) => new Mesh(quad, new RawShaderMaterial({ glslVersion: GLSL3, uniforms: { ...u, ...uniforms }, vertexShader: quadVert, fragmentShader: frag, ...flat }))
  haze.add(pass(chunk(hazeFrag), { uWood: val(world.texture) }))
  iris.add(pass(lensFrag, { uWorld: val(smoke.texture), uRes: half }))
  front.add(pass(opticFrag, { uWorld: val(smoke.texture), uBlurred: val(blurred.texture) }))
  const scenes = [stage, haze, iris, front]
  for (const s of scenes) for (const o of s.children) o.frustumCulled = false

  function draw(w: number, h: number) {
    gl.bindVertexArray(null)
    u.uRes.value = [w, h]
    for (const o of [world, smoke, optic]) o.setSize(w, h)
    half.value = [Math.ceil(w / 2), Math.ceil(h / 2)]
    blurred.setSize(half.value[0], half.value[1])
    for (const [to, what] of [[world, stage], [smoke, haze], [blurred, iris], [optic, front]] as const) {
      R.setRenderTarget(to)
      R.render(what, camera)
    }
    return texture(optic)
  }

  let ready = false, light = 0, shut = 0
  const aim = new Vector3(), fwd = new Vector3(), eye = new Vector3()
  /** The lens on its way round the mark. */
  function stand(s: Shot, t: Take, orbit: number, w: number, h: number) {
    const az = s.sweep * orbit * PI / 180, up = (s.up + .1 * s.sweep * Math.abs(orbit)) * PI / 180
    const run = t.setup === 'burst' ? 1 - exp(-.3 * t.shot) : t.u, far = max(.3, s.far - s.push * run)
    aim.set(0, s.mark, 0)
    camera.position.set(aim.x + far * cos(up) * sin(az), max(.25, aim.y + far * sin(up)), aim.z + far * cos(up) * cos(az))
    camera.fov = tall(s.fov, w / h)
    camera.aspect = w / h
    camera.up.set(0, 1, 0)
    camera.lookAt(aim)
    camera.rotateY(t.side * s.shift[0] * camera.fov * PI / 180)
    camera.rotateX(-s.shift[1] * camera.fov * PI / 180)
    camera.rotateZ(t.side * s.roll * (1 - .6 * t.u) * PI / 180)
    // The operator feels the blow.
    const hit = Math.min(...t.kicks), jolt = exp(-13 * hit) * sin(75 * hit) * (t.on ? .007 : .0025) * s.fov / 34
    camera.rotateX(jolt)
    camera.rotateZ(.7 * jolt)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    u.uUnproject.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
    camera.getWorldDirection(fwd)
    return far
  }
  function dress(s: Shot, t: Take) {
    const grown = plant(s, camera.position, aim, t.side, t.phrase + (t.on ? 100 : 0)), flat = Math.hypot(aim.x - camera.position.x, aim.z - camera.position.z)
    share(s, grown, camera.position, aim, (aim.y - camera.position.y) / max(.1, flat), camera.aspect, table, { plates, chips, flakes, limbs, ghosts })
    trunk.instanceCount = grown.length
    trees.needsUpdate = true
    const [aside, high, near] = s.hit
    u.uHit.value = [aim.x + t.side * aside, max(.02, aim.y + high), aim.z + near, s.speed]
    u.uPush.value.set(t.side * s.toss[0], s.toss[1], s.toss[2])
  }
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    level: () => light,
    render(w: number, h: number, t: Take, dt: number, v: Readonly<Record<string, Value>>) {
      const force = +v.stroke, s = SHOTS[t.setup], first = !ready || t.reset
      ready = true
      if (first || t.cut) {
        stand(s, { ...t, u: 0, shot: 0 }, 0, w, h)
        dress(s, t)
        eye.copy(camera.position)
      }
      const far = stand(s, t, t.orbit * +v.orbit, w, h), awake = 1 - t.quiet
      u.uFlight.value.subVectors(camera.position, eye).multiplyScalar(dt > 0 ? .017 / dt : 0)
      eye.copy(camera.position)
      // The light behind the smoke slides a little when the lens travels.
      const turn = Math.atan2(fwd.x, fwd.z) - (t.side * s.key[0] - .12 * s.fov * t.orbit) * PI / 180, tilt = Math.abs(s.up) > 40 ? s.key[1] * PI / 180 : Math.asin(fwd.y) + s.key[1] * PI / 180
      u.uKey.value.set(sin(turn) * cos(tilt), sin(tilt), cos(turn) * cos(tilt))
      const want = (t.on ? .97 + .38 * exp(-3 * t.birth) : .8 + .1 * t.open) * (1 - .66 * t.quiet) * (1 - .08 * t.drain) * s.expose
      light = first || want > light ? want : light + (want - light) * (1 - exp(-dt * 6))
      shut += dt * +v.rate * (.5 + 1.2 * t.flutter + .4 * +t.on)
      u.uGlow.value = 1 - .55 * t.quiet
      u.uHaze.value = s.haze * +v.fog
      u.uClear.value = s.clear
      u.uHeat.value = s.heat * (.62 + .5 * t.pressure * force) * (1 - .3 * t.drain)
      u.uCrawl.value = shut
      u.uSheen.value = s.sheen
      u.uSeal.value = t.quiet * t.quiet
      u.uAge.value = t.age
      u.uCrack.value = [PI / 2 + t.side * s.crack[0], s.crack[1] * t.crack, s.crack[2], s.crack[3]]
      u.uTau.value = t.tau
      u.uStrike.value = t.strike
      u.uShare.value = s.share
      u.uRest.value = s.others
      u.uForce.value = s.force * force
      u.uAway.value = t.away
      u.uKnock.value = .09 * s.force * force * awake
      u.uKicks.value = t.kicks
      u.uTick.value = t.tick
      u.uFlutter.value = t.flutter
      u.uSize.value = s.flake
      u.uShutter.value = t.stopped ? 0 : .012
      u.uSmoke.value = s.smoke
      u.uRings.value = s.rings
      u.uThick.value = s.thick
      u.uAlive.value = s.alive
      u.uMelt.value = s.melt
      const [ahead, box, size, part] = s.loose, c = camera.position
      u.uBox.value = [c.x + ahead * fwd.x, c.y + ahead * fwd.y, c.z + ahead * fwd.z, box]
      air_.uSize.value = size
      u.uNear.value = part
      u.uBeam.value = s.beam
      u.uLean.value = .5 * t.pressure * force * t.side
      u.uLow.value = s.mist
      const px = h / 1080
      u.uFocus.value = [s.focus || max(.2, far - (s.hero ? .93 * s.hero[0] : 0)), s.iris * 15 * px, 26 * px]
      return guard('render', () => draw(w, h), world.width === w && world.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const s of scenes) for (const o of s.children) {
          o.geometry.dispose()
          o.material.dispose()
        }
        for (const o of [world, smoke, blurred, optic, noise, trees, boughs]) o.dispose()
      })
    },
  }
}
