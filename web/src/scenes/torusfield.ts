// ТОР. A field of light that never stops turning itself inside out. Plain WebGL2: every bead is placed in the vertex shader.
import { createBloom } from '../gl/bloom'
import { fullscreenProgram } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { pelagiaMotion } from './pelagiaMotion'
import { rustleBind } from './rustle'
import { score } from '../three/torusfield/score'
import { torusStage, warmTorus } from '../three/torusfield/stage'
import film from '../three/torusfield/film.frag?raw'

const state = [...PASS_LIST, 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING', 'VERTEX_ARRAY_BINDING', 'BLEND', 'PIXEL_UNPACK_BUFFER_BINDING', 'UNPACK_ALIGNMENT', 'UNPACK_FLIP_Y_WEBGL']

export const torusfield: NativeDef = {
  id: 'native/torusfield', name: 'ТОР', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard',
  tags: ['тор', 'поле', 'пульсар', 'частицы', 'геометрия', 'сакральная', 'torus', 'field', 'pulsar', 'particles', 'geometry', 'dnb', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'stroke', label: 'Сила удара', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'reveal', label: 'Раскрытие', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { name: 'glow', label: 'Свечение', type: 'float', min: 0, max: 2, default: 1, bindable: false },
    { name: 'grain', label: 'Зерно плёнки', type: 'float', min: 0, max: 2, default: 1, bindable: false },
    { name: 'orbit', label: 'Ход камеры', type: 'float', min: 0, max: 1, default: 1, bindable: false },
    { ...weakHold, default: 6, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(rustleBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: rustleBind, flash: ['drop'],
  async warm() { await warmTorus() },
  create(gl, size) {
    const motion = pelagiaMotion(), direct = score(), print = fullscreenProgram(film)
    let bloom: ReturnType<typeof createBloom> | undefined
    let stage: ReturnType<typeof torusStage> | undefined
    return {
      draw(f, v, _src, s) {
        if (gl.isContextLost()) return
        const time = f.layerTime ?? f.time, music = frameMusic(f, s), drive = motion(time, f.sync.bpm, music, v)
        const pose = direct(time, f.sync, drive, { kick: +v.kick, snare: +v.snare, hats: +v.hats, build: +v.build, bass: music.bass, pace: +v.rate, force: +v.stroke, orbit: +v.orbit }, f.manualDrop)
        const keep = glState(gl, state)
        try {
          stage ??= torusStage(gl, !!size)
          const src = stage.render(f.width, f.height, pose, time)
          const uImage = (bloom ??= createBloom(gl, 5)).apply(src, f.width, f.height, .45 * +v.glow)
          gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
          gl.viewport(...(keep.get('VIEWPORT') as [number, number, number, number]))
          print({ uRes: [f.width, f.height], uImage, uFrame: Math.floor(time * 24) % 512, uGrain: +v.grain, uFlip: pose.flip ? -1 : 1 })
        } finally {
          restore(gl, keep)
        }
      },
      dispose() {
        stage?.dispose()
        bloom?.dispose()
      },
    }
  },
}
