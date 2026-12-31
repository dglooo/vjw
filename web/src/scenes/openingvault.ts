// СВОД. We lie under an endless vault of star openings and look up its axis. Three.js loads on warm or on first use, alongside the other shared-context scenes.
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, gl as stageGl } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { frameMusic, weakHold } from './musicTail'
import { pelagiaMotion } from './pelagiaMotion'
import { rustleBind } from './rustle'
import { score } from '../three/openingvault/score'
import film from '../three/openingvault/film.frag?raw'

type Rig = typeof import('../three/openingvault/stage')
let rig: Rig | undefined, loading: Promise<void> | undefined
let prepared: ReturnType<Rig['vaultStage']> | undefined
const load = () => loading ??= import('../three/openingvault/stage').then(m => { rig = m }, (e: unknown) => {
  console.error('native/openingvault: the load failed', e)
})
const state = [...PASS_LIST, 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING', 'VERTEX_ARRAY_BINDING', 'BLEND']

export const openingvault: NativeDef = {
  id: 'native/openingvault', name: 'СВОД', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard · Three.js r187 (MIT)',
  tags: ['свод', 'звезда', 'мукарны', 'соты', 'камень', 'изумруд', 'сакральная геометрия', 'геометрия', 'кино', 'vault', 'muqarnas', 'star', 'sacred geometry', 'dnb', '3D'],
  inputs: [
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'stroke', label: 'Сила удара', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'reveal', label: 'Раскрытие', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { name: 'mist', label: 'Лучи в пыли', type: 'float', min: 0, max: 2, default: 1, bindable: false },
    { name: 'grain', label: 'Зерно плёнки', type: 'float', min: 0, max: 2, default: 1, bindable: false },
    { name: 'orbit', label: 'Ход камеры', type: 'float', min: 0, max: 1, default: 1, bindable: false },
    { ...weakHold, default: 6, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(rustleBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: rustleBind, flash: ['drop'],
  async warm() {
    await load()
    if (rig && !prepared) {
      prepared = rig.vaultStage(stageGl, false)
      prepared.warm()
    }
  },
  create(gl, size) {
    void load()
    const motion = pelagiaMotion(), direct = score(), print = fullscreenProgram(film)
    let bloom: ReturnType<typeof createBloom> | undefined
    let stage: ReturnType<Rig['vaultStage']> | undefined
    return {
      hidden: () => !rig,
      draw(f, v, _src, s) {
        if (!rig || gl.isContextLost()) return
        if (!stage) {
          stage = (!size && prepared) || rig.vaultStage(gl, !!size)
          if (!size) prepared = undefined
        }
        const time = f.layerTime ?? f.time, music = frameMusic(f, s), drive = motion(time, f.sync.bpm, music, v)
        const pose = direct(time, f.sync, drive, { kick: +v.kick, snare: +v.snare, hats: +v.hats, build: +v.build, bass: music.bass, pace: +v.rate, force: +v.stroke, orbit: +v.orbit }, f.manualDrop)
        const src = stage.render(f.width, f.height, pose, v, time)
        const keep = glState(gl, state)
        try {
          gl.bindVertexArray(null)
          gl.activeTexture(gl.TEXTURE0)
          const uImage = (bloom ??= createBloom(gl, 5)).apply(src, f.width, f.height, .16)
          gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
          gl.viewport(...(keep.get('VIEWPORT') as [number, number, number, number]))
          print({ uRes: [f.width, f.height], uImage, uFrame: Math.floor(time * 24) % 4096, uGrain: +v.grain, uRush: .055 * pose.rush, uEnd: stage.end() })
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
