import { toggleAnalysis, type AudioSettings, type createSettings } from './audio/settings'
import type { Director } from './director'
import { rev } from './edit'
import type { Rotation } from './library'
import type { ClipTarget, CueGuard } from './presetNode'
import { cueError, type Cue, type SetList } from './setlist'
import { store } from './store'

const loading = 'Библиотека недоступна. Дождитесь загрузки или перезагрузите страницу.'
const changed = 'Сет изменился. Выберите его заново.'
const missing = 'Строка недоступна. Проверьте сцену и позицию в сете.'
const invalid = 'Проверьте сцену и выберите доступный пресет заново.'
const linked = 'Сначала остановите «Трек + сцены».'
const fallback = 'Составная сцена недоступна. Оставлен исходный вид. Проверьте сцену и пресеты.'

export interface Treatment { cue: Cue; switches: number; target?: ClipTarget; check: CueGuard }

interface ProgramLibrary {
  ready(): boolean
  sets(): readonly SetList[]
  rotation?(): Rotation
  setRotation?(rotation: Rotation): string | null
  rotationError?(): string | null
}

/** The quick menu can rearm an edited Set. Studio commands pin the saved objects until entry. */
export function createProgram(director: Director, library: ProgramLibrary,
  playable: (cue: Cue) => boolean, presetGuard: (cue: Cue) => CueGuard, inputTime = () => 0) {
  let armed: readonly Cue[] | null = null
  let rehearsal: { cue: Cue; builder: boolean; owner?: symbol } | null = null
  let track: { owner: symbol; frame: () => (() => void) | undefined; failed?: boolean } | null = null
  let audio: AudioSettings | null = null
  let active: (Treatment & { revision: number }) | null = null
  let entered = -1

  function running() {
    const i = store.getSnapshot().armedSet
    return i === null ? null : library.sets()[i] ?? null
  }

  function clear(setWarning = '') {
    if (track && rehearsal?.owner === track.owner) track.failed = true
    active = null
    armed = null
    rehearsal = null
    audio = null
    store.patch({ armedSet: null, cue: '', rehearsal: false, rehearsalText: undefined, setWarning })
    return null
  }

  function stop() {
    if (track) return linked
    if (!armed) return null
    director.arm(null)
    return clear()
  }

  function rearm() {
    if (!armed && store.getSnapshot().armedSet === null) return
    if (rehearsal) {
      if (!playable(rehearsal.cue)) {
        director.arm(null)
        clear(missing)
      } else if (active) validate()
      return
    }
    const authored = running()?.cues
    const cues = authored?.filter(playable)
    armed = cues?.length ? cues : null
    director.arm(armed, authored)
    if (!armed) clear(store.getSnapshot().armedSet === null ? '' : 'Сет остановлен. Нет доступных строк.')
    else if (active) {
      const current = director.cue()
      if (!current || current.suspended || current.of !== active.cue) active = null
      else validate()
    }
  }

  function armSet(i: number | null) {
    if (track) return store.patch({ setWarning: linked })
    if (rehearsal || (i !== null && !library.ready())) return
    if (i === null) return stop()
    const saved = library.sets()[i]
    const warning = saved ? launch(saved, i) : missing
    if (warning) store.patch({ setWarning: warning })
  }

  function start(saved: SetList) {
    if (track) return linked
    if (!library.ready()) return loading
    if (armed) return 'Сначала остановите сет или завершите репетицию.'
    const index = library.sets().indexOf(saved)
    if (index < 0) return changed
    return launch(saved, index)
  }

  function launch(saved: SetList, index: number) {
    const cues = saved.cues.filter(playable)
    if (!cues.length) return 'В сете нет доступных строк.'
    const guards = cues.map(presetGuard)
    const check = () => library.ready() && library.sets()[index] === saved &&
      cues.every((cue, i) => playable(cue) && !cueError(cue) && guards[i]())
    if (!check()) return invalid
    if (armed) director.arm(null)
    active = null
    armed = cues
    director.arm(cues, saved.cues, check, { waitAfter: inputTime(), finish })
    store.patch({ armedSet: index, cue: '', setWarning: '' })
    return null
  }

  function finish(cue: Cue, owner?: symbol) {
    if (armed?.at(-1) !== cue || track?.owner !== owner || !library.rotation || !library.setRotation) return false
    if (owner ? rehearsal?.cue !== cue || trackConflict(owner) : !running() || rehearsal) return false
    // A rotation write synchronously refreshes the playlist and rearms the current Set.
    director.arm(null)
    rehearsal = null // release only the copy, keeping linked audio and the reservation
    clear()
    const rotation = library.rotation()
    const error = library.rotationError?.() ?? (rotation.source === 'favourite' && rotation.order === 'shuffle'
      ? null : library.setRotation({ ...rotation, source: 'favourite', order: 'shuffle' }))
    if (error) {
      director.setHold(true)
      store.patch({ hold: true, setWarning: error })
      return false
    }
    if (armed) return false
    if (!director.peek()) {
      store.patch({ setWarning: 'В «Избранном» нет доступных сцен.' })
      return false
    }
    const { autopilot, hold } = store.getSnapshot()
    if (hold) return false
    if (autopilot.mode === 'off') store.patch({ autopilot: { ...autopilot, mode: 'bars' } })
    if (owner) director.next()
    return true
  }

  function take(saved: SetList, cue: Cue) {
    if (!library.ready()) return loading
    if (!saved || saved !== running()) return changed
    if (!cue || !saved.cues.includes(cue) || !playable(cue)) return missing
    const guard = presetGuard(cue)
    const check = () => {
      if (library.ready() && saved === running() && playable(cue) && !cueError(cue) && guard()) return true
      store.patch({ setWarning: invalid })
      return false
    }
    const result = director.take(cue, check)
    if (!result) return null
    return { active: 'Строка уже в эфире.', pending: 'Дождитесь переключения.', missing, invalid }[result]
  }

  function takePosition(index: number) {
    const saved = running()
    return saved ? take(saved, saved.cues[index]) : 'Сначала запустите сет.'
  }

  function reserveTrack(owner: symbol, frame: () => (() => void) | undefined) {
    if (track) return linked
    if (!library.ready()) return loading
    if (armed) return 'Сначала остановите сет или завершите репетицию.'
    if (director.pending()) return 'Дождитесь переключения.'
    if (store.getSnapshot().recording) return 'Сначала остановите запись.'
    track = { owner, frame }
    return null
  }

  function releaseTrack(owner: symbol) {
    if (track?.owner !== owner) return
    track = null
    if (rehearsal?.owner === owner) stop()
  }

  function trackConflict(owner: symbol, rehearsing = store.getSnapshot().rehearsal) {
    if (track?.owner !== owner || track.failed || !!rehearsal !== rehearsing ||
      (armed && rehearsal?.owner !== owner)) return invalid
    return library.ready() ? '' : loading
  }

  function rehearse(row: Cue, ordinal?: number | 'all', owner?: symbol) {
    if (track?.owner !== owner || (owner && (ordinal !== undefined || trackConflict(owner)))) return linked
    if (!library.ready()) return loading
    const builder = ordinal !== undefined
    if (armed && (!rehearsal || rehearsal.builder || builder)) return 'Сначала остановите сет или завершите репетицию.'
    if (director.pending()) return 'Дождитесь переключения.'
    if (store.getSnapshot().recording) return 'Сначала остановите запись.'
    if (cueError(row) || !playable(row)) return missing
    const copy = structuredClone(row)
    if (typeof ordinal === 'number') {
      const fragment = copy.composition?.fragments[ordinal]
      if (!fragment || !copy.composition) return missing
      copy.composition.fragments = [fragment]
      copy.bars = fragment.bars
    }
    if (!copy.composition) copy.bars = 'hold'
    delete copy.id
    delete copy.onDrop
    delete copy.time
    const guard = presetGuard(copy)
    const check = () => track?.owner === owner && library.ready() && !store.getSnapshot().recording && playable(copy) && guard()
    if (!check()) return invalid
    // A second arm without disarming edits the current cue in place and skips entry.
    if (rehearsal) director.arm(null)
    active = null
    audio = null
    rehearsal = { cue: copy, builder, owner }
    armed = [copy]
    director.arm(armed, armed, check, 'rehearsal')
    store.patch({ rehearsal: true, rehearsalText: undefined, cue: '', setWarning: '' })
    return null
  }

  function validate() {
    if (!active) return
    active.revision = rev()
    if (active.check()) return
    active = null // no retry until a real entry, even if a later edit repairs the source
    if (rehearsal) {
      director.arm(null)
      clear(invalid)
    } else store.patch({ setWarning: fallback })
  }

  /** A failed fresh guard disarms inside Director.update, before any switch or preset write. */
  function afterUpdate(cue: ReturnType<Director['cue']>) {
    if (!cue) {
      if (armed) clear(invalid)
      return
    }
    if (!cue.of.composition || cue.suspended || !cue.reason) {
      active = null
      return
    }
    if (entered !== director.switches()) {
      entered = director.switches()
      const check = presetGuard(cue.of)
      active = { cue: cue.of, switches: entered, revision: rev(), check }
      validate()
      if (active) active.target = check.target
    } else if (active && active.revision !== rev()) validate()
  }

  function switches(cue: Cue, settings: ReturnType<typeof createSettings>, showText: (on: boolean) => void) {
    const s = settings.get()
    const toggle = cue.analysis !== undefined && cue.analysis === (s.analyser === 'off')
    if (rehearsal) {
      if (toggle) audio = { ...s, ...toggleAnalysis(s), resume: s.analyser === 'off' ? s.resume : s.analyser }
      store.patch({ rehearsalText: cue.text })
      return
    }
    if (cue.text !== undefined) showText(cue.text)
    if (toggle) settings.patch(toggleAnalysis(s))
  }

  return {
    start, stop, take, takePosition, rehearse, running, playable, armSet, rearm, afterUpdate, switches,
    reserveTrack, releaseTrack, trackConflict, finish,
    trackReserved: () => !!track,
    ownsTrack: (owner: symbol) => track?.owner === owner,
    trackEntry: (row: Cue) => library.ready() && !cueError(row) && playable(row) && presetGuard(row)(),
    trackFrame: () => track?.frame(),
    returnToPlaylist: () => rehearsal ? stop() : null,
    treatment: (): Treatment | null => active,
    cues: () => armed,
    audio: (settings: AudioSettings) => audio ?? settings,
  }
}
