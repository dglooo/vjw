import type { Energy } from './audio/energy'
import type { Onset } from './audio/onset'
import type { Sync } from './audio/sync'

// One node, one draw. Consumers only set flags to true. Only a continuing
// gesture that actually started by hand owns the next press.
export interface ManualDrop {
  readonly action: 'start' | 'release' | undefined
  readonly owned: boolean
  readonly reset?: boolean // a new visit or transport discontinuity invalidates any cached gesture
  reversible: boolean
  active: boolean // accepted manual hold, until the press that starts its return
  busy?: boolean // either origin, from the admitted rise through the last visible return frame
}

// What every scene reads each frame (frozen contract CP1 / design S8). CP1 fills energy, audioNow,
// time, dt, width, height; onsets stay [] and lastOnset null until CP2, sync stays ZERO_SYNC until CP5.
export interface FrameInput {
  energy: Energy // (a)
  onsets: readonly Onset[] // (b) fired since last frame
  lastOnset: Onset | null // envelope by age = audioNow − t
  audioNow: number // audio-clock time of what the room hears now, on the onsets' clock (heardAt), s
  sync: Sync // (c)
  time: number // s
  dt: number // s
  width: number // render target px
  height: number
  // GPU engine 2.4 (design L167): true = the bound target is float and the scene's finish follows (a post scene). A
  // native that knows it skips its own bloom and tone map (F12); every other native ignores it.
  hdr?: boolean
  layerTime?: number // accumulated before the live effects rate (gesture history and safety)
  fxRate?: number
  maskDt?: number // layer delta before the live effects rate
  dropTarget?: string | null // undefined in ordinary mode, null without a live score start
  manualDrop?: ManualDrop
  // A timed native flash must use the owning scene's budget on the unscaled stage clock.
  flashBudget?: { readonly time: number; admit(): boolean }
  portrait?: 'photo' | 'phrase' // program draw of the stock SLIT II generator only
  portraitBars?: number // fractional bars since fragment entry
  portraitLook?: number // timed phrase yaw, -1…1
  portraitPitch?: number // timed phrase pitch, -0.92…0.92
  phaserDepth?: number // engraving displacement only, 0…1
}

/** FrameInput.audioNow. A file plays through our output: its clock (input.ts audioNow()). Line-in is heard in the room as
 *  it is captured, and its onsets are stamped then: the context's time plus the capture path's latency. The output's
 *  latency never enters: it plays none of the line-in, and a Bluetooth output reports 150–300 ms (dsp_linein_2026-11-16
 *  fix 4; on the output clock a line-in onset's age sat at 0, its envelope at the peak, that long). */
export const heardAt = (file: boolean, outputNow: number, currentTime: number, inputLatency: number) => (file ? outputNow : currentTime + inputLatency)
