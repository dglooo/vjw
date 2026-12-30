// АТЛЕТИКА ЗВУКА · DJ Разряд. The wordmark as a gate of steel, the person in front of the camera in its gap, and lightning that strikes both.
// The scene only reads a camera that is already on. Three.js loads on warm or on first use, alongside the other shared-context scenes.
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
import { score } from '../three/volt/score'
import film from '../three/arcflash/film.frag?raw'

export const voltBind = { ...tensionBind, build: firstLightBind.fold }
type Rig = typeof import('../three/volt/stage')
type Stage = ReturnType<Rig['voltStage']>
let rig: Rig | undefined, loading: Promise<void> | undefined
const prepared: (Stage | undefined)[] = [] // one for each palette
const load = () => loading ??= import('../three/volt/stage').then(m => { rig = m }, (e: unknown) => {
  console.error('native/atletika-volt: the load failed', e)
  loading = undefined
})
const state = [...PASS_LIST, 'VIEWPORT', 'DRAW_FRAMEBUFFER_BINDING', 'READ_FRAMEBUFFER_BINDING', 'VERTEX_ARRAY_BINDING', 'BLEND']

export const atletikaVolt: NativeDef = {
  id: 'native/atletika-volt', name: 'АТЛЕТИКА ЗВУКА · DJ Разряд', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard · Three.js r187 (MIT)',
  tags: ['камера', 'диджей', 'атлетика звука', 'молния', 'разряд', 'сталь', 'буквы', 'camera', 'live person', 'lettering', 'lightning', 'steel', 'dnb', '3D'],
  inputs: [
    { name: 'camera', label: 'Диджей с камеры', type: 'float', min: 0, max: 1, default: 1, bindable: false },
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'stroke', label: 'Сила удара', type: 'float', min: .3, max: 1.4, default: 1 },
    { name: 'reveal', label: 'Раскрытие', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { name: 'zoom', label: 'Рост диджея', type: 'float', min: .7, max: 1.4, default: 1, bindable: false },
    { name: 'fog', label: 'Густота дыма', type: 'float', min: 0, max: 2, default: 1, bindable: false },
    { name: 'spray', label: 'Искры', type: 'float', min: 0, max: 1.5, default: 1, bindable: false },
    { name: 'blue', label: 'Цвета DJ Теслы', type: 'bool', default: false, bindable: false },
    { name: 'grain', label: 'Зерно плёнки', type: 'float', min: 0, max: 2, default: .7, bindable: false },
    { name: 'orbit', label: 'Ход камеры', type: 'float', min: 0, max: 1, default: 1, bindable: false },
    { ...weakHold, default: 6, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(voltBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind: voltBind, flash: ['drop'],
  async warm() {
    await load()
    if (rig) for (const i of [0, 1]) (prepared[i] ??= rig.voltStage(stageGl, false, !!i)).warm()
  },
  create(gl, size) {
    void load()
    const release = users.use(!size), motion = pelagiaMotion(), direct = score(!!size), find = person(), print = fullscreenProgram(film)
    let bloom: ReturnType<typeof createBloom> | undefined, stage: Stage | undefined, blue = false, stats = cam.stats, masks = 0
    return {
      hidden: () => !rig,
      draw(f, v, _src, s) {
        if (!rig || gl.isContextLost()) return
        if (!stage || blue !== !!v.blue) {
          stage?.dispose()
          blue = !!v.blue
          stage = (!size && prepared[+blue]) || rig.voltStage(gl, !!size, blue)
          if (!size) prepared[+blue] = undefined
        }
        const time = f.layerTime ?? f.time, music = frameMusic(f, s), drive = motion(time, f.sync.bpm, music, v)
        const on = !size && +v.camera > .5 && cam.live && cam.video && !cam.error && !!cam.w && !!cam.h, clip = clipStatus()
        if (cam.stats !== stats) masks++ // the camera gives another object with every mask
        stats = cam.stats
        const who = find(time, on ? { stats, aspect: cam.w / cam.h * (cam.xf[0] < 0 ? -1 : 1), cut: clip.generation, frame: masks, media: clip.rawMediaTime } : null)
        const pose = direct(time, f.sync, drive, { kick: +v.kick, snare: +v.snare, hats: +v.hats, build: +v.build, bass: music.bass, pace: +v.rate, force: +v.stroke }, f.manualDrop, f.flashBudget)
        const src = stage.render(f.width, f.height, pose, v, who, on ? { image: cam.tex, mask: cam.mask, bits: cam.bits, id: `${clip.rawId}/${clip.epoch}`, away: !(stats.area > .012) } : null, time, pose.reset ? 0 : f.dt)
        const keep = glState(gl, state)
        try {
          gl.bindVertexArray(null)
          gl.activeTexture(gl.TEXTURE0)
          const uImage = (bloom ??= createBloom(gl, 5)).apply(src, f.width, f.height, .5)
          gl.bindFramebuffer(gl.FRAMEBUFFER, keep.get('DRAW_FRAMEBUFFER_BINDING') as WebGLFramebuffer | null)
          gl.viewport(...(keep.get('VIEWPORT') as [number, number, number, number]))
          // Silver and gate move at the projector's 24 frames a second.
          const uFrame = Math.floor(time * 24) % 4096, shake = (k: number) => Math.sin(uFrame * k) + .6 * Math.sin(uFrame * k * 2.7 + 1)
          print({ uRes: [f.width, f.height], uImage, uFrame, uWeave: [.8 * shake(1.31), 1.1 * shake(.83)], uExpose: 1 + .012 * shake(2.2), uGrain: +v.grain })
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
