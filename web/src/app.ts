// The rAF loop (Variant A): read (a) → drain (b) → (c) phase → director → engine.render. Per-frame data never goes
// through React: the store hears about scene and lock changes, and gets the badge and the BPM at most 4×/s.
import { createDropOutput, createLiveRoute } from './audio/liveReturn'
import { createArrangement, dropKick, shouldCut, SILENT_RMS, type ArrangeOut } from './audio/arrange'
import { createDonor, mixStep, type DonorIn } from './audio/donor'
import { BAND_COUNT, createEnergy, rms } from './audio/energy'
import { createFeatures, freshOdf } from './audio/features'
import { createHistory } from './audio/history'
import { meter } from './audio/meter' // the HUD's input meter (dsp_linein_2026-11-16 fix 5): fed here, read live by the overlay
import { analyser, analyser2k, analyser4k, analyserL, analyserR, audioNow, configure, ctx, featQueue, hitQueue, inputLatency, odfQueue, onsetQueue, player, recDest, selectAnalysis, togglePlay } from './audio/input'
import { createMelody } from './audio/melody'
import { cutsOn, PRESETS, snapOctave, type Band, type PresetId } from './audio/presets'
import { activePreset, bandKey, createSettings, workletBands } from './audio/settings'
import { createSync, ZERO_SYNC } from './audio/sync'
import { createTempoSource } from './audio/tempo'
import { createVs3, vs3Live } from './audio/vs3'
import { createStyle, styleIn, type StyleOut } from './audio/style'
import { type Hit } from './audio/drums'
import { aidb } from './aidb'
import { analysis, createRemap, gain, idleDb, restyle, sources, type Sources } from './bind'
import { startAngles, takeNextAngle, takeStep } from './camera/angles'
import { cam, camGate, camGpuMs, camMask, camPlateMs, camPts, lanesIdle, pts, readCam, readMask, selectCamera, tick as camTick } from './camera/camera'
import { camOverlayFrame, camOverlayStatus, checkPicture, cycleCamBackground, cycleCamPosition, cycleCamTreatment, cycleStageFrame, GAP, recallLook, saveLook, setCamOverlay, toggleCamCutout, toggleStageFrame } from './camera/overlay'
import { fill } from './camera/points'
import { sceneCamera } from './camera/sceneTone'
import { presence } from './camera/smooth'
import { count as camUsers } from './camera/users'
import { createDirector, createIntro, type Shot } from './director'
import type { SceneDoc, SceneId } from './doc'
import { dirty, docs, nextScene } from './edit'
import { tiles } from './editor/tiles'
import { heardAt, type FrameInput } from './frame'
import { catalog, transitions } from './fx/catalog'
import { caps, renderer } from './gl/caps'
import { gl, gpuMs, render, scenes, setAudio, setDonorSpectrum, setOutput, setTransition, stage } from './gl/engine'
import { builds, cuePresetGuard, evict, flashOnsets, gpu, live, manualDrop, panel, prepare, warm } from './gl/live'
import { admitOnset, admitTake, liveFx, postFor, strobe } from './gl/post'
import { isBuiltin, library } from './library'
import { lightFrame, type LightGate, type Step } from './lightGate'
import { padAction, padMode, type PadAction } from './midi'
import { createProgram } from './program'
import { postEpoch, programFrame } from './programFrame'
import { createGovernor, flipProfile, nextMode, outputFor, PROFILES, startProfile, type QualityMode } from './quality'
import { apply, create, frame as reactBands, keyA, off as reactOff, pick, RAMP, reset, tick as reactTick, toggle, vs3 as reactVs3 } from './reactions'
import { startRecording } from './recorder'
import { readLoss, recordLoss, restorePlan } from './restore'
import { masks, stageMask } from './scenes/stageMask'
import { stepGaze } from './scenes/slitGazeMotion'
import { portraitStatus } from './scenes/slitVision'
import { showText } from './scenes/text'
import { readout, type Cue } from './setlist'
import { store } from './store'
import { maskStatus } from './ui/bar'
import { edits } from './undo'

const QUALITY_KEY = 'vjw.quality'
const PROFILE_KEY = 'vjw.profile' // absent = auto (detected at every start); 'light' | 'full' = a hand pick
const STALE = 1 // s: older onsets are dropped on drain (a stalled or hidden tab)
const BADGE_MS = 250 // the quality badge and the BPM update at most 4×/s
const HIT_WINDOW_S = 8 // S4.3: the classifier's kick/hat counts span (design C4)
const SILENCE = 0.02 // S4.3 knob: all three levels below this = silence → the classifier freezes
// dsp_linein_2026-11-16 fix 2: the input at or under SILENT_RMS (−60 dBFS) this long, s, is a pause (a line-in's noise
// floor), and energy, features and the tempo ODF read it as digital silence, as a paused file. Not a stop in the music:
// Rumble's quiet runs last ≤ .83 s, and a restart in those just before its drops (21, 117 s) would flatten the drop's sub.
const PAUSE = 1
const CONFIDENT = 0.6 // knob (Q4 default): (c) is trusted above this, for bar lines and the overlay's BPM alike
const NUDGE_MS = 10 // `,` / `.`
const SKIP = 10 // s: the file transport's `-` / `=`
export const DEBUG = location.search.includes('debug')
// ?debug&preset=dnb: pick the active preset from the URL (plan S3.2, a CP6 dev hook). Deliberately not written to
// settings/localStorage — a later load without the param stays on the user's pick.
const qp = new URLSearchParams(location.search).get('preset')
const DEBUG_PRESET: PresetId | null = DEBUG && qp && Object.hasOwn(PRESETS, qp) ? (qp as PresetId) : null
const VIDEO_BPS = 12_000_000 // ≈24 Mbps real: Chrome's H.264 encodes ≈2× the request at 60 fps, 1× at 30 (measured, S4.3)

scenes.live = live
scenes.catalog = catalog
let transition = 'own/crossfade' // the fades' look (design E7): a random pick per fade, never the same twice in a row
setTransition(transition)
// Stage S (design C3, rev 3 C16): a lost WebGL context reloads to a normal start, and no code path replays a suspect.
// The handler records the scenes on stage, the user scene in flight and an unsaved draft among them (restore.ts Lost);
// the start after it reads the record once: the view All, the show off those scenes, no compile-all, and once the
// library is read their rework marks, the draft parked and the notice. G stays closed (nothing opens it at a start).
const lost = readLoss()
export const safeStart = !!lost?.safe
let waitingForPick = safeStart
tiles.allow = id => !safeStart && (library.canTake(id) ||
  (tiles.inStudio() && library.ready() && !library.rotationError() &&
    library.rotation().privateIds.includes(id) && !!library.get(id) && library.renderable(id)))
library.onChange(tiles.prune)
if (lost) {
  for (const id of lost.stage) library.quarantine.add(id)
  if (lost.flight !== undefined) library.quarantine.add(lost.flight)
  // setView and mark update memory before attempting to persist to the possibly full store.
  try { library.setView('all') } catch (e) { console.warn('loss view', e) }
}
let paused = lost !== null // C3 rule 5: after a loss the AI's pushes are refused until the user confirms the notice
/** Shader.tsx's AI channel (shaderfile.ts answerAsk): true after a GPU loss until resumeAi. */
export const aiPaused = () => paused
/** The notice's confirm (ui/Overlay.tsx): it closes, and the AI may push again; a parked draft's code stays refused. */
export function resumeAi() {
  paused = false
  store.patch({ notice: null })
}
let onStage: Shot | null = null // the director's shot as the last frame left it
stage.addEventListener('webglcontextlost', () => {
  gpu.end()
  stopLive()
  manualDrop.cancel()
  playback.clear()
  paused = true
  const ids = onStage ? [onStage.from, ...(onStage.to ? [onStage.to] : [])] : []
  const fl = gpu.flight ?? tiles.flight() // else an editor tile's scene (backlog L69)
  const d = [...ids, fl].find((id) => id !== undefined && dirty.has(id))
  recordLoss(ids, fl, d === undefined ? undefined : docs.get(d))
})
// Only the first successful projection may start playback. An empty source stays idle through later edits.
let playLive = cam.live, playPts = store.getSnapshot().camPoints // the camera and switch states the director's playlist was made for
let pool: readonly SceneId[] | undefined
export const rotationCount = () => pool?.length ?? 0
const manual = { ...store.getSnapshot().autopilot, mode: 'off' as const, presets: 0 }
const director = createDirector(safeStart ? [] : null, {
  marked: () => !!sync.point(),
  canTake: library.canTake,
  onCut: shot => sceneCamera.stage(shot, true),
  confidentTheta: CONFIDENT, slot: (id) => library.slot(id, playLive, playPts),
  auto: () => safeStart ? manual : store.getSnapshot().autopilot,
  presetCount: () => panel.presetNode()?.list.length ?? 0, stepPreset: () => panel.stepPreset(1),
})
/** A compact loss marker has no suspects. Only a hand pick may start rendering. */
export function startSafeScene(id: SceneId) {
  if (!waitingForPick || !library.get(id) || !director.cut(id)) return
  waitingForPick = false
}
function project(invalid: readonly SceneId[] = []) {
  playLive = cam.live
  playPts = store.getSnapshot().camPoints
  if (!pool && (!library.ready() || library.rotationError())) return
  pool = library.pool(playLive, playPts)
  director.setPlaylist(pool, library.rotation(), invalid)
  if (invalid.includes(store.getSnapshot().edited)) clearSelection()
  for (const id of invalid) evict(id)
}
library.onChange(project)
// The set list (setlist.ts, user 2026-11-20): the armed set's cues play in place of the playlist (director.arm), each
// fading in with its own transition, preset and switches (frame()); ←/→ step through them, a time-code cue starts at its
// track time. A cue whose scene is gone (a deleted user scene, New's draft after a reload) sits out: `live` throws on an
// unknown id. An edit of the armed set re-arms it (the same cue objects: the cue on stage plays on); a set with no
// playable cue disarms.
export const program = createProgram(director, library, (c) => !safeStart && library.renderable(c.scene), cuePresetGuard, () => ctx.currentTime)
export const armSet = program.armSet
library.onChange(program.rearm)
const playback = programFrame()
library.onChange(playback.invalidate)
const hideOverlay = () => playback.active?.fragment.camera === 'hide'

// A local Studio preview of the finished stage. Read layout only on visibility or size changes.
let studioMirror: CanvasRenderingContext2D | null = null
export function mirrorStage(canvas: HTMLCanvasElement | null) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  let visible = false
  const update = () => {
    const width = visible && !document.hidden && !gpu.ended() && canvas.isConnected ? canvas.clientWidth : 0
    if (canvas.width !== width) canvas.width = width // zero discards the last picture
    if (width) studioMirror = ctx
    else if (studioMirror === ctx) studioMirror = null
  }
  const resize = new ResizeObserver(update)
  const view = new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting
    update()
  })
  resize.observe(canvas)
  view.observe(canvas)
  document.addEventListener('visibilitychange', update)
  stage.addEventListener('webglcontextlost', update)
  return () => {
    resize.disconnect()
    view.disconnect()
    document.removeEventListener('visibilitychange', update)
    stage.removeEventListener('webglcontextlost', update)
    visible = false
    update()
  }
}

function copyStage(ctx: CanvasRenderingContext2D) {
  const canvas = ctx.canvas
  if (!canvas.isConnected) return
  try {
    const h = stage.width ? Math.round(canvas.width * stage.height / stage.width) : 0
    if (canvas.height !== h) canvas.height = h
    if (h) ctx.drawImage(stage, 0, 0, canvas.width, h)
  } catch {
    studioMirror = null
    canvas.width = 0
  }
}

/** Read by the Studio monitor at UI cadence, never published per draw. */
export function programStatus() {
  const clip = playback.active?.entry === program.treatment() ? playback.active : undefined
  return {
    active: clip ? {
      cue: clip.entry.cue, switches: clip.entry.switches, ordinal: clip.ordinal, local: clip.local, fragment: clip.fragment,
      seconds: clip.seconds, held: clip.held, available: clip.available, signals: structuredClone(clip.signals),
    } : null,
    weights: { scanlines: stageMask.weights[0], vignette: stageMask.weights[1] },
    fading: !!onStage?.to,
    portrait: clip?.fragment.portrait ? portraitStatus() : null,
    camera: camOverlayStatus(hideOverlay()),
    mask: stageMask.status,
    warning: store.getSnapshot().setWarning,
  }
}

let presetDue: Pick<Cue, 'scene' | 'preset'> | null = null // the cue a fade just began (or cutTo's pick), whose preset goes on once its scene is the edited one
function clearSelection() {
  stopLive()
  const s = store.getSnapshot()
  if (s.shader) setShader(false)
  if (s.panel) setPanel(false)
  presetDue = null
  edits.clear()
  nextScene()
  manualDrop.cancel()
  store.patch({ edited: '', sceneName: '', sceneGenre: null, gazeActive: false, gpuMs: null, nodeErrors: [], due: Infinity, browse: false })
}
/** The preset browser's pick of another scene's preset (ui/Presets.tsx): a cut to that scene, as the Library's, and the
 *  preset (by name) on it once it is the edited one, as a cue's. */
export function cutTo(scene: SceneId, preset: string) {
  if (store.getSnapshot().rehearsal || waitingForPick || !director.cut(scene)) return
  presetDue = { scene, preset }
}
// Only the snapshot matched by readLoss can be offered. Never guess from the newest parked row.
let parkedWorld: SceneDoc | undefined
export const hasParkedWorld = () => !!parkedWorld && library.ready() && !library.rotationError() &&
  !library.rotation().privateIds.includes(parkedWorld.id)
export function recoverWorld() {
  if (!parkedWorld || !hasParkedWorld()) return
  // A fresh draft keeps the suspect quarantined and cannot overwrite a saved scene.
  const id = crypto.randomUUID()
  if (!library.canSaveCopy(id) || library.get(id) || docs.has(id)) return
  docs.set(id, { ...parkedWorld, id, star: false })
  dirty.add(id)
  if (!director.cut(id)) {
    docs.delete(id)
    dirty.delete(id)
    return
  }
  parkedWorld = undefined
  setShader(false)
  waitingForPick = false
  // G on the outgoing scene could create its own shader draft before the cut lands.
  const off = store.subscribe(() => {
    if (store.getSnapshot().edited !== id) return
    off()
    setShader(true)
  })
}

const loaded = library.load().catch((e: unknown) => console.error('library', e))
if (lost)
  void loaded.then(async () => {
    let plan = restorePlan(lost, library)
    for (const id of plan.marks) {
      try { library.mark('rework', id, true) } catch (e) { console.warn('loss mark', e) }
    }
    if (plan.park) {
      try { await aidb.park(plan.park) }
      catch { plan = restorePlan({ ...lost, draft: undefined, missingDraft: true }, library) }
    }
    if (plan.park?.layers.some(l => l.world)) parkedWorld = plan.park
    store.patch({ notice: plan.notice })
  })
// Compile-all at Start (design E2): once the audio context runs (the Start click, or at load when autoplay is allowed)
// and the library is read, every program of the playlist compiles while the loop plays on: the built-ins at once, then
// the user scenes one at a time, each in flight while it compiles (C16: a loss names at most one). The start after a
// loss skips it. plan_camera S1.4 (decision 7): the saved camera reopens at the same moment.
const warmUp = () => {
  void startAngles()
  if (lost) return
  void loaded
    .then(async () => {
      const ids = library.pool(cam.live, store.getSnapshot().camPoints)
      if (!ids.length) return
      await warm(ids.filter(isBuiltin), (n, of) => store.patch({ compiling: `Подготовка ${n}/${of}` }))
      for (const id of ids.filter((id) => !isBuiltin(id))) {
        if (gpu.ended()) break
        if (!pool?.includes(id)) continue
        await warm([id])
      }
    })
    .then(() => store.patch({ compiling: null }))
}
if (ctx.state === 'running') warmUp()
else ctx.addEventListener('statechange', warmUp, { once: true })
const tempo = createTempoSource()
const sync = createSync(tempo)
// The hardware profile (spec R13) sets the governor's scale range. The start detects it (or reads a hand pick) and
// writes nothing to the key.
const boot = startProfile(localStorage.getItem(PROFILE_KEY), renderer)
export const governor = createGovernor(PROFILES[boot.profile])
store.patch({ profile: boot.profile, profilePicked: boot.picked })
/** The status button: the other profile. A hand pick goes to the key; back to the detected one clears it. No measure():
 *  the canvas does not depend on the profile. */
export function switchProfile() {
  const s = store.getSnapshot()
  if (s.recording) return // as KeyQ: nothing changes during REC
  const { profile, picked } = flipProfile(s.profile, renderer)
  if (picked) localStorage.setItem(PROFILE_KEY, profile)
  else localStorage.removeItem(PROFILE_KEY)
  governor.reset(PROFILES[profile])
  store.patch({ profile, profilePicked: picked })
}
const saved = localStorage.getItem(QUALITY_KEY)
let mode: QualityMode = saved === '60-full' || saved === '30' ? saved : '60-adaptive'
let out = outputFor(mode, 0, 0)
let stopRec: (() => Promise<void>) | null = null

// Base size = clientWidth·dpr × clientHeight·dpr, measured on resize, fullscreen and DPR change (design S4). The frame
// applies it, so a change during REC waits for the stop.
function measure() {
  out = outputFor(mode, stage.clientWidth * devicePixelRatio, stage.clientHeight * devicePixelRatio) // live DPR (R1: 1.8)
}
measure()
addEventListener('resize', measure)
document.addEventListener('fullscreenchange', measure)
// A DPR change alone (window moved to another display) fires no resize: watch the current ratio, re-arm on change (MDN).
function watchDpr() {
  const onChange = () => {
    measure()
    watchDpr()
  }
  matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', onChange, { once: true })
}
watchDpr()

/** Audio-clock time of what the room hears now (frame.ts heardAt): a file through our speakers (audioNow); line-in live at
 *  capture, so the context's time plus the capture path's latency. Never the output's: a Bluetooth output misreports it,
 *  and it reads 0 for the first ≈ 0.3 s (dsp_linein_2026-11-16 fix 4). */
let studioInput: AudioNode | null | undefined // undefined = live hub, null = linked but silent
const fileTiming = () => studioInput !== undefined || store.getSnapshot().source?.kind === 'file'
const heard = () => heardAt(fileTiming(), audioNow(), ctx.currentTime, inputLatency())

let holdBefore = false // the hold when the panel or the editor opened (never both: the editor closes the panel)
/** The panel holds the autopilot while open, so the edited scene stays; closing restores the hold from before (E6). */
export function setPanel(open: boolean) {
  const s = store.getSnapshot()
  if (open === s.panel) return
  if (open) holdBefore = s.hold
  const hold = open || holdBefore
  director.setHold(hold)
  store.patch({ panel: open, hold })
}
/** The editor screen (2b, design S1) and the shader editor (vs3 port), one at a time, hold the autopilot the same way
 *  and close the panel, keeping the hold from before the panel or the other screen. Leaving restores it with no cut:
 *  the scene plays on until the autopilot's next switch. */
function setScreen(screen: 'editor' | 'shader', on: boolean) {
  const s = store.getSnapshot()
  if (on === s[screen]) return
  if (on && !s.panel && !s.editor && !s.shader) holdBefore = s.hold
  const hold = on || holdBefore
  director.setHold(hold)
  store.patch({ editor: on && screen === 'editor', shader: on && screen === 'shader', panel: false, hold })
}
export const setEditor = (on: boolean) => setScreen('editor', on)
export function setShader(on: boolean) {
  if (store.getSnapshot().edited) setScreen('shader', on) // before Start there is no scene to edit
}

const presenting = () => document.documentElement.classList.contains('presenting')
function leaveStage() {
  document.documentElement.classList.remove('presenting')
  dispatchEvent(new Event('stageexit'))
  if (document.fullscreenElement === stage) void document.exitFullscreen().catch(() => { /* Esc may have won */ })
}

export async function toggleStage() {
  if (presenting()) return leaveStage()
  document.querySelector<HTMLElement>(':popover-open')?.hidePopover()
  document.querySelector<HTMLElement>('#ui :focus')?.blur()
  document.documentElement.classList.add('presenting')
  try {
    await stage.requestFullscreen({ navigationUI: 'hide' })
  } catch {
    // Keep the clean window view if the browser denies or lacks fullscreen.
  }
}

// The browser can exit on its own, or finish a request after a second press cancelled it.
stage.addEventListener('fullscreenchange', () => {
  if (presenting() !== (document.fullscreenElement === stage)) leaveStage()
})

// Exit before a camera frame or editor can claim the key, even if it opened while hidden.
addEventListener('keydown', (e) => {
  if (!presenting() || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
  if (e.code === 'Tab') {
    e.preventDefault() // No controls to tab to. Keep the stage's exit keys in focus.
    return
  }
  if (e.code !== 'Escape' && (DEBUG || e.code !== 'KeyF')) return
  e.stopImmediatePropagation()
  if (!e.repeat) leaveStage()
}, true)

// Physical keys (e.code), so they work in any layout. Modifier chords stay the browser's (Cmd+F = Find), and a focused
// picker or text field keeps its own keys.
let vHeld = false
document.addEventListener('visibilitychange', manualDrop.discard)
document.addEventListener('visibilitychange', stopLive)
function editing(el: EventTarget | null) {
  return el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement ||
    (el instanceof HTMLElement && el.isContentEditable)
}
function dropAllowed() {
  if (tiles.inStudio()) return midiPadMode()
  const { editor, shader, rehearsal } = store.getSnapshot()
  return !document.hidden && !editor && !shader && !rehearsal && !waitingForPick && !editing(document.activeElement)
}
export function midiPadMode(action: PadAction = 'live') {
  const s = store.getSnapshot()
  const studio = tiles.inStudio()
  const root = studio && document.querySelector<HTMLElement>('.studio')
  const surface = !studio ? 'show' : !root || root.classList.contains('sb') ? 'builder' : root.dataset.pane === 'pads' ? 'pads' : 'set'
  // A fullscreen stage matches :modal too. A dialog above it must still block MIDI.
  const blocked = safeStart || s.needsStart || waitingForPick || document.hidden || editing(document.activeElement) ||
    !!document.querySelector(':modal:not(#stage:fullscreen), [role=dialog], .cf, #pop-set:popover-open :is(form, .cue-fields, [data-confirm]), #pop-midi:popover-open') ||
    (studio && (!document.hasFocus() || gpu.ended() || document.documentElement.classList.contains('midi-learn') ||
      !!document.querySelector('dialog[open], :popover-open, .st-warning [role=group], .st-settings [aria-invalid=true], .st-settings .exact-bars button[type=button]')))
  return padMode(s, surface, blocked, action)
}
export function lookAllowed() {
  return !!onStage && !gpu.ended() && document.hasFocus() && !document.documentElement.classList.contains('midi-learn') &&
    midiPadMode() && playback.active?.fragment.portrait !== 'photo' && playback.outgoing?.fragment.portrait !== 'photo'
}
const audible = () => studioInput === undefined ? !cueDisabled() : !!studioInput && ctx.state === 'running'
const strobeAudio = () => audible() && quietFor < PAUSE && programAnalysis !== 'off'
let fxVisible = false // A release can still be fading after both buttons go dark.
export function stopLive() {
  strobe.stop()
  liveFx.stop()
  fxVisible = false
}
function guardLive() {
  if ((strobe.active || liveFx.glitch || liveFx.invert || fxVisible) && !lookAllowed()) stopLive()
}

let feedback = '', feedbackTimer = 0
export const lookStatus = () => feedback
function reportLook(status: string) {
  feedback = status
  clearTimeout(feedbackTimer)
  feedbackTimer = window.setTimeout(() => { feedback = '' }, 4000)
}

let lastFade = .6
export function setMaskTransition(seconds: number | 'reset' = lastFade) {
  if (seconds === 'reset') {
    lastFade = .6
    seconds = 0
  }
  if (seconds) lastFade = seconds
  masks.seconds = seconds
}
export const maskTransition = () => masks.seconds ? `Через чёрный · ${masks.seconds.toLocaleString('ru')} с` : 'Сразу'

addEventListener('keyup', e => { if (e.code === 'KeyV') vHeld = false })
addEventListener('blur', () => { vHeld = false; manualDrop.discard(); stopLive() })
addEventListener('focusin', guardLive)
export function studioPadKey(code: string) {
  if (tiles.inStudio()) hotkey(new KeyboardEvent('keydown', { code }))
}
addEventListener('keydown', hotkey)
function handPreset(direction: 1 | -1) {
  panel.stepPreset(direction)
  director.handPreset() // the hand wins: the preset autopilot counts its phrase again from here
}
function hotkey(e: KeyboardEvent) {
  if (waitingForPick || e.defaultPrevented || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || editing(e.target)) return
  const { editor, shader, rehearsal } = store.getSnapshot()
  if (tiles.inStudio()) {
    if (['Escape', 'KeyL', 'KeyG', 'KeyE', 'KeyW', 'KeyY'].includes(e.code) || !midiPadMode(padAction(e.code))) return
    if (e.code === 'Space' && (e.target instanceof HTMLButtonElement || document.activeElement instanceof HTMLButtonElement)) return
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
  } else if (rehearsal) return
  // Nothing cuts away from the edited scene (2b S1): on the editor screens only L, G and Esc
  if ((editor || shader) && e.code !== 'KeyL' && e.code !== 'KeyG' && e.code !== 'Escape') return
  switch (e.code) {
    case 'KeyL':
      setEditor(!store.getSnapshot().editor)
      break
    case 'KeyG':
      e.preventDefault() // no text from this keystroke: the shader editor's code field takes the focus as it opens
      setShader(!store.getSnapshot().shader)
      break
    case 'KeyE':
      setPanel(!store.getSnapshot().panel)
      break
    case 'Escape':
      setPanel(false)
      setShader(false)
      store.patch({ browse: false, analysisView: false })
      break
    case 'KeyY': // the analysis screen (ui/Analysis.tsx)
      store.patch({ analysisView: !store.getSnapshot().analysisView })
      break
    case 'KeyW': // the preset browser (ui/Presets.tsx): Q, the donor's key for theirs, is the quality's here
      store.patch({ browse: !store.getSnapshot().browse })
      break
    case 'ArrowLeft':
      director.prev()
      break
    case 'ArrowRight':
      director.next()
      break
    case 'ArrowUp': // the edited scene's presets (presets.ts): ←/→ the scenes, ↑/↓ the looks of one
    case 'ArrowDown':
      e.preventDefault()
      handPreset(e.code === 'ArrowDown' ? 1 : -1)
      break
    case 'MidiVs3PresetNext':
    case 'MidiVs3PresetPrev':
      if (!e.shiftKey && dropAllowed() && onStage && (onStage.to ?? onStage.from) === store.getSnapshot().edited &&
        panel.presetNode()?.ref.startsWith('native/vs3-')) handPreset(e.code === 'MidiVs3PresetNext' ? 1 : -1)
      break
    case 'Space': {
      const hold = !store.getSnapshot().hold
      director.setHold(hold)
      store.patch({ hold })
      break
    }
    case 'KeyT':
      resetCue()
      sync.tap(heard())
      keepManual()
      break
    case 'BracketLeft':
      sync.halve(heard())
      keepManual()
      break
    case 'BracketRight':
      sync.double(heard())
      keepManual()
      break
    case 'Comma':
      sync.nudge(-NUDGE_MS)
      break
    case 'Period':
      sync.nudge(NUDGE_MS)
      break
    case 'KeyB':
      resetCue()
      sync.downbeat(heard())
      break
    case 'KeyD':
      if (onStage && !e.shiftKey && dropAllowed()) manualDrop.press(onStage.to ?? onStage.from)
      break
    case 'KeyM':
      masks.toggle()
      break
    case 'KeyH':
      if (!e.shiftKey && dropAllowed()) masks.toggleVisibility()
      break
    case 'KeyN':
    case 'MidiMaskNext':
      if (!e.shiftKey && dropAllowed()) masks.next(1)
      break
    case 'MidiMaskPrev':
      if (!e.shiftKey && dropAllowed()) masks.next(-1)
      break
    case 'MidiMaskTransition':
      if (!e.shiftKey && midiPadMode()) setMaskTransition(masks.seconds ? 0 : undefined)
      break
    case 'MidiStrobe':
      if (!e.shiftKey && (strobe.active || (lookAllowed() && strobeAudio()))) strobe.toggle()
      break
    case 'MidiGlitch':
    case 'MidiInvert':
      if (!e.shiftKey && lookAllowed()) liveFx.toggle(e.code === 'MidiGlitch' ? 'glitch' : 'invert')
      break
    case 'MidiLookSave':
      if (!e.shiftKey && lookAllowed()) reportLook(saveLook(liveFx))
      break
    case 'MidiLookRecall':
      if (!e.shiftKey && lookAllowed()) {
        const { status, fx, seconds } = recallLook()
        if (fx) {
          liveFx.set(fx)
          setMaskTransition(seconds)
        }
        reportLook(status)
      }
      break
    case 'MidiCamNext':
    case 'MidiCamPrev':
      if (!e.shiftKey && dropAllowed()) takeNextAngle({ live: true, direction: e.code === 'MidiCamNext' ? 1 : -1 })
      break
    case 'MidiCamPosition':
      if (!e.shiftKey && dropAllowed()) cycleCamPosition()
      break
    case 'MidiCamCutout':
      if (!e.shiftKey && dropAllowed()) toggleCamCutout()
      break
    case 'MidiCamFrame':
      if (!e.shiftKey && dropAllowed()) toggleStageFrame()
      break
    case 'MidiCamShape':
    case 'MidiCamShapePrev':
      if (!e.shiftKey && dropAllowed()) cycleStageFrame(e.code === 'MidiCamShape' ? 1 : -1)
      break
    case 'MidiCamTreatment':
    case 'MidiCamTreatmentPrev':
      if (!e.shiftKey && dropAllowed()) {
        const direction = e.code === 'MidiCamTreatment' ? 1 : -1
        if (!sceneCamera.cycle(direction)) cycleCamTreatment(direction)
      }
      break
    case 'MidiCamBackground':
    case 'MidiCamBackgroundPrev':
      if (!e.shiftKey && dropAllowed()) cycleCamBackground(e.code === 'MidiCamBackground' ? 1 : -1)
      break
    case 'KeyX': // every native/text layer on / off (scenes/text.ts)
      showText(!store.getSnapshot().text)
      break
    case 'KeyC': // the camera overlay on / off (camera/overlay.ts); the camera itself stays the Camera menu's: no prompt
      setCamOverlay(!store.getSnapshot().camOverlay)
      break
    case 'KeyA': // the analysis off / back on: a pick against the pending one, committed through the gate (reactions.ts keyA, C10)
      keyA(rx, settings.get())
      break
    // plan_reaction_hotkeys S3.2 (reactions.ts): a key changes a `want` or a pick; reactFrame moves the light, through the gate.
    // S3.4: the chip names `want` at the press (store.reactOff), before any ramp starts; a pick changes no `want`
    case 'Digit1':
      toggle(rx, 'kick')
      store.patch({ reactOff: reactOff(rx) })
      break
    case 'Digit2':
      toggle(rx, 'bass')
      store.patch({ reactOff: reactOff(rx) })
      break
    case 'Digit3':
      toggle(rx, 'snare')
      store.patch({ reactOff: reactOff(rx) })
      break
    case 'Digit4':
      toggle(rx, 'lead')
      store.patch({ reactOff: reactOff(rx) })
      break
    case 'Backquote':
      reset(rx)
      store.patch({ reactOff: reactOff(rx) })
      break
    case 'Digit8':
      pick(rx, 'ours')
      break
    case 'Digit9':
      pick(rx, 'donor')
      break
    case 'Digit0':
      pick(rx, 'vs3')
      break
    case 'KeyP': // the file transport (the overlay's buttons do the same)
      if (store.getSnapshot().source?.kind === 'file') togglePlay()
      break
    case 'KeyV':
      vHeld = true
      break
    case 'NumpadAdd':
    case 'NumpadSubtract':
    case 'Minus':
    case 'Equal':
      if (vHeld) {
        e.preventDefault()
        stepGaze(e.code === 'Equal' || e.code === 'NumpadAdd' ? 1 : -1)
      } else if ((e.code === 'Minus' || e.code === 'Equal') && store.getSnapshot().source?.kind === 'file') {
        player.currentTime += e.code === 'Equal' ? SKIP : -SKIP
      }
      break
    case 'KeyF':
      if (DEBUG) {
        dropAt = f.time // ?debug: one force-flash (a fresh drop → postFor's flash peaks), no cut
        break
      }
      void toggleStage()
      break
    case 'KeyQ':
      if (store.getSnapshot().recording) break // the output size is frozen during REC (design S4)
      mode = nextMode(mode)
      localStorage.setItem(QUALITY_KEY, mode)
      governor.reset()
      measure()
      store.patch({ quality: mode })
      break
    case 'KeyR':
      if (stopRec) {
        void stopRec().then(() => store.patch({ recording: false })) // the size stays frozen until the file is out
        stopRec = null
      } else if (!store.getSnapshot().recording) {
        if (program.trackReserved()) return store.patch({ setWarning: 'Сначала остановите «Трек + сцены».' })
        stopRec = startRecording(stage, recDest.stream.getAudioTracks()[0], VIDEO_BPS)
        store.patch({ recording: true })
      }
      break
  }
}

const energy = createEnergy(ctx.sampleRate, analyser.fftSize)
const magDb = new Float32Array(analyser.frequencyBinCount).fill(-Infinity) // silence until the first read
const wave = new Float32Array(analyser.frequencyBinCount) // the first 512 samples of the analyser's 1024
const attackWave = new Float32Array(analyser4k.fftSize)
const waveL = new Float32Array(analyserL.frequencyBinCount) // S0.2: the per-channel waves (first 512 of each analyser's 1024)
const waveR = new Float32Array(analyserR.frequencyBinCount)
const f: FrameInput = {
  energy: energy.update(magDb, 60), onsets: [], lastOnset: null, audioNow: 0, sync: ZERO_SYNC,
  time: 0, dt: 0, width: 0, height: 0,
}
const src: Sources = {} // binding sources, refilled every frame
// The analysis off (settings.analyser 'off', user 2026-11-21): the scenes hear a steady idle signal. Their frame is f's
// clock and size with the idle spectrum's energy at its running average (level, att 1), no onset and no grid; the audio
// textures carry that spectrum and a flat waveform; the post pass rests. The analysis runs on: a turn back on is instant.
const IDLE_DB = Float32Array.from({ length: analyser.frequencyBinCount }, (_, k) => idleDb((k * ctx.sampleRate) / analyser.fftSize))
const AVERAGE = { bass: 1, mid: 1, treb: 1 }
const IDLE_FRAME = { energy: { bands: createEnergy(ctx.sampleRate, analyser.fftSize).update(IDLE_DB, 60).bands, level: AVERAGE, att: AVERAGE }, onsets: [], lastOnset: null, sync: ZERO_SYNC }
const idle: FrameInput = { ...f }
// S3.3 (reactions.ts frame(), D4): the frame the scenes read while a reaction is muted, with its own energy, level and att
// objects that frame() writes in place: no frame allocates. At rest the scenes read `f` itself.
const heardFrame: FrameInput = { ...f, energy: { bands: f.energy.bands, level: { ...AVERAGE }, att: { ...AVERAGE } } }
const FLAT = new Float32Array(analyser.frequencyBinCount) // a waveform at 0
const REST = { gain: 1, flash: 0 } // postFor at rest
let features = createFeatures() // kick/snare/hats envelopes from the worklet's hits (S1.4)
const history = createHistory() // the analysis screen's record (ui/Analysis.tsx), every frame, open or not
const settings = createSettings(localStorage, ctx.sampleRate) // vjw.audio: the user's sens, the preset pick
// The manual BPM lock (user 2026-11-20): the stored BPM holds the grid's tempo until cleared (sync.ts setManual).
// T, [ and ] move a held one in the sync; it is stored back, so a reload keeps it.
const applyManual = () => sync.setManual(settings.get().bpm ?? 0, sync.point() ? heard() : undefined)
applyManual()
settings.onChange(applyManual)
function keepManual() {
  const bpm = sync.manual()
  if (bpm && bpm !== settings.get().bpm) settings.patch({ bpm })
}
// plan_audio_donor_mode S1.4: the donor-style core runs warm in every mode (spec R4) and writes its syn_* sources into
// src each frame; src.donorMix (0 ours … 1 donor) ramps toward the stored mode in 2 s. Nothing reads them before CP2.
const donor = createDonor(ctx.sampleRate, analyser.fftSize)
const donorIn: DonorIn = { beat: 0, bpm: 0, confidence: 0, kick: false, fired: false, build: 0, peakDb: -Infinity, silent: true } // refilled per frame
let donorMix = settings.get().analyser === 'donor' ? 1 : 0 // a stored donor mode starts at full mix
let donorTarget = donorMix // the previous frame's target: a 0 → 1 turn seeds the core's beat count
const vs3 = createVs3(ctx.sampleRate, analyser2k.fftSize) // the vs3 core (audio/vs3.ts), warm in every mode like the donor's
const vs3Heard = { ...vs3.out } // S3.3 (reactions.ts vs3(), funnel 2): the core's signal with the muted reactions' levels, written in place
const mag2k = new Float32Array(analyser2k.frequencyBinCount) // its bins, dB
const melody = createMelody(ctx.sampleRate, analyser4k.fftSize) // tonal, pitch, voice (dsp_genre_melodic §6), every mode
const mag4k = new Float32Array(analyser4k.frequencyBinCount)
const hits = { kick: 0, snare: 0, hats: 0 } // ?debug: hits drained per drum, printed by the overlay
// plan_reaction_hotkeys S3.1 (rule I-LG1, lightGate.ts): the ONE record of every switch that moves light, for the app's life.
// lightFrame() runs the camera tick (its points write the record) and the key steps (N3: this one array, no literal per
// frame). camPoints is lightFrame's `points`, a function for the app's life: it reads the frame's rAF time from camNow
// (set once per frame) so no closure is made per frame.
const lightGate: LightGate = { last: -Infinity }
// S3.2: the reactions (reactions.ts). The keys above change `want` or a pick; reactFrame is their key step: it moves the ramps
// and commits a pick through the gate (I-LG1), editing = the editor screens (rule 6). A commit is in force by the next frame.
const rx = create()
const reactFrame: Step = (t, gate) => {
  const { editor, shader } = store.getSnapshot()
  const analyser = reactTick(rx, t, { editing: editor || shader, analyser: settings.get().analyser }, gate)
  if (analyser) settings.patch({ analyser })
}
const keys: Step[] = [reactFrame, (t, gate) => camOverlayFrame(t, gate, hideOverlay(), () => admitOnset(flashOnsets, t)),
  (t, gate) => sceneCamera.step(t, gate, GAP, flashOnsets),
  (t, gate) => takeStep(t, gate, f.sync, () => admitTake(flashOnsets, t))] // this frame's grid: frame() sets f.sync before lightFrame
let camNow = 0
const camPoints = () => camTick(camNow, lightGate, checkPicture)
if (DEBUG) Object.assign(window, { __src: src, __settings: settings, __flash: flashOnsets, __lightGate: lightGate, __reactions: rx, __transition: () => transition }) // ?debug: the live binding sources, settings, the flash budget's onsets, the light gate's record, the reactions' state and the fades' transition, for DevTools and browser checks
if (DEBUG) console.info('caps', caps) // ?debug: what this GPU can do (gl/caps.ts, GPU engine 2.1)
// plan_camera CP1 (S1.2b): the camera's harness hooks — mask users, SegmentWorker constructions, frames posted to a
// host; also on the probe and bench pages (their harnesses read it; camGpuMs and camPlateMs fill under ?bench or ?camtimer)
if (DEBUG || /camprobe|bench/.test(location.search))
  Object.assign(window, { __cam: { cam, users: camUsers, hosts: () => camMask.hosts, frames: () => camMask.frames, builds, readCam, readMask, select: selectCamera, gpuMs: camGpuMs, plateMs: camPlateMs, pts: () => camPts, idle: lanesIdle } })

/** S2.5: the worklet's config for the active preset (T1: frame() moves `configured` to it, picked or detected). Sent
 * only when it really changed (ids + Hz, drums and knobs too) — a sens or auto toggle must not re-send. `rev` grows
 * per send; the worklet ignores a `rev <= applied`. */
let rev = 0
let sent = ''
let configured: PresetId = 'default'
// The top bar's preset (activePreset without the scene's genre: a hand pick, else Auto's), the previous frame's: the
// tempo window's and the arrangement's. They follow the music, so a cut to a scene with its own genre (user 2026-11-21)
// moves neither: another window reads another tempo (House's 107–143 BPM candidates on a 174 track: 116), so the grid
// would re-lock or, after a seek, stay hidden; and sub alone in place of sub + reese can read as a breakdown, the cut
// back as its drop.
let song: PresetId = 'default'
function sendConfig() {
  const b = workletBands(settings.get(), configured)
  const key = bandKey(b)
  if (key === sent) return
  sent = key
  configure({ kind: 'config', rev: ++rev, ...b })
}
sendConfig() // start: the first config wakes the band bank (one drum restart blip, contract 3)
settings.onChange(sendConfig) // custom-band edits, preset and sensitivity switches; sens/auto leave the key untouched
const muted = () => store.patch({ muted: settings.get().mute }) // the Calibration tiles dim a muted source
muted()
settings.onChange(muted)
// S4.3: the classifier runs every frame; its pick drives the active preset, the tempo band and the Auto-style remap.
const style = createStyle()
// S5.3: the arrangement detector (build/drop/heat) runs every frame; its output drives the post pass, the frame's
// heat speed, and the drop cut. `dropAt` = seconds since the last confident drop (-Infinity = none yet).
const arrangement = createArrangement()
const dropOutput = createDropOutput()
let trial: ReturnType<typeof createLiveRoute> | undefined
let arrangeOut: ArrangeOut = { build: 0, drop: 0, heat: 0, energy: 0, sparse: false, fired: null, confirmed: null }
let dropAt = -Infinity
let refusedPost = -Infinity
// dsp_phrase_grid_2026-12-13: the last fire's kick on f.time's clock, bar 1 of its square (R1 sets the downbeat there,
// R2 counts the drop cut's shot from it), and the intro hold's start (Rec 4: the first loud frame of a start)
let kickAt: number | undefined
const intro = createIntro()
// The same player survives file changes. Only a pending play or seek on the current input
// may regrid it. A late completion after another CUE cannot move the new first beat.
let source = store.getSnapshot().source
let generation = 0
let revision = 0
let liveStart = 0
type Transport = { generation: number; revision: number }
let resuming: Transport | null = null
let seeking: Transport | null = null
const pending = () => ({ generation, revision })
let changedAt = 0

function cueDisabled() {
  if (studioInput !== undefined) return 'Сначала остановите «Трек + сцены».'
  if (!source) return 'Выберите вход или файл'
  if (ctx.state !== 'running') return 'Запустите звук'
  if (source.kind === 'device') return ''
  if (seeking || player.seeking) return 'Дождитесь конца перемотки'
  if (player.paused || player.ended) return 'Возобновите воспроизведение'
  return resuming || player.readyState < 2 ? 'Дождитесь начала трека' : ''
}

export function resetCue() {
  sync.release()
  store.patch({ cuePosition: null, cueBeat: null, cueDisabled: cueDisabled() })
}

export function markCue() {
  const blocked = cueDisabled()
  if (blocked) return store.patch({ cueDisabled: blocked })
  const t = heard()
  const position = source?.kind === 'file'
    ? player.currentTime - Math.max(0, ctx.currentTime - t) * player.playbackRate
    : t - liveStart
  changedAt = performance.now()
  const point = { generation, revision: ++revision, heard: t, position: Math.max(0, position) }
  const previousBar = sync.cue(point)
  director.rebase(changedAt / 1000, previousBar, !!sync.manual())
  store.patch({ cuePosition: point.position, cueBeat: sync.at(t).bpm ? 0 : null })
}

// A file attack can still be queued for output when its source or position changes.
let inputEpoch = 0
const resetTransport = () => {
  inputEpoch = ctx.currentTime
  playback.drums.reset(inputEpoch)
}
function heardAttack(frameRms: number) {
  const onset = f.onsets.at(-1)
  if (!onset || !director.waitingForBeat() || !(onset.t > inputEpoch && onset.strength > 0) || cueDisabled()) return
  if (source?.kind === 'file' && (player.muted || player.volume === 0)) return
  // A short attack can fall between the meter's 512-sample snapshots, especially while queued for output.
  const n = Math.floor((ctx.currentTime - inputEpoch) * ctx.sampleRate)
  if (n < analyser.fftSize || frameRms <= SILENT_RMS) {
    analyser4k.getFloatTimeDomainData(attackWave)
    const recent = n < attackWave.length ? attackWave.subarray(attackWave.length - n) : attackWave
    if (!(rms(recent) > SILENT_RMS)) return
  }
  return onset.t
}
let programAnalysis = program.audio(settings.get()).analyser
function trackAnalysis() {
  const next = program.audio(settings.get()).analyser
  if (next !== programAnalysis) {
    playback.drums.reset(ctx.currentTime)
    if (next === 'off') {
      strobe.stop()
      trial?.reset()
    }
  }
  programAnalysis = next
}
settings.onChange(trackAnalysis)
ctx.addEventListener('statechange', () => {
  strobe.stop()
  resetTransport()
  if (trial?.mode === 'fx') trial.reset()
})
// A rapid pause/play can queue both events before a single draw. Neither
// event may be skipped just because the player is already playing again.
for (const event of ['pause', 'play', 'seeking', 'seeked']) {
  player.addEventListener(event, () => {
    if (source?.kind !== 'file') return
    if (event === 'pause' || event === 'seeking') strobe.stop()
    if (event === 'seeking' || event === 'seeked') manualDrop.cancel()
    resetTransport()
  })
}
store.subscribe(() => {
  if (cam.live !== playLive || store.getSnapshot().camPoints !== playPts) project()
  if (!program.cues()) playback.clear()
  trackAnalysis()
  const { source: next, liveReturn } = store.getSnapshot()
  const detector = liveReturn === true || liveReturn === 'fx' ? liveReturn : undefined
  if (detector !== trial?.mode) trial = detector ? createLiveRoute(detector) : undefined
  if (next === source) return
  source = next
  strobe.stop()
  manualDrop.cancel()
  resetTransport()
  generation++
  trial?.reset()
  changedAt = performance.now()
  liveStart = next?.kind === 'device' ? heard() : 0
  resuming = next?.kind === 'file' ? pending() : null
  seeking = null
  resetCue()
})
const status = () => store.patch({ cueDisabled: cueDisabled() })
ctx.addEventListener('statechange', status)
player.addEventListener('loadeddata', status)
player.addEventListener('pause', e => {
  if (source?.kind !== 'file' || e.timeStamp < changedAt) return
  trial?.reset()
  if (!player.paused) return
  resuming = pending()
  resetCue()
})
player.addEventListener('seeking', e => {
  if (source?.kind !== 'file' || e.timeStamp < changedAt) return
  trial?.reset()
  seeking = pending()
  resetCue()
})
function regrid(token: Transport | null) {
  if (!token || token.generation !== generation || token.revision !== revision) return false
  tempo.seek(ctx.currentTime) // the worklet clock stamps the ODF and onsets
  director.resetClock()
  sync.seek()
  return true
}
player.addEventListener('play', e => {
  if (player.paused || e.timeStamp < changedAt || !regrid(resuming)) return
  resuming = null
  status()
})
player.addEventListener('seeked', e => {
  if (player.seeking || e.timeStamp < changedAt || !regrid(seeking)) return
  seeking = null
  trial?.reset()
  arrangement.seek(performance.now() / 1000)
  intro.seek()
  director.intro(null)
  status()
})
// energy.ts's 30 Hz–16 kHz log grid: the first band at/above 4 kHz; `high` = the sum of those bands (S5.3).
const highStart = Math.ceil((BAND_COUNT * Math.log(4000 / 30)) / Math.log(16000 / 30))
let styleOut: StyleOut = { detected: null, scores: { dnb: 0, dubstep: 0, techno: 0 }, confidence: 0 } // before the first update: __style reads it
const remap = createRemap() // the 2 s crossfade of the Auto-style map (design C5)
const styledOut: Sources = {} // restyle's output, allocated once
const hits8: Hit[] = [] // recent hits, newest last: the classifier's 8 s kick/hat counts
let analysisEpoch = -Infinity
export const studioTrackLink = {
  ctx, program,
  route(node?: AudioNode | null) {
    selectAnalysis(node)
    studioInput = node
    resetTransport()
    analysisEpoch = inputEpoch
    onsetQueue.length = hitQueue.length = odfQueue.length = featQueue.length = hits8.length = 0
    f.onsets = []
    f.lastOnset = null
    features = createFeatures(analysisEpoch)
    tempo.seek(analysisEpoch) // sync.seek() would discard the operator's CUE
    trial?.reset()
    arrangement.seek(performance.now() / 1000)
    dropAt = -Infinity
    kickAt = undefined
    strobe.stop()
    manualDrop.cancel()
    status()
  },
}
if (DEBUG) Object.assign(window, { __styled: styledOut, __style: () => styleOut }) // ?debug: the styled overlay and detection (S4.3)
let last = 0
let quietFor = 0 // s the input has sat at or under SILENT_RMS (PAUSE)
let scale = 0 // the applied internal scale
let tick = 0
let badgeAt = -Infinity
let lastBand: Band | null = null // the last tempo range applied (S3.2): a band change sets it, and only then snaps
let switched = 0 // director.switches() as the previous frame left it: a new count is a switch (a fade, or none: C5)
let trackAt = -1 // the previous frame's file time, s (no file: -1), for the time-code cues
// ?debug (c) metrics (S5.4): each onset's distance to the grid before it corrects it, and time to confident.
const offsets: number[] = [] // ms, the last 64 onsets within ±⅛ beat
let lastHeard = 0
let locked = false // the previous frame had a grid
let firstOnset: number | null = null // the first onset since the grid was last gone
let toConfident: number | null = null

/** T1: a file is heard through our speakers ≈ the output latency after the worklet stamps its onset, so a file's
 *  onsets (and hits) wait in the queue until audible. Line-in is heard live in the room: they apply on arrival. */
function drain<T extends { t: number }>(q: T[]): T[] {
  const held = fileTiming() ? q.findIndex((o) => o.t > f.audioNow) : -1
  return q.splice(0, held < 0 ? q.length : held).filter((o) => studioInput !== null && o.t > analysisEpoch && f.audioNow - o.t < STALE)
}

function frame(now: number) {
  guardLive()
  if (strobe.active && !strobeAudio()) strobe.stop()
  if (gpu.ended()) return
  requestAnimationFrame(frame)
  if (waitingForPick) return
  if (out.everyOtherFrame && tick++ % 2) return // 30: every other rAF; a skipped one does no work
  const start = performance.now()
  const s = mode === '60-adaptive' ? governor.scale : 1
  // Frozen during REC: resizing the canvas mid-recording corrupts the MP4 (S1.2). A change waits for the stop.
  if (!store.getSnapshot().recording && (stage.width !== out.w || stage.height !== out.h || s !== scale)) {
    setOutput(out.w, out.h, s)
    scale = s
  }
  f.dt = last ? (now - last) / 1000 : 0
  last = now
  f.time = now / 1000 // the monotonic seconds clock (rAF's now): the arrangement's `now`
  analyser.getFloatFrequencyData(magDb)
  analyser.getFloatTimeDomainData(wave)
  analyserL.getFloatTimeDomainData(waveL)
  analyserR.getFloatTimeDomainData(waveR)
  // This snapshot governs the entire draw, including gain() after a cue changes analysis.
  const st = program.audio(settings.get())
  const linked = studioInput !== undefined
  const dropMode = linked ? false : store.getSnapshot().liveReturn
  const off = st.analyser === 'off'
  if (off) setAudio(IDLE_DB, FLAT, FLAT, FLAT)
  else setAudio(magDb, wave, waveL, waveR)
  const frameRms = rms(wave) // arrange's `total`
  // ponytail: the first 512 of each analyser's 1024 samples, ≈ 64 % of a 60 fps frame's (32 % at 30): a lone over can
  // slip by, a clipping feed cannot. Read all 1024 if a single over must light CLIP.
  meter.update(waveL, waveR, f.time)
  quietFor = frameRms <= SILENT_RMS ? quietFor + f.dt : 0
  const paused = studioInput === null || quietFor >= PAUSE
  f.energy = energy.update(magDb, 1 / f.dt, paused) // first frame: dt 0 → fps ∞ → averages hold
  f.audioNow = heard() // the onsets' clock: a line-in onset's age runs from its capture, not from the output's lag
  f.onsets = drain(onsetQueue)
  f.lastOnset = f.onsets.at(-1) ?? f.lastOnset
  const route = !linked && trial && !off && source && (trial.mode !== 'fx' || ctx.state === 'running') &&
    (source.kind !== 'file' || (!player.paused && !player.seeking)) ? trial : null
  let kickThisFrame = false, otherHit = false
  for (const h of drain(hitQueue)) {
    playback.drums.hit(h)
    features.hit(h)
    history.hit(h.drum)
    if (DEBUG) hits[h.drum]++
    hits8.push(h) // S4.3: the classifier's 8 s kick/hat window (newest last)
    if (h.drum === 'kick') kickThisFrame = true // S5.3: a kick was drained this frame
    else if (route) otherHit = true
  }
  // S2.4: work the feat batches through every hop up to the heard time (a file's audioNow, line-in the newest) before
  // fill() reads the sustained sources and the u:* bands.
  for (const m of featQueue.splice(0)) if (studioInput !== null) features.push(m)
  features.at(fileTiming() ? f.audioNow : Infinity, paused)
  // S4.3: the classifier runs every frame; its pick (or a manual pick) sets the active preset, which drives the tempo
  // band (S3.2) and the band configs (features.fill). f.sync here is the previous frame's grid — fine for a smoothed score.
  const cutoff = f.audioNow - HIT_WINDOW_S
  while (hits8.length && hits8[0].t <= cutoff) hits8.shift()
  let kick8 = 0
  let hat8 = 0
  for (const h of hits8) if (h.drum === 'kick') kick8++; else if (h.drum === 'hats') hat8++
  const eb = f.energy.bands
  let total = 0
  for (let i = 0; i < eb.length; i++) total += eb[i]
  const [fdn, fdu, fte] = tempo.families([PRESETS.dnb.bpm!, PRESETS.dubstep.bpm!, PRESETS.techno.bpm!], sync.manual()) // the genres always have a band; a manual BPM is their evidence
  const lvl = f.energy.level
  // S5.3: the arrangement runs every frame (before style.update, so its freeze can hold through a breakdown: those
  // lack drums). low = the kick-gated sustained bass (bands.ts `held`; sub alone under a 4/4 preset, as `cuts` the
  // previous frame's `song`'s), high = the log grid's ≥ 4 kHz bands, total = the frame's RMS (the −60 dBFS silence floor
  // lives in arrange.ts), cuts = the previous frame's `song`'s.
  let high = 0
  for (let i = highStart; i < BAND_COUNT; i++) high += eb[i]
  arrangeOut = arrangement.update({ low: PRESETS[song].low === 'sub' ? features.raw.sub : features.raw.sub + features.raw.reese, high, total: frameRms, kick: kickThisFrame, beat: f.sync.confidence >= 0.3 ? f.sync.beat : null, cuts: cutsOn(PRESETS[song], tempo.free()), now: f.time })
  const liveDrop = route?.update(f.time, kickThisFrame, otherHit, eb[0] + eb[5], frameRms, high, arrangeOut.fired !== null, arrangeOut.drop)
  const drop = dropOutput(dropMode, off, arrangeOut, liveDrop)
  const { eligibleFire } = drop
  if (arrangeOut.fired !== null) {
    if (drop.fired) director.fired(f.time) // the preset autopilot leaves the drop its bar, cut or not
    // R1: the drop's kick is the downbeat (as B; on a grid at the arrangement's lock, ≥ .3), before this frame's phase
    const k = dropKick(hits8, f.audioNow)
    if (!linked && k !== null && f.sync.confidence >= 0.3) sync.downbeat(k)
    kickAt = k === null ? undefined : f.time - (f.audioNow - k)
  }
  const freeze = (lvl.bass < SILENCE && lvl.mid < SILENCE && lvl.treb < SILENCE) || arrangeOut.sparse
  styleOut = style.update(styleIn({ kick8, hat8, bpm: f.sync.bpm, confidence: f.sync.confidence, wobble: features.raw.wobbleDepth, bass: total > 0 ? (features.raw.sub + features.raw.reese) / total : 0, families: { dnb: fdn, dubstep: fdu, techno: fte }, freeze }), now / 1000)
  // A manual pick (incl. the ?preset= dev hook) locks the classifier; else the on-stage scene's genre (the store's, as
  // the previous frame left it); else Auto follows `detected`. The worklet, the fill and the Auto-style map take it;
  // the tempo window and the arrangement keep `song`.
  const pin = DEBUG_PRESET ? { ...st, pick: DEBUG_PRESET } : st
  song = activePreset(pin, styleOut.detected)
  const active = activePreset(pin, styleOut.detected, store.getSnapshot().sceneGenre)
  if (active !== configured) {
    configured = active
    sendConfig() // T1: Dubstep's floors and reese band follow Auto too; a scene's genre re-sends on its cut and back
  }
  // S3.2: the top bar's band drives the tempo range; a change snaps the running grid one octave toward it. A manual BPM
  // skips both until cleared, so a band change made meanwhile applies then.
  const band = PRESETS[song].bpm
  if (band !== lastBand && !sync.manual()) {
    lastBand = band
    tempo.setRange(band)
    const g = f.sync.bpm
    if (band && g) {
      const snap = snapOctave(g, band)
      if (snap === 'double') sync.double()
      else if (snap === 'halve') sync.halve()
    }
  }
  features.fill(src, f.dt, st, PRESETS[active])
  const t = f.audioNow
  const { beat: b0, bpm: bpm0 } = f.sync // last frame's grid, before this frame's onsets correct it
  // paused: silent ODF, so the tempo's start settle (tempo.ts) arms on a line-in's noise floor too (its ODF is level-free)
  for (const batch of odfQueue.splice(0)) {
    const b = freshOdf(batch, analysisEpoch)
    if (b) tempo.pushOdf(paused ? b.values.fill(0) : b.values, b.t0, b.hop)
  }
  for (const o of f.onsets) {
    if (DEBUG && bpm0) {
      const x = b0 + ((o.t - lastHeard) * bpm0) / 60
      const d = Math.abs(x - Math.round(x))
      if (d <= 1 / 8 && offsets.push((d * 60000) / bpm0) > 64) offsets.shift()
    }
    tempo.push(o)
    sync.feed(o)
  }
  f.sync = sync.at(t)
  if (sync.point()) {
    const beat = f.sync.bpm ? Math.max(0, Math.floor(f.sync.beat)) : null
    if (store.getSnapshot().cueBeat !== beat) store.patch({ cueBeat: beat })
  }
  lastHeard = t
  if (DEBUG) {
    if (!f.sync.bpm) {
      if (locked) firstOnset = toConfident = null
      firstOnset ??= f.onsets[0]?.t ?? null
    } else if (toConfident === null && firstOnset !== null && f.sync.confidence >= CONFIDENT) toConfident = t - firstOnset
    locked = f.sync.bpm > 0
  }
  // A time-code cue (setlist.ts `time`): the playing file crossing its track time (a seek forward too) starts it at once
  const tt = store.getSnapshot().source?.kind === 'file' ? player.currentTime : -1
  const armedCues = program.cues()
  const timed = !linked && tt > trackAt && armedCues?.findLast((c) => c.time !== undefined && trackAt < c.time && c.time <= tt)
  if (timed) director.jump(timed, true)
  trackAt = tt
  if (!linked && intro.frame(store.getSnapshot().source, frameRms, f.dt)) director.intro(f.time)
  const afterTrack = program.trackFrame()
  const shot = director.update(f.time, f.sync, !linked && eligibleFire, linked ? undefined : heardAttack(frameRms))
  const currentCue = director.cue()
  if (director.switches() !== switched) store.patch({ setWarning: '' })
  const previous = program.treatment()
  program.afterUpdate(currentCue)
  afterTrack?.()
  onStage = shot
  if (!shot) {
    sceneCamera.clear()
    stopLive()
    if (store.getSnapshot().edited) clearSelection()
    playback.clear()
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.disable(gl.SCISSOR_TEST)
    gl.colorMask(true, true, true, true)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if (safeStart) waitingForPick = true
    return
  }
  const clip = playback.step(shot, currentCue, director.switches(), program.treatment(), previous, program.cues())
  sceneCamera.stage(shot, director.switches() !== switched)
  if (director.switches() !== switched) {
    switched = director.switches()
    const cue = currentCue?.of // an armed set: the cue this switch begins, faded into or (its scene on stage) not
    const others = transitions.filter((id) => id !== transition) // empty with one transition: it stays
    if (cue?.transition && transitions.includes(cue.transition)) setTransition((transition = cue.transition))
    else if (others.length) setTransition((transition = others[Math.floor(Math.random() * others.length)]))
    presetDue = cue?.preset ? cue : null
    if (cue) program.switches(cue, settings, showText)
    trackAnalysis()
  }
  // Between fades: the next scene built, the others freed (E2). The editor holds, so no next scene (a ring costs 62 MB).
  // A user scene built ahead is the one in flight (C16).
  if (!shot.to) {
    const next = safeStart || store.getSnapshot().editor ? undefined : director.peek()
    prepare(!next || next === shot.from ? [shot.from] : [shot.from, next])
    if (gpu.ended()) return
  }
  // S4.3: Auto-style. The built-ins' bindings are remapped through the active preset's map with a 2 s crossfade;
  // Auto off (or Default) is a fade back to {} — their own sources.
  const [rmFrom, rmTo, rmW] = remap.frame(st.auto ? PRESETS[active].map : {}, f.dt)
  src.build = arrangeOut.build // S5.3: expose the arrangement as binding sources (the UI lists them in S6.3)
  src.drop = arrangeOut.drop
  src.energy = arrangeOut.energy // P2: the section level (dsp_formula_review_2026-11-17)
  // plan_reaction_hotkeys S3.1 (I-LG1, N2): one light frame, on real seconds (not the music clock). The vs2 mix (last frame's
  // value) against its target in force closes the gate first (rule 3); then the camera tick (plan_camera S1.2b D1: the host's
  // life + its GL, and the points' steps and textures, before render() and presence), then the overlay's switch, mask handle
  // and stage slot (keys).
  const donorOn = (off ? st.resume : st.analyser) === 'donor' ? 1 : 0 // Off holds the mix it returns to
  camNow = now
  lightFrame(lightGate, now / 1000, donorMix, donorOn, RAMP, camPoints, keys)
  src.presence = presence(camGate.area) // S1.1 (design D3): the gate's held area — stable through flood/strobe; rests at 0 with no camera
  fill(pts, cam.xf, src) // tracking P6 (S4.4): the 15 point sources, after camTick's ramps; gain() idles them with the analysis off (C9)
  // S1.4 (donor mode): the core on this frame's grid, kick, arrangement, held peak and the instant silence test (G1, not
  // PAUSE's 1 s), then the mix; both on the unscaled dt. A turn to donor counts the core's beats on from our grid's.
  if (donorOn > donorTarget) donor.seedBeat(Math.floor(f.sync.beat))
  donorTarget = donorOn
  donorIn.beat = f.sync.beat
  donorIn.bpm = f.sync.bpm
  donorIn.confidence = f.sync.confidence
  donorIn.kick = kickThisFrame
  donorIn.fired = arrangeOut.fired !== null
  donorIn.build = arrangeOut.build
  donorIn.peakDb = meter.db
  donorIn.silent = frameRms <= SILENT_RMS
  donor.update(magDb, wave, f.dt, donorIn, src)
  analyser2k.getFloatFrequencyData(mag2k)
  vs3.update(mag2k, f.dt)
  vs3Live.s = st.analyser === 'vs3' ? reactVs3(rx, vs3.out, vs3Heard) : null // the vs3 scenes hear it (vs3/host.ts, gl/engine.ts), through funnel 2; the rest as ours
  analyser4k.getFloatFrequencyData(mag4k)
  const mel = melody.update(mag4k, f.dt, paused)
  src.tonal = mel.tonal
  src.voice = mel.voice
  if (!off) src.pitch = mel.pitch // Off holds the key colour where it was (gain() leaves it)
  src.donorMix = donorMix = mixStep(donorMix, donorOn, f.dt)
  if (donorMix > 0) setDonorSpectrum(donor.spectrum) // S3.2: syn_Spectrum's donor half at this frame's mix; ours uploads nothing
  const wallDt = f.dt // the stage mask follows the beat before heat speeds the layers
  if (!off) f.dt *= 1 + 0.5 * arrangeOut.heat // heat speeds the frame; fill and remap above used the unscaled dt (recomputed next frame)
  const photo = clip?.fragment.portrait === 'photo'
  if (photo) liveFx.stop()
  dropAt = postEpoch(dropAt, f.time, drop.fired, photo || drop.clearFlash)
  // A confident drop cuts once confirmed (0.5 s on, D3′), unless LOCK/panel, or an armed set: its cues hold the bars.
  // R2: the shot counts from the drop's kick, not from this frame (+0.6 bar after the impact); a fade begun on the
  // drop's line already shows its change (director.drop)
  if (!linked && !safeStart && !armedCues && !off && shouldCut(drop.confirmed, store.getSnapshot().hold)) {
    director.drop(kickAt)
    sceneCamera.stage(shot)
  }
  // S5.3: the live heat post pass (postFor at rest = identity: the engine skips it).
  const post = off || photo ? REST : postFor(arrangeOut.heat, dropAt > 0 ? f.time - dropAt : Infinity, f.sync.beat, f.sync.bpm, f.sync.confidence)
  sources(f, src)
  // the analysis screen's frame: the detectors as they read it, before the user's gain and mute and Off (a file's own
  // clock while it plays: the overview); ⚡ as the previous render's budget left it
  history.frame(f.time, src, f.sync, arrangeOut, flashOnsets, store.getSnapshot().source?.kind === 'file' && !player.paused ? player : null)
  src.drop = drop.level
  if (drop.muteBang) src.syn_PrimeBang = 0
  gain(src, st) // the Sources tab's gain and mute, on every source once all are in, before anything reads them; off: all 0
  apply(rx, src) // S3.2 funnel 1 (reactions.ts): the muted reactions' sources × their g, after gain() so both multiply; at rest it writes nothing
  const strength = clip && playback.sample(src, !off && audible(), st.mute, wallDt)
  const styled = restyle(src, rmFrom, rmTo, rmW, styledOut) // after gain(): the built-ins read the muted sources too
  analysis.off = off // every binding bypassed: a bound input reads its stored value (live.ts)
  const fs = off ? Object.assign(idle, f, IDLE_FRAME) : reactBands(rx, f, heardFrame) // what the scenes read; D4: the natives' band levels through the reactions
  if (store.getSnapshot().editor || tiles.inStudio()) {
    tiles.frame(fs, src, wallDt, out.everyOtherFrame, document.hidden || store.getSnapshot().recording)
  }
  if (gpu.ended()) return
  const id = shot.to ?? shot.from // the incoming scene as soon as a fade starts: the name shown, the scene edited
  const { doc, errors } = live(id)
  const snap = store.getSnapshot()
  if (id !== snap.edited) {
    edits.clear() // undo is per edited scene (design S3): open, Save as, the autopilot
    nextScene() // and the AI's rev moves on: a base read on the last scene never passes here (plan 10.3)
  }
  const genre = doc.genre ?? null // its genre profile: the next frame puts it in force, the audio chip names it
  if (doc.name !== snap.sceneName || id !== snap.edited || genre !== snap.sceneGenre) store.patch({ sceneName: doc.name, edited: id, sceneGenre: genre })
  if (presetDue?.scene === id) {
    // the cue's preset (presets.ts, by name) onto its scene, as the preset picker would; one gone since: none. Before
    // the render, so the scene's first frame is the preset's. It glides on the scene on stage (a cue of the same
    // scene); one coming in starts at it (the donor's rule: the scene change is the transition).
    const { preset } = presetDue
    const t = panel.presetNode()
    const p = t?.list.find((x) => x.name === preset)
    if (t && p) panel.setValues(t.path, p.values, id === snap.edited && !currentCue?.trackJump)
    else if (preset && currentCue && !currentCue.suspended) store.patch({ setWarning: `Пресет «${preset}» недоступен. Оставлен текущий вид.` })
    presetDue = null
  }
  const gazeActive = id === 'builtin:slit-vision' && doc.layers.some(l => l.gen.ref === 'native/slit-vision' && l.gen.values?.gaze && !l.gen.values.gazeMode)
  if (gazeActive !== snap.gazeActive) store.patch({ gazeActive })
  fs.dropTarget = drop.permit === undefined ? undefined : drop.permit && src.drop > 0 ? id : null
  const stageCue = currentCue?.suspended ? undefined : clip?.fragment ?? currentCue?.of
  const changingMask = stageMask.pending
  stageMask.step(wallDt, fs.sync.bpm, fs.dropTarget === null ? 0 : src.drop, f.time, flashOnsets, stageCue, strength)
  // A simultaneous drop pays first. Keep a refused peak's tail dark even if the pad is released.
  if (strobe.active && post.flash && dropAt === f.time && flashOnsets.at(-1) !== f.time &&
    !admitOnset(flashOnsets, f.time, undefined, true)) refusedPost = dropAt
  const pulse = strobe.frame(f.time, f.sync, flashOnsets, paused || off || photo, changingMask || stageMask.pending)
  if (post !== REST) post.flash = Math.max(dropAt === refusedPost ? 0 : post.flash, pulse)
  if (manualDrop.pending && !dropAllowed()) manualDrop.discard()
  manualDrop.frame(id, f.time, st)
  const { glitch, invert } = liveFx
  const fx = liveFx.frame(f.time, flashOnsets)
  if (glitch !== liveFx.glitch || invert !== liveFx.invert) reportLook('Лимит вспышек. Эффект не включён.')
  fxVisible = !!(fx.glitch || fx.invert)
  render(shot, fs, src, styled, fxVisible ? { ...post, fx } : post, clip, playback.outgoing) // sets fs.width/height to the internal size
  if (studioMirror) copyStage(studioMirror) // before WebGL discards the drawing buffer
  governor.frame(now, performance.now() - start, gpuMs.get(id)) // fed only on rendered frames; GPU3D N4: + the scene's GL ms
  if (now - badgeAt >= BADGE_MS) {
    badgeAt = now
    const bpm = Math.round(f.sync.bpm * 10) / 10
    const ms = gpuMs.get(id)
    const prev = store.getSnapshot().nodeErrors
    const c = currentCue
    store.patch({
      quality: mode, scale, drops: governor.drops, bpm, confident: f.sync.confidence >= CONFIDENT,
      gpuMs: ms === undefined ? null : Math.round(ms * 10) / 10, // the panel's GPU hint
      nodeErrors: errors.join('\n') === prev.join('\n') ? prev : [...errors], // a new array only when they changed
      style: { detected: styleOut.detected, confidence: styleOut.confidence }, // S4.3: the badge reads it at 4×/s
      clip: meter.clip, // the input meter's CLIP light and hint (latched 1.5 s, so 4×/s never misses one)
      clipHint: meter.hint,
      cue: c ? `${readout(c.authoredIndex, c.authoredCount, c.left, c.sure)}${c.reason ? ` · ${c.reason}` : ''}` : '',
      setMask: maskStatus(stageMask.status),
      due: director.due(), // the ⟳ chip's countdown (ui/Autopilot.tsx)
    })
    if (DEBUG) {
      const o = offsets.slice().sort((a, b) => a - b)
      const med = o[o.length >> 1] ?? NaN
      const p95 = o[Math.floor(o.length * 0.95)] ?? NaN
      // ?debug meters: sub, reese, wobble and the u:* custom bands as fill() left them in src (rounded, so a quiet
      // track does not churn the snapshot 4×/s).
      const bands: Record<string, number> = {}
      for (const id of ['sub', 'reese', 'wobble', ...settings.get().custom.map((b) => b.id)]) bands[id] = Math.round(src[id] * 1000) / 1000
      store.patch({ debugSync: { med, p95, toConfident, confidence: f.sync.confidence, hits: { ...hits }, bands } })
    }
  }
}
requestAnimationFrame(frame)
export { director, history, meter, src, settings } // ?bench drives the autopilot (bench.ts); the Sources tab reads `src`/`settings` live (S6.1), the overlay `meter`, the analysis screen `history`
