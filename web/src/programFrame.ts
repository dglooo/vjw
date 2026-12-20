// A real Director entry owns the incoming branch. Only the previous entry may
// keep its last node values on the other side of a crossfade.
import { span, type Fragment } from './composition'
import type { Director, Shot } from './director'
import { rev } from './edit'
import type { Treatment } from './program'
import type { Cue } from './setlist'

export interface ProgramClip {
  entry: Treatment
  fragment: Fragment
  ordinal: number
  local: number
}

export function programFrame() {
  let active: ProgramClip | undefined, outgoing: ProgramClip | undefined
  let lastSwitch = -1, revision = -1
  return {
    get active() { return active },
    get outgoing() { return outgoing },
    invalidate() { revision = -1 },
    step(shot: Shot, cue: ReturnType<Director['cue']>, switches: number,
      entry: Treatment | null, previous: Treatment | null, cues: readonly Cue[] | null) {
      if (lastSwitch !== switches) {
        outgoing = active?.entry === previous ? active : undefined
        lastSwitch = switches
        revision = -1
      }
      if (outgoing) {
        if (!shot.to || shot.from !== outgoing.entry.cue.scene || !cue || cue.suspended ||
          (revision !== rev() && (!cues?.includes(outgoing.entry.cue) || !outgoing.entry.check()))) outgoing = undefined
        revision = rev()
      }
      if (!entry || !cue?.of.composition || cue.suspended || cue.of !== entry.cue ||
        entry.switches !== switches || cue.of.scene !== (shot.to ?? shot.from)) return active = undefined
      const { ordinal, local } = span(cue.of.composition, cue.at)
      if (active?.entry !== entry || active.ordinal !== ordinal) {
        active = { entry, fragment: cue.of.composition.fragments[ordinal], ordinal, local }
      } else active.local = local
      return active
    },
  }
}

// A fire during Photo cannot leave a hidden white pulse on Take, Stop or Return.
export function postEpoch(previous: number, now: number, fired: boolean, photo: boolean) {
  return photo ? -Infinity : fired ? now : previous
}
