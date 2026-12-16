// VeeJay Wizard, 2026
// The AI's read-only calls (design_gpu_engine_2026-12-04 §5.3, §5.4, L782 rule 7; plan_gpu_engine step 10.2), pure:
// `contract`, the machine-readable half of the engine contract (the guide is the prose half), built at run time from
// what checkScene knows, so it cannot drift from what the checks accept; and `scene.check`, checkScene and then every
// shader's passes compiled by the page (Shader.tsx gives gl/live.ts checkToy).
import { BAND_COUNT } from './audio/energy'
import { sourceGroups } from './bind'
import { checkScene, POST_FLASH_MAX } from './check'
import { BLENDS, CODE_MAX, LAYERS_MAX, parseScene, type NodeDoc, type SceneDoc } from './doc'
import { toyErrors } from './fx/glsl'
import { BUFFER_BYTES_MAX, POINTS_MAX, splitToy, type Issue } from './fx/toy'
import { lib } from './fx/toydef'
import type { Caps } from './gl/caps'
import type { Profile } from './quality'
import { CALL_MAX } from './shaderfile'

/** What checkScene knows of the app (library.ts appKnown): the defs by id, the binding sources, the draw size. */
type Known = Parameters<typeof checkScene>[1]

/** A camera points value's rest (tracking P6): points.ts fill() holds it through a loss and after the switch goes off
 *  (stop() keeps the last points), gain() idles it with the analyser off. */
const pts = (idle: string) => `; holds when lost and while the points switch is off; ${idle} before any tracking and while the analyser is off`
/** What each binding source follows, its range and where it rests (plan 10.8: bare names left the G10 AI probing them),
 *  beside bind.ts SOURCE_IDS (contract.test.ts fails on a source without one). The 32 bands and the donor's 31 are
 *  written by `about`. */
const ABOUT: Record<string, string> = {
  bass: '20–320 Hz, smoothed, ÷ its 4 s average, / 2: .5 = average (rests ≈ .4–.5 under music), 1 on loud kicks; 0 in silence',
  mid: '320–2800 Hz, as bass: .5 = its average',
  treb: '2.8–11 kHz, as bass: .5 = its average',
  onset: 'any transient: up on each hit, decays 1/e in 0.12 s; 0 between hits',
  kick: 'the kick (40–150 Hz): 1 on each kick, decays 1/e in 0.12 s; 0 between kicks',
  snare: 'the snare (1–5 kHz): 1 on each snare, decays 1/e in 0.12 s; 0 between',
  hats: 'the hi-hats (7–16 kHz): 1 on each hat, decays 1/e in 0.06 s; 0 between',
  kickAccent: "the kick's loudness: .7 at the kicks' mean, 1 from 3 dB louder; decays as kick; 0 before the first kick",
  sub: 'sub bass 30–60 Hz, its rise above its 4 s average: 0 on a steady bass (most of a drop), 1 at twice the average',
  reese: 'bass 60–250 Hz, as sub: its rise above the 4 s average, 0 on a steady bass',
  wobble: '150–1500 Hz, as sub: its rise above the 4 s average (a wobble bass lifts it)',
  wobbleDepth: "how far the wobble band swings around its average, smoothed 1 s: 0 steady, high under a wobble bass",
  reeseLevel: 'the 60–250 Hz level itself, kicks gated out, linear: ≈ .15–.30 under a mastered DnB drop',
  subBody: "the sub band against the track's 60 s mean: .5 = the mean, a drop's body above, a breakdown below; slow",
  reeseBody: 'the 60–250 Hz band, as subBody: .5 = the mean; slow',
  beat: 'beats so far on the grid (1, 2, 3 …), a count: bare it reads 1; add `shape` (saw: 1 on each beat, falling) for a per-beat cycle, × confidence',
  bar: 'bars so far (4 beats each), a count as beat: add `shape` for one cycle per bar',
  lfo: 'seconds so far, a count: with `shape` and `rate` a free LFO of `rate` cycles a second',
  confidence: 'how sure the beat grid is, 0..1 (locked from ≈ .3); a shaped beat or bar is × it',
  build: "a breakdown's tension 0..1: rises through a bass-less build, 0 in the groove",
  drop: "a drop's confidence: up when the bass returns after a breakdown, decays 1/e in 1 s; 0 otherwise",
  energy: "the section's level, smoothed 3 s, against the track's 60 s mean: .5 = the mean, a drop above, a breakdown below; flat within a section",
  tonal: 'how tonal 300–3000 Hz is, 0..1, smoothed 0.33 s: high with pads, vocals, leads; low in drum-only parts',
  pitch: 'the loudest pitch class / 12 (C 0 … B 11/12), a step that changes at most once a second: a key colour on part of the picture',
  voice: 'vocal activity 0..1, ≈ .25 = on; synth leads open it too',
  presence: 'how much of the camera frame a person fills, 0..1; 0 with no camera',
  hands: 'the camera points: 1 while one or two hands are seen, up / down in 0.2 s; 0 while the points switch or the analyser is off',
  handLX: `the left hand's palm centre on the stage as shown, x: 0 left … 1 right${pts('.5')}`,
  handLY: `the left hand's palm centre, y: 0 bottom … 1 top${pts('.5')}`,
  handRX: `the right hand's, as handLX${pts('.5')}`,
  handRY: `the right hand's, as handLY${pts('.5')}`,
  pinchL: `the left hand's pinch: 1 = thumb tip on index tip, an open hand ≤ .4; a ratio to the hand's size, so the distance to the camera cancels${pts('0')}`,
  pinchR: `the right hand's, as pinchL${pts('0')}`,
  gripL: `the left hand's grip: 0 open … 1 fist${pts('0')}`,
  gripR: `the right hand's, as gripL${pts('0')}`,
  spread: `the two palm centres' distance ÷ the frame diagonal; moves while both hands are seen${pts('0')}`,
  face: 'the camera points: 1 while a face is seen, up / down in 0.2 s; 0 while the points switch or the analyser is off',
  headX: `the face's centre on the stage as shown, x: 0 left … 1 right${pts('.5')}`,
  headY: `the face's centre, y: 0 bottom … 1 top${pts('.5')}`,
  headSize: `the face's height ÷ the frame height (lean in = larger)${pts('0')}`,
  mouthOpen: `the mouth (jawOpen): 0 closed … 1 wide open${pts('0')}`,
  syn_Intensity: 'the music\'s push: 6 s of .8 bass + .2 highs against their 60 s spread; .5 = usual',
  syn_FadeInOut: '1 while sound plays, 0 in silence (rises in 1.5 s, falls in 2.5 s)',
  syn_BassExpoCurve: 'charges toward 1 over 4 s of strong bass, drains in 1 s (an exponential curve)',
  syn_PrimeBang: '1 when a drop fires, decays 1/e in 0.3 s',
  syn_InputLevel: "the input's held peak: −60..0 dBFS → 0..1",
  syn_OnBeat: '1 on each beat, decays 1/e in 0.1 s',
  syn_ToggleOnBeat: 'flips between 0 and 1 on each beat (eased ≤ 0.2 s)',
  syn_RandomOnBeat: 'a new random 0..1 on each beat (eased ≤ 0.2 s)',
}
const DONOR_BAND: Record<string, string> = { '': '30 Hz–16 kHz', Bass: '30–150 Hz', Mid: '250–2000 Hz', MidHigh: '2–6 kHz', High: '6–16 kHz' }
const DONOR_KIND: Record<string, string> = { Level: 'level against its 10 s mean (.5)', Hits: 'hits: up to 1 on a sudden rise, decays within 0.12 s; 0 between', Presence: 'level against its 60 s mean (.5), smoothed 2 s' }
const hz = (f: number) => (f < 1000 ? `${Math.round(f)} Hz` : `${(f / 1000).toFixed(1)} kHz`)
/** Source `id`'s line: ABOUT's, a band's or a donor source's; any other id is a custom band (library.ts appKnown). */
export function about(id: string) {
  const band = /^band(\d+)$/.exec(id), syn = /^syn_(Bass|MidHigh|Mid|High|)(Level|Hits|Presence)$/.exec(id), cyc = /^syn_BPM(Sin|Tri)(\d?)$/.exec(id)
  const edge = (i: number) => hz(30 * (16000 / 30) ** (i / BAND_COUNT))
  if (band) return `${edge(+band[1])}–${edge(+band[1] + 1)} (band ${band[1]} of ${BAND_COUNT}): its dB level, 0..1 for −75…−15 dB, no average, jitters`
  if (syn) return `${DONOR_BAND[syn[1]]} ${DONOR_KIND[syn[2]]}`
  if (cyc) return `a ${cyc[1] === 'Sin' ? 'sine' : 'triangle'} 0..1 over ${cyc[2] || 1} beat${cyc[2] ? 's' : ''} of the grid`
  return ABOUT[id] ?? 'a custom band (the Sources tab): its level × its gain, 0..1'
}
const GROUP = new Map(sourceGroups().flatMap((g) => g.ids.map((id) => [id, g.label] as const)))

/** The engine's contract (design §5.3): `v` the scene document's version; `limits` (`drawSize`: where a buffer without
 *  its own size counts toward `bufferBytes`; `postFlashBinds`: the ⚡ inputs a post scene binds at most; `profile`: this
 *  machine's hardware profile, a read-out and not a validity limit); the binding `sources`, each `{ name, group, about }`
 *  (the binding picker's group, about()); the layer `blends`; every node ref but `toy/…` (a toy node holds its own
 *  code), each with its inputs as the def declares them (type, label, min / max or values / labels, default,
 *  `bindable: false`), a ⚡ one marked `flash: true`; the `#include` library; this GPU's `caps` (gl/caps.ts). */
export function contract(known: Known, caps: Caps, profile: Profile) {
  return {
    v: 1,
    limits: { codeChars: CODE_MAX, layers: LAYERS_MAX, bufferBytes: BUFFER_BYTES_MAX, points: POINTS_MAX, callBytes: CALL_MAX, drawSize: known.size, postFlashBinds: POST_FLASH_MAX, profile },
    sources: known.sources.map((name) => ({ name, group: GROUP.get(name) ?? 'custom', about: about(name) })),
    blends: BLENDS,
    refs: [...known.refs].map(([id, d]) => ({ id, name: d.name, kind: d.kind, inputs: d.inputs.map((i) => (d.flash?.includes(i.name) ? { ...i, flash: true } : i)) })),
    lib: [...lib.keys()],
    caps,
  }
}

/** A toy node's compile on the page, null once it would play, else its log (gl/live.ts checkToy). */
type Compile = (n: NodeDoc, gen: boolean) => Promise<string | null>

/** scene.check (design §5.4): checkScene (steps 1-5), then step 6: once the shape parses, every toy node whose code
 *  checkScene passed compiles, one `compile` each, all at once. A failure's log reads as the shader editor reads it
 *  (glsl.ts toyErrors): each error at the node's `….code`, with its `pass` (a one-pass code's: that pass) and its line
 *  of the code as written (0: none). Reads `x` only (parseScene makes fresh copies): no draft, no `rev` changes. */
export async function sceneCheck(x: unknown, known: Known, compile: Compile): Promise<{ errors: Issue[]; warnings: Issue[] }> {
  const { errors, warnings } = checkScene(x, known)
  let doc: SceneDoc
  try {
    doc = parseScene(x)
  } catch {
    return { errors, warnings } // step 1's error: nothing to compile
  }
  const toys = doc.layers
    .flatMap((l, i) => [{ n: l.gen, at: `layers[${i}].gen.code`, gen: true }, ...l.fx.map((n, k) => ({ n, at: `layers[${i}].fx[${k}].code`, gen: false }))])
    .filter((t) => t.n.ref.startsWith('toy/') && t.n.code && !errors.some((e) => e.at === t.at))
  const logs = await Promise.all(toys.map((t) => compile(t.n, t.gen)))
  toys.forEach(({ n, at }, j) => {
    const log = logs[j]
    if (log === null) return
    const code = n.code!, { passes } = splitToy(code, lib)
    errors.push(...toyErrors(log, code.split('\n').length).map((e) => ({ at, pass: e.pass ?? (passes.length === 1 ? passes[0].name : undefined), line: e.line, msg: e.msg })))
  })
  return { errors, warnings }
}
