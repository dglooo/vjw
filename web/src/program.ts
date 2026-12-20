import { toggleAnalysis, type AudioSettings, type createSettings } from './audio/settings'
import type { Director } from './director'
import { cueError, type Cue, type SetList } from './setlist'
import { store } from './store'

const loading = 'Библиотека недоступна. Дождитесь загрузки или перезагрузите страницу.'
const changed = 'Сет изменился. Выберите его заново.'
const missing = 'Строка недоступна. Проверьте сцену и позицию в сете.'
const invalid = 'Проверьте сцену и выберите доступный пресет заново.'

/** The quick menu can rearm an edited Set. Studio commands pin the saved objects until entry. */
export function createProgram(director: Director, library: { ready(): boolean; sets(): readonly SetList[] },
  playable: (cue: Cue) => boolean, presetGuard: (cue: Cue) => () => boolean) {
  let armed: readonly Cue[] | null = null
  let rehearsal: Cue | null = null
  let audio: AudioSettings | null = null

  function running() {
    const i = store.getSnapshot().armedSet
    return i === null ? null : library.sets()[i] ?? null
  }

  function clear(setWarning = '') {
    armed = null
    rehearsal = null
    audio = null
    store.patch({ armedSet: null, cue: '', rehearsal: false, rehearsalText: undefined, setWarning })
    return null
  }

  function stop() {
    if (!armed) return null
    director.arm(null)
    return clear()
  }

  function rearm() {
    if (rehearsal) {
      if (!playable(rehearsal)) {
        director.arm(null)
        clear(missing)
      }
      return
    }
    const authored = running()?.cues
    const cues = authored?.filter(playable)
    armed = cues?.length ? cues : null
    director.arm(armed, authored)
    if (!armed) clear(store.getSnapshot().armedSet === null ? '' : 'Сет остановлен. Нет доступных строк.')
  }

  function armSet(i: number | null) {
    if (rehearsal || (i !== null && !library.ready())) return
    director.arm(null)
    store.patch({ armedSet: i, cue: '', setWarning: '' })
    rearm()
  }

  function start(saved: SetList) {
    if (!library.ready()) return loading
    if (armed) return 'Сначала остановите сет или завершите репетицию.'
    const index = library.sets().indexOf(saved)
    if (index < 0) return changed
    const cues = saved.cues.filter(playable)
    if (!cues.length) return 'В сете нет доступных строк.'
    const guards = cues.map(presetGuard)
    const check = () => library.ready() && (!armed || running() === saved) &&
      cues.every((cue, i) => playable(cue) && guards[i]())
    if (!check()) return invalid
    armed = cues
    director.arm(cues, saved.cues, check)
    store.patch({ armedSet: index, cue: '', setWarning: '' })
    return null
  }

  function take(saved: SetList, cue: Cue) {
    if (!library.ready()) return loading
    if (!saved || saved !== running()) return changed
    if (!cue || !saved.cues.includes(cue) || !playable(cue)) return missing
    const guard = presetGuard(cue)
    const check = () => {
      if (library.ready() && saved === running() && playable(cue) && guard()) return true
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

  function rehearse(row: Cue) {
    if (!library.ready()) return loading
    if (armed || director.pending()) return 'Репетиция доступна только на автопилоте без ожидающего переключения.'
    if (store.getSnapshot().recording) return 'Сначала остановите запись.'
    if (cueError(row) || !playable(row)) return missing
    const copy: Cue = { ...row, bars: 'hold' }
    delete copy.onDrop
    delete copy.time
    const guard = presetGuard(copy)
    const check = () => library.ready() && !store.getSnapshot().recording && playable(copy) && guard()
    if (!check()) return invalid
    rehearsal = copy
    armed = [copy]
    director.arm(armed, armed, check, 'rehearsal')
    store.patch({ rehearsal: true, cue: '', setWarning: '' })
    return null
  }

  /** A failed fresh guard disarms inside Director.update, before any switch or preset write. */
  function afterUpdate(cue: ReturnType<Director['cue']>) {
    if (armed && !cue) clear(invalid)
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
    returnToPlaylist: () => rehearsal ? stop() : null,
    cues: () => armed,
    audio: (settings: AudioSettings) => audio ?? settings,
  }
}
