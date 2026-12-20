// SLIT VISION · VeeJay Wizard. One continuous print under the full-height stage mask.
import { createTexture } from 'twgl.js'
import { cam, camPts, pts } from '../camera/camera'
import * as users from '../camera/users'
import { fullscreenProgram } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { store } from '../store'
import { faceCutsBind } from './faceCutsMotion'
import plateURL from './slitGaze.png'
import manURL from './slitGazeMan.png'
import gazeFS from './slitGaze.frag?raw'
import { cleanPlateMix, slitGazeMotion, slitPhaserMotion, stepGaze, timedPhaser } from './slitGazeMotion'
import fs from './slitVision.frag?raw'
import stageChevron from './stageChevron.glsl?raw'
import { motion as fx } from './liveMotion'
import { smooth } from './flight'
import { masks, slitPatterns, type MaskFrame, type Shape } from './stageMask'
import { eyeCrop, slitVisionMotion } from './slitVisionMotion'

// Start the decode in the engine's warm-up create(). Textures remain per instance.
let woman: HTMLImageElement | undefined
export function portraitStatus() {
  return !woman?.complete ? 'loading' : woman.naturalWidth ? 'ready' : 'failed'
}

function loadPlate(url: string) {
  const image = new Image()
  image.src = url
  return image
}

export const slitVision: NativeDef = {
  id: 'native/slit-vision', name: 'SLIT VISION', kind: 'generator', credit: 'VeeJay Wizard',
  tags: ['DJ', 'camera', 'eyes', 'contours'],
  inputs: [
    { name: 'ink', label: 'colour', type: 'color', default: [.01, 1, .49, 1] },
    { name: 'zoom', label: 'eye zoom', type: 'float', min: .55, max: 1.8, default: 1 },
    { name: 'contour', type: 'float', min: 0, max: 1, default: .84 },
    { name: 'slits', label: 'slit width', type: 'float', min: 0, max: 1.55, default: 1 },
    { name: 'passage', label: 'circuit journey', type: 'float', min: 0, max: 1, default: 0, bindable: false },
    { name: 'gaze', label: 'generated gaze', type: 'bool', default: false, bindable: false, fade: true },
    { name: 'gazeMode', label: 'gaze score', type: 'long', values: [0, 1, 2], labels: ['Duo', 'Original', 'Phaser'], default: 0, bindable: false, fade: true },
    { name: 'eyeX', label: 'eye center X', type: 'float', group: 'manual framing', min: 0, max: 1, default: .5 },
    { name: 'eyeY', label: 'eye line Y', type: 'float', group: 'manual framing', min: 0, max: 1, default: .445 },
    { name: 'span', label: 'eye spacing', type: 'float', group: 'manual framing', min: .06, max: .45, default: .2 },
    ...Object.keys(faceCutsBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  flash: ['cut', 'reply'], bind: faceCutsBind,
  create(gl, size) {
    const out = fullscreenProgram(fs.replace('// STAGE_CHEVRON', stageChevron))
    const portrait = fullscreenProgram(gazeFS.replace('// STAGE_CHEVRON', stageChevron))
    const motion = slitVisionMotion(), glance = slitGazeMotion(), phaser = slitPhaserMotion()
    let release: (() => void) | undefined
    const female = woman ??= loadPlate(plateURL)
    let male: HTMLImageElement | undefined
    const plates: (WebGLTexture | null)[] = []
    return {
      dispose() {
        release?.()
        plates.forEach(plate => gl.deleteTexture(plate))
      },
      draw(f, v, _src, s, blend) {
        const generated = v.gaze ?? true // II has no camera switch
        const passage = !generated && blend === 'normal' ? Math.min(1, Math.max(0, +v.passage)) : 0
        if (!size && !passage) fx.drawing = undefined // Eyes and Gaze fully cover the circuit layer
        const duration = size ? 1 : masks.duration
        // One frame authorizes both the bound score and the raw Phaser path.
        const drop = f.dropTarget === null ? 0 : +v.drop
        const raw = f.dropTarget === null ? 0 : s?.drop ?? 0
        const m = motion(f.dt, f.sync.bpm, +v.cut, +v.reply, +v.build, drop, +v.bass, f.time, passage, f.maskDt, duration)
        const slits = +v.slits
        const treatment = size || v.gaze !== undefined ? undefined : f.portrait
        const still = treatment === 'photo'
        const clean = still || (!treatment && v.gazeMode === 3)
        const enabled = !treatment && !!generated && (v.gazeMode === 2 || clean)
        const legacy = phaser(f.audioNow, f.sync.bpm, treatment ? s?.drop ?? 0 : raw, enabled, duration, f.fxRate)
        const phrase = treatment === 'phrase' ? f : undefined
        const phase = phrase ? timedPhaser(phrase.portraitBars ?? 0, f.sync.bpm) : legacy
        const photo = still ? 1 : clean && phase ? cleanPlateMix(phase.beat) : -1
        if (generated) {
          release?.()
          release = undefined
          // Only draw can upload. A late decode after disposal owns no GL resource.
          if (!clean && !treatment) male ??= loadPlate(manURL)
          if (!plates.length || (!clean && plates.length < 2)) {
            const images = male ? [female, male] : [female]
            for (let i = plates.length; i < images.length && images[i].complete; i++) {
              const src = images[i]
              plates.push(src.naturalWidth
                ? createTexture(gl, { src, flipY: 0, wrap: gl.CLAMP_TO_EDGE, min: gl.LINEAR_MIPMAP_LINEAR })
                : null)
            }
          }
          const normal = glance(f.dt, f.sync.bpm, drop, f.maskDt, duration)
          const gaze = phase ?? normal
          // A tile or an edited binding alone cannot advance the stage portrait.
          if (!size && !treatment && !v.gazeMode && gaze.trigger && raw > .25) stepGaze('drop')
          const face = size || treatment || v.gazeMode ? 0 : store.getSnapshot().gazeFace
          const plate = treatment || v.gazeMode ? plates[0] : plates[face] ?? plates[0] ?? plates[1]
          if (plate) {
            const gap = clean ? 0 : slits * (1 - (phase?.shutter ?? gaze.open)) * (1 + .08 * m.build)
            const frame: MaskFrame = { kind: 'gaze', shape: gaze.mask as Shape, gap, opacity: smooth(gap / .08) }
            const mask = size || clean ? frame : masks.draw(frame)
            portrait({
              uPlate: plate, uMan: plate === plates[1], uRes: [f.width, f.height], uInk: v.ink,
              uTime: m.time, uLook: phrase?.portraitLook ?? gaze.look, uMacro: gaze.macro, uZoom: still ? 1 : +v.zoom + (phase ? 0 : m.breath),
              uPhase: phase ? [phrase?.portraitPitch ?? phase.pitch, phase.dart, phase.wave] : [0, 0, 0],
              uPhaserDepth: phrase?.phaserDepth ?? 1,
              uPhoto: photo, uPrint: clean ? 1 : gaze.print, uContour: +v.contour, uGap: mask.gap, uStrength: mask.opacity, uPattern: slitPatterns[mask.shape], uBass: +v.bass,
            })
            return
          }
          if (clean || treatment) {
            gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1])
            return
          }
          // While loading or if the asset fails, show the circuit fallback, never a live frame.
        } else if (!size) release ??= users.usePoints(users.FACE)
        const live = !generated && !size && cam.live && cam.video && cam.h > 0 && cam.w > 0
        const mirror = cam.xf[0] < 0
        const dx = live ? (mirror ? -1 : 1) * cam.h / cam.w : 1
        const lock = live && (users.need() & users.FACE) ? pts.face : undefined
        const follow = lock ? !camPts.error && Number.isFinite(lock.last) ? lock.on : 0 : Number(live)
        let x = mirror ? 1 - +v.eyeX : +v.eyeX, y = +v.eyeY, span = +v.span
        if (lock && follow) {
          const a = 468 * 3, b = 473 * 3
          const p = lock.pts, weight = .5 + .5 * m.macro * (mirror ? -1 : 1)
          x = p[a] + weight * (p[b] - p[a])
          y = p[a + 1] + weight * (p[b + 1] - p[a + 1])
          span = Math.max(.05, Math.hypot((p[b] - p[a]) / dx, p[b + 1] - p[a + 1]))
        } else x += .5 * dx * span * m.macro
        const stage = f.width / f.height
        const crop = eyeCrop(x, y, span, stage, dx * stage, cam.h, +v.zoom + m.breath, m.macro)
        const frame: MaskFrame = {
          kind: 'vision', shape: 'chevron', gap: slits * (1 + .055 * m.build - .72 * m.shutter),
          opacity: smooth(slits / .045), slits,
        }
        const mask = size ? frame : masks.draw(frame)
        out({
          uCam: cam.tex, uRef: cam.ref, uRes: [f.width, f.height], uCrop: crop,
          uInk: v.ink, uSlits: mask.slits ?? 0, uGap: mask.gap, uStrength: mask.opacity, uContour: +v.contour,
          uTime: m.time, uSweep: m.sweep,
          uPrint: m.print, uWire: m.wire, uTracks: m.tracks, uFollow: follow,
          uPassage: passage, uReveal: m.reveal,
        })
      },
    }
  },
}

// Distinct ref for the portrait-only preset bank. The same programs and plate run both scenes.
export const slitVisionII: NativeDef = {
  ...slitVision, id: 'native/slit-vision-ii', name: 'SLIT VISION II', tags: ['eyes', 'contours', 'portrait'],
  inputs: slitVision.inputs
    .filter(i => i.group !== 'manual framing' && i.name !== 'passage' && i.name !== 'gaze')
    .map(i => i.name === 'gazeMode' ? { ...i, values: [3, 1, 2], labels: ['Clean Drop', 'Original', 'Phaser'], default: 3 } : i),
}
