// ШОРОХ · Three.js r187 (MIT). A mass of dead leaves on the GPU, a pine wood in lit fog, and a lens.
import {
  AdditiveBlending, Box3, BufferGeometry, CustomBlending, DataTexture, DoubleSide, FloatType, GLSL3, HalfFloatType, LinearFilter,
  LinearMipmapLinearFilter, Mesh,
  NearestFilter, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera, PlaneGeometry, Points, RawShaderMaterial,
  RepeatWrapping, RGBAFormat, Scene, Vector3, WebGLRenderTarget,
} from 'three'
import type { Value } from '../../fx/types'
import { noiseBytes } from '../../scenes/echo'
import { MODEL_SPIKE } from '../../scenes/model'
import { fit, RENDER_LIST, three } from '../host'
import { blade, paintBoughs, paintLeaves, plant, wood as stand } from './foliage'
import { FORMS, LIMBS, limbs, seats, soil } from './forms'
import type { Take } from './score'
import { shoot, tall } from './shots'
import air from './air.glsl?raw'
import law from './sim.frag?raw'
import leafVert from './leaf.vert?raw'
import leafFrag from './leaf.frag?raw'
import woodVert from './wood.vert?raw'
import woodFrag from './wood.frag?raw'
import poolVert from './pool.vert?raw'
import poolFrag from './pool.frag?raw'
import quadVert from './quad.vert?raw'
import hazeFrag from './haze.frag?raw'
import lensFrag from './lens.frag?raw'
import opticFrag from './optic.frag?raw'
import rainVert from './rain.vert?raw'
import rainFrag from './rain.frag?raw'
import glassVert from './glass.vert?raw'
import glassFrag from './glass.frag?raw'
import hero from './hero.glsl?raw'

const state = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'SAMPLE_ALPHA_TO_COVERAGE', ...Array.from({ length: 7 }, (_, i) => `unit${i + 1}.TEXTURE_2D`)]
const copy = `precision highp float;
layout(location=0) out vec4 a; layout(location=1) out vec4 b; layout(location=2) out vec4 c;
uniform highp sampler2D uPos,uVel,uNrm;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); a=texelFetch(uPos,p,0); b=texelFetch(uVel,p,0); c=texelFetch(uNrm,p,0); }`
/** Shared chunks go behind the precision line, where GLSL wants them. */
const chunk = (src: string) => src.replace(/precision highp float;\n(precision highp int;\n)?/, m => m + air)

export function rustleStage(gl: WebGL2RenderingContext, tile: boolean) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const [W, H] = tile ? [160, 96] : [352, 288], count = W * H
  const camera = new PerspectiveCamera(40, 16 / 9, .06, 420)
  const memory = () => new WebGLRenderTarget(W, H, {
    count: 3, type: FloatType, format: RGBAFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false,
  })
  let now = memory(), next = memory()
  const husk = memory()
  const shade = fit(null, 256, 256, 1)
  const wood = fit(null, 16, 16, tile ? 1 : 4), hazed = fit(null, 16, 16, 1), blurred = fit(null, 16, 16, 1)
  const optic = new WebGLRenderTarget(16, 16, { type: HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter })
  const reflection = fit(null, 16, 16, 1)

  const noise = new DataTexture(noiseBytes(), 256, 256)
  noise.wrapS = noise.wrapT = RepeatWrapping
  noise.minFilter = noise.magFilter = LinearFilter
  noise.needsUpdate = true
  const seat = new DataTexture(seats(count), W, H * FORMS, RGBAFormat, FloatType)
  seat.needsUpdate = true
  const leaves = paintLeaves(tile ? 1 : 8), boughs = paintBoughs(tile ? 1 : 4)

  const val = <T>(value: T) => ({ value })
  const a = new Float32Array(4 * LIMBS), b = a.slice(), x = a.slice()
  const u = {
    uNoise: val(noise), uKey: val(new Vector3(0, .2, -1)), uHaze: val(.02), uGlow: val(1), uDrift: val(0), uBeam: val(7), uClear: val(0), uFlow: val(0),
    uRes: val([16, 16]), uPlace: val([0, 6, 0, 5]), uKicks: val(new Float32Array(4).fill(9)), uForce: val(1), uTick: val(0),
    uFlutter: val(0), uPressure: val(0), uMirror: val(1), uFocus: val([10, 8, 20]), uSway: val(0), uRain: val(1), uStreak: val(.1),
    uGrid: val([W, H]), uShade: val(shade.texture), uLeaves: val(leaves), uBoughs: val(boughs),
    uLeaf: val(.16), uEdge: val(0), uFacing: val(0), uWave: val(0), uShutter: val(0), uDense: val(.2), uLine: val(0), uBare: val(1),
    uPos: val(now.textures[0]), uVel: val(now.textures[1]), uNrm: val(now.textures[2]), uEcho: val(9), uShift: val(new Vector3()),
    uSkip: val(1), uA: val(a), uB: val(b),
  }
  const motion = {
    ...u, uSeat: val(seat), uX: val(x), uForm: val(0), uStep: val(0), uSim: val(0), uLoose: val(0),
    uFloor: val(0), uBurst: val(0), uReset: val(1), uSwell: val(0), uSeed: val(0), uRip: val(1.05),
  }
  const defines = { LIMBS, SOIL: soil.toFixed(3) }
  const make = (vertexShader: string, fragmentShader: string, more: object = {}) => new RawShaderMaterial({
    glslVersion: GLSL3, side: DoubleSide, uniforms: u, defines, vertexShader: chunk(vertexShader), fragmentShader: chunk(fragmentShader), ...more,
  })
  const flat = { depthTest: false, depthWrite: false }
  const glow = { transparent: true, premultipliedAlpha: true, blending: AdditiveBlending, depthWrite: false }
  const quad = new PlaneGeometry(2, 2)

  const step = new Scene(), keep = new Scene(), dark = new Scene(), world = new Scene(), fog = new Scene(), iris = new Scene(), front = new Scene()
  step.add(new Mesh(quad, new RawShaderMaterial({ glslVersion: GLSL3, uniforms: motion, defines, vertexShader: quadVert, fragmentShader: law, ...flat })))
  keep.add(new Mesh(quad, new RawShaderMaterial({ glslVersion: GLSL3, uniforms: u, vertexShader: quadVert, fragmentShader: copy, ...flat })))
  const cloud = new BufferGeometry()
  cloud.setDrawRange(0, count)
  dark.add(new Points(cloud, make(leafVert, leafFrag, { ...glow, depthTest: false, defines: { ...defines, SHADE: 1 } })))

  const trees = plant(tile ? 70 : 210), { trunk, boughs: crown } = stand(trees, tile)
  const cover = { alphaToCoverage: !tile }
  const pines = new Mesh(trunk, make(woodVert, woodFrag, { defines: { ...defines, TRUNK: 1 } }))
  const needles = new Mesh(crown, make(woodVert, woodFrag, cover))
  const nth = val(1), full = val(.16), swarm = new Mesh(blade(2, 2, count), make(leafVert, leafFrag, { ...cover, uniforms: { ...u, uSkip: nth, uLeaf: full } }))
  const second = val(2), third = val(3), wide = val(.2)
  const double = new Mesh(blade(2, 2, Math.floor(count / 2)), make(leafVert, leafFrag, {
    ...cover, defines: { ...defines, ECHO: 1 },
    uniforms: { ...u, uPos: val(husk.textures[0]), uVel: val(husk.textures[1]), uNrm: val(husk.textures[2]), uSkip: second },
  }))
  const image = new Mesh(blade(2, 1, Math.floor(count / 3)), make(leafVert, leafFrag, { uniforms: { ...u, uSkip: third, uLeaf: wide } }))
  const water = val(1)
  const pool = new Mesh(quad, make(poolVert, poolFrag, { uniforms: { ...u, uReflection: val(reflection.texture), uWater: water } }))
  for (const o of [pines, needles]) o.layers.enable(1)
  image.layers.set(1)
  world.add(pines, swarm, double, needles, pool, image)

  fog.add(new Mesh(quad, make(quadVert.replace('in vec3', 'precision highp float;\nin vec3'), hazeFrag, { uniforms: { ...u, uWood: val(wood.texture) }, ...flat })))
  const half = val([8, 8])
  iris.add(new Mesh(quad, new RawShaderMaterial({ glslVersion: GLSL3, uniforms: { uHazed: val(hazed.texture), uRes: half, uFocus: u.uFocus }, vertexShader: quadVert, fragmentShader: lensFrag, ...flat })))
  const looks = { uHazed: val(hazed.texture), uBlurred: val(blurred.texture), uRes: u.uRes }
  const base = new Mesh(quad, new RawShaderMaterial({ glslVersion: GLSL3, uniforms: looks, vertexShader: quadVert, fragmentShader: opticFrag, ...flat }))
  const rain = new Mesh(blade(1, 1, tile ? 500 : 6500), make(rainVert, rainFrag, { ...glow, depthTest: false, uniforms: { ...u, uHazed: looks.uHazed } }))
  const panes = tile ? 12 : 46
  const near = { uHero: val([0, 0, .43, 0]), uTravel: val(0), uCount: val(panes), uNear: val(.5), uSpeed: val(0), uSeedling: val(0) }
  const glass = new Mesh(blade(6, 10, panes), make(glassVert, glassFrag, {
    ...flat, transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { ...u, ...near },
  }))
  const held = new Mesh(blade(14, 22, 1), make(glassVert, glassFrag.replace('void main', hero + 'void main'), {
    ...flat, transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { ...u, ...near },
    defines: { ...defines, HERO: 1 },
  }))
  const layers = [base, rain, glass, held]
  layers.forEach((o, i) => { o.renderOrder = i })
  front.add(...layers)
  const scenes = [step, keep, dark, world, fog, iris, front]
  for (const s of scenes) for (const o of s.children) o.frustumCulled = false

  function point(rt: InstanceType<typeof WebGLRenderTarget>) {
    u.uPos.value = rt.textures[0]
    u.uVel.value = rt.textures[1]
    u.uNrm.value = rt.textures[2]
  }
  function draw(w: number, h: number, steps: number, capture: boolean) {
    gl.bindVertexArray(null)
    if (capture) {
      point(now)
      R.setRenderTarget(husk)
      R.render(keep, camera)
    }
    for (let i = 0; i < steps; i++) {
      point(now)
      R.setRenderTarget(next)
      R.render(step, camera)
      ;[now, next] = [next, now]
      motion.uReset.value = motion.uBurst.value = 0
    }
    point(now)
    R.setRenderTarget(shade)
    R.render(dark, camera)

    u.uRes.value = [w, h]
    wood.setSize(w, h)
    hazed.setSize(w, h)
    optic.setSize(w, h)
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2)
    blurred.setSize(hw, hh)
    reflection.setSize(hw, hh)
    half.value = [hw, hh]
    camera.layers.set(1)
    u.uMirror.value = -1
    R.setRenderTarget(reflection)
    R.render(world, camera)
    camera.layers.set(0)
    u.uMirror.value = 1
    R.setRenderTarget(wood)
    R.render(world, camera)
    R.setRenderTarget(hazed)
    R.render(fog, camera)
    R.setRenderTarget(blurred)
    R.render(iris, camera)
    R.setRenderTarget(optic)
    R.render(front, camera)
    return texture(optic)
  }

  let ready = false, light = 0
  const hull = new Box3(), aim = new Vector3(), point3 = new Vector3()
  return {
    warm() { guard('upload', () => draw(16, 16, 1, true)) },
    trees,
    /** What the light of this moment is meant to be, for the iris. */
    level: () => light,
    render(w: number, h: number, t: Take, dt: number, v: Readonly<Record<string, Value>>) {
      const force = +v.stroke, s = shoot(t.setup, t.u, t.orbit * +v.orbit, t.side, t.punch), S = s.scale
      camera.fov = tall(s.fov, w / h)
      camera.aspect = w / h
      const swell = t.pressure * force
      limbs(t.form, t.stance, .13 * swell, .5 * swell * Math.sin(1.1 * t.sim + t.phrase), a, b, x)
      // The operator keeps the visible part of the body in the frame, a little late.
      hull.makeEmpty()
      for (const ends of [a, b]) for (let i = 0; i < 4 * LIMBS; i += 4) {
        if (ends[i + 3] > 0) hull.expandByPoint(point3.set(ends[i], Math.max(soil, ends[i + 1]), ends[i + 2]))
      }
      aim.lerp(hull.getCenter(point3), t.cut || !ready ? 1 : 1 - Math.exp(-dt * 4.5))
      camera.position.set(...s.eye)
      camera.up.set(0, 1, 0)
      camera.lookAt(s.at[0] + .8 * S * aim.x, s.at[1] + .8 * S * aim.y, s.at[2] + .8 * S * aim.z)
      camera.rotateZ(s.roll)
      camera.updateProjectionMatrix()

      const steps = Math.min(24, Math.ceil(t.advance * 60 - 1e-6)), first = !ready || t.reset
      Object.assign(motion.uForm, { value: t.form })
      motion.uStep.value = steps ? Math.min(1 / 60, t.advance / steps) : 0
      motion.uSim.value = t.sim
      motion.uLoose.value = t.loose
      motion.uFloor.value = t.floor
      motion.uSeed.value = t.phrase * 2.4
      motion.uSwell.value = .22 * swell
      motion.uRip.value = 1.05 + 2 * t.hush
      motion.uReset.value = +first
      motion.uBurst.value = +t.burst
      ready = true

      // The fog answers the gesture at once and leaves slowly.
      const want = t.on ? 1 + .18 * Math.exp(-3.4 * t.birth) : (.8 + .1 * t.open) * (1 - .93 * t.hush) - (t.tense ? .42 * (1 - t.hush) : 0)
      light = first || want > light ? want : light + (want - light) * (1 - Math.exp(-dt * 6))
      const speed = dt > 0 ? t.advance / dt : 0
      u.uGlow.value = light * s.light / (t.setup === 'outline' ? .1 : 1)
      u.uHaze.value = s.haze * +v.fog
      u.uClear.value = s.clear
      water.value = s.water
      u.uBeam.value = 6 * (60 / s.fov) ** 1.5
      u.uKey.value.set(...s.key).normalize()
      u.uDrift.value += dt * (.25 + .5 * t.pressure)
      u.uFlow.value = t.sim * 1.6
      u.uPlace.value = [0, -soil * S, 0, S]
      u.uKicks.value = t.kicks
      u.uForce.value = force * (t.on ? 1.15 : .72) * (1 - t.hush)
      u.uTick.value = t.tick
      u.uFlutter.value = t.flutter
      u.uPressure.value = swell
      u.uSway.value = .2 * swell
      u.uRain.value = +v.rain
      u.uStreak.value = Math.min(.55, .05 + .09 * speed)
      const px = h / 1080
      u.uFocus.value = [s.focus, 13 * s.blur * px, 26 * px]
      u.uLeaf.value = (tile ? .34 : .162) * (S / 5) ** .75
      wide.value = u.uLeaf.value * 1.7
      // Inside the swarm fewer and larger leaves let the fog through. The whole cloud would be a carpet.
      const thin = t.setup === 'inside' ? 5 : 1
      nth.value = thin
      swarm.geometry.instanceCount = Math.floor(count / thin)
      full.value = u.uLeaf.value * (thin > 1 ? 1.6 : 1)
      u.uEdge.value = t.hush * .97
      u.uFacing.value = .8 * Math.min(1, swell * 1.3 + .12)
      u.uWave.value = t.sim * 5.2 + t.beat * .8
      u.uShutter.value = Math.min(.055, speed * .014)
      u.uBare.value = s.bare
      u.uLine.value = 1.5 * t.hush
      u.uEcho.value = t.echo
      u.uShift.value.set(...t.offset)
      double.visible = t.echo < 1.75
      near.uTravel.value = t.orbit
      near.uNear.value = s.near * (1 - .8 * t.hush)
      near.uSpeed.value = Math.min(.6, speed * .05)
      near.uSeedling.value = t.phrase
      held.visible = s.hero > 0
      near.uHero.value = [t.side * -.24, .02, .43, s.hero]
      return guard('render', () => draw(w, h, first ? 1 : steps, t.capture || first), wood.width === w && wood.height === h ? state : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const s of scenes) for (const o of s.children) {
          o.geometry.dispose()
          o.material.dispose()
        }
        for (const o of [now, next, husk, shade, wood, hazed, blurred, optic, reflection, noise, seat, leaves, boughs]) o.dispose()
      })
    },
  }
}
