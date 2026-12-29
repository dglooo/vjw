// ПЛЁНКА · VeeJay Wizard. Audio changes the flow and the outlines of the cells.
import { createTexture } from 'twgl.js'
import { fullscreenProgram, renderTarget } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { createDensity, densityBind, densityInputs } from './density'
import { noiseBytes } from './echo'
import { filmMotion } from './thinfilmMotion'
import frag from './thinfilm.frag?raw'

const state = [...PASS_LIST, 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING']

// A small optical footprint keeps subpixel lines from sparkling as they advect.
const lens = `#version 300 es
precision highp float;
uniform sampler2D uFilm;
uniform vec2 uRes;
out vec4 pixel;
void main() {
  vec2 uv=gl_FragCoord.xy/uRes, d=.74/uRes;
  vec3 a=texture(uFilm,uv+d).rgb;
  vec3 b=texture(uFilm,uv-d).rgb;
  vec3 c=texture(uFilm,uv+vec2(d.x,-d.y)).rgb;
  vec3 e=texture(uFilm,uv+vec2(-d.x,d.y)).rgb;
  vec3 centre=texture(uFilm,uv).rgb;
  vec3 spread=(a+b+c+e)*.25;
  vec3 film=mix(centre,spread,.63);
  film+=vec3(.058,0.,-.058)*(a+c-b-e);
  pixel=vec4(film,1.);
}`

export const thinfilm: NativeDef = {
  id: 'native/thinfilm', name: 'ПЛЁНКА', kind: 'generator', category: 'liquid',
  credit: 'VeeJay Wizard', tags: ['плёнка', 'вихри', 'пузырьки', 'soap', 'film', 'iridescence', 'fluid'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .25, max: 2, default: 1 },
    { name: 'intensity', label: 'Интенсивность', type: 'float', min: 0, max: 1.5, default: 1 },
    ...densityInputs,
  ],
  bind: densityBind,
  create(gl) {
    const listen = createDensity(), motion = filmMotion(), draw = fullscreenProgram(frag)
    const finish = fullscreenProgram(lens)
    const saved = glState(gl)
    gl.activeTexture(gl.TEXTURE0)
    const film = renderTarget()
    const grain = createTexture(gl, { src: noiseBytes(), width: 256, height: 256, min: gl.LINEAR_MIPMAP_LINEAR, wrap: gl.REPEAT })
    restore(gl, saved)
    return {
      draw(f, v) {
        const keep = glState(gl, state)
        const uRes = [f.width, f.height]
        try {
          gl.activeTexture(gl.TEXTURE0)
          film.fit(f.width, f.height)
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, film.framebuffer)
          draw({ uRes, uGrain: grain, ...motion(listen(f, v), Math.min(.1, f.dt) * +v.rate, +v.intensity) })
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
          finish({ uRes, uFilm: film.attachments[0] })
        } finally {
          restore(gl, keep)
        }
      },
      dispose() {
        gl.deleteTexture(grain)
        gl.deleteTexture(film.attachments[0])
        gl.deleteFramebuffer(film.framebuffer)
      },
    }
  },
}
