import { useEffect, useSyncExternalStore } from 'react'
import { catalog } from '../fx/catalog'
import { live, panel } from '../gl/live'
import { library } from '../library'
import { createMidi, KEYS, paramId, type Control, type Target } from '../midi'
import { store } from '../store'
import { Icon, Pop } from './Pop'

/** The layers of the scene on stage; none before Start. */
function stage() {
  const id = store.getSnapshot().edited
  return id ? live(id).doc.layers : []
}

/** The app's MIDI (midi.ts). The mappings live in library.ts (vjw.midi, the dev mirror, the build's bake). A knob sets
 *  its input on the scene on stage through the panel, as the slider does, and moves the slider if one is shown; a pad
 *  presses its hotkey (app.ts), so it does what the key does, on the editor screens too. A look knob (a vs3 native's
 *  group 'look') is learnt as '*': it follows the vs3 scene on stage (midi.ts). */
const midi = createMidi(
  { load: library.midi, save: library.setMidi, ready: library.ready },
  {
    scene: () => store.getSnapshot().edited,
    layers: stage,
    param(t, v) {
      const l = stage()[t.layer] // the scene on stage: t's own, or its first vs3 native's layer for '*'
      if (!l || (typeof t.node === 'number' && !l.fx[t.node]) || (t.node === 'post' && !live(t.scene).doc.post)) return // its node went (a structural edit): the knob waits
      panel.setValue({ layer: t.layer, node: t.node }, t.input, v)
      const el = document.querySelector<HTMLInputElement>(`[data-midi="${CSS.escape(paramId(t))}"]`)
      if (el) el.value = String(v)
    },
    key: (code) => dispatchEvent(new KeyboardEvent('keydown', { code })),
  },
)
library.onMidiLoad(midi.load) // the dev mirror's mappings come back after a browser data wipe (library.load)

// Learn mode: a click on a slider Panel.tsx tagged (data-midi, in E and L) arms it instead of moving it; Esc ends learn.
addEventListener(
  'pointerdown',
  (e) => {
    const el = midi.get().learn && e.target instanceof Element ? e.target.closest<HTMLInputElement>('[data-midi]') : null
    if (!el) return
    e.preventDefault()
    e.stopPropagation()
    const [l, n, ...rest] = el.dataset.midi!.split('/')
    const { edited, sceneName } = store.getSnapshot()
    const layer = +l, node = /^\d+$/.test(n) ? +n : (n as 'gen' | 'layer' | 'post'), input = rest.join('/')
    const name = el.closest('.row')?.firstElementChild?.textContent ?? input
    const ld = stage()[layer], ref = node === 'gen' ? ld?.gen.ref : typeof node === 'number' ? ld?.fx[node]?.ref : undefined
    const look = !!ref && !!catalog.get(ref)?.inputs.some((x) => x.name === input && x.group === 'look') // C7: it follows the stage
    midi.arm({ kind: 'param', scene: look ? '*' : edited, layer, node, input, lo: +el.min, hi: +el.max, label: `${name} · ${look ? 'любая сцена vs3' : sceneName}` })
  },
  true,
)
addEventListener(
  'keydown',
  (e) => {
    if (e.code !== 'Escape' || !midi.get().learn) return
    e.stopPropagation() // before app.ts: Esc ends learn and leaves the panel open
    midi.setLearn(false)
  },
  true,
)

const ctlText = (c: Control) => `${c.kind === 'cc' ? 'CC' : 'Пэд'} ${c.num} · канал ${c.ch}`
const keyLabels: Readonly<Record<string, string>> = {
  ArrowLeft: 'Сцена ←', ArrowRight: 'Сцена →', ArrowUp: 'Пресет ↑', ArrowDown: 'Пресет ↓',
  KeyT: 'Отбить темп', BracketLeft: 'BPM ½', BracketRight: 'BPM ×2', KeyB: 'Первая доля',
  KeyX: 'Текст вкл./выкл.', KeyC: 'Наложение камеры вкл./выкл.', KeyA: 'Анализ вкл./выкл.',
  Digit1: 'Реакция на бочку', Digit2: 'Реакция на бас', Digit3: 'Реакция на малый барабан',
  Digit4: 'Реакция на средние и высокие', Backquote: 'Сброс реакций',
  Digit8: 'Анализ: свой', Digit9: 'Анализ: vs2', Digit0: 'Анализ: vs3',
}
const targetText = (t: Target) => t.kind === 'key' ? keyLabels[t.code] ?? KEYS[t.code] : t.label

/** The top bar's MIDI menu (a popover): on / off (the permission prompt, on the first on only), the inputs, learn with
 *  the pad actions, and the mappings (delete, clear all). Its button names the armed target, so the menu can close
 *  while a slider in E or L is learnt (a click there closes it). */
export function Midi({ studio }: { studio: boolean }) {
  useEffect(() => { if (studio) midi.setLearn(false) }, [studio])
  const s = useSyncExternalStore(midi.onChange, midi.get)
  const status = useSyncExternalStore(library.onChange, library.status)
  const ready = status === 'ready'
  useEffect(() => void document.documentElement.classList.toggle('midi-learn', s.learn), [s.learn])
  const label = !s.on ? 'MIDI' : s.learn ? (s.armed ? `MIDI: ${targetText(s.armed)}…` : 'Настройка MIDI') : `MIDI · ${s.inputs.join(', ') || 'нет устройства'}`
  return (
    <Pop
      id="pop-midi"
      className={s.on ? 'tool on' : 'tool'}
      title={label}
      label={
        <>
          <Icon name="midi" />
          <span className="label">{label}</span>
        </>
      }
    >
      <span className="line">
        <button aria-pressed={s.on} onClick={() => (s.on ? midi.stop() : void midi.start(() => navigator.requestMIDIAccess()))}>
          {s.on ? 'MIDI включён' : 'MIDI выключен'}
        </button>
        <button aria-pressed={s.learn} disabled={!s.on || !ready} onClick={() => midi.setLearn(!s.learn)}>
          Назначить
        </button>
      </span>
      {status === 'loading' && <p className="hint">Библиотека загружается…</p>}
      {status === 'failed' && <p className="err" role="alert">{library.loadError()} <button onClick={() => location.reload()}>Перезагрузить</button></p>}
      {s.error && <p className="err">{s.error === 'MIDI blocked: allow it in the address bar' ? 'Разрешите доступ к MIDI в адресной строке' : s.error === 'no Web MIDI in this browser' ? 'Браузер не поддерживает Web MIDI' : s.error}</p>}
      {s.learn && (
        <>
          <p className="hint">{s.armed ? (s.armed.kind === 'param' ? 'Поверните ручку или сдвиньте фейдер' : 'Нажмите пэд') : 'Выберите ползунок в редакторе (E или L) или действие ниже. Esc завершает настройку'}</p>
          <span className="line actions">
            {Object.keys(KEYS).map((code) => (
              <button key={code} className={s.armed?.kind === 'key' && s.armed.code === code ? 'on' : undefined} onClick={() => midi.arm({ kind: 'key', code })}>
                {keyLabels[code] ?? KEYS[code]}
              </button>
            ))}
          </span>
        </>
      )}
      {s.maps.map((m, i) => (
        <span key={i} className="line map">
          {ctlText(m.ctl)} → {targetText(m.target)}
          <button disabled={!ready} aria-label="Удалить назначение" onClick={() => midi.remove(i)}>
            ×
          </button>
        </span>
      ))}
      {s.maps.length > 0 && <button disabled={!ready} onClick={() => midi.clear()}>Удалить все назначения</button>}
    </Pop>
  )
}
