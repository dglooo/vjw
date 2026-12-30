// ЧЕЛОВЕК ИЗ ПЕПЛА. The person in front of the camera, made of ash. The scene only reads a camera that is already on.
// Three.js loads on warm or on first use, alongside the other shared-context scenes.
import { cam, clipStatus } from '../camera/camera'
import * as users from '../camera/users'
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, gl as stageGl } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import type { NativeDef } from '../gl/scene'
import { firstLightBind } from './flight'
import { frameMusic, weakHold } from './musicTail'
import { pelagiaMotion } from './pelagiaMotion'
import { tensionBind } from './tensionMotion'
import { person } from '../three/cinder/person'
import { score } from '../three/cinder/score'
import film from '../three/cinder/film.frag?raw'

const cinderBind = { ...tensionBind, build: firstLightBind.fold }
type Rig = typeof import('../three/cinder/stage')
type Stage = ReturnType<Rig['cinderStage']>
let rig: ((gl: WebGL2RenderingContext, tile: boolean) => Stage) | undefined, loading: Promise<void> | undefined, prepared: Stage | undefined
const load = () => loading ??= import('../three/cinder/stage').then(m => {
  rig = m.cinderStage
}, (e: unknown) => {
  console.error('native/cinder: the load failed', e)
  loading = undefined
})
const state = [...PASS_LIST, 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING', 'VERTEX_ARRAY_BINDING', 'BLEND']

export const cinder: NativeDef = {
  id: 'native/cinder', name: 'ЧЕЛОВЕК ИЗ ПЕПЛА', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard · Three.js r187 (MIT)',
  tags: ['камера', 'человек', 'пепел', 'угли', 'буря', 'лес', 'кино', 'camera', 'live person', 'ash', 'embers', 'dnb', '3D'],
  inputs: [
    { name: 'camera', label: 'Человек с камеры', type: 'float', min: 0, max: 1, default: 1, bindable: false },
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'stroke', label: 'Сила движения', type: 'float', min: 0, max: 1.5, default: 1 },
    { name: 'tear', label: 'Ветер', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'reveal', label: 'Раскрытие', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { name: 'fog', label: 'Густота тумана', type: 'float', min: 0, max: 2, default: 1, bindable: false },
    { name: 'grain', label: 'Зерно плёнки', type: 'float', min: 0, max: 2, default: 1, bindable: false },
    { name: 'orbit', label: 'Ход камеры', type: 'float', min: 0, max: 1, default: 1, bindable: false },
    { ...weakHold, default: 6, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(cinderBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: cinderBind, flash: ['drop'],
  async warm() {
    await load()
    if (rig && !prepared) {
      prepared = rig(stageGl, false)
      prepared.warm()
    }
  },
  create(gl, size) {
    void load()
    const release = users.use(!size), motion = pelagiaMotion(), direct = score(), find = person(), print = fullscreenProgram(film)
    let bloom: ReturnType<typeof createBloom> | undefined, stage: Stage | undefined
    return {
      hidden: () => !rig,
      draw(f, v, _src, s) {
        if (!rig || gl.isContextLost()) return
        if (!stage) {
          stage = (!size && prepared) || rig(gl, !!size)
          if (!size) prepared = undefined
        }
        const time = f.layerTime ?? f.time, music = frameMusic(f, s), drive = motion(time, f.sync.bpm, music, v)
        const on = !size && +v.camera > .5 && cam.live && cam.video && !cam.error && !!cam.w && !!cam.h, clip = clipStatus()
        const who = find(time, on ? { stats: cam.stats, aspect: cam.w / cam.h * (cam.xf[0] < 0 ? -1 : 1), cut: clip.generation, frame: `${clip.rawId}/${clip.epoch}`, media: clip.rawMediaTime } : null)
        const pose = direct(time, f.sync, drive, { kick: +v.kick, snare: +v.snare, hats: +v.hats, build: +v.build, bass: music.bass, pace: +v.rate }, f.manualDrop)
        const src = stage.render(f.width, f.height, pose, pose.reset ? 0 : f.dt, v, who, on ? { image: cam.tex, mask: cam.mask } : null, time)
        const keep = glState(gl, state)
        try {
          gl.bindVertexArray(null)
          gl.activeTexture(gl.TEXTURE0)
          const uImage = (bloom ??= createBloom(gl, 5)).apply(src, f.width, f.height, .62)
          gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
          gl.viewport(...(keep.get('VIEWPORT') as [number, number, number, number]))
          // Silver and gate move at the projector's 24 frames a second.
          const uFrame = Math.floor(time * 24) % 4096, shake = (k: number) => Math.sin(uFrame * k) + .6 * Math.sin(uFrame * k * 2.7 + 1)
          print({ uRes: [f.width, f.height], uImage, uPlate: src, uFrame, uWeave: [.8 * shake(1.31), 1.1 * shake(.83)], uExpose: 1 + .012 * shake(2.2), uGrain: +v.grain, uLight: stage.level() })
        } finally {
          restore(gl, keep)
        }
      },
      dispose() {
        release()
        stage?.dispose()
        bloom?.dispose()
      },
    }
  },
}
