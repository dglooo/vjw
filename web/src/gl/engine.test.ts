// plan_camera_overlay_2026-12-16_f S1.2: the stage pass on a recording GL. T-OFF1: render()'s call log with the
// overlay slot null, snapshotted on the untouched engine (coverage M13: at the start of S1.2, before its edit). P-ON1
// (plan-local): the slot set.
import { expect, test, vi } from 'vitest'
import type { Sources } from '../bind'
import type { Shot } from '../director'
import type { FrameInput } from '../frame'
import type { ShaderDef } from '../fx/types'
import { masks, stageMask } from '../scenes/stageMask'
import { render, scenes, setOutput, setStageOverlay, setTransition, temps, type Post, type Target } from './engine'
import type { Live } from './live'

/** The log, a name per object it shows (targets, textures, programs), the target bound now. */
const R = vi.hoisted(() => {
  const names = new Map<unknown, string>()
  const fmt = (x: unknown): string => names.get(x) ?? (Array.isArray(x) ? x.map(fmt).join() : x && typeof x === 'object' ? '?' : String(x))
  const R = { log: [] as string[], names, fmt, bound: 'stage' }
  // #stage's WebGL2: an enum reads as its name, getExtension as none (no timer queries), any other call is logged
  const gl = new Proxy({}, {
    get: (_, k) => typeof k !== 'string' ? undefined : /^[A-Z0-9_]+$/.test(k) ? k : k === 'getExtension' ? () => null
      : (...a: unknown[]) => void R.log.push(`${R.bound}: gl.${k}(${a.map(fmt).join(', ')})`),
  })
  vi.stubGlobal('document', { getElementById: () => ({ width: 0, height: 0, getContext: () => gl }) })
  vi.stubGlobal('location', { search: '' })
  return R
})
vi.mock('twgl.js', () => {
  const call = (fn: string) => (_gl: unknown, ...a: unknown[]) => void R.log.push(`${R.bound}: ${fn}(${a.map(R.fmt).join(', ')})`)
  return {
    createBufferInfoFromArrays: () => {
      const b = {}
      R.names.set(b, 'triangle')
      return b
    },
    createProgramInfo: (_gl: unknown, [, fs]: string[]) => { // named by its uniforms
      const info = { program: {} }
      const n = `prog(${[...fs.matchAll(/uniform \w+ (\w+);/g)].map((m) => m[1]).join()})`
      R.names.set(info, n).set(info.program, n)
      return info
    },
    createFramebufferInfo: (_gl: unknown, _a: unknown, width: number, height: number) => ({ framebuffer: {}, attachments: [{}], width, height }),
    resizeFramebufferInfo: (_gl: unknown, fb: object, _a: unknown, width: number, height: number) => Object.assign(fb, { width, height }),
    createTexture: () => ({}),
    bindFramebufferInfo: (_gl: unknown, fb?: object | null) => {
      R.bound = fb ? R.fmt(fb) : 'stage'
      R.log.push(`bind ${R.bound}`)
    },
    setBuffersAndAttributes: call('setBuffersAndAttributes'),
    setUniforms: (info: object, u: Record<string, unknown>) =>
      void R.log.push(`${R.bound}: setUniforms(${R.fmt(info)}, ${Object.entries(u).map(([k, v]) => `${k}=${R.fmt(v)}`).join(' ')})`),
    drawBufferInfo: call('drawBufferInfo'),
  }
})
vi.mock('../bind', () => ({ sourcesFor: (_id: string, src: Sources) => src }))
vi.mock('../audio/vs3', () => ({ vs3Live: { s: null } }))

const tag = (t: Target, n: string) => R.names.set(t, n).set(t.attachments[0], `${n}.tex`)
temps.forEach((t, i) => tag(t, `temps[${i}]`))
// A stub scene: shot.from draws into target a, shot.to into b (engine.ts: `shots`).
scenes.live = ((id: string) => ({
  render: (_f: FrameInput, _s: Sources, into: Target) => {
    if (!R.names.has(into)) tag(into, id === 'from' ? 'a' : 'b')
    R.log.push(`scene ${id} → ${R.fmt(into)}`)
  },
})) as unknown as (id: string) => Live
const FADE: ShaderDef = {
  id: 'fade', name: 'fade', kind: 'transition', credit: '', inputs: [{ name: 'smooth', type: 'float', default: 0.5 }],
  glsl: 300, vs: '', fs: 'uniform sampler2D from;\nuniform sampler2D to;\nuniform float progress;', passes: [],
}
scenes.catalog = new Map([[FADE.id, FADE]])
setTransition(FADE.id)
setOutput(1366, 768, 0.75) // the shots and temps at 1025 × 576: their aspect is not the stage's

const f = { onsets: [], time: 2.5 } as unknown as FrameInput
const REST: Post = { gain: 1, flash: 0 }
const CASES: Record<string, [Shot, Post]> = {
  rest: [{ from: 'from', to: null, mix: 0 }, REST],
  fade: [{ from: 'from', to: 'to', mix: 0.25 }, REST],
  heat: [{ from: 'from', to: null, mix: 0 }, { gain: 0.5, flash: 0.25 }], // the heat post with gain and flash
}
/** render()'s calls for one case. */
const calls = ([shot, post]: [Shot, Post]) => {
  R.log.length = 0
  render(shot, f, {}, null, post)
  return [...R.log]
}

test('T-OFF1 overlay off = today: render()\'s GL calls with the slot null, at rest, in a fade, under the heat post', () => {
  expect(Object.fromEntries(Object.entries(CASES).map(([k, c]) => [k, calls(c)]))).toMatchSnapshot()
})

test('P-ON1 a slot set: no copy; it writes the stage from shot a, or from the fade drawn into temps[0] at shot size; the heat post after it', () => {
  const rest = calls(CASES.rest)
  const post = calls(CASES.heat).slice(rest.length) // the heat post's calls (T-OFF1: rest, then these)
  setStageOverlay((uRes, scene) => void R.log.push(`stage: slot(${R.fmt(uRes)}, ${R.fmt(scene)})`))
  try {
    const on = ['scene from → a', 'bind stage', 'stage: slot(1366,768, a.tex)']
    expect(calls(CASES.rest)).toEqual(on)
    const fade = 'prog(from,to,progress)'
    expect(calls(CASES.fade)).toEqual([
      'scene from → a', 'scene to → b', 'bind temps[0]',
      `temps[0]: gl.useProgram(${fade})`, `temps[0]: setBuffersAndAttributes(${fade}, triangle)`,
      `temps[0]: setUniforms(${fade}, smooth=0.5 from=a.tex to=b.tex progress=0.25 ratio=${1025 / 576} uRes=1025,576)`,
      'temps[0]: drawBufferInfo(triangle)', 'bind stage', 'stage: slot(1366,768, temps[0].tex)',
    ])
    expect(calls(CASES.heat)).toEqual([...on, ...post])
  } finally {
    setStageOverlay(null)
  }
  expect(calls(CASES.rest)).toEqual(rest) // null again: today's pass
})

test('one stage chevron survives a fade at output size, Auto respects the flash budget and Off restores the base pass', () => {
  const fade = calls(CASES.fade)
  const onsets = [0, .2, .4]
  try {
    stageMask.mode = 'Chevron On'
    stageMask.step(.05, 120, 1, .5, onsets)
    const on = calls(CASES.fade)
    expect(on.slice(0, fade.length)).toEqual(fade)
    expect(on.filter(line => line.includes('uOpacity='))).toEqual([
      'stage: setUniforms(prog(uRes,uOpacity,uPattern,uGrid,uStageFx,uBlack), uRes=1366,768 uOpacity=1 uPattern=0,0 uGrid=false uStageFx=0,0 uBlack=0)',
    ])
    expect(on.at(-1)).toBe('stage: gl.disable(BLEND)')
    stageMask.mode = 'Chevron Auto'
    stageMask.step(.05, 120, 1, .6, onsets)
    expect(calls(CASES.fade)).toEqual(on)
    stageMask.step(.05, 120, 0, .7, onsets)
    for (let i = 0; i <= 140; i++) stageMask.step(.05, 120, 1, 2 + i * .05, onsets)
    expect(onsets).toEqual([2])
    expect(calls(CASES.fade)).toEqual(fade)
    stageMask.mode = 'Off'
    stageMask.step(.05, 120, 1, 10, onsets)
    expect(calls(CASES.fade)).toEqual(fade)
  } finally {
    stageMask.mode = 'Scene'
    stageMask.step(0, 0, 0, 0, [])
  }
})

test('SB-T4 fixed masks stay in place over a fade and spend one onset per reveal and clear in Off or Scene', () => {
  const fade = calls(CASES.fade)

  try {
    for (const [mode, pattern, clear] of [['Vertical', '0.218,0.4', 'Off'], ['Grid', '0.1,0.055', 'Off'], ['Fine slits', '0.048,0.65', 'Scene'], ['Fine chevrons', '0,1', 'Scene']] as const) {
      const onsets: number[] = []
      stageMask.mode = mode
      stageMask.step(.05, 120, 1, 1, onsets)
      const masked = calls(CASES.fade)
      expect(masked.slice(0, fade.length)).toEqual(fade)
      expect(masked.filter(line => line.includes('uPattern='))).toEqual([
        `stage: setUniforms(prog(uRes,uOpacity,uPattern,uGrid,uStageFx,uBlack), uRes=1366,768 uOpacity=1 uPattern=${pattern} uGrid=${mode === 'Grid'} uStageFx=0,0 uBlack=0)`,
      ])
      expect(onsets).toEqual([])
      stageMask.mode = clear
      stageMask.step(.05, 120, 0, 2, onsets)
      expect(calls(CASES.fade)).toEqual(fade)
      expect(onsets).toEqual([2])
    }
  } finally {
    stageMask.mode = 'Scene'
    stageMask.step(0, 0, 0, 0, [])
  }
})

test('T7,T8 FX alone uses one stage draw, a common ramp through interruptions, then no draw', () => {
  const base = calls(CASES.rest)
  const weights = stageMask.weights
  try {
    for (let i = 0; i < 10; i++) stageMask.step(1, 120, 0, i, [], { stageFx: 'scanlines' })
    expect(weights[0]).toBeCloseTo(.5)
    expect(weights[1]).toBe(0)
    const fx = calls(CASES.rest).slice(base.length)
    expect(fx.filter(x => x.includes('drawBufferInfo'))).toHaveLength(1)
    expect(fx.find(x => x.includes('uStageFx='))).toContain('uRes=1366,768 uOpacity=0')
    stageMask.step(.04, 120, 0, 11, [], { stageFx: 'vignette', mask: 'Vertical' })
    expect(weights[0]).toBeCloseTo(.48)
    expect(weights[1]).toBeCloseTo(.04)
    expect(calls(CASES.rest).filter(x => x.includes('uStageFx='))).toHaveLength(1)
    stageMask.step(.03, 120, 0, 12, [])
    expect(weights[0]).toBeCloseTo(.45)
    expect(weights[1]).toBeCloseTo(.0375)
    for (let i = 0; i < 22; i++) stageMask.step(.05, 120, 0, 13 + i, [])
    expect(weights).toEqual([0, 0])
    expect(calls(CASES.rest)).toEqual(base)
  } finally {
    for (let i = 0; i < 22; i++) stageMask.step(.05, 120, 0, 40 + i, [])
  }
})

test('SB-T6 the final program forwards exactly one scoped look per branch through a fade and interruption', () => {
  const original = scenes.live
  const draws: unknown[] = []
  scenes.live = id => ({ render: (...args: Parameters<Live['render']>) => draws.push([id, args[3]]) }) as unknown as Live
  const a = { ordinal: 0 } as NonNullable<Parameters<Live['render']>[3]>
  const b = { ordinal: 2 } as typeof a
  try {
    render(CASES.rest[0], f, {}, null, REST, a)
    render(CASES.fade[0], f, {}, null, REST, b, a)
    render({ from: 'to', to: 'other', mix: .15 }, f, {}, null, REST, undefined, b)
    render({ from: 'other', to: null, mix: 0 }, f, {}, null, REST)
    expect(draws).toEqual([['from', a], ['from', a], ['to', b], ['to', b], ['other', undefined], ['other', undefined]])
  } finally {
    scenes.live = original
  }
})

test('F2 stage FX sample the complete picture, use separate fade and camera targets and vanish at rest', () => {
  const fx = { glitch: .75, invert: .5 }
  const idle = { ...REST, fx: { glitch: 0, invert: 0 } }
  const draws = (shot: Shot) => calls([shot, { ...REST, fx }]).filter(s => /slot|setUniforms/.test(s))
  for (const [shot] of [CASES.rest, CASES.fade]) expect(calls([shot, idle])).toEqual(calls([shot, REST]))
  expect(draws(CASES.rest[0])).toEqual([expect.stringContaining('uSrc=a.tex')])
  expect(draws(CASES.fade[0])).toEqual([
    expect.stringContaining('temps[0]: setUniforms'),
    expect.stringContaining('uSrc=temps[0].tex'),
  ])
  setStageOverlay((res, scene) => void R.log.push(`${R.bound}: slot(${R.fmt(res)}, ${R.fmt(scene)})`))
  try {
    const stage = expect.stringContaining('uSrc=temps[1].tex uRes=1366,768 uTime=2.5 uGlitch=0.75 uInvert=0.5')
    expect(draws(CASES.rest[0])).toEqual(['temps[1]: slot(1025,576, a.tex)', stage])
    expect(draws(CASES.fade[0])).toEqual([
      expect.stringContaining('temps[0]: setUniforms'),
      'temps[1]: slot(1025,576, temps[0].tex)', stage,
    ])
    expect(calls([CASES.fade[0], idle])).toEqual(calls(CASES.fade))
  } finally {
    setStageOverlay(null)
  }
})

test('GM3 P-ON1 one final blend blacks out Off after mix, overlay, gain and flash, then rests', () => {
  setStageOverlay(() => void R.log.push('camera'))
  try {
    const base = calls(CASES.fade)
    masks.select('grid')
    stageMask.step(.05, 120, 0, 0, [])
    masks.seconds = .2
    masks.select()
    stageMask.step(.2, 120, 0, .2, [])
    const frame = calls([CASES.fade[0], CASES.heat[1]])
    expect(frame.slice(0, base.length)).toEqual(base)
    expect(frame.slice(base.length).filter(line => line.includes('setUniforms'))).toEqual([
      expect.stringContaining('uColor=-0.5,-0.5,-0.5,0'),
      expect.stringContaining('uColor=0.25,0.25,0.25,0.25'),
      expect.stringMatching(/stage: .*uOpacity=0 .*uBlack=1/),
    ])
    stageMask.step(.2, 120, 0, .4, [])
    expect(calls(CASES.fade)).toEqual(base)
  } finally {
    setStageOverlay(null)
    masks.seconds = 0
    masks.release()
    stageMask.step(0, 0, 0, 0, [])
  }
})
