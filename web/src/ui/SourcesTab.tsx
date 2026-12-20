import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react'
import { settings, src } from '../app'
import { pickToPatch } from '../audio/settings'
import { PRESETS, type PresetId } from '../audio/presets'
import { PHASES, sourceGroups } from '../bind'
import { store } from '../store'
import { analyserNames, sensitivityNames } from './bar'

/** The "detected: DnB 0.8" label (S6.2): its own component so the classifier's 4×/s update never re-renders the tab. */
function Detected() {
  const detected = useSyncExternalStore(store.subscribe, () => store.getSnapshot().style.detected)
  const confidence = useSyncExternalStore(store.subscribe, () => store.getSnapshot().style.confidence)
  return <span className="detected">{detected ? `Распознан · ${PRESETS[detected].name} ${confidence.toFixed(2)}` : 'Жанр · —'}</span>
}

/** One custom-band field, by name and input type. */
const BAND_FIELDS = [
  ['name', 'Название', 'text'],
  ['lo', 'От, Гц', 'number'],
  ['hi', 'До, Гц', 'number'],
  ['gain', 'Усиление', 'number'],
  ['gate', 'Порог', 'number'],
  ['attack', 'Атака, с', 'number'],
  ['release', 'Спад, с', 'number'],
] as const

/** The "+ Custom band" form (S6.2): `addBand`'s error text under it, the form cleared on success. A bad number is
 * refused by the browser (type=number) or by `bandError` (a NaN fails `finite`), so the error stays in the form. */
function BandForm() {
  const [err, setErr] = useState<string | null>(null)
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const msg = settings.addBand({
      name: String(f.get('name')).trim(),
      lo: Number(f.get('lo')),
      hi: Number(f.get('hi')),
      gain: Number(f.get('gain')),
      gate: Number(f.get('gate')),
      attack: Number(f.get('attack')),
      release: Number(f.get('release')),
    })
    setErr(msg && bandErrorText(msg))
    if (msg === null) e.currentTarget.reset()
  }
  return (
    <form className="band-form" onSubmit={submit}>
      {BAND_FIELDS.map(([k, label, type]) => (
        <label key={k}>
          <span>{label}</span>
          {/* step=any: the default step of 1 would make 0.2 / 0.01 invalid and block the native submit */}
          <input name={k} type={type} required step="any" autoComplete="off" />
        </label>
      ))}
      <button>+ Своя полоса</button>
      {err && <p className="err">{err}</p>}
    </form>
  )
}

const ANALYSER_HINT = 'Основной анализатор работает во всех сценах. vs2 использует анализ visual system 2 для syn_*. vs3 меняет анализ ударных, уровней и спектра в сценах vs3. «Выкл.» оставляет сцену в движении с постоянным сигналом. A возвращает прежний режим. Вспышки ограничены во всех режимах.'
/** The analyser pick (plan_audio_donor_mode S3.3; 'vs3', audio/vs3.ts): on this tab and in the top bar's audio popover
 *  (AudioMenu), one setting, so the two stay in step. app.ts ramps src.donorMix toward 'donor' in 2 s; 'vs3' switches
 *  the vs3 scenes at once. */
export function AnalyserSelect() {
  const a = useSyncExternalStore(settings.onChange, () => settings.get().analyser)
  return (
    <select
      aria-label="Анализатор"
      title={ANALYSER_HINT}
      value={a}
      onChange={(e) => {
        e.currentTarget.blur() // a focused select would eat hotkeys as type-ahead
        settings.patch({ analyser: e.currentTarget.value as typeof a })
      }}
    >
      <option value="ours">{analyserNames.ours}</option>
      <option value="donor">vs2</option>
      <option value="vs3">vs3</option>
      <option value="off">{analyserNames.off}</option>
    </select>
  )
}

/** The genre pick (`auto` or a preset id), from the top bar's audio popover and this tab's select: one write through
 *  pickToPatch, and both show `pick ?? 'auto'`, so the two stay in step (SourcesTab.test.ts). */
const pickGenre = (value: string) => settings.patch(pickToPatch('picker', value, settings.get(), store.getSnapshot().style.detected))

const GENRE_HINT = 'Профиль жанра задаёт диапазон темпа и параметры распознавания ударных. Авто различает dnb, dubstep и techno. psy и house выбираются вручную. Ручной выбор выше профиля текущей сцены.'
const SENS_HINT = 'Чувствительность к бочке и малому барабану. Низкая даёт меньше срабатываний (порог ×1,15). Средняя следует профилю. Высокая чаще ловит удары и может давать лишние срабатывания (порог ×0,87).'
const ANALYSERS = Object.entries(analyserNames) as [keyof typeof analyserNames, string][]

const groupNames = new Map([
  ['levels', 'Уровни'], ['drums', 'Ударные'], ['bass', 'Бас'], ['arrangement', 'Структура'],
  ['melody', 'Мелодия'], ['timing', 'Ритм'], ['camera', 'Камера'], ['hands', 'Руки'],
  ['face', 'Лицо'], ['custom', 'Свои полосы'], ['band', 'Частотные полосы'],
])
const names = new Map([
  ['bass', 'Низкие'], ['mid', 'Средние'], ['treb', 'Высокие'], ['kick', 'Бочка'],
  ['snare', 'Малый'], ['hats', 'Хэты'], ['kickAccent', 'Акцент бочки'], ['sub', 'Саб'],
  ['reese', 'Риз'], ['wobble', 'Колебание'], ['wobbleDepth', 'Глубина колебания'],
  ['reeseLevel', 'Уровень риза'], ['subBody', 'Тело саба'], ['reeseBody', 'Тело риза'],
  ['build', 'Разгон'], ['drop', 'Дроп'], ['energy', 'Энергия'], ['tonal', 'Тональность'],
  ['pitch', 'Нота'], ['voice', 'Голос'], ['onset', 'Атака звука'], ['beat', 'Доля'],
  ['bar', 'Такт'], ['lfo', 'LFO'], ['confidence', 'Уверенность'], ['presence', 'Присутствие'],
])

function bandErrorText(msg: string) {
  const label = msg.split(':')[0]
  switch (label) {
    case 'name': return 'Введите название длиной от 1 до 24 знаков.'
    case 'from': return `Нижняя граница от 20 до ${msg.match(/(\d+) Hz/)?.[1]} Гц.`
    case 'to': return msg.includes('1.1') ? 'Верхняя граница должна быть как минимум в 1,1 раза выше нижней.' : `Верхняя граница до ${msg.match(/(\d+) Hz/)?.[1]} Гц.`
    case 'gain': return 'Усиление от 0 до 4.'
    case 'threshold': return 'Порог от 0 до 1.'
    case 'attack (s)': return 'Атака от 0 до 2 с.'
    case 'release (s)': return 'Спад от 0 до 2 с.'
    default: return 'Можно добавить до 8 своих полос.'
  }
}

/** One setting as a row of one-click buttons, the current one pressed (none: a value no option has). */
export function Seg<V extends string>({ label, hint, value, options, set }: { label: string; hint: string; value: V; options: readonly (readonly [V, string])[]; set: (v: V) => void }) {
  return (
    <div className="seg" role="group" aria-label={label} title={hint}>
      <span>{label}</span>
      {options.map(([v, text]) => (
        <button key={v} aria-pressed={v === value} onClick={() => set(v)}>
          {text}
        </button>
      ))}
    </div>
  )
}

/** The top bar's audio popover (user 2026-11-21): the analyser, the genre profile (under auto, the detected genre) and
 *  the detector sensitivity (settings.ts workletBands scales the active preset's kick and snare thresholds), one write
 *  path each with this tab, so the two stay in step. Genre and sensitivity hide while the analyser is off: no scene
 *  hears them then. */
export function AudioMenu() {
  const s = useSyncExternalStore(settings.onChange, settings.get)
  const detected = useSyncExternalStore(store.subscribe, () => store.getSnapshot().style.detected)
  const scene = useSyncExternalStore(store.subscribe, () => store.getSnapshot().sceneGenre)
  const trial = useSyncExternalStore(store.subscribe, () => store.getSnapshot().liveReturn)
  return (
    <>
      <Seg label="Анализатор" hint={ANALYSER_HINT} value={s.analyser} options={ANALYSERS} set={(analyser) => settings.patch({ analyser })} />
      {s.analyser !== 'off' && (
        <>
          <Seg
            label="Жанр"
            hint={GENRE_HINT}
            value={s.pick ?? 'auto'}
            options={[['auto', scene ? `Сцена · ${scene}` : s.auto && detected ? `Авто · ${detected}` : 'Авто'], ...(Object.keys(PRESETS) as PresetId[]).map((id) => [id, id] as const)]}
            set={pickGenre}
          />
          <Seg
            label="Дроп"
            hint="Возврат баса и ударных может запустить акцент и переход в сете. После перезагрузки включится обычный режим."
            value={trial ? 'return' : 'native'}
            options={[['native', 'Обычный'], ['return', 'Возврат (тест)']]}
            set={v => store.patch({ liveReturn: v === 'return' })}
          />
          <Seg
            label="Чувствительность"
            hint={SENS_HINT}
            value={s.sensitivity ?? 'mid'}
            options={[['low', sensitivityNames.low], ['mid', sensitivityNames.mid], ['high', sensitivityNames.high]]}
            set={(v) => settings.patch({ sensitivity: v === 'mid' ? undefined : v })} // mid = no field
          />
        </>
      )}
    </>
  )
}

/** The Sources tab (S6.1/S6.2): live meters driven by one rAF loop writing each meter's `value` directly — no React
 * state — with the C8 controls (preset picker, Auto toggle, custom-band form) and, per source and per group
 * (bind.ts sourceGroups()), a gain slider and a mute (user 2026-11-17) wired to the `settings` store, so they persist
 * in `vjw.audio`. The meters show the sources after gain and mute, as every scene reads them; a count its phase. */
export function SourcesTab() {
  const s = useSyncExternalStore(settings.onChange, settings.get)
  const root = useRef<HTMLDivElement>(null)
  // The loop reads the live `src` every frame, but `els` is captured once per run: restart it when the meter *set*
  // changes (a band added or removed), not on every settings change (a gain drag re-renders but the set is the same).
  const pts = useSyncExternalStore(store.subscribe, () => store.getSnapshot().camPoints) // tracking L11: no hands / face meters while the points switch is off
  const groups = sourceGroups(s.custom, pts)
  const idsKey = groups.map((g) => g.ids.join()).join(' ')
  useEffect(() => {
    const els = root.current?.querySelectorAll<HTMLMeterElement>('[data-src]') ?? []
    let raf = 0
    const loop = () => {
      for (const el of els) {
        const v = src[el.dataset.src!] ?? 0
        el.value = PHASES.includes(el.dataset.src!) ? v % 1 : v
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [idsKey])
  // Read at event time, not from the render: a toggle-off must lock the preset that is active *now*.
  const detected = () => store.getSnapshot().style.detected
  const custom = (id: string) => s.custom.find((b) => b.id === id)
  /** Mutes (on) or unmutes `ids`; settings.patch drops the repeats. */
  const mute = (ids: readonly string[], on: boolean) => settings.patch({ mute: on ? [...s.mute, ...ids] : s.mute.filter((x) => !ids.includes(x)) })
  return (
    <div className="sources" ref={root}>
      <div className="pick">
        <select
          aria-label="Профиль жанра"
          value={s.pick ?? 'auto'} // follow mode (Locked or not) shows "Auto"; a hand pick shows the pick
          onChange={(e) => pickGenre(e.currentTarget.value)}
        >
          <option value="auto">Авто</option>
          {(Object.keys(PRESETS) as PresetId[]).map((id) => (
            <option key={id} value={id}>
              {PRESETS[id].name}
            </option>
          ))}
        </select>
        <label className="auto">
          <input
            type="checkbox"
            checked={s.auto}
            onChange={(e) => settings.patch(pickToPatch('toggle', e.currentTarget.checked, s, detected(), store.getSnapshot().sceneGenre))}
          />
          <span>Автожанр</span>
        </label>
        <Detected />
      </div>
      <label className="row">
        <span>Анализатор</span>
        <AnalyserSelect />
      </label>
      {groups.map((g) => {
        const group = groupNames.get(g.label) ?? g.label
        const all = g.ids.every((id) => s.mute.includes(id))
        const rows = g.ids.map((id) => {
          const band = id.startsWith('u:') ? custom(id) : undefined
          const name = band?.name ?? names.get(id) ?? id
          const off = s.mute.includes(id)
          return (
            <div key={id} className={off ? 'row muted' : 'row'}>
              <span title={name}>{name}</span>
              <meter aria-label={name} data-src={id} min={0} max={1} value={0} />
              <input
                type="range"
                min={0}
                max={2}
                step={0.05}
                defaultValue={s.sens[id] ?? 1}
                aria-label={`Усиление · ${name}`}
                onInput={(e) => settings.patch({ sens: { ...s.sens, [id]: e.currentTarget.valueAsNumber } })}
              />
              <button className={off ? 'mute on' : 'mute'} aria-pressed={off} aria-label={`Приглушить · ${name}`} onClick={() => mute([id], !off)}>
                M
              </button>
              {band && (
                <button className="x" aria-label={`Удалить полосу ${band.name}`} onClick={() => settings.removeBand(band.id)}>
                  ×
                </button>
              )}
            </div>
          )
        })
        return (
          <section key={g.label} className="sgroup">
            <div className="head">
              <span>{group}</span>
              <button className={all ? 'mute on' : 'mute'} aria-pressed={all} aria-label={`Приглушить группу · ${group}`} title={`${all ? 'Вернуть' : 'Приглушить'} все источники группы «${group}»`} onClick={() => mute(g.ids, !all)}>
                M
              </button>
            </div>
            {g.label === 'band' ? (
              <details>
                <summary>Полосы · {g.ids.length}</summary>
                {rows}
              </details>
            ) : (
              rows
            )}
          </section>
        )
      })}
      <BandForm />
    </div>
  )
}
