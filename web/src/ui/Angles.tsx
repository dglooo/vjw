import { useRef, type ButtonHTMLAttributes } from 'react'
import { setAngle, setMain, setSource, setTiming, takeAngle } from '../camera/angles'
import type { UiSnapshot } from '../store'
import { Seg } from './SourcesTab'

const STATE = { off: 'Выключен', opening: 'Открывается…', warm: 'Готов', stalled: 'Нет кадров', missing: 'Не найдена' }
const TROUBLE = ['stalled', 'missing', 'failed']
const ON_AIR = 'Выведите другой ракурс или нажмите «Выключить все»'

/** A row's button: its accessible name tells the rows apart. */
function Act({ text, of, ...b }: { text: string; of: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button aria-label={`${text} · ${of}`} {...b}>{text}</button>
}

/** The Camera Mixer's angles (plan_multicam S5.2) in the Sources popover: a row each, up to four, and when a take cuts. It
 *  shows the store and calls camera/angles.ts, no more; `why` = the text of a failed open (Overlay.tsx camLine). A camera
 *  chosen for a row that is off stays closed until its button is pressed (R7). */
export function Angles({ s, why }: { s: UiSnapshot; why: (fail: string) => string }) {
  const file = useRef<HTMLInputElement>(null)
  const asked = useRef(0) // the row that asked for a file
  const clip = s.angles.find((a) => a.source?.kind === 'file')?.source // one for all the rows (camera/angles.ts)
  return (
    <div className="angles">
      <h3>Ракурсы</h3>
      {s.angles.map((a, i) => {
        const of = `ракурс ${i + 1}`
        const id = a.source?.kind === 'file' ? 'file' : (a.source?.id ?? '')
        const listed = s.cameras.some((c) => c.id === id)
        const air = i === s.camAir
        const live = air && a.state === 'warm'
        const waits = !air && i === s.camPending
        const shut = a.state === 'missing' && (listed || s.needsStart) // not lost: Start opens it, or it was plugged in again
        return (
          <div key={i} className="angle" role="group" aria-label={a.name || `Ракурс ${i + 1}`}>
            <div className="line">
              <input
                aria-label={`Название · ${of}`}
                placeholder={`Ракурс ${i + 1}`}
                autoComplete="off"
                spellCheck={false}
                value={a.name}
                onChange={(e) => setAngle(i, { name: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} // the hotkeys work again
              />
              <select
                aria-label={`Источник · ${of}`}
                value={id}
                onKeyDown={(e) => {
                  // A closed select picks by type-ahead: a hotkey pressed here would open another camera (R7)
                  if (e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey) e.preventDefault()
                }}
                onChange={(e) => {
                  const pick = e.target.value
                  const camera = s.cameras.find((c) => c.id === pick)
                  e.target.blur() // as the name's Enter
                  if (pick === 'open') {
                    asked.current = i
                    file.current?.click()
                  } else void setSource(i, pick === 'file' ? clip! : camera ? { kind: 'device', ...camera } : null)
                }}
              >
                <option value="">Нет источника</option>
                {a.source?.kind === 'device' && !listed && <option value={id}>{a.source.label || 'Сохранённая камера'}</option>}
                {s.cameras.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                {clip?.kind === 'file' && <option value="file">{`Видеофайл · ${clip.name}`}</option>}
                <option value="open">Видеофайл…</option>
              </select>
            </div>
            <div className="line acts">
              <Act text={air ? 'Включён' : a.enabled ? 'Выключить' : 'Включить'} of={of} aria-pressed={a.enabled} disabled={air || (!a.source && !a.enabled)} title={air ? ON_AIR : a.enabled ? 'Выключить источник' : 'Включить источник'} onClick={() => setAngle(i, { enabled: !a.enabled })} />
              <Act text="Основной" of={of} aria-pressed={i === s.camMain} title="Сюда вернётся картинка, если камера в эфире пропадёт" onClick={() => setMain(i)} />
              <Act text={live ? 'В эфире' : waits ? 'Ждёт…' : 'В эфир'} of={of} className={live ? 'air' : waits ? 'waits' : undefined} aria-pressed={live} disabled={a.state !== 'warm'} onClick={() => takeAngle(i)} />
            </div>
            <div className="line">
              <p role="status" className={a.source && !shut && TROUBLE.includes(a.state) ? 'err' : 'hint'}>
                {!a.source ? 'Нет источника' : a.state === 'failed' ? why(a.fail ?? 'MediaError') : shut ? 'Не открыта' : STATE[a.state]}
              </p>
              <Act text="Убрать" of={of} disabled={air} title={air ? ON_AIR : undefined} onClick={() => setAngle(i, null)} />
            </div>
          </div>
        )
      })}
      {s.angles.length < 4 && <button onClick={() => setAngle(s.angles.length, {})}>Добавить ракурс</button>}
      {s.angles.length > 1 && (
        <Seg
          label="Переход"
          hint="Когда «В эфир» меняет картинку. Пока нет BPM, она меняется сразу"
          value={s.camTiming}
          options={[['now', 'Сразу'], ['beat', 'В долю'], ['bar', 'В такт']]}
          set={setTiming}
        />
      )}
      <input
        ref={file}
        type="file"
        accept="video/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = '' // the same clip can be picked again
          if (f) void setSource(asked.current, { kind: 'file', name: f.name }, f)
        }}
      />
    </div>
  )
}
