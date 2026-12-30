// ДВОЙНАЯ СПЛОШНАЯ · the highway and the walker.
import { fullscreenProgram, gl as stageGl } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { firstLightBind } from './flight'
import { frameMusic, weakHold } from './musicTail'
import { tensionBind } from './tensionMotion'
import { score } from '../three/doubleline/score'
import film from '../three/doubleline/film.frag?raw'

const bind = { ...tensionBind, build: firstLightBind.fold }
type Stage = ReturnType<typeof import('../three/doubleline/stage')['doublelineStage']>
let rig: ((gl: WebGL2RenderingContext, tile: boolean) => Stage) | undefined, loading: Promise<void> | undefined, prepared: Stage | undefined
const load = () => loading ??= Promise.all([import('../three/doubleline/stage'), import('../three/twice/scans').then(m => m.scans())]).then(([m, scan]) => {
  rig = (gl, tile) => m.doublelineStage(gl, tile, scan)
}, (e: unknown) => {
  console.error('native/doubleline: load failed', e)
  loading = undefined
})

export const doubleline: NativeDef = {
  id: 'native/doubleline', name: 'ДВОЙНАЯ СПЛОШНАЯ', kind: 'generator', category: 'geometry',
  credit: 'VeeJay Wizard · Three.js r187 (MIT) · Dan Ulrich hand scan (CC0) · ICT FaceKit head (MIT)',
  tags: ['двойная сплошная', 'дорога', 'дождь', 'кино', 'doubleline', 'asphalt', 'rain', 'dnb', '3D'],
  inputs: [
    { name: 'bars', label: 'Тактов на план', type: 'long', values: Array.from({ length: 16 }, (_, i) => i + 1), default: 2, bindable: false },
    { name: 'rate', label: 'Скорость', type: 'float', min: .35, max: 2, default: 1 },
    { name: 'grain', label: 'Зерно плёнки', type: 'float', min: 0, max: 2, default: 1, bindable: false },
    { ...weakHold, label: 'Слабых долей до возврата', bindable: false },
    ...Object.keys(bind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  bind, flash: ['drop'],
  async warm() {
    await load()
    if (rig && !prepared) {
      prepared = rig(stageGl, false)
      prepared.warm()
    }
  },
  create(gl, size) {
    void load()
    const direct = score(), print = fullscreenProgram(film)
    let stage: Stage | undefined
    return {
      hidden: () => !rig,
      draw(f, v, _src, s) {
        if (!rig || gl.isContextLost()) return
        if (!stage) {
          stage = (!size && prepared) || rig(gl, !!size)
          if (!size) prepared = undefined
        }
        const time = f.layerTime ?? f.time, pose = direct(time, f.sync, frameMusic(f, s), v)
        const src = stage.render(f.width, f.height, pose)
        print({ uRes: [f.width, f.height], uSrc: src, uFrame: Math.floor(time * 24) % 4096, uGrain: +v.grain, uLens: stage.lens })
      },
      dispose() { stage?.dispose() },
    }
  },
}
