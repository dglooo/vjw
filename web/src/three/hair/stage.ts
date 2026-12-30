// ВОЛОСЫ · Three.js r187 (MIT). Hair with weight, a head as large as a hill, red fog, black water and a lens.
import {
  BufferGeometry, DataTexture, DoubleSide, Float32BufferAttribute, FloatType, GLSL3, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, NearestFilter,
  PerspectiveCamera, PlaneGeometry, RawShaderMaterial, RepeatWrapping, RGBAFormat, RGBFormat, Scene, UnsignedInt101111Type, Vector3, WebGLRenderTarget,
} from 'three'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import { crowd, sheet } from '../ash/grove'
import lensFrag from '../ash/lens.frag?raw'
import { tall } from '../rustle/shots'
import opticFrag from '../twice/optic.frag?raw'
import { comb, LOCKS, NODES, SKULL } from './comb'
import type { Take } from './score'
import { scalp, share, wood } from './seats'
import { SHOTS, type Shot } from './shots'
import air from './air.glsl?raw'
import lock from './lock.glsl?raw'
import strandVert from './strand.vert?raw'
import strandFrag from './strand.frag?raw'
import headVert from './head.vert?raw'
import headFrag from './head.frag?raw'
import pineVert from './pine.vert?raw'
import pineFrag from './pine.frag?raw'
import beadVert from './bead.vert?raw'
import beadFrag from './bead.frag?raw'
import hazeFrag from './haze.frag?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'SAMPLE_ALPHA_TO_COVERAGE', ...Array.from({ length: 7 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const quadVert = 'precision highp float;\nin vec3 position;\nvoid main() { gl_Position = vec4(position.xy,1.,1.); }'
const { sin, cos, max, min, exp, sqrt, PI } = Math, DROPS = 8

/** Skull, neck and ears. Nobody will ever see the face, so there is none. */
function bust() {
  const pos: number[] = [], index: number[] = [], [, cy, , ax, ay, az] = SKULL
  const grid = (n: number, m: number, at: (u: number, v: number) => readonly [number, number, number]) => {
    const first = pos.length / 3
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      pos.push(...at(i / n, j / m))
      if (i && j) { const k = first + j * (n + 1) + i; index.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1) }
    }
  }
  grid(56, 64, (u, v) => {
    const y = -3 + (cy + ay * .985 + 3) * (.4 * v + .6 * sin(v * PI / 2)), h = (y - cy) / ay / .985, s = .985 * sqrt(max(0, 1 - h * h)), a = u * 2 * PI
    // The skull runs into the neck, the neck into the shoulders under the water.
    const flare = max(0, 8 - y) ** 2 * .022, neck = y < cy ? 1 : max(0, 1 - (y - cy) / 6), join = (p: number, q: number) => (p ** 5 + q ** 5) ** .2
    return [join(ax * s, (8.3 + flare) * neck) * sin(a), y, join(az * s, 7.6 * neck) * cos(a)]
  })
  for (const w of [-1, 1]) grid(28, 24, (u, v) => {
    const a = u * 2 * PI, b = v * PI, x = .5 * cos(b), y = 4 * sin(b) * cos(a), z = 2.3 * sin(b) * sin(a) * (1 + .25 * cos(a)), q = .8
    return [w * (12.3 + x * cos(q) + (z + 1.4) * sin(q) + .06 * y), 16 + y, .2 + z * cos(q) - x * sin(q)]
  })
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export function hairStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new PerspectiveCamera(40, 16 / 9, .05, 900)
  const world = fit(null, 16, 16, tile ? 1 : 4), smoke = fit(null, 16, 16, 1), blurred = fit(null, 16, 16, 1)
  Object.assign(world.texture, { format: RGBFormat, type: UnsignedInt101111Type }) // half the memory traffic, and its coverage is spent when it is resolved
  const optic = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter })
  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.minFilter = noise.magFilter = LinearFilter
  noise.needsUpdate = true
  const floats = (w: number, h: number) => {
    const data = new Float32Array(4 * w * h), map = new DataTexture(data, w, h, RGBAFormat, FloatType)
    map.minFilter = map.magFilter = NearestFilter
    return { data, map }
  }
  const guides = floats(NODES, LOCKS), table = floats(LOCKS, 2)

  // The scalp is combed once: all of it hangs before anyone sees it.
  const matter = comb(), crown = scalp()
  matter.seat(crown, true)
  for (let i = 0; i < 28; i++) matter.move(.3, { gravity: 30, drag: 2.5 - i * .05, lift: 0, whip: [0, 0, 0], swirl: 0, roam: .5, stiff: .05, jerk: [0, 0, 0] })
  const hanging = matter.now.slice()

  const val = <T>(value: T) => ({ value })
  const drips = new Float32Array(4 * DROPS)
  const u = {
    uNoise: val(noise), uGuides: val(guides.map), uLocks: val(table.map), uKey: val(new Vector3(0, 0, -1)), uCold: val(new Vector3(0, 0, 1)), uRim: val(new Vector3(0, 0, -1)), uBead: val([.005, 0, .006, 1]), uHaze: val(.03), uClear: val(5), uAge: val(0), uSwell: val([.05, 1]), uDrips: val(drips),
    uRes: val([16, 16]), uFocus: val([5, 10, 20]), uFog: val([14, .02]), uLight: val([1, 1, .1, 1]), uGloss: val([.1, .1, .05]), uStray: val(1), uThin: val(.6),
    uWave: val([0, 0, 5, .1]), uJerk: val([1, .3]), uKicks: val(new Float32Array(4).fill(9)), uWhip: val(0), uShut: val(1), uGap: val(0), uPart: val(0), uTick: val(0), uTwitch: val(1), uFall: val(1),
  }
  const chunk = (src: string, more = '') => src.replace('precision highp float;\n', m => m + air + more)
  const make = (vert: string, frag: string, own: object, more: object = {}) => new RawShaderMaterial({ glslVersion: GLSL3, side: DoubleSide, uniforms: { ...u, ...own }, vertexShader: vert, fragmentShader: frag, ...more })
  const strip = (m: number) => { const [p, i] = sheet(1, m); return [p.map((x, k) => k % 3 === 1 ? x + .5 : x), i] as const }
  const near = crowd(...strip(tile ? 16 : 40), tile ? 900 : 7500), far = crowd(...strip(tile ? 10 : 22), tile ? 5000 : 16000), pool = crowd(...strip(tile ? 8 : 20), tile ? 1200 : 9000), heart = crowd(...strip(24), LOCKS), beads = crowd(...strip(1), tile ? 200 : 1500), spray = crowd(...strip(1), tile ? 200 : 1600), pines = crowd(...strip(1), 230)
  pines.take(0, 230)
  const cover = { alphaToCoverage: !tile }, skull = bust(), stage = new Scene(), haze = new Scene(), iris = new Scene(), front = new Scene(), giant: InstanceType<typeof Mesh>[] = []
  for (const uFlip of [val(0), val(1)]) {
    const own = { uFlip }, hairs = make(chunk(strandVert, lock), chunk(strandFrag), own, cover)
    const dark = make(chunk(strandVert, lock), chunk(strandFrag), own, { defines: { HEART: 1 } })
    giant.push(new Mesh(skull, make(chunk(headVert, 'uniform mat4 viewMatrix, projectionMatrix;\nuniform vec3 cameraPosition;\nuniform float uFlip;\n'), chunk(headFrag), own)), new Mesh(pines.g, make(chunk(pineVert), chunk(pineFrag), own)))
    stage.add(new Mesh(heart.g, dark))
    // The water shows fewer hairs, and thicker ones.
    if (uFlip.value) stage.add(new Mesh(pool.g, hairs))
    else stage.add(new Mesh(near.g, hairs), new Mesh(far.g, hairs), new Mesh(beads.g, make(chunk(beadVert, lock), chunk(beadFrag), own, cover)), new Mesh(spray.g, make(chunk(beadVert, lock), chunk(beadFrag), own, { ...cover, defines: { THROWN: 1 } })))
  }
  stage.add(...giant)
  const quad = new PlaneGeometry(2, 2), half = val([8, 8])
  const pass = (frag: string, own: object) => new Mesh(quad, make(quadVert, frag, own, { depthTest: false, depthWrite: false }))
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

  let ready = false, light = 0, shut = 0, onHead = false, hit = 9, fell = 0
  const aim = new Vector3(), fwd = new Vector3()
  /** The lens on its way round the mark. */
  function stand(s: Shot, t: Take, orbit: number, w: number, h: number) {
    const az = (t.side * s.turn + s.sweep * orbit) * PI / 180, up = (s.up + .08 * s.sweep * Math.abs(orbit)) * PI / 180
    const run = t.on ? 1 - exp(-s.haste * t.shot) : t.u, sunk = s.head && !t.on ? t.sink * t.sink : 0 // on the way back we go into the hair
    const away = max(.3, s.far - s.push * run) * (1 - .55 * sunk), mark = s.mark + (17 - s.mark) * sunk
    aim.set(0, mark, 0)
    camera.position.set(away * cos(up) * sin(az), max(.2, mark + away * sin(up)), away * cos(up) * cos(az))
    camera.fov = tall(s.fov, w / h)
    camera.aspect = w / h
    camera.up.set(0, 1, 0)
    camera.lookAt(aim)
    camera.rotateZ(t.side * s.roll * (1 - .6 * t.u) * PI / 180)
    // The operator feels the blow.
    const blow = min(...t.kicks), jolt = exp(-13 * blow) * sin(75 * blow) * (t.on ? .006 : .002) * s.fov / 34
    camera.rotateX(jolt)
    camera.rotateZ(.7 * jolt)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    camera.getWorldDirection(fwd)
    return away
  }
  function dress(s: Shot, t: Take) {
    if (!s.head) matter.seat(wood(s, camera.position, aim, t.side, t.phrase), false)
    else if (!onHead) matter.seat(crown, true, hanging)
    onHead = s.head
    share(s, matter.seats(), camera.position, aim, camera.aspect, table.data, { near, far, pool, heart, beads, spray })
    table.map.needsUpdate = true
    drips.fill(0)
    for (const o of giant) o.visible = s.head
  }
  return {
    warm() { guard('upload', () => draw(16, 16)) },
    level: () => light,
    render(w: number, h: number, t: Take, dt: number, v: Readonly<Record<string, Value>>) {
      const force = +v.stroke, s = SHOTS[t.setup], first = !ready || t.reset, p = t.pull
      ready = true
      if (first || t.cut) {
        stand(s, { ...t, u: 0, shot: 0 }, 0, w, h)
        dress(s, t)
      }
      const sway = force * (s.head ? 1 : s.whip / .35)
      matter.move(t.advance, { ...p, lift: p.lift * (.4 + .6 * force), swirl: p.swirl * force, whip: [p.whip[0] * sway, p.whip[1] * sway, p.whip[2] * sway], jerk: [p.jerk[0] * sway, p.jerk[1] * sway, 0] })
      matter.write(guides.data)
      guides.map.needsUpdate = true
      const away = stand(s, t, t.orbit * +v.orbit, w, h), toward = Math.atan2(fwd.x, fwd.z), steep = Math.abs(s.up) > 40
      const aimed = (to: InstanceType<typeof Vector3>, aside: number, above: number) => to.set(sin(toward - aside * PI / 180) * cos(above * PI / 180), sin(above * PI / 180), cos(toward - aside * PI / 180) * cos(above * PI / 180))
      aimed(u.uKey.value, t.side * s.key[0], steep ? s.key[1] : Math.asin(fwd.y) * 180 / PI + s.key[1])
      aimed(u.uRim.value, t.side * s.rim[0], (steep ? s.key[1] : 0) + s.rim[1])
      aimed(u.uCold.value, 180 + t.side * s.cold[0], s.cold[1])
      const want = (t.on ? .97 + .3 * exp(-3 * t.birth) : .78 + .1 * t.open) * (t.tense ? 1 - .72 * t.shut : 1) * s.expose
      light = first || want > light ? want : light + (want - light) * (1 - exp(-dt * 6))
      shut += dt * +v.rate * (.5 + .5 * t.pressure)
      // Every kick shakes a few drops off. They fall for a while before the water rings.
      const blow = min(...t.kicks)
      if (blow < hit && !t.reset) for (let k = 0; k < 2; k++) {
        const l = 3 * NODES * ((fell * 37 + 5) % matter.seats().length) + 3 * (NODES - 1), d = 4 * (fell++ % DROPS)
        drips.set([matter.now[l], matter.now[l + 2], -.12 - .2 * k, .1 + .1 * k], d)
      }
      hit = blow
      for (let i = 0; i < DROPS; i++) drips[4 * i + 2] += dt
      u.uAge.value = shut
      u.uHaze.value = s.haze * +v.fog
      u.uClear.value = s.clear
      u.uSwell.value = [s.swell[0] * (.6 + .8 * t.pressure), s.swell[1]]
      u.uFog.value = [s.beam, s.fill]
      u.uLight.value = [s.light[0], s.light[1], s.light[2], s.light[3] * t.pressure]
      u.uGloss.value = [...s.gloss]
      u.uBead.value = [s.beads[0], u.uBead.value[1] + t.advance * .5 + dt * .12, s.spray[0], s.spray[1] * force * (1 - t.hush)]
      u.uFall.value = +!s.head
      u.uStray.value = s.stray
      u.uThin.value = .6 * max(.7, h / 1080)
      u.uWave.value = [s.wave[0] * (.3 + 1.3 * t.pressure * force) * (1 - .8 * t.hush), t.phase, s.wave[1], s.wave[2]]
      u.uJerk.value = [t.side * t.whipped, .35]
      u.uKicks.value = t.kicks
      u.uWhip.value = s.whip * force * (1 - .8 * t.hush)
      u.uShut.value = t.shut
      u.uGap.value = t.tense ? 1.5 : t.shut < 1 ? 1.2 : 0
      u.uPart.value = s.part
      u.uTick.value = t.tick
      u.uTwitch.value = t.twitch
      const px = h / 1080
      u.uFocus.value = [s.focus || max(.2, away), s.iris * 15 * px, 26 * px]
      return guard('render', () => draw(w, h), world.width === w && world.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const s of scenes) for (const o of s.children) {
          o.geometry.dispose()
          o.material.dispose()
        }
        for (const o of [world, smoke, blurred, optic, noise, guides.map, table.map]) o.dispose()
      })
    },
  }
}
