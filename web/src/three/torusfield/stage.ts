// ТОР · the rig. Half a million beads of light, all of them placed by the vertex shader; plain WebGL2, no geometry in memory.
import { bindFramebufferInfo, setUniforms } from 'twgl.js'
import { program, programAsync, renderTarget } from '../../gl/engine'
import { smooth } from '../../scenes/flight'
import { tall } from '../quicksilver/shots'
import { loop, LOOP } from './loop'
import vert from './bead.vert?raw'
import frag from './bead.frag?raw'
import type { Take } from './score'

/** kind, strands, beads on each, radius, light. */
const FIELD = [[2, 460, 520, .0012, .3], [1, 340, 300, .0018, .7], [4, 34, 340, .0021, 1.5], [6, 6, 900, .0024, 1.2], [0, 190, 200, .0036, 1.3]] as const
const JETS = [3, 250, 200, .0019, 1.9] as const, LENS = [5, 14, 23, 1, .95] as const
const [quadVert, quadFrag] = [vert, frag].map(src => src.replace('#version 300 es\n', '#version 300 es\n#define QUAD\n')) // points end at the frame's edge with their centre, large beads must not
/** Compiles both programs ahead of the first frame. */
export const warmTorus = () => Promise.all([programAsync(vert, frag), programAsync(quadVert, quadFrag)])

export function torusStage(gl: WebGL2RenderingContext, tile: boolean) {
  const world = renderTarget(true), line = new Float32Array(2 * LOOP), curve = gl.createTexture(), vao = gl.createVertexArray(), part = tile ? .5 : 1
  gl.bindTexture(gl.TEXTURE_2D, curve)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG32F, LOOP, 1)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  return {
    render(w: number, h: number, t: Take, time: number) {
      const s = t.view, aspect = w / h, tan = Math.tan(tall(s.fov, aspect) * Math.PI / 360)
      const d = s.at.map((x, i) => x - s.eye[i]), long = Math.hypot(...d), z = d.map(x => x / long), up = s.up ?? [0, 1, 0]
      const cross = (a: readonly number[], b: readonly number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
      const side = cross(z, up), len = Math.hypot(...side), x0 = side.map(x => x / len), y0 = cross(x0, z), c = Math.cos(s.roll), k = Math.sin(s.roll)
      const x = x0.map((v, i) => v * c + y0[i] * k), y = y0.map((v, i) => v * c - x0[i] * k), lc = Math.cos(t.lean), ls = Math.sin(t.lean)
      const squeeze = 1 - .55 * t.squeeze
      const uRim = loop(line, t.shut, t.throat, s.tall * (1 + .12 * t.squeeze - .75 * t.bump))
      for (let i = 0; i < LOOP; i++) if (line[2 * i] < .2) line[2 * i] *= squeeze + (1 - squeeze) * (line[2 * i] / .2) ** 2 // the sub closes the throat
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, curve)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LOOP, 1, gl.RG, gl.FLOAT, line)
      world.fit(w, h)
      bindFramebufferInfo(gl, world)
      gl.clearColor(0, 0, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)
      const u = {
        uLoop: curve, uLook: [...x, ...y, ...z], uBody: [lc, ls, 0, -ls, lc, 0, 0, 0, 1], uEye: s.eye, uTan: [tan * aspect, tan], uRes: [w, h],
        uFocus: [s.focus, s.blur * h / 1080, 34 * h / 1080], uRings: t.rings.flat(), uHat: t.hat, uNear: [s.near * (1 - .5 * t.shut), t.drift],
        uFlow: t.flow, uTwist: t.twist, uTime: time, uLean: s.lean * (1 - .7 * t.shut), uJet: t.jet * s.jet * (1 - .88 * smooth((Math.abs(z[1] * lc - z[0] * ls) - .7) / .25)), uWide: 1.2 + .85 * t.bump, uNeedle: t.shut, uThroat: t.throat, uPinch: s.pinch * (1 - t.shut), uRim, uDark: s.dark, uMouth: [line[2 * Math.round(uRim * LOOP)], line[2 * Math.round(uRim * LOOP) + 1]], uSwell: s.fov > 75 ? .03 : s.size > 1 ? .065 : .05, uSpark: s.fov > 75 ? .2 : 1, // where the wave fills the frame it moves, it does not flash
       
      }
      const info = program(vert, frag)
      gl.useProgram(info.program)
      setUniforms(info, u)
      const put = ([kind, strands, n, radius, light]: readonly number[], shell: readonly number[]) => {
        if (shell[1] < .004) return
        const count = Math.round(strands * part)
        setUniforms(info, { uKind: kind, uFamily: [count, n, radius, light], uShell: shell })
        gl.drawArrays(gl.POINTS, 0, count * n)
      }
      for (const [size, light] of t.shells) for (const f of FIELD) put(f, [size * s.size, light])
      put(JETS, [s.size, 1])
      if (s.near > 0) {
        const near = program(quadVert, quadFrag), [kind, strands, n, radius, light] = LENS
        gl.useProgram(near.program)
        setUniforms(near, { ...u, uKind: kind, uFamily: [strands, n, radius, light], uShell: [1, 1] })
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, strands * n)
      }
      gl.disable(gl.BLEND)
      gl.bindVertexArray(null)
      return world.attachments[0]
    },
    dispose() {
      gl.deleteTexture(curve)
      gl.deleteVertexArray(vao)
      gl.deleteFramebuffer(world.framebuffer)
      gl.deleteTexture(world.attachments[0])
    },
  }
}
