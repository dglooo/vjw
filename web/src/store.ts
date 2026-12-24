import type { Drum } from './audio/drums'
import type { DropMode } from './audio/liveReturn'
import type { Angle, AngleState, Timing } from './camera/angles'
import { AUTOPILOT, type Autopilot } from './director'
import type { Genre, PresetId } from './audio/presets'
import type { SceneId } from './doc'
import type { Profile, QualityMode } from './quality'
import type { Reaction } from './reactions'

// Engine → UI snapshot for useSyncExternalStore (design S1). Fields may be added later, never renamed.
export interface UiSnapshot {
  devices: { id: string; label: string }[]
  source: { kind: 'device'; id: string } | { kind: 'file'; name: string } | null
  needsStart: boolean
  sceneName: string
  liveReturn: DropMode // session only: false = ordinary, true = legacy Return
  gazeActive: boolean
  gazeFace: number
  gazeAuto: boolean
  bpm: number
  cueDisabled: string
  cuePosition: number | null
  cueBeat: number | null
  confident: boolean
  hold: boolean
  recording: boolean
  quality: QualityMode
  scale: number
  drops: number
  compiling: string | null // 'compiling 7/41' while Start compiles every program (plan S2.5), null when done
  // ?debug only, 10 Hz: input RMS per channel; output underruns so far (null without AudioContext.playbackStats)
  debug: { l: number; r: number; settings: MediaTrackSettings | null; underruns: number | null } | null
  // ?debug only, 4×/s: |grid − onset| (ms) over the last 64 onsets on the grid, s from the first onset after bpm 0 to
  // confident, and the confidence itself (S5.4, the Q4 metrics on the rig); hits drained per drum so far (S1.4)
  debugSync: { med: number; p95: number; toConfident: number | null; confidence: number; hits: Record<Drum, number>; bands: Record<string, number> } | null
  // The effects panel (design E6, contract CP5):
  panel: boolean // open (key E)
  worldRev: number // World controls update without remounting the layer stack during a drag
  editRev: number // +1 per structural edit: the panel re-renders on it, never per frame
  edited: SceneId // the scene it edits: the current one, the incoming one during a fade
  sceneGenre: PresetId | null // that scene's genre profile (doc.ts `genre`), null: none; app.ts puts it in force under no hand pick
  gpuMs: number | null // that scene's GPU median in ms, 4×/s; null without a GPU timer
  nodeErrors: string[] // that scene's build errors (unknown refs, compile logs, bad bindings)
  style: { detected: Genre | null; confidence: number } // the classifier's pick, 4×/s (S4.3); the badge reads it (S6.2)
  editor: boolean // the editor screen (2b, design S1): key L or the bar button, set through app.ts `setEditor`
  shader: boolean // the shader editor (vs3 port): key G or the bar button, set through app.ts `setShader`; never with `editor`
  // The camera line (plan_camera S1.4), published by camera.ts: the labelled videoinputs, the pick (null = Off),
  // cam.live / cam.video / cam.error, and camFail: the last pick's failure (its DOMException name), null at the next pick
  cameras: { id: string; label: string }[]
  camera: UiSnapshot['source']
  camLive: boolean
  camVideo: boolean
  camError: string | null
  camFail: string | null
  // The Camera Mixer (camera/angles.ts publishes it): its angles, each with what its source does and why its last open failed;
  // the index of the one on air (-1: none), of the main one and of the one that a take waits for; when a take cuts
  angles: (Angle & { state: AngleState; fail: string | null })[]
  camAir: number
  camMain: number
  camPending: number | null
  camTiming: Timing
  // The input meter (dsp_linein_2026-11-16 fix 5), 4×/s: CLIP lit (a sample ≥ −0.3 dBFS in the last 1.5 s), and the
  // hint (clips spread over > 1 s). The level itself never goes through React: the overlay reads app.ts `meter` per frame.
  clip: boolean
  clipHint: boolean
  muted: readonly string[] // the Sources tab's muted source ids (audio settings), for the Calibration tiles
  text: boolean // the app-wide text switch (scenes/text.ts showText, key X): off, every native/text layer is hidden
  // The camera overlay over every scene (camera/overlay.ts, key C): on / off and its look, a LOOKS key. Kept in
  // vjw.camOverlay and vjw.camLook; camera/overlay.ts reads both at import (setCamOverlay, setCamLook)
  camOverlay: boolean
  camLook: string
  // The hand + face points switch (tracking rev 2 §R5, D11): one Camera menu row, kept in vjw.camPoints; camera.ts
  // setCamPoints. ptsError: the points host's last failure, null after the next good points message
  camPoints: boolean
  ptsError: string | null
  armedSet: number | null // the set list's (ui/SetList.tsx): the armed set's index in library.sets(); null: the playlist plays
  rehearsal: boolean // private Studio arm, including pending entry
  rehearsalText?: boolean
  setWarning: string
  setMask: string // effective cue mask or pending release, sampled with the cue badge
  cue: string // its cue on stage as the bar reads it (setlist.ts readout), 4×/s; '' unarmed
  browse: boolean // the preset browser (ui/Presets.tsx): key W or the bar picker's Browse; Esc, W or a pick closes it
  analysisView: boolean // the analysis screen (ui/Analysis.tsx): key Y or the bar's Analysis on the Calibration scene; Esc or Y closes it
  autopilot: Autopilot // the playlist's shot length (director.ts), read by app.ts's director every frame; the bar's ⟳ chip sets it (ui/Autopilot.tsx: vjw.autopilot)
  due: number // the director's due(), 4×/s: the bars or seconds to its next timed switch; Infinity: none
  notice: string | null // stage S (app.ts): what the reload after a GPU loss marked and parked; null once OK'd
  profile: Profile // the hardware profile (spec R13, app.ts): detected at every start, flipped by the status button
  profilePicked: boolean // a hand pick (localStorage vjw.profile), not the detected one
  reactOff: readonly Reaction[] // the audio chip's muted reactions (reactions.ts off(): names `want`, so at the press); memory only, a reload starts with all four on; never the Sources tab's `muted`
}

let snap: UiSnapshot = {
  devices: [], source: null, needsStart: true, sceneName: '', bpm: 0, confident: false,
  cueDisabled: 'Выберите вход или файл', cuePosition: null, cueBeat: null,
  liveReturn: false, gazeActive: false, gazeFace: 0, gazeAuto: false,
  hold: false, recording: false, quality: '60-adaptive', scale: 1, drops: 0, compiling: null, debug: null, debugSync: null,
  panel: false, worldRev: 0, editRev: 0, edited: '', sceneGenre: null, gpuMs: null, nodeErrors: [], style: { detected: null, confidence: 0 },
  editor: false, shader: false, cameras: [], camera: null, camLive: false, camVideo: true, camError: null, camFail: null,
  angles: [], camAir: -1, camMain: 0, camPending: null, camTiming: 'now',
  clip: false, clipHint: false, muted: [], text: true, camOverlay: false, camLook: '', camPoints: false, ptsError: null, armedSet: null, rehearsal: false, setWarning: '', setMask: '', cue: '', browse: false,
  analysisView: false, autopilot: AUTOPILOT, due: Infinity, notice: null, profile: 'light', profilePicked: false, reactOff: [],
}
const subs = new Set<() => void>()

export const store = {
  subscribe(cb: () => void): () => void {
    subs.add(cb)
    return () => subs.delete(cb)
  },
  getSnapshot: (): UiSnapshot => snap,
  /** Replaces the snapshot object only if a value changed (cached-snapshot rule). */
  patch(p: Partial<UiSnapshot>): void {
    if (Object.entries(p).every(([k, v]) => Object.is(snap[k as keyof UiSnapshot], v))) return
    snap = { ...snap, ...p }
    subs.forEach((cb) => cb())
  },
}

/** The transport's time, m:ss (a 2 h mix reads 120:00); '–:––' for a duration not known yet (NaN) or a stream (Infinity). */
export const clock = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '–:––')

/** The saved input device, only if it is still in the list. */
export const pickSaved = (devices: UiSnapshot['devices'], savedId: string | null) => devices.find((d) => d.id === savedId)
