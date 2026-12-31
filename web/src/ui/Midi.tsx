import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import smcSetText from '../../../docs/SMC-PAD-64.json?raw'
import { director, lookAllowed, lookStatus, maskTransition, midiPadMode, program, safeStart, stopLive, studioPadKey } from '../app'
import { player } from '../audio/input'
import { tiles } from '../editor/tiles'
import { catalog } from '../fx/catalog'
import { live, panel } from '../gl/live'
import { liveFx, strobe } from '../gl/post'
import { library } from '../library'
import { canTryPreset, createMidi, isTurn, KEYS, midiFileAction, paramId, type Control, type Target, type Mapping, type MidiState, type PadTarget } from '../midi'
import { importSets } from '../setlist'
import { store } from '../store'
import { press } from './bar'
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
    padMode: midiPadMode,
    stopStrobe: stopLive,
    take: program.takePosition,
    scene: () => store.getSnapshot().edited,
    layers: stage,
    param(t, v) {
      const l = stage()[t.layer] // the scene on stage: t's own, or its first vs3 native's layer for '*'
      if (!l || (typeof t.node === 'number' && !l.fx[t.node]) || (t.node === 'post' && !live(t.scene).doc.post)) return // its node went (a structural edit): the knob waits
      panel.setValue({ layer: t.layer, node: t.node }, t.input, v)
      const el = document.querySelector<HTMLInputElement>(`[data-midi="${CSS.escape(paramId(t))}"]`)
      if (el) el.value = String(v)
    },
    key(code, live) {
      if (code === 'MidiPlay' || code === 'MidiPause' || code === 'MidiStop') void midiFileAction(code, store.getSnapshot().source?.kind, player)
      else if (live && tiles.inStudio()) studioPadKey(code)
      else press(code)
    },
  },
  localStorage,
)
library.onMidiLoad(midi.load) // the dev mirror's mappings come back after a browser data wipe (library.load)
midi.onChange(() => document.documentElement.classList.toggle('midi-learn', midi.get().learn))
const requestMidi = () => navigator.requestMIDIAccess()
const ordinaryMidi = { name: 'midi', sysex: false } as const
void midi.start(requestMidi, { safeStart, permission: async () => (await navigator.permissions.query(ordinaryMidi)).state })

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

const ctlText = (c: Control) => `${c.kind === 'cc' ? 'CC' : 'Нота'} ${c.num} · канал ${c.ch}`
const keyLabels: Readonly<Record<string, string>> = {
  ArrowLeft: 'Сцена ←', ArrowRight: 'Сцена →', ArrowUp: 'Пресет ↑', ArrowDown: 'Пресет ↓',
  KeyT: 'Отбить темп', BracketLeft: 'BPM ½', BracketRight: 'BPM ×2', KeyB: 'Первая доля',
  KeyX: 'Текст вкл./выкл.', KeyC: 'Наложение камеры вкл./выкл.', KeyA: 'Анализ вкл./выкл.',
  Digit1: 'Реакция на бочку', Digit2: 'Реакция на бас', Digit3: 'Реакция на малый барабан',
  Digit4: 'Реакция на средние и высокие', Backquote: 'Сброс реакций',
  Digit8: 'Анализ: свой', Digit9: 'Анализ: vs2', Digit0: 'Анализ: vs3',
}
const targetText = (t: Target) => t.kind === 'key' ? keyLabels[t.code] ?? KEYS[t.code] : t.kind === 'param' ? t.label
  : t.kind === 'bank' ? 'Банк ' + 'ABCD'[t.index] : 'Пэд ' + (t.index + 1)
const describe = (m: Mapping) => ctlText(m.ctl) + ' → ' + targetText(m.target)
const sameTarget = (a: Target | null, b: PadTarget) => (a?.kind === 'bank' || a?.kind === 'pad') && a.kind === b.kind && a.index === b.index

const confirmCopy = (s: MidiState) => s.profile === 'preset' && !s.learn &&
  confirm('Первое изменение сохранит копию всех назначений SMC-PAD для всех MIDI-устройств. Продолжить?')

const plural = new Intl.PluralRules('ru')
function profileText(s: MidiState) {
  if (s.profile === 'preset') {
    const form = plural.select(s.maps.length)
    return `SMC-PAD · ${s.maps.length} ${form === 'one' ? 'назначение' : form === 'few' ? 'назначения' : 'назначений'}`
  }
  if (s.profile === 'saved') return `Сохранённые назначения · ${s.maps.length}`
  if (s.profile === 'none') return 'Нет сохранённых назначений · 0'
  if (s.profile === 'cleared') return 'Назначения очищены · 0'
  return 'Не удалось прочитать назначения · 0'
}

const smcSet = (set: { name: string }) => set.name === 'SMC-PAD · 64'
function SmcSet() {
  const sets = useSyncExternalStore(library.onChange, library.sets)
  const [error, setError] = useState<string | null>(null)
  function add() {
    const have = library.sets()
    if (!library.ready() || have.some(smcSet)) return
    const { sets: got, dropped } = importSets(have, smcSetText)
    if (dropped.length || got.length !== 1 || !smcSet(got[0]) || got[0].cues.length !== 64) {
      return setError('Не удалось прочитать сет SMC-PAD · 64.')
    }
    setError(library.setSets([...have, ...got]))
  }
  if (sets.some(smcSet)) return <span role="status">Сет SMC-PAD · 64 уже добавлен</span>
  return <>
    <button onClick={add}>Добавить сет SMC-PAD · 64</button>
    {error && <span className="err" role="alert">{error}</span>}
  </>
}

function Setup({ s, ready }: { s: MidiState; ready: boolean }) {
  return <>
    <button aria-pressed={s.on} onClick={() => s.on ? midi.stop() : void midi.start(requestMidi)}>
      {s.on ? 'Отключить MIDI' : 'Подключить MIDI'}
    </button>
    <button aria-pressed={s.learn} disabled={!s.on || !ready || !s.inputs.length} onClick={() => midi.setLearn(!s.learn, confirmCopy(s))}>
      {s.learn ? 'Готово' : 'Назначить'}
    </button>
  </>
}

function MidiStatus({ s }: { s: MidiState }) {
  const choices = s.inputs.flatMap((_, i) => canTryPreset(s, i) ? [i] : [])
  return <>
    {!s.on ? <p className="hint">MIDI отключён</p>
      : !s.inputs.length ? <p>Нет MIDI-входов. В Windows проверьте подключение в Sinco или подключите контроллер по USB.</p>
      : s.inputs.map((name, i) => <p key={i} style={{ overflowWrap: 'anywhere' }}>
        Вход {i + 1} · {name}{s.primary === i && ' · активен'}
      </p>)}
    {s.inputs.length > 0 && !s.smc && !s.trial && <p className="hint">SMC-PAD не распознан</p>}
    <strong role="status">{profileText(s)}</strong>
    {s.trial ? <>
      <span className="hint">Временный профиль. Библиотека не изменена.</span>
      <button onClick={midi.load}>Вернуться к прежним назначениям</button>
    </> : s.profile === 'preset' && <span className="hint">Встроенный профиль только для SMC-PAD</span>}
    {choices.length > 0 && <>
      <span className="hint">Назначения сменятся до отключения входа. Библиотека не изменится.</span>
      {choices.map(i => <button key={i} onClick={() => midi.tryPreset(s, i)}>
        Попробовать SMC-PAD{s.inputs.length > 1 && ' · вход ' + (i + 1)}
      </button>)}
    </>}
    {s.smc && !s.trial && <SmcSet />}
  </>
}

function Feedback({ s }: { s: MidiState }) {
  const t = s.armed
  const current = t && s.maps.filter(m => targetText(m.target) === targetText(t)).map(m => ctlText(m.ctl)).join(', ')
  return <>
    {s.error && <span role="alert" className="err">{s.error === 'MIDI blocked: allow it in the address bar' ? 'Разрешите доступ к MIDI в адресной строке' : s.error === 'no Web MIDI in this browser' ? 'Браузер не поддерживает Web MIDI' : s.error}</span>}
    {!!s.conflict.length && <span role="alert" className="err">Конфликт. {s.conflict.map(describe).join(' / ')}. Сначала отвяжите прежнее назначение.</span>}
    {t && <span role="status">{targetText(t)} · {current || 'не назначено'}. {t.kind === 'param' ? 'Поверните ручку или сдвиньте фейдер'
      : isTurn(t) ? 'Поверните ручку на контроллере'
      : t.kind === 'pad' ? 'Нажмите пэд на контроллере' : 'Нажмите пэд или кнопку SMC-PAD (CC 25–29)'}</span>}
  </>
}

function Mappings({ s, ready }: { s: MidiState; ready: boolean }) {
  return s.maps.map((m, i) => (
    <span key={i} className="line map">
      <span className={s.disabled.has(m) ? 'err' : undefined}>{s.disabled.has(m) && 'Конфликт · отключено · '}{describe(m)}</span>
      <button disabled={!ready} aria-label={'Отвязать ' + describe(m)} onClick={() => midi.remove(i, confirmCopy(s))}>Отвязать</button>
    </span>
  ))
}

/** The top bar's MIDI menu (a popover): on / off (the permission prompt, on the first on only), the inputs, learn with
 *  the pad actions, and the mappings (delete, clear all). Its button names the armed target, so the menu can close
 *  while a slider in E or L is learnt (a click there closes it). */
export function Midi({ studio }: { studio: boolean }) {
  useEffect(() => { if (studio && midi.get().learn) midi.setLearn(false) }, [studio])
  const s = useSyncExternalStore(midi.onChange, midi.get)
  const status = useSyncExternalStore(library.onChange, library.status)
  const ready = status === 'ready'
  const editable = ready && !s.trial
  const label = !s.on ? 'MIDI' : s.learn ? (s.armed ? `MIDI: ${targetText(s.armed)}…` : 'Настройка MIDI') : `MIDI · ${s.inputs.join(', ') || 'нет устройства'}`
  return (
    <Pop
      id="pop-midi"
      onToggle={e => {
        const active = midi.get()
        // A slider click outside the popover arms the slider first. Preserve that explicit handoff.
        if (e.newState === 'closed' && active.learn && active.armed?.kind !== 'param') midi.setLearn(false)
      }}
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
        <Setup s={s} ready={editable} />
      </span>
      {status === 'loading' && <p className="hint">Библиотека загружается…</p>}
      {status === 'failed' && <p className="err" role="alert">{library.loadError()} <button onClick={() => location.reload()}>Перезагрузить</button></p>}
      {ready && <MidiStatus s={s} />}
      <Feedback s={s} />
      {s.learn && (
        <>
          {!s.armed && <p className="hint">Выберите ползунок в редакторе (E или L) или действие ниже. Esc завершает настройку</p>}
          <span className="line actions">
            {Object.keys(KEYS).map((code) => (
              <button key={code} className={s.armed?.kind === 'key' && s.armed.code === code ? 'on' : undefined} onClick={() => midi.arm({ kind: 'key', code })}>
                {keyLabels[code] ?? KEYS[code]}
              </button>
            ))}
          </span>
        </>
      )}
      <Mappings s={s} ready={editable} />
      {s.maps.length > 0 && <button disabled={!editable} onClick={() => midi.clear()}>Удалить все назначения</button>}
    </Pop>
  )
}

function binding(s: MidiState, t: PadTarget) {
  const m = s.maps.find(m => sameTarget(m.target, t))
  return !m ? '—' : s.disabled.has(m) ? 'Конфликт' : `${m.ctl.kind === 'cc' ? 'CC' : '♪'} ${m.ctl.num} · к.${m.ctl.ch}`
}

export function Banks({ compact = false }: { compact?: boolean }) {
  const s = useSyncExternalStore(midi.onChange, midi.get)
  return <>
  <div className="st-banks" role="group" aria-label="Банк пэдов">
    {[...'ABCD'].map((letter, index) => {
      const t: PadTarget = { kind: 'bank', index }
      const label = letter + ' ' + (index * 16 + 1) + '–' + (index + 1) * 16
      return <button key={letter} aria-label={s.learn ? 'Назначить ' + targetText(t) : label}
        disabled={compact && s.learn} aria-pressed={s.learn ? sameTarget(s.armed, t) : s.bank === index}
        onClick={() => s.learn ? midi.arm(t) : midi.press(t)}>
        {label}{!compact && <small>{binding(s, t)}</small>}
      </button>
    })}
  </div>
  {compact && s.error && <Feedback s={s} />}
  </>
}

export function LookControls({ studio = false }: { studio?: boolean }) {
  const glitch = useSyncExternalStore(store.subscribe, () => liveFx.glitch)
  const invert = useSyncExternalStore(store.subscribe, () => liveFx.invert)
  const enabled = useSyncExternalStore(store.subscribe, lookAllowed)
  const key = studio ? studioPadKey : press
  return <div className="line st-flex st-look" role="group" aria-label="Эффекты и снимок">
    <div className="line st-flex">
      <button disabled={!enabled} aria-pressed={glitch} title="Каждое второе нажатие выключает эффект. По кругу — сдвиг полос, RGB-призма, зеркало, пиксельные блоки." onClick={() => key('MidiGlitch')}>Глитч</button>
      <button disabled={!enabled} aria-pressed={invert} title="Invert · негатив" onClick={() => key('MidiInvert')}>Инверсия</button>
      <button disabled={!glitch && !invert} aria-label="Выключить оба эффекта" onClick={() => liveFx.set({ glitch: false, invert: false })}>Стоп</button>
    </div>
    <div className="line st-flex">
      <span>Снимок</span>
      <button disabled={!enabled} aria-label="Сохранить снимок" onClick={() => key('MidiLookSave')}>Сохранить</button>
      <button disabled={!enabled} aria-label="Вернуть снимок" onClick={() => key('MidiLookRecall')}>Вернуть</button>
    </div>
  </div>
}

export function Pads() {
  const s = useSyncExternalStore(midi.onChange, midi.get)
  const flashing = useSyncExternalStore(store.subscribe, () => strobe.active)
  const transition = useSyncExternalStore(store.subscribe, maskTransition)
  const feedback = useSyncExternalStore(store.subscribe, lookStatus)
  useLayoutEffect(() => () => { if (midi.get().learn) midi.setLearn(false) }, [])
  const running = program.running()
  const current = director.cue()
  const status = director.cueStatus()
  const ready = library.ready()
  const title = running ? 'В эфире · ' + running.name : 'Для запуска пэдов запустите сет'
  return <section className="st-pads" aria-label="Пэды">
    <div className="st-flex">
      <strong className="st-clip" title={title}>{title}</strong>
      <Setup s={s} ready={ready} />
    </div>
    <div className="st-pad-info">
      {flashing && <button className="st-stop" onClick={strobe.stop}>Выключить стробоскоп</button>}
      <LookControls studio />
      <div role="status">{feedback || 'Смена маски · ' + transition}</div>
      <Feedback s={s} />
      {!s.armed && !s.error && !s.conflict.length && <span>{s.learn ? 'Выберите пэд или банк. Запуск отключён до выхода из настройки.'
        : ready && s.smc ? profileText(s)
          : s.on ? 'MIDI · ' + (s.inputs.join(', ') || 'нет устройства') : 'Мышь · нажмите на пэд для перехода в эфир'}</span>}
    </div>
    <Banks />
    <div className="st-pad-grid">
      {Array.from({ length: 16 }, (_, index) => {
        const t: PadTarget = { kind: 'pad', index }
        const pos = s.bank * 16 + index
        const number = String(pos + 1).padStart(2, '0')
        const cue = running?.cues[pos]
        const active = !!cue && cue === current?.of && !current.suspended && status?.phase !== 'starting'
        const available = cue && program.playable(cue)
        const queued = !!cue && cue === status?.queued?.of
        const name = !cue ? 'Пусто' : !available ? 'Недоступно' : library.get(cue.scene)?.name ?? cue.scene
        const text = [number, name, cue?.preset].filter(Boolean).join(' · ')
        return <button key={index} title={text} data-pad={index + 1}
          aria-label={s.learn ? 'Назначить ' + targetText(t) : text}
          aria-current={active} aria-pressed={s.learn ? sameTarget(s.armed, t) : undefined}
          disabled={!s.learn && (!available || active)} onClick={() => s.learn ? midi.arm(t) : midi.press(t)}>
          <b>{number}{active ? ' ●' : queued ? ' →' : ''}</b>
          <strong className="st-clip">{name}</strong>
          <span className="st-clip">{cue?.preset ?? ' '}</span>
          <small>{binding(s, t)}</small>
        </button>
      })}
    </div>
    {(s.learn || !!s.disabled.size) && <div className="st-assignments">
      <Mappings s={s} ready={ready} />
    </div>}
  </section>
}
