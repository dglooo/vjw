// The shader editor (user 2026-11-19, after the friends' vs3 `renderer/web/shader-editor.js`; key G or the bar button):
// a code panel docked left, the live picture beside it. Typing compiles once the keys rest; a good shader plays at
// once, a bad one lists its errors by line and the last good one keeps playing. Cmd/Ctrl+Enter runs now, Esc closes,
// and keys typed here never reach the app's shortcuts. It edits the scene on stage when its bottom layer plays a
// Shadertoy (`toy/…`, so G on a saved one opens its code again), else a new draft (edit.newShader). Star, Save and
// Save as… are the editor's (L): a saved shader is a user scene as any other. Export downloads the code as a .glsl file
// (shaderfile.ts: a header, then the code); Import, or a .glsl dropped on the panel, loads one back (user 2026-11-20).
// In dev the open editor also answers the AI channel (vite.config.ts aiChannel, docs/ai-shader-guide.md), and Import
// lists the AI's exports (web/user-shaders/). In a build its Remote AI row (user 2026-11-21) does the same through the
// server's relay (deploy/ai-relay.mjs): off until the user pastes the relay's token once, then on whenever G opens. Its
// room code, made on this browser's first Connect and kept (user 2026-11-21), routes the AI's calls to this editor:
// friends live-code side by side, one token for all. The user only reads it off; typing another is optional.
// Tabs over the code's sections (sections.ts, plan_gpu_engine 7.1): the field shows one pass, or after an opening or a
// load the whole code (a load stays undoable); a lit tab is in the field. A click on an error shows its tab and line.
// A pass alone in the field shows its four channel pickers (7.2: sections.ts setChannel writes its `// @channelN`
// lines); the examples menu's New group starts a shader from a mode. The layer picker (7.4) chooses which layer's
// shader G edits (the bottom one that plays a shader at first); a stats line under the code shows what the scene costs.
// A buffer tab's eye (7.3) shows that buffer on the stage in place of the layer's picture, through the same limiter.
// The AI's writing calls (plan_gpu_engine 10.3, aisave.ts): scene.put replaces the whole draft in one undo step,
// scene.open cuts to a listed scene (G follows it), scene.save stores the AI's own copy, never a scene saved by hand, and
// the editor moves to that copy. Its versions (10.4, aidb.ts ring): version.save, version.list, version.restore (a put).
// 10.5: stats (the stats line's numbers), still (the stage, one layer alone or one buffer, drawn off the stage), and a
// push onto a given layer.
import { Fragment, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import { aidb, ring } from '../aidb'
import { aiSave, HAND, handEdits, playWarnings, REWORK, saveTarget, scenePut, versionSave, type Saves } from '../aisave'
import { aiPaused, director, governor, hasParkedWorld, recoverWorld, setShader } from '../app'
import { camOverlayDrawn, whenOverlayOff } from '../camera/overlay'
import { contract, sceneCheck } from '../contract'
import { World } from './World'
import { LAYERS_MAX, type SceneDoc, type SceneId } from '../doc'
import * as edit from '../edit'
import { toyDef } from '../fx/catalog'
import { toyErrors } from '../fx/glsl'
import { LAYER_NAME, splitToy, type Issue } from '../fx/toy'
import { caps } from '../gl/caps'
import { engineFrame, fitStage, gpuMs, stage } from '../gl/engine'
import { checkToy, live, panel, type Live } from '../gl/live'
import { appKnown, download, isBuiltin, library } from '../library'
import { aiSettings, answerAsk, hasWorld, heldNote, losses, newRoom, readShader, renderStats, roomCode, safeName, toyWarnings, WORLD_REFUSAL, writeShader } from '../shaderfile'
import { store } from '../store'
import { SceneHead, type Say } from '../ui/Panel'
import { edits } from '../undo'
import './editor.css'
import { addSection, replaceSection, sections, setChannel } from './sections'
import { tiles } from './tiles'

const files = import.meta.glob('./shaders/*.glsl', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
/** The examples menu's New group (plan 7.2, design L923): the code a new shader starts from, by mode. "Composite scene"
 *  is the layer stack (E), no code. */
const MODES = new Map([
  ['Classic fragment', files['./shaders/new.glsl']],
  ['Multipass', files['./shaders/template-multipass.glsl']],
  ['GPU particle scene', files['./shaders/template-points.glsl']],
])
/** Then its examples by name (the file stem, spaced): ours and the friends' MIT / CC0 picks, each naming its source and
 *  credit in its first lines. */
const EXAMPLES = new Map(
  Object.entries(files)
    .filter(([, src]) => ![...MODES.values()].includes(src))
    .map(([path, src]) => [path.slice('./shaders/'.length, -'.glsl'.length).replace(/-/g, ' '), src] as const)
    .sort(([a], [b]) => a.localeCompare(b)),
)
const MODE_LABELS = new Map([['Classic fragment', 'Фрагментный шейдер'], ['Multipass', 'Многопроходный'], ['GPU particle scene', 'Частицы GPU']])
const NEW = MODES.get('Classic fragment')!
const REST_MS = 700 // knob: typing compiles once the keys rest this long (the friends' value)
/** A comment's `Credit: …` in the code: the node's credit (an example's names its authors and licence). */
const creditOf = (code: string) => /^\s*\/\/.*?Credit: (.+)$/m.exec(code)?.[1].trim()
type Errs = Issue[]
/** A list entry's place in the code: `B:12 ` (a multipass toy's pass and line), `line 12: `, or none. */
const at = (x: Issue) => (x.pass ? `${x.pass}${x.line ? `:${x.line}` : ''} ` : x.line ? `line ${x.line}: ` : '')
/** A tab's label: Common, A-D, Image, Points, Lines. */
const label = (name: string) => name[0].toUpperCase() + name.slice(1)
const AI_KEY = 'vjw.ai' // the remote AI's `{ token, room }` (shaderfile.ts aiSettings): this browser's only (never in the build); G connects whenever it opens
type Link = 'wait' | 'on' | 'refused' | 'replaced'
const LINK: Record<Link | 'off', string> = {
  off: 'выключен. Вставьте токен сервера и нажмите «Подключить»',
  wait: 'подключение…',
  on: 'подключён. ИИ может отправлять код в редактор',
  refused: 'подключение отклонено. Проверьте токен и доступность сервера',
  replaced: 'подключение перешло к другой вкладке в этой комнате',
}
const BAD_ROOM = 'код комнаты содержит от 1 до 16 символов a–z или цифр'
const STILL_MS = 1500 // knob: the AI channel's still, this long after a good compile (the picture has moved by then)
const STILL_W = 640 // px: its width at most
const NO_STILL = 'Playing (no still: the app drew no frame; is its tab in view?)'
const NO_FRAME_3S = 'no still: the app drew no frame in 3 s (is its tab in view?)'
/** A still's canvas: the stage's aspect, ≤ STILL_W wide. */
const canvas = () => {
  const k = Math.min(1, STILL_W / stage.width)
  return Object.assign(document.createElement('canvas'), { width: Math.round(stage.width * k), height: Math.round(stage.height * k) })
}
/** The stage as a PNG data URL ≤ STILL_W wide, drawn just after the app's draw in the next frame without the camera
 *  overlay (§R3 layer 2, _response_f: the AI never gets the overlay; shot()'s in3s ends the wait): the stage keeps no
 *  drawing buffer (preserveDrawingBuffer off), so outside that frame it reads blank. */
const still = () =>
  new Promise<string>((done) =>
    whenOverlayOff(camOverlayDrawn, requestAnimationFrame, () => {
      const c = canvas()
      c.getContext('2d')!.drawImage(stage, 0, 0, c.width, c.height)
      done(c.toDataURL('image/png'))
    }),
  )
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
/** `p`, or null when it takes over 3 s (the app draws no frame in a hidden or covered tab). */
const in3s = <T,>(p: Promise<T>) => Promise.race([p, sleep(3000).then(() => null)])
/** still(), or null when the app drew no frame without the overlay in 3 s. */
const shot = () => in3s(still())
/** Layer `n` alone, or its generator's buffer `pass`, as a PNG data URL like still()'s (Live.still: a private target,
 *  never the stage), or null when it drew nothing (in 3 s). */
const layerStill = async (l: Live, n: number, pass?: string) => {
  const c = canvas(), img = await in3s(l.still(n, pass, c.width, c.height))
  if (!img) return null
  c.getContext('2d')!.putImageData(img, 0, 0)
  return c.toDataURL('image/png')
}
/** The layers whose generator plays a Shadertoy: the ones G can edit. */
const toyLayers = (d: SceneDoc) => d.layers.flatMap((_, i) => (edit.toyCode(d, i) === undefined ? [] : [i]))
/** The AI's saves this session (aisave.ts saveTarget): each draft's AI copy. */
const made = new Map<SceneId, SceneId>()
const saves: Saves = { lib: library, ring, made }
/** After an accepted cut, a hidden tab may take longer than 3 s to draw the next frame. */
const waitForScene = async (sid: SceneId) => {
  for (let t = 0; store.getSnapshot().edited !== sid; t += 50) {
    if (t >= 3000) return false
    await sleep(50)
  }
  return true
}
const NO_FRAME = 'the app drew no frame for 3 s (is its tab in view?): the scene comes on stage once it draws; read scene.get then'
/** The rev the AI's last write (a put, a push, a save) left: scene.open's hand-edit rule (aisave.ts handEdits). */
let aiRev: number | undefined

export function Shader() {
  const on = useSyncExternalStore(store.subscribe, () => store.getSnapshot().shader)
  const id = useSyncExternalStore(store.subscribe, () => store.getSnapshot().edited)
  return on && id ? <Open id={id} /> : null
}

function Open({ id }: { id: SceneId }) {
  useSyncExternalStore(store.subscribe, () => store.getSnapshot().editRev)
  const { doc } = live(id)
  const toys = toyLayers(doc)
  const world = doc.layers.findIndex(l => l.world)
  const recover = useSyncExternalStore(store.subscribe, () => !store.getSnapshot().notice && hasParkedWorld())
  const [worldMode, showWorld] = useState(true)
  const [starting, setStarting] = useState(false)
  const inWorld = world >= 0 && (worldMode || !toys.length)
  const [layer, setLayer] = useState(() => toys[0] ?? 0) // the one it edits: the bottom one that plays a shader
  const code = edit.toyCode(doc, layer) // undefined: no Shadertoy on stage yet (the draft lands on the next frame)
  const [first] = useState(() => code ?? NEW) // the text it opens on: the draft plays NEW too
  const whole = useRef(first) // the code, one string: the field shows `view`'s lines of it
  const view = useRef({ line: 1, text: first }) // the field's lines of the code, as last written there
  const [field, setField] = useState(() => ({ tabs: sections(first), line: 1, rows: first.split('\n').length })) // the tab bar, the gutter
  const [fresh, setFresh] = useState(0) // the field element's key (refill)
  const [errs, setErrs] = useState<Errs | null>(null) // null: nothing compiled yet
  const [warns, setWarns] = useState<Errs>([]) // the last compile's warnings (shaderfile.ts toyWarnings): never block it
  const [files, setFiles] = useState<string[]>([]) // dev: web/user-shaders/, newest first (GET /__ai/list)
  const [note, setNote] = useState<{ text: string; err: boolean }>()
  const say: Say = (err, what, done) => setNote(err ? { text: `${what}: ${err}`, err: true } : { text: done, err: false })
  const ta = useRef<HTMLTextAreaElement>(null)
  const gutter = useRef<HTMLPreElement>(null)
  const cell = useRef<HTMLDivElement>(null)
  const timer = useRef(0) // a compile waiting for the keys to rest
  const credit = useRef(code === undefined ? '' : (doc.layers[layer].gen.credit ?? '')) // an example's, or the layer's
  const author = useRef<'AI' | 'user'>('user') // who changed the field last: an export's header
  const last = useRef<Errs>([]) // the last compile's errors (the AI channel's state)
  const file = useRef<HTMLInputElement>(null)
  const drafted = useRef(false)
  const runs = useRef(0) // run()s whose compile is under way
  const busy = () => !!timer.current || runs.current > 0 // the user's typing is not on stage yet
  const [remote, setRemote] = useState(() => {
    if (import.meta.env.DEV) return { token: '', room: '', on: true }
    const s = aiSettings(localStorage.getItem(AI_KEY))
    if (s.token) localStorage.setItem(AI_KEY, JSON.stringify(s)) // G connects now: a room made for a token from before rooms stays
    return { ...s, on: true }
  }) // a new object: Connect again reconnects
  const [link, setLink] = useState<Link>('wait')
  const tokenField = useRef<HTMLInputElement>(null)
  const roomField = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => fitStage(cell.current!), [])
  // The opening text through the ref, not defaultValue: React writes a textarea's defaultValue (its text child) after
  // every input event, and that DOM write split the field's undo into single characters and broke its redo (Chrome).
  useLayoutEffect(() => void (ta.current!.value = first), [first])
  useEffect(() => {
    // A scene that plays no Shadertoy: a new draft on stage instead, once per opening (Strict Mode runs this twice).
    if (world >= 0 || code !== undefined || drafted.current) return
    drafted.current = true
    director.cut(edit.newShader(NEW).id)
  }, [code, world])
  useEffect(() => () => clearTimeout(timer.current), [])
  // The eye on a buffer tab (7.3): that buffer is the layer's picture (Live.preview), through the layer's limiter. A new
  // scene or layer starts without it; closing G clears it.
  const [eye, setEye] = useState<{ id: SceneId; layer: number; buf: string }>()
  const peek = eye?.id === id && eye.layer === layer ? eye.buf : undefined
  useEffect(() => {
    if (!peek) return
    const l = live(id)
    l.preview({ layer, node: 'gen' }, peek)
    return () => l.preview()
  }, [id, layer, peek])

  /** The field's code onto the layer: it compiles off the main thread, the last good shader plays meanwhile (GPU engine
   *  9.1). Resolves its errors; undefined when a newer edit took over or the field holds other code by then (typed on,
   *  another layer's), whose own run reports. `at`: the layer, when a push's target() just moved G there. */
  const run = async (at = layer) => {
    clearTimeout(timer.current)
    timer.current = 0
    const text = whole.current
    runs.current++
    const log = await panel.setToy(text, creditOf(text) ?? credit.current, at).finally(() => runs.current--)
    if (log === undefined || whole.current !== text) return
    const e = log === null ? [] : toyErrors(log, text.split('\n').length)
    setWarns(toyWarnings(text))
    setErrs((last.current = e))
    return e
  }
  /** The field's text into the code (at `view`'s lines), then the tab bar and the gutter. */
  const sync = () => {
    const text = ta.current!.value
    whole.current = replaceSection(whole.current, view.current, text)
    view.current = { line: view.current.line, text }
    setField({ tabs: sections(whole.current), line: view.current.line, rows: text.split('\n').length })
  }
  /** `text` in a new field element. Chrome keeps one undo stack for the page, and an undo of a replace puts the old text
   *  back into its element whatever that holds now (another tab's lines); a new element is out of the old steps' reach
   *  (evidence-7.1/undo-probe.mjs). */
  const refill = (text: string) => {
    flushSync(() => setFresh((n) => n + 1))
    ta.current!.value = text
    gutter.current!.scrollTop = 0
  }
  /** The caret on code line `line`: the field shows its tab unless it holds that line already, or (`tab`, a tab's click)
   *  unless it shows just that tab. */
  const show = (line: number, tab = false) => {
    const v = view.current, s = sections(whole.current).findLast((x) => x.line <= line)!
    if (tab ? s.line !== v.line || s.text !== v.text : line < v.line || line >= v.line + v.text.split('\n').length) {
      view.current = s
      refill(s.text)
      sync()
    }
    const t = ta.current!, row = line - view.current.line, i = t.value.split('\n').slice(0, row).join('\n').length + (row && 1)
    t.focus()
    t.setSelectionRange(i, i)
    t.scrollTop = (row - 3) * parseFloat(getComputedStyle(t).lineHeight)
  }
  /** An entry's place: its line; its pass's tab when that line is another pass's (an error past a pass's end). */
  const jump = ({ pass, line = 0 }: Issue) => {
    const t = field.tabs.findLast((x) => x.line <= line) // none for line 0
    const to = t && (!pass || pass === t.name || t.name === 'common') ? line : field.tabs.find((x) => x.name === pass)?.line
    if (to) show(to)
  }
  /** A new section (sections.ts addSection) at the end of the code, in the field, run. */
  const add = (name: string) => {
    whole.current = addSection(whole.current, name)
    author.current = 'user'
    show(sections(whole.current).at(-1)!.line, true)
    run()
  }
  /** iChannel `n` of the pass in the field reads `src` (sections.ts setChannel), written there as typing (one undo
   *  step), then run. */
  const pick = (n: number, src: string) => {
    const t = ta.current!, top = t.scrollTop
    const text = setChannel(t.value, { line: 1, text: t.value }, n, src) // the field holds just that pass's tab
    t.focus()
    t.select()
    if (!document.execCommand('insertText', false, text)) t.value = text
    t.scrollTop = top
    sync()
    author.current = 'user'
    run()
  }
  /** Layer `n`'s shader into a new field element, so no undo there brings back the last layer's text; what was typed
   *  last plays on its own layer first. */
  const target = (n: number) => {
    if (timer.current) run()
    const g = live(id).doc.layers[n].gen, text = g.code ?? ''
    setLayer(n)
    credit.current = g.credit ?? ''
    author.current = 'user'
    whole.current = text
    view.current = { line: 1, text }
    refill(text)
    sync()
    setErrs(null)
    last.current = []
    setWarns(toyWarnings(text))
  }
  /** `src` into the field, undoable there as typing, then run: an example, an import, the AI channel's push. The field
   *  takes the whole code first, so an undo brings back all of it. */
  const load = (src: string, by: 'AI' | 'user', at = layer) => {
    if (ta.current!.value !== whole.current) {
      view.current = { line: 1, text: whole.current }
      refill(whole.current)
    }
    const t = ta.current!
    t.focus()
    t.select()
    if (!document.execCommand('insertText', false, src)) t.value = src
    sync()
    credit.current = creditOf(src) ?? ''
    author.current = by // after insertText: its input event says 'user'
    return run(at)
  }
  /** A .glsl file's text (Import, a drop, the AI's folder) into the field without its header; an AI's stays the AI's. */
  const importText = (name: string, text: Promise<string>) =>
    text.then(
      (t) => {
        const { code, meta } = readShader(t)
        load(code, meta.author === 'AI' ? 'AI' : 'user')
        say(null, 'Импорт', `Загружено «${name}»`)
      },
      (e: unknown) => say(String(e), 'Импорт', ''),
    )
  /** The code as `<name>.glsl` into the downloads (the button: the scene's name; the AI's export: its name). */
  const exportFile = (name = doc.name) => {
    const file = `${safeName(name) || 'shader'}.glsl`
    download(file, writeShader(whole.current, { name, author: author.current, date: new Date().toISOString(), source: library.get(id)?.name }), 'text/plain')
    say(null, 'Экспорт', `Скачано «${file}»`)
    return file
  }
  const listFiles = () => void fetch('/__ai/list').then((r) => r.json()).then((r: { files?: string[] }) => setFiles(r.files ?? []), () => {})
  /** scene.get's answer for scene `sid`: its doc, rev, saved, errors (its nodes that failed to build, then the field's
   *  last compile when G shows it; the last good one plays). */
  const getOf = (sid: SceneId) => {
    const l = live(sid)
    if (hasWorld(l.doc)) return WORLD_REFUSAL
    return { ok: true, scene: l.doc, rev: edit.rev(), saved: !edit.dirty.has(sid), errors: [...l.errors.map((msg) => ({ msg })), ...(sid === id ? last.current : [])] }
  }
  // G follows the edited scene when its shader is not the field's (the AI's scene.open): the first toy layer's code.
  const followed = useRef(id)
  const follow = useEffectEvent(() => {
    const d = live(id).doc
    if (edit.toyCode(d, layer) !== whole.current) target(toyLayers(d)[0] ?? 0)
  })
  useEffect(() => {
    if (followed.current === id) return
    followed.current = id
    queueMicrotask(() => follow()) // target()'s flushSync cannot run inside an effect
  }, [id])
  // The AI channel's asks, the dev server's and the remote relay's, through one handler (shaderfile.ts answerAsk).
  const answer = useEffectEvent((m: unknown) =>
    answerAsk(m, {
      worldAt: (sid = id) => hasWorld(edit.docs.get(sid)) || hasWorld(library.get(sid)),
      contract: async () => ({ ok: true, ...contract(await appKnown(), caps, store.getSnapshot().profile) }),
      get: () => getOf(id),
      check: async (scene) => {
        const r = await sceneCheck(scene, await appKnown(), checkToy)
        return { ok: !r.errors.length, ...r }
      },
      state: () => ({ ok: true, code: whole.current, errors: last.current, author: author.current, scene: doc.name, source: library.get(id)?.name }),
      // push `at` (plan 10.5): G moves to that layer first, as its layer picker does (7.4)
      push: async (code, name, at, wantStill) => {
        if (at !== undefined && at !== layer) {
          const ts = toyLayers(live(id).doc)
          if (!ts.includes(at)) return { ok: false, error: `layer ${at} plays no shader (G edits layer ${ts.join(', ') || 'none'}): push to one of them, or change the scene with scene.put` }
          target(at)
        }
        if (name && !library.get(id)) live(id).doc.name = name.replace(/\s+/g, ' ').trim().slice(0, 200) // names the draft: Save as… offers it
        const errors = await load(code, 'AI', at)
        if (!errors) return { ok: false, error: 'a newer edit replaced this code before it compiled' }
        if (errors.length) return { ok: false, errors, status: 'Продолжает работать последний успешно собранный шейдер.' }
        aiRev = edit.rev()
        await sleep(STILL_MS)
        const png = wantStill ? await shot() : null
        return { ok: true, errors, status: png || !wantStill ? 'Playing' : NO_STILL, png }
      },
      rev: edit.rev,
      busy,
      // scene.put (plan 10.3): checked and compiled, then the draft in one undo step (panel.setDoc); G shows its shader;
      // after STILL_MS of play its stats, the limiter's warning and the still
      put: async (scene, base, wantStill) => {
        const r = await scenePut(scene, base, { draft: () => live(id).doc, rev: edit.rev, busy, known: await appKnown(), compile: checkToy, apply: (d) => panel.setDoc(d) })
        if (!r.ok) return r
        aiRev = r.rev
        drafted.current = true // the AI's scene is the draft, a shader or not: no New draft over it
        setEye(undefined)
        const ts = toyLayers(live(id).doc)
        target(ts.includes(layer) ? layer : (ts[0] ?? 0))
        author.current = 'AI'
        const was = [live(id).limited, engineFrame()]
        await sleep(STILL_MS)
        const stats = statsOf(id, was), png = wantStill ? await shot() : null
        return { ...r, warnings: [...r.warnings, ...playWarnings(stats.limited)], stats, ...(png ? { png } : wantStill && { status: NO_STILL }) }
      },
      // scene.open (design C5 rule 4): refused over unsaved hand edits; answers as scene.get once the cut lands
      open: async (sceneId) => {
        if (!library.canTake(sceneId) || !library.publicListed('all', 'all').some((d) => d.id === sceneId)) return { ok: false, error: `no scene ${sceneId} to open: take an id from scene.list` }
        if (sceneId !== id) {
          const d = live(id).doc
          if (handEdits(d, { dirty: edit.dirty.has(id), rev: edit.rev(), aiRev, stored: library.get(id), undo: !!edits.top() })) return { ok: false, error: HAND(d.name), rev: edit.rev() }
          if (!director.cut(sceneId)) return { ok: false, error: 'Scene unavailable for a public take' }
          drafted.current = true // a scene without a shader stays: no New draft over it
          if (!(await waitForScene(sceneId))) return { ok: false, error: NO_FRAME }
        }
        return getOf(sceneId)
      },
      // scene.save (design C5 rule 2, C10): the AI's copy, never a scene saved by hand; Rework, out of the rotation. Into
      // another scene (10.3's must-fix): the draft's scene goes back to its stored doc and the editor moves to the copy,
      // so a hand Save there later stores the user's scene, not the AI's work
      save: async (name, asNew) => {
        const d = live(id).doc
        if (!asNew && hasWorld(library.get(saveTarget(d, library, made)))) return WORLD_REFUSAL
        const to = await aiSave(d, name ?? d.name, asNew, saves)
        let late = false
        if (to !== d.id) {
          if (!director.cut(to)) return { ok: false, error: 'Saved, but the scene is unavailable for a public take' }
          panel.forget(d.id) // its live instance was built from the AI's draft
          late = !(await waitForScene(to))
        }
        aiRev = edit.rev()
        tiles.invalidate(to, library.get(to)) // L's tile of an AI copy saved over
        const s = library.get(to)!
        return { ok: true, sceneId: to, name: s.name, created: s.created, rotation: false, reason: REWORK, rev: aiRev, ...(late && { status: NO_FRAME }) }
      },
      // the versions (10.4): the ring of the draft's save target; a restore is scene.put's path (shaderfile.ts)
      versionSave: async (note) => {
        const d = live(id).doc
        if (hasWorld(library.get(saveTarget(d, library, made)))) return WORLD_REFUSAL
        return { ok: true, n: await versionSave(d, saves, note), rev: edit.rev() }
      },
      versions: async () => ({ ok: true, versions: await ring.list(saveTarget(live(id).doc, library, made)) }),
      version: (n) => ring.get(saveTarget(live(id).doc, library, made), n),
      // `versions` (plan 10.5): an AI scene's ring size; only an AI save target holds a ring (aisave.ts saveTarget).
      // `mine` (plan 10.7): no built-in
      list: async (mine) => ({
        ok: true,
        scenes: await Promise.all(library.publicListed('all', 'all').filter((d) => !mine || !isBuiltin(d.id)).map(async (d) => ({ id: d.id, name: d.name, star: d.star, ...(d.created !== undefined && { created: d.created }), ...(d.ai && { ai: true, versions: (await ring.list(d.id)).length }) }))),
      }),
      export: (name) => ({ ok: true, file: exportFile(name), status: "Downloaded in the user's browser" }), // remote only: the dev server writes its own
      // stats and still (plan 10.5): the stats line's numbers; a still of the stage, a layer alone or a buffer
      stats: () => (line?.id === id ? line.s : statsOf(id, [live(id).limited, engineFrame()])),
      still: async (at, pass) => {
        if (at === undefined && pass === undefined) {
          const png = await shot()
          return png ? { ok: true, png } : { ok: false, error: NO_FRAME_3S }
        }
        const l = live(id), n = at ?? layer, gen = l.doc.layers[n]?.gen
        if (!gen) return { ok: false, error: `layer ${n}: no such layer (the scene has ${l.doc.layers.length}, from 0)` }
        if (pass && !(gen.ref.startsWith('toy/') && toyDef(gen).passes.some((p) => p.target === pass))) return { ok: false, error: `layer ${n} has no buffer ${pass}` }
        const png = await layerStill(l, n, pass)
        return png ? { ok: true, png, layer: n } : { ok: false, error: `no still: layer ${n} drew nothing (muted, failed or hidden), or the app drew no frame in 3 s (is its tab in view?)` }
      },
      paused: aiPaused,
      parked: () => aidb.parked().then((ds) => ds.flatMap((d) => d.layers.map((_, i) => edit.toyCode(d, i))), () => []), // every layer's: G edits any; no IndexedDB: nothing could be parked
    }).then((r) => {
      const held = heldNote(r) // a write held after a GPU loss: say so here too (backlog L71)
      if (held) setNote({ text: held, err: true })
      return r
    }),
  )
  const opened = useEffectEvent(listFiles)
  // The dev AI channel: this open editor announces itself over the HMR socket and answers the server's asks there.
  useEffect(() => {
    const hot = import.meta.hot
    if (!hot) return
    const on = (m: unknown) => void answer(m).then((r) => hot.send('vjw:ai-reply', r))
    hot.on('vjw:ai', on)
    hot.send('vjw:ai-editor', true)
    opened()
    return () => {
      hot.off('vjw:ai', on)
      hot.send('vjw:ai-editor', false)
    }
  }, [])
  // The remote AI (a build, a token given): this open editor listens on the relay's event stream and answers there.
  useEffect(() => {
    if (!remote.on || !remote.token) return
    const at = `${import.meta.env.BASE_URL}__ai/`
    const es = new EventSource(`${at}events?token=${encodeURIComponent(remote.token)}&room=${remote.room}`) // an EventSource sends no header
    const post = (r: object) => fetch(`${at}result`, { method: 'POST', headers: { authorization: `Bearer ${remote.token}`, 'content-type': 'application/json' }, body: JSON.stringify(r) })
    const stop = (l: 'refused' | 'replaced') => (setLink(l), setNote({ text: `Удалённый ИИ: ${LINK[l]}`, err: true }))
    es.onopen = () => (setLink('on'), setNote({ text: 'Удалённый ИИ подключён', err: false })) // over a refusal's note, which stays
    es.onerror = () => (es.readyState === EventSource.CLOSED ? stop('refused') : setLink('wait')) // CONNECTING: it retries by itself
    es.addEventListener('replaced', () => (es.close(), stop('replaced'))) // else both tabs would take it back in turn
    es.onmessage = (e: MessageEvent<string>) => void answer(JSON.parse(e.data)).then(post).catch(() => {}) // a lost answer: the relay's wait ends the call
    return () => es.close()
  }, [remote])
  /** The room field's code, folded as the relay reads it; undefined (and a note) when it is not one. */
  const roomOf = () => roomCode(roomField.current!.value) ?? void setNote({ text: `Удалённый ИИ: ${BAD_ROOM}`, err: true })
  const connect = () => {
    const token = tokenField.current!.value.trim()
    if (!token) return
    const room = roomField.current!.value.trim() ? roomOf() : newRoom() // the first Connect makes this browser's room
    if (!room) return
    localStorage.setItem(AI_KEY, JSON.stringify({ token, room }))
    roomField.current!.value = room
    setLink('wait')
    setRemote({ token, room, on: true })
  }
  const copyRoom = () => {
    const room = roomOf()
    if (room)
      navigator.clipboard.writeText(room).then(
        () => setNote({ text: `Код комнаты ${room} скопирован. Передайте его ИИ как VJW_ROOM`, err: false }),
        (e: unknown) => setNote({ text: `Копирование: ${String(e)}`, err: true }),
      )
  }
  const disconnect = () => setRemote({ ...remote, on: false }) // this opening only: the token stays, the next G connects
  const shown = remote.on && remote.token ? link : 'off'
  const linked = shown === 'wait' || shown === 'on'
  const close = () => {
    if (timer.current) run() // what was typed last plays on, when it compiles
    setShader(false)
  }
  async function addWorld(night: boolean) {
    setStarting(true)
    try {
      const demo = night && await (await import('../world/night')).nightShift()
      if (store.getSnapshot().edited !== id || !store.getSnapshot().shader) return
      const ok = demo ? panel.addWorld(demo.spec, new Map([[demo.spec.assets[0], new Blob([demo.bytes])]])) : panel.addWorld()
      if (!ok) return say('Сначала удалите один слой.', 'Добавление World', '')
      setEye(undefined)
      showWorld(true)
    } catch (e) {
      say(String(e), 'Добавление World', '')
    } finally {
      setStarting(false)
    }
  }
  useEffect(() => {
    if (!inWorld) return
    function undo(e: globalThis.KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || e.code !== 'KeyZ') return
      e.preventDefault()
      if (e.shiftKey) edits.redo()
      else edits.undo()
    }
    addEventListener('keydown', undo)
    return () => removeEventListener('keydown', undo)
  }, [inWorld])
  const keys = (e: KeyboardEvent) => {
    if (inWorld && e.key !== 'Escape') return
    e.stopPropagation() // never the app's shortcuts (app.ts), nor the editor's
    if (e.key === 'Escape') close()
    else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) run()
    else if (e.key === 'Tab' && !e.shiftKey && e.target === ta.current) document.execCommand('insertText', false, '  ') // Shift+Tab still leaves
    else return
    e.preventDefault()
  }
  const bad = new Set(errs?.map((x) => x.line))
  const lit = field.tabs.filter((t) => t.line >= field.line && t.line < field.line + field.rows) // the field's tabs
  const one = lit.length === 1 && lit[0].name !== 'common' ? lit[0] : undefined // a pass alone in the field: its pickers
  /** What a pass's iChannelN may read (fx/toy.ts directive; design L117, L140): the sound, noise, this code's buffers,
   *  what lies below the layer, the camera's picture and its person mask (5.1), its hand and face points (tracking P7),
   *  a lower layer by name (the named ones offered). Not `input`: only a toy in fx reads it, and G edits a generator. */
  const lower = doc.layers.slice(0, layer).flatMap((l) => (l.name ? [`layer:${l.name}`] : []))
  const srcs = ['audio', 'noise', ...[...new Set(field.tabs.map((t) => t.name).filter((n) => n.length === 1))].sort(), 'below', 'camera', 'mask', 'hands', 'face', ...new Set(lower), 'layer:']
  const names = new Set(field.tabs.map((t) => t.name))
  const adds = ['common', [...'ABCD'].find((n) => !names.has(n)), 'image', 'points', 'lines'].filter((n): n is string => !!n && !names.has(n))
  /** A list entry; one with a place is a button to it. */
  const entry = (x: Issue) => (x.line || x.pass ? <button onClick={() => jump(x)}>{at(x) + x.msg}</button> : at(x) + x.msg)
  return (
    <div
      className={inWorld ? 'shader world-open' : 'shader'}
      role="region"
      aria-label={inWorld ? 'Редактор World' : 'Редактор шейдера'}
      onChange={e => { if (inWorld && e.target instanceof HTMLSelectElement) e.target.blur() }}
      onKeyDown={keys}
      onPointerUp={(e) => {
        if (e.target instanceof HTMLButtonElement) e.target.blur() // as the editor: G and Esc stay live after a click
      }}
      onDrop={(e) => {
        if (inWorld) return
        const f = e.dataTransfer.files[0]
        if (!f || !/\.(glsl|frag|txt)$/i.test(f.name)) return // audio: the document's drop plays it
        e.preventDefault()
        e.stopPropagation()
        void importText(f.name, f.text())
      }}
    >
      <aside className="stack">
        <header className="world-nav">
          {recover && <button onClick={recoverWorld}>Восстановить черновик World</button>}
          {world < 0 ? <>
            <button disabled={starting || doc.layers.length >= LAYERS_MAX} onClick={() => addWorld(false)}>+ World</button>
            <button disabled={starting || doc.layers.length >= LAYERS_MAX} onClick={() => addWorld(true)}>
              {starting ? 'Загрузка…' : 'Night Shift'}
            </button>
          </> : <>
            {toys.length ? <button aria-pressed={!inWorld} onClick={() => showWorld(false)}>Шейдер</button>
              : <button onClick={() => director.cut(edit.newShader(NEW).id)}>Новый шейдер</button>}
            <button aria-pressed={inWorld} onClick={() => { setEye(undefined); showWorld(true) }}>World</button>
          </>}
          {inWorld && <>
            <button onClick={edits.undo}>Отменить</button>
            <button onClick={edits.redo}>Повторить</button>
            <button onClick={close}>Закрыть</button>
          </>}
        </header>
        <header className="shader-tools">
          <b title={doc.name}>Шейдер · {doc.name}</b>
          {toys.length > 0 && (
            <select className="target" aria-label="Слой" title="Выбрать слой, чей шейдер открыт в редакторе" value={layer} onChange={(e) => target(+e.target.value)}>
              {toys.map((i) => (
                <option key={i} value={i}>
                  {`Слой ${i + 1}${doc.layers[i].name ? ` · ${doc.layers[i].name}` : ''}`}
                </option>
              ))}
            </select>
          )}
          <select
            className="examples"
            aria-label="Загрузить пример шейдера"
            value=""
            onChange={(e) => void load(MODES.get(e.target.value) ?? EXAMPLES.get(e.target.value)!, 'user')}
          >
            <option value="" disabled>
              Примеры…
            </option>
            {([['Шаблоны', MODES], ['Примеры', EXAMPLES]] as const).map(([group, m]) => (
              <optgroup key={group} label={group}>
                {[...m.keys()].map((n) => (
                  <option key={n} value={n}>{MODE_LABELS.get(n) ?? n}</option>
                ))}
              </optgroup>
            ))}
          </select>
          <button title="Cmd/Ctrl+Enter" onClick={() => run()}>
            Запустить
          </button>
          <button title="Esc · G" onClick={close}>
            Закрыть
          </button>
        </header>
        <SceneHead id={id} say={say}>
          {!inWorld && <>
          <button title="Скачать код в файле .glsl" onClick={() => exportFile()}>
            Экспорт
          </button>
          <button title="Открыть файл .glsl. Его также можно перетащить сюда" onClick={() => file.current!.click()}>
            Импорт
          </button>
          <input
            ref={file}
            type="file"
            accept=".glsl,.frag,.txt"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = '' // the same file can come in again
              if (f) void importText(f.name, f.text())
            }}
          />
          {import.meta.env.DEV && (
            <select
              aria-label="Открыть файл от ИИ"
              title="Шейдеры от ИИ в web/user-shaders/"
              value=""
              onFocus={listFiles}
              onChange={(e) => void importText(e.target.value, fetch(`/__ai/file?name=${encodeURIComponent(e.target.value)}`).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`)))))}
            >
              <option value="" disabled>
                Файлы ИИ…
              </option>
              {files.map((f) => (
                <option key={f} value={f}>
                  {f.slice(0, -'.glsl'.length)}
                </option>
              ))}
            </select>
          )}
          </>}
        </SceneHead>
        {!import.meta.env.DEV && (
          <header className="remote" title={`Удалённый ИИ: ${LINK[shown]}`}>
            <i className={`led ${shown}`} role="img" aria-label={`Удалённый ИИ: ${LINK[shown]}`} />
            <span>Удалённый ИИ</span>
            <input ref={tokenField} type="password" aria-label="Токен удалённого ИИ" placeholder="Токен" autoComplete="off" spellCheck={false} defaultValue={remote.token} hidden={linked} />
            <span>Комната</span>
            <input
              ref={roomField}
              className="room"
              aria-label="Код комнаты удалённого ИИ"
              title="Код этой комнаты появится при первом подключении. Передайте его ИИ как VJW_ROOM"
              placeholder="Авто"
              autoComplete="off"
              spellCheck={false}
              maxLength={16}
              defaultValue={remote.room}
              readOnly={linked}
            />
            {remote.room && (
              <button title="Скопировать код комнаты" onClick={copyRoom}>
                Копировать
              </button>
            )}
            <button onClick={linked ? disconnect : connect}>{linked ? 'Отключить' : 'Подключить'}</button>
          </header>
        )}
        {note && (
          <p key={note.text} className={note.err ? 'err' : 'note'} onAnimationEnd={() => setNote(undefined)}>
            {note.text}
          </p>
        )}
        {inWorld && <World key={`world-${id}`} id={id} layer={world} />}
        <div className="shader-tools">
        <div className="tabs">
          {field.tabs.map((t) => {
            const on = lit.includes(t), seen = peek === t.name
            return (
              <Fragment key={t.line}>
                <button className={on ? 'on' : undefined} aria-pressed={on} title={`Со строки ${t.line}`} onClick={() => show(t.line, true)}>
                  {label(t.name)}
                </button>
                {t.name.length === 1 && (
                  <button
                    className={seen ? 'eye on' : 'eye'}
                    aria-pressed={seen}
                    aria-label={`Показать буфер ${t.name} на сцене`}
                    title={seen ? "Вернуть изображение слоя" : `Показать буфер ${t.name} вместо изображения слоя`}
                    onClick={() => setEye(seen ? undefined : { id, layer, buf: t.name })}
                  >
                    <svg viewBox="0 0 16 10" width="16" height="10" aria-hidden="true">
                      <path d="M1 5Q8-3 15 5Q8 13 1 5Z" fill="none" stroke="currentColor" strokeWidth="1.3" />
                      <circle cx="8" cy="5" r="2" fill="currentColor" />
                    </svg>
                  </button>
                )}
              </Fragment>
            )
          })}
          <select aria-label="Добавить секцию" title="Добавить секцию" value="" onChange={(e) => add(e.target.value)}>
            <option value="" disabled>
              +
            </option>
            {adds.map((n) => (
              <option key={n} value={n}>
                {n.length === 1 ? `Буфер ${n}` : label(n)}
              </option>
            ))}
          </select>
        </div>
        {one && (
          <header className="chans" title="Источники iChannel0–3 в строках // @channelN этого прохода">
            <span>Каналы</span>
            {(splitToy(one.text, new Map()).passes[0]?.channels ?? []).map((src, n) => (
              <Pick key={`${one.line} ${n} ${src}`} n={n} src={src} srcs={srcs} set={(s) => pick(n, s)} />
            ))}
          </header>
        )}
        <div className="code">
          <pre ref={gutter} className="gutter" aria-hidden="true">
            {Array.from({ length: field.rows }, (_, i) => (
              <span key={i} className={bad.has(field.line + i) ? 'bad' : undefined}>
                {field.line + i}
                {'\n'}
              </span>
            ))}
          </pre>
          <textarea
            key={fresh}
            ref={ta}
            aria-label="Код шейдера"
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoFocus
            onInput={() => {
              author.current = 'user'
              sync()
              clearTimeout(timer.current)
              timer.current = window.setTimeout(run, REST_MS)
            }}
            onScroll={(e) => (gutter.current!.scrollTop = e.currentTarget.scrollTop)}
            onBlur={() => timer.current && run()} // Save, Save as… and the menu take what was typed last
          />
        </div>
        <pre className={errs?.length ? 'status fail' : 'status'} role="status">
          {errs === null
            ? 'Запуск после паузы в наборе. Cmd/Ctrl+Enter запускает сразу. Esc закрывает редактор'
            : errs.length
              ? <>
                  {errs.map((x, i) => (
                    <span key={i}>
                      {entry(x)}
                      {'\n'}
                    </span>
                  ))}
                  Продолжает работать последний успешно собранный шейдер.
                </>
              : 'Работает'}
          {warns.map((w) => (
            <span key={w.line} className="warn">
              {'\n'}
              {entry(w)}
            </span>
          ))}
        </pre>
        </div>
        <Stats key={id} id={id} />
      </aside>
      <div ref={cell} />
    </div>
  )
}

/** The stats line (plan 7.4): what scene `id` costs, twice a second, from numbers the app keeps (it measures nothing):
 *  fps (the governor's median frame time), the scene's GPU ms (engine.ts gpuMs: none without a timer), the render
 *  scale, the share of frames its flash limiters held back (Live.limited per engine frame) and the points its toys'
 *  `// @points` passes draw. ponytail: a native's own points (particles, swarm) are not in it, none reports them; and
 *  several limiters holding one frame count it once each, so the share is capped at 100 %. Its last numbers are `line`. */
function Stats({ id }: { id: SceneId }) {
  const [text, setText] = useState('')
  useEffect(() => {
    let was = [live(id).limited, engineFrame()]
    const t = setInterval(() => {
      const s = statsOf(id, was)
      line = { id, s }
      was = [live(id).limited, engineFrame()]
      setText(`${s.fps} fps · ${s.gpuMs === null ? 'без таймера' : `GPU ${s.gpuMs.toFixed(1)} мс`} · масштаб ${s.scale.toFixed(2)}× · ограничено ${Math.round(s.limited * 100)} % · точек: ${s.points.toLocaleString('ru')}`)
    }, 500)
    return () => {
      clearInterval(t)
      line = undefined // a G opened again later starts from fresh numbers
    }
  }, [id])
  return (
    <p className="stats" title="Частота кадров, время GPU, масштаб, доля кадров с ограничением вспышек и число точек">
      {text}
    </p>
  )
}

/** The stats line's numbers (also the AI's `stats`, and a put's: shaderfile.ts renderStats): fps, GPU ms (none without a
 *  timer), the governor's median JS ms and late frames, scale, the share of frames the scene's flash limiters held back
 *  since `was` ([Live.limited, engineFrame()]; a scene built again since counts from 0), the points its toys draw, the
 *  GPU losses. */
function statsOf(id: SceneId, was: readonly number[]) {
  const l = live(id), frames = engineFrame() - was[1]
  return renderStats({
    fps: governor.refreshMs ? Math.round(1000 / governor.refreshMs) : 0,
    gpuMs: gpuMs.get(id),
    jsMs: governor.jsMs,
    scale: store.getSnapshot().scale,
    late: governor.drops,
    limited: frames > 0 ? Math.min(1, Math.max(0, l.limited - was[0]) / frames) : 0,
    points: l.doc.layers
      .flatMap((x) => [x.gen, ...x.fx])
      .filter((n) => n.ref.startsWith('toy/'))
      .flatMap((n) => toyDef(n).passes)
      .reduce((s, p) => s + (p.draw?.mode === 'points' ? p.draw.count : 0), 0),
    losses: losses(localStorage),
  })
}
/** The stats line's last numbers and their scene (the AI's `stats`). */
let line: { id: SceneId; s: ReturnType<typeof statsOf> } | undefined

/** A pass's iChannel `n` picker: the sources legal there (`srcs`, the named lower layers among them), the one it reads
 *  (`src`). `layer…` takes any other layer name in a text field (a layer not named yet, say). */
function Pick({ n, src, srcs, set }: { n: number; src: string; srcs: string[]; set: (src: string) => void }) {
  const [naming, setNaming] = useState(false) // `layer:` picked, no name yet
  const name = src.startsWith('layer:') ? src.slice('layer:'.length) : undefined
  const v = naming || (name !== undefined && !srcs.includes(src)) ? 'layer:' : src
  return (
    <>
      <select aria-label={`iChannel${n}`} title={`iChannel${n}`} value={v} onChange={(e) => (e.target.value === 'layer:' ? setNaming(true) : (setNaming(false), set(e.target.value)))}>
        {(srcs.includes(v) ? srcs : [...srcs, v]).map((s) => (
          <option key={s} value={s}>
            {s === 'layer:' ? 'Слой…' : s}
          </option>
        ))}
      </select>
      {v === 'layer:' && (
        <input
          aria-label={`Имя слоя для iChannel${n}`}
          placeholder="Имя слоя"
          spellCheck={false}
          autoComplete="off"
          defaultValue={name}
          autoFocus={naming}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault() // else its newline lands in the code field, which the blur's pick focuses
            e.currentTarget.blur()
          }}
          onBlur={(e) => {
            const s = e.currentTarget.value.trim().toLowerCase()
            if (LAYER_NAME.test(s)) {
              if (s !== name) set(`layer:${s}`)
            } else {
              setNaming(false) // not a name: as it was
              e.currentTarget.value = name ?? ''
            }
          }}
        />
      )}
    </>
  )
}
