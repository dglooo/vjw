import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { cam } from '../camera/camera'
import { defaults, dragFrame, project, ranges, validate, type Axis, type FrameSettings } from '../camera/frameSettings'
import {
  camBackgroundIds, camBackgrounds, camTreatments, clearCamImage, clearStageFrame, cycleCamBackground, frameStatus, loadCamImage, LOOKS,
  setCamBackground, setCamLook, setCamOverlay, setCamTreatment, setFrame, setStageFrame, stageFrames, toggleStageRim,
} from '../camera/overlay'
import { fitStage, stage } from '../gl/engine'
import './cameraFrame.css'

const percent = (value: number) => Math.round(value * 1000) / 10
const shapes = { rect: 'Прямоуг.', rounded: 'Скругление', circle: 'Круг', hex: 'Шестиуг.' }
const backgrounds = { camera: 'Камера', scene: 'Сцена', color: 'Цвет' }
function measure() {
  const b = stage.getBoundingClientRect()
  const k = Math.min(b.width / stage.width, b.height / stage.height)
  const width = stage.width * k, height = stage.height * k
  return { width, height, left: b.left + (b.width - width) / 2, top: b.top + (b.height - height) / 2 }
}
type Bounds = ReturnType<typeof measure>
const sameBounds = (a: Bounds, b: Bounds) =>
  a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height
type Delta = Partial<FrameSettings>
type Drag = { x: number; y: number; start: FrameSettings; handle: string; id: number; source: number; target: HTMLDivElement; crop: boolean }

function status() {
  const s = frameStatus()
  if (!cam.live) return 'Камера выключена'
  if (!cam.video) return 'Изображение скрыто'
  if (!s.on) return 'Слой выключен'
  if (s.needsMask ? !s.maskReady : !s.videoReady) return s.needsMask ? 'Ждём вырезку' : 'Ждём видео'
  return s.revision === s.appliedRevision && s.k === 1 ? 'В эфире' : 'Применяем…'
}

export function CameraFrame({ close, recording }: { close: () => void; recording: boolean }) {
  const cell = useRef<HTMLDivElement>(null)
  const inspector = useRef<HTMLElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const [imageNote, setImageNote] = useState('')
  const drag = useRef<Drag | null>(null)
  const [bounds, setBounds] = useState(measure)
  const sliderDrag = useRef<number | null>(null) // -1 ignores updates after cancellation until release
  const [crop, setCrop] = useState(false)
  const [preview, setPreview] = useState<Delta | null>(null)
  const [signal, setSignal] = useState(status)
  const { requested, look, on, revision, effective, treatment, override, stageFrame, stageRim, camBackground, camImage } = frameStatus()
  const backgroundIds = camBackgroundIds()
  const [, refresh] = useState(revision)
  const custom = look === 'custom' && !override
  const f = preview ? validate({ ...requested, ...preview }) : requested
  const aspect = bounds.width / bounds.height || 16 / 9
  const source = cam.w / cam.h || 16 / 9
  const { width, round, sx, sy } = project(f, aspect, source)
  const commit = (delta: Delta) => {
    setFrame(delta)
    refresh(frameStatus().revision)
    setSignal(status())
    setPreview(null)
  }
  const cancel = () => {
    const active = drag.current
    drag.current = null
    if (active?.target.hasPointerCapture(active.id)) active.target.releasePointerCapture(active.id)
    if (sliderDrag.current !== null) sliderDrag.current = -1
    setPreview(null)
  }
  const live = (apply: () => void) => {
    cancel()
    apply()
    refresh(frameStatus().revision)
    setSignal(status())
  }
  useLayoutEffect(() => {
    const fitted = () => {
      cancel()
      const input = document.activeElement
      if (input instanceof HTMLInputElement && input.type === 'number' && inspector.current?.contains(input)) {
        input.value = input.defaultValue
      }
      setBounds(measure())
    }
    const stop = fitStage(cell.current!, fitted)
    let width = stage.width, height = stage.height
    const output = new MutationObserver(() => {
      if (stage.width === width && stage.height === height) return
      width = stage.width
      height = stage.height
      fitted()
    })
    output.observe(stage, { attributes: true, attributeFilter: ['width', 'height'] })
    return () => {
      output.disconnect()
      stop()
    }
  }, [look, recording, override])
  useEffect(() => {
    const timer = setInterval(() => {
      setSignal(status())
      refresh(frameStatus().revision)
    }, 80)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.code !== 'Escape' || document.querySelector(':popover-open')) return
      e.stopPropagation()
      if (e.target instanceof HTMLInputElement && e.target.type === 'number') {
        e.target.value = e.target.defaultValue
        e.target.blur()
      } else if (drag.current || preview) cancel()
      else close()
    }
    window.addEventListener('keydown', esc, true)
    return () => window.removeEventListener('keydown', esc, true)
  }, [close, preview])

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    const current = frameStatus()
    if (current.override || !sameBounds(bounds, measure()) || d.start !== current.requested || look !== current.look) {
      cancel()
      return
    }
    const dx = (e.clientX - d.x) / bounds.width
    const dy = (d.y - e.clientY) / bounds.height
    return dragFrame(d.start, dx, dy, aspect, d.source, d.handle, d.crop)
  }

  const number = (key: Axis, label: string, disabled = false) => {
    const value = percent(key === 'width' ? width : f[key])
    return <span className="cf-number">
      <input aria-label={label} type="number" disabled={disabled} min={ranges[key][0] * 100} max={ranges[key][1] * 100}
        step="0.1" key={value} defaultValue={value}
        onKeyDown={e => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        onBlur={e => {
          const n = e.target.valueAsNumber
          if (Number.isFinite(n) && n !== value && n >= Number(e.target.min) && n <= Number(e.target.max)) {
            commit({ [key]: n / 100 })
          }
          e.target.value = String(value)
        }} />%
    </span>
  }
  const slider = (key: Axis, label: string, disabled = false) => {
    const [min, max] = ranges[key]
    const patch = (el: HTMLInputElement) => ({ [key]: el.valueAsNumber })
    return <div className="cf-slider" key={key}>
      <span>{label}</span>
      <input type="range" aria-label={label} min={min} max={max} step=".001" value={f[key]} disabled={disabled}
        onChange={e => { if (sliderDrag.current !== -1) setPreview(patch(e.target)) }}
        onPointerDown={e => {
          sliderDrag.current = e.pointerId
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerUp={e => { if (sliderDrag.current === e.pointerId && preview) commit(patch(e.currentTarget)) }}
        onLostPointerCapture={() => { sliderDrag.current = null; setPreview(null) }}
        onBlur={e => { if (sliderDrag.current === null && preview?.[key] !== undefined) commit(patch(e.currentTarget)) }}
        onKeyUp={e => {
          if (e.key === 'Enter' && sliderDrag.current === null && preview?.[key] !== undefined) commit(patch(e.currentTarget))
        }} />
      {number(key, label, disabled)}
    </div>
  }

  return <>
    <div className="cf-stage" ref={cell} />
    {custom && <div className="cf-guides" style={bounds}>
      <div className={crop ? 'cf-box crop' : 'cf-box'}
        style={{ width: width * 100 + '%', height: f.height * 100 + '%', left: (f.x - width / 2) * 100 + '%', top: (1 - f.y - f.height / 2) * 100 + '%' }}
        onPointerDown={e => {
          if (e.button || !e.isPrimary || !sameBounds(bounds, measure()) ||
              e.clientX < bounds.left || e.clientX >= bounds.left + bounds.width ||
              e.clientY < bounds.top || e.clientY >= bounds.top + bounds.height) return
          drag.current = { x: e.clientX, y: e.clientY, start: requested,
            handle: (e.target as HTMLElement).dataset.handle ?? '', id: e.pointerId, source, target: e.currentTarget, crop }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={e => { const delta = move(e); if (delta) setPreview(delta) }}
        onPointerUp={e => {
          if (e.pointerId !== drag.current?.id) return
          const delta = move(e)
          if (delta) commit(delta)
          cancel()
        }}
        onLostPointerCapture={cancel}>
        {!crop && ['nw', 'ne', 'sw', 'se', ...(round ? [] : ['n', 's', 'w', 'e'])].map(h =>
          <i key={h} data-handle={h} style={{ cursor: h + '-resize' }} />)}
      </div>
    </div>}
    <aside className="cf" ref={inspector} aria-label="Кадр камеры" onKeyDown={e => {
      if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation()
    }}>
      <header>
        <div><strong>Кадр камеры</strong><small role="status">{preview ? 'Применяем…' : signal}</small></div>
        <button onClick={() => setCamOverlay(!on)}>{on ? 'Скрыть слой' : 'Показать слой'}</button>
        <button className="cf-close" aria-label="Закрыть кадр камеры" onClick={close}>×</button>
      </header>
      <div className="cf-body">
        <div className="cf-row">
          <strong>{override ? 'Сохранённый вид' : 'Вид'}</strong>
          <select aria-label="Вид" value={look} onChange={e => live(() => setCamLook(e.target.value))}>
            {[...Object.keys(LOOKS), 'custom'].map(name => <option key={name} value={name}>{name === 'custom' ? 'Свой кадр' : name[0].toUpperCase() + name.slice(1)}</option>)}
          </select>
          {custom && <button onClick={() => commit(defaults)}>Сбросить свой кадр</button>}
        </div>
        <section className="cf-live">
          <label><small>K1</small>Рамка
            <select value={stageFrame ?? ''} onChange={e => live(() => setStageFrame(Number(e.target.value)))}>
              {stageFrame === null && <option value="" disabled hidden>Из вида · {shapes[effective.shape]}</option>}
              {stageFrames.map((name, i) => <option key={name} value={i}>{name}</option>)}
            </select>
          </label>
          <label><small>K2</small>Эффект
            <select value={treatment} onChange={e => live(() => setCamTreatment(e.target.value as keyof typeof camTreatments))}>
              {Object.entries(camTreatments).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label><small>K4</small>Фон
            <select value={camBackground ?? ''} onChange={e => live(() => setCamBackground(Number(e.target.value)))}>
              {camBackground === null && <option value="" disabled hidden>Из вида · {backgrounds[effective.background]}</option>}
              {camBackground !== null && !backgroundIds.includes(camBackground) &&
                <option value={camBackground} disabled hidden>{camBackgrounds[camBackground]}</option>}
              {backgroundIds.map(id => <option key={id} value={id}>{camBackgrounds[id] ?? 'Своя картинка'}</option>)}
            </select>
          </label>
          <div className="cf-row">
            <button aria-pressed={stageFrame === 0} onClick={() => live(() => setStageFrame(0))}>Без рамки</button>
            <button disabled={!stageFrame} aria-pressed={stageRim} onClick={() => live(toggleStageRim)}>Кант</button>
            <button className="cf-next" onClick={() => live(cycleCamBackground)}>Следующий фон →</button>
          </div>
          <div className="cf-row">
            <input hidden ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" onChange={async e => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              cancel()
              setImageNote('Загружаем…')
              const note = await loadCamImage(file)
              if (note !== undefined) setImageNote(note)
            }} />
            <button onClick={() => fileInput.current?.click()}>{camImage ? 'Заменить картинку' : 'Своя картинка…'}</button>
            <small>{camImage ? 'До перезагрузки' : 'PNG · JPEG · WebP'}</small>
            {(camImage || imageNote === 'Загружаем…') && <button onClick={() => {
              live(clearCamImage)
              setImageNote('Картинка удалена')
            }}>Убрать</button>}
          </div>
          {imageNote && <small role="status">{imageNote}</small>}
          <small>«Сцена» оставляет человека на фоне сцены. «Огонь» и «Солнечная плазма» всегда вырезают человека.</small>
          <div className="cf-row">
            <button onClick={() => live(clearStageFrame)}>Показать как есть</button>
            <small>Вернёт реальный фон камеры</small>
          </div>
        </section>
        {override ? <section>
          <small>Положение · X {percent(effective.x)}% · Y {percent(effective.y)}%</small>
          <button className="cf-use" onClick={() => live(() => setCamLook(look))}>Вернуть сохранённый вид</button>
        </section> : !custom ? <section>
          <div className="cf-row"><strong>Свой кадр</strong><span>Фон · {backgrounds[requested.background]}</span></div>
          <button className="cf-use" onClick={() => setCamLook('custom')}>Выбрать свой кадр</button>
        </section> : <>
          <section>
            <div className="cf-row"><strong>Рамка</strong><button onClick={() => commit({ x: .5, y: .5 })}>По центру</button></div>
            <div className="cf-group shapes">
              {(Object.keys(shapes) as Array<FrameSettings['shape']>).map(shape =>
                <button key={shape} aria-pressed={f.shape === shape} onClick={() => commit({ shape })}>
                  <svg viewBox="0 0 22 18" aria-hidden="true">
                    {shape === 'circle' ? <circle cx="11" cy="9" r="7"/> : shape === 'hex' ? <path d="M3 9 7 2h8l4 7-4 7H7Z"/> :
                      <rect x="2" y="2.5" width="18" height="13" rx={shape === 'rounded' ? 4 : 0} />}
                  </svg>
                  {shapes[shape]}
                </button>)}
            </div>
            <div className="cf-group">
              <button aria-pressed={!crop} onClick={() => { cancel(); setCrop(false) }}>Двигать рамку</button>
              <button aria-pressed={crop} onClick={() => { cancel(); setCrop(true) }}>Двигать изображение</button>
            </div>
            <div className="cf-pair">
              X {number('x', 'X')} Y {number('y', 'Y')}
              Ширина {number('width', 'Ширина', round)} Высота {number('height', 'Высота')}
            </div>
            {f.shape === 'rounded' && slider('radius', 'Радиус')}
            {slider('feather', 'Мягкость края')}
          </section>
          <section>
            <div className="cf-row"><strong>Кадрирование</strong><button onClick={() => commit({ zoom: 1, panX: 0, panY: 0 })}>Сбросить</button></div>
            {slider('zoom', 'Масштаб')}
            <div className="cf-pair">
              Сдвиг X {number('panX', 'Сдвиг X', sx >= 1)} Сдвиг Y {number('panY', 'Сдвиг Y', sy >= 1)}
            </div>
          </section>
          <section>
            <div className="cf-row"><strong>Фон</strong>
              {f.background === 'color' && <label className="cf-swatch">
                {f.swatch.toUpperCase()}
                <input type="color" aria-label="Цвет фона" value={f.swatch}
                  onInput={e => setPreview({ swatch: e.currentTarget.value })}
                  ref={el => { if (el) el.onchange = () => commit({ swatch: el.value }) }} />
              </label>}
            </div>
            <div className="cf-group">
              {(Object.keys(backgrounds) as Array<FrameSettings['background']>).map(background =>
                <button key={background} aria-pressed={f.background === background} onClick={() => commit({ background })}>{backgrounds[background]}</button>)}
            </div>
            {f.background !== 'camera' && <>
              <div className="cf-row"><strong>Вырезка человека</strong><small>Уже ↔ шире</small></div>
              {slider('edge', 'Контур')}
              {slider('softness', 'Мягкость')}
              <small>В кадр могут попасть другие люди.</small>
            </>}
          </section>
        </>}
      </div>
    </aside>
  </>
}
