// Sub Moth · VeeJay Wizard. Generated macro atlas with original 3D wing and cone rig.
import { createTexture, setUniforms } from 'twgl.js'
import { program } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { alterTurn } from './alterEgoMotion'
import { mothStrokes, subMothBind } from './subMothMotion'
import atlasURL from './subMoth.png'
import rig from './subMoth.glsl?raw'
import bodyVS from './subMoth.vert?raw'
import bodyFS from './subMoth.frag?raw'
import dustVS from './subMothDust.vert?raw'

let image: HTMLImageElement | undefined
const state = [...PASS_LIST, 'BLEND', 'VERTEX_ARRAY_BINDING', 'CULL_FACE', 'DEPTH_TEST']
const dustFS = `#version 300 es
precision highp float;
uniform float uFlare;
in vec3 vGrain;
out vec4 color;
void main() {
  float r = length(gl_PointCoord-.5);
  float dust = mix(1.-smoothstep(.23,.5,r),exp(-14.*r*r),vGrain.y);
  dust *= 1.-smoothstep(.44,.5,r);
  vec3 c = vec3(.78+.22*vGrain.z,.99,.009+.09*vGrain.z);
  color = vec4(c,vGrain.x*dust*(1.+.32*uFlare));
}`

export const subMoth: NativeDef = {
  id: 'native/sub-moth', name: 'Sub Moth', kind: 'generator', credit: 'VeeJay Wizard',
  tags: ['moth', 'wings', 'bass', 'speakers', 'powder'],
  inputs: [
    { name: 'rate', label: 'opening speed', type: 'float', min: .5, max: 2, default: 1 },
    weakHold,
    { name: 'reveal', label: 'reveal', type: 'float', bindable: false, min: 0, max: 1, default: 0 },
    { name: 'wings', label: 'wing motion', type: 'float', min: 0, max: 2, default: 1 },
    { name: 'powder', label: 'powder', type: 'float', bindable: false, min: 0, max: 1.5, default: 1 },
    ...Object.keys(subMothBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: subMothBind, flash: ['snare'],
  create(gl, size) {
    if (!image) {
      image = new Image()
      image.src = atlasURL
    }
    const sheet = image
    const body = program(rig + bodyVS, bodyFS), dust = program(rig + dustVS, dustFS)
    const turn = alterTurn(), strokes = mothStrokes()
    let atlas: WebGLTexture | undefined, wind = 0, flare = 0
    return {
      hidden: () => !sheet.complete,
      draw(f, v, _src, s) {
        const time = f.layerTime ?? f.time
        const reveal = turn(time, f.sync.bpm, +v.drop, +v.rate * 1.56, +v.hold, +v.reveal, frameMusic(f, s))
        const hit = strokes(time, +v.kick, reveal)
        wind += f.dt * (.39 + 2.64 * +v.hats)
        flare = heatStep(flare, +v.snare, f.maskDt ?? f.dt)
        const keep = glState(gl, state)
        gl.clearColor(0, 0, 0, 1)
        gl.clear(gl.COLOR_BUFFER_BIT)
        if (!atlas && sheet.complete && sheet.naturalWidth) {
          gl.activeTexture(gl.TEXTURE0)
          const tile = size && new OffscreenCanvas(512, 256)
          tile?.getContext('2d')?.drawImage(sheet, 0, 0, 512, 256)
          atlas = createTexture(gl, { src: tile ?? sheet, flipY: 0, wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR })
        }
        if (atlas) {
          gl.bindVertexArray(null)
          gl.disable(gl.CULL_FACE)
          gl.disable(gl.DEPTH_TEST)
          gl.enable(gl.BLEND)
          gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
          const pose = {
            uRes: [f.width, f.height], uTime: f.time, uWind: wind, uOpen: reveal,
            uFlight: v.wings, uStroke: hit.stroke, uFlare: flare, uBass: .4 * +v.bass + .6 * +v.sub,
          }
          gl.useProgram(body.program)
          setUniforms(body, { ...pose, uAtlas: atlas })
          const strip = (uPart: number, vertices: number, instances: number) => {
            setUniforms(body, { uPart })
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, vertices, instances)
          }
          strip(0, 24, 2) // hindwings
          strip(1, 28, 2) // forewings
          strip(2, 66, 48) // thorax, abdomen, antennae
          if (reveal > .35) strip(3, 258, 96) // diaphragm annuli
          if (reveal > .52 && +v.powder > 0) {
            gl.useProgram(dust.program)
            setUniforms(dust, { ...pose, uAges: hit.ages, uPowder: v.powder })
            gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE)
            gl.drawArrays(gl.POINTS, 0, size ? 4500 : 84000)
          }
        }
        restore(gl, keep)
      },
      dispose() {
        if (atlas) gl.deleteTexture(atlas)
      },
    }
  },
}
