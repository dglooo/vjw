import { useCallback, useEffect, useReducer, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type ComponentProps, type KeyboardEvent, type PointerEvent } from 'react'
import { DEBUG, director, hasParkedWorld, lookStatus, maskTransition, meter, recoverWorld, resumeAi, rotationCount, safeStart, startSafeScene, setEditor, setMaskTransition, setPanel, setShader, settings, switchProfile, toggleStage } from '../app'
import { allowDevices, player, selectDevice, start, togglePlay } from '../audio/input'
import { FLOOR } from '../audio/meter'
import { allOff, setAngle, setSource, takeAngle } from '../camera/angles'
import { allowCameras, setCamPoints, setVideo } from '../camera/camera'
import { LOOKS, setCamLook, setCamOverlay } from '../camera/overlay'
import { renderer } from '../gl/caps'
import { panel } from '../gl/live'
import { liveFx, strobe } from '../gl/post'
import { library } from '../library'
import { badge } from '../quality'
import { motion } from '../scenes/liveMotion'
import { maskModes, masks, stageMask } from '../scenes/stageMask'
import { gazeFaces, stepGaze } from '../scenes/slitGazeMotion'
import { showText } from '../scenes/text'
import { clock, store, type UiSnapshot } from '../store'
import { Analysis } from './Analysis'
import { Angles } from './Angles'
import { AutoChip } from './Autopilot'
import { audioSummary, cameraChoice, inputLabel, maskModeName, maskStatus, press } from './bar'
import { CameraFrame } from './CameraFrame'
import { Bpm, Cue } from './Bpm'
import { AllowClips, ClipsFolder } from './Clips'
import { Studio } from './Studio'
import { LookControls, Midi } from './Midi'
import { Icon, Pop } from './Pop'
import { Presets } from './Presets'
import { RotationControls, RotationFailure } from './Rotation'
import { SetMenu } from './SetList'
import { AudioMenu } from './SourcesTab'
import './overlay.css'

const HIDE_MS = 2500 // knob: the bar fades this long after the last mouse move or key press
const dbfs = (x: number) => Math.max(-60, 20 * Math.log10(x)) // ?debug meters: RMS → dBFS, floor −60
const num = (x: number | null) => (x === null || Number.isNaN(x) ? '–' : x.toFixed(1))
const CLIPPING = 'Перегрузка входа. Убавьте уровень на микшере.'
// plan_camera S1.4: a failed pick's text by its DOMException name; any other name reads "Camera unavailable".
// ⚠️ G9: the Windows path is unverified (the user confirms it at the CP2 close).
const CAM_FAIL = new Map([
  ['NotAllowedError', 'Разрешите камеру в настройках сайта Chrome и в настройках конфиденциальности macOS или Windows.'],
  ['NotReadableError', 'Камера занята другим приложением.'],
  ['NotFoundError', 'Камера не найдена. Подключите и выберите её снова.'],
])
/** The camera's trouble: a failed pick, else the mask host's failure while a source plays; '' when all is well. */
const camLine = (s: UiSnapshot) =>
  s.camFail
    ? (CAM_FAIL.get(s.camFail) ?? `Камера недоступна (${s.camFail}). Выберите другую.`)
    : s.camLive && s.camError
      ? s.camError.startsWith('Model missing')
        ? 'Модель камеры отсутствует. Запустите node scripts/models.mjs.'
        : `Отсечение фона прервалось (${s.camError}). Повторяем попытку.`
      : ''

/** The input meter (dsp_linein_2026-11-16 fix 5): app.ts `meter`'s held peak, written by one rAF loop with no React
 *  state (as the Sources tab's meters). <meter>'s low/high/optimum colour it: green under −6 dBFS, amber to −3, red. */
function Level() {
  const bar = useRef<HTMLMeterElement>(null)
  const num = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let raf = 0
    const loop = () => {
      const db = Math.round(meter.db)
      const t = `${db > 0 ? '+' : ''}${db} dBFS` // over full scale: a file's float, a resampled input's overs
      bar.current!.value = meter.db
      if (num.current!.textContent !== t) num.current!.textContent = t
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <span className="level">
      <meter ref={bar} aria-label="Уровень входного сигнала" min={FLOOR} max={0} low={-6} high={-3} optimum={FLOOR} />
      <span ref={num} />
    </span>
  )
}

const EVENTS = ['timeupdate', 'durationchange', 'play', 'pause', 'emptied'] as const
/** A focused control eats the hotkeys (app.ts skips keys aimed at a field, and Space presses a focused button), and
 *  Chrome focuses a clicked button: a click lets go of it. A text field and a select keep it (typing, picking). */
const release = (e: PointerEvent) => {
  const t = e.target
  if (t instanceof HTMLSelectElement || (t instanceof HTMLInputElement && t.type !== 'range')) return
  ;(document.activeElement as HTMLElement | null)?.blur()
}
/** Space or Enter on a button reached by Tab presses that button only: app.ts's Space (the hold) waits. */
const own = (e: KeyboardEvent) => {
  if ((e.code === 'Space' || e.code === 'Enter') && e.target instanceof HTMLButtonElement) e.stopPropagation()
}

/** The file transport: −10 s, play / pause, +10 s, the scrub bar and the time (keys: app.ts `-` `P` `=`). Its own
 *  render on the player's events (timeupdate ≈ 4 Hz while playing), so nothing else re-renders on the clock. */
function Transport() {
  const [, tick] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    for (const e of EVENTS) player.addEventListener(e, tick)
    return () => EVENTS.forEach((e) => player.removeEventListener(e, tick))
  }, [])
  const d = player.duration
  return (
    <>
      <button title="Назад на 10 с · −" onClick={() => (player.currentTime -= 10)}>
        −10
      </button>
      <button className="icon" title="Воспроизведение / пауза · P" aria-label={player.paused ? 'Воспроизвести' : 'Пауза'} onClick={togglePlay}>
        <Icon name={player.paused ? 'play' : 'pause'} />
      </button>
      <button title="Вперёд на 10 с · =" onClick={() => (player.currentTime += 10)}>
        +10
      </button>
      <input
        type="range"
        aria-label="Позиция в файле"
        min={0}
        max={Number.isFinite(d) ? d : 0}
        step="any"
        value={player.currentTime}
        onChange={(e) => {
          player.currentTime = +e.target.value // a scrub: one seek per move
          tick() // the controlled thumb stays where it was dragged
        }}
      />
      <span className="time">
        {clock(player.currentTime)} / {clock(d)}
      </span>
    </>
  )
}

/** A tool: its icon, its name (hidden on a narrow screen, the icon left) and its key. */
function Tool({ icon, label, k, className = 'tool', ...b }: { icon: ComponentProps<typeof Icon>['name']; label: string; k: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={className} aria-keyshortcuts={k} aria-label={label} {...b}>
      <Icon name={icon} />
      <span className="label">{label}</span>
      <kbd>{k}</kbd>
    </button>
  )
}

/** The scene's preset (gl/live.ts presetNode): its name opens the browser (W), ★ stars it (the browser's favourites).
 *  None on a scene without presets. */
function PresetChip({ browse }: { browse: boolean }) {
  const favs = useSyncExternalStore(library.onChange, library.presetFavs)
  const t = panel.presetNode()
  if (!t) return null
  const now = t.now // undefined: custom
  const fav = !!now && (favs[t.ref]?.includes(now.name) ?? false)
  return (
    <>
      <i className="sep" />
      <button className="chip preset" aria-pressed={browse} title="Пресеты сцены · W · смена ↑ ↓" onClick={() => store.patch({ browse: !browse })}>
        <Icon name="grid" />
        <span className="name">{now?.name ?? 'Свой'}</span>
      </button>
      <button
        className="icon star"
        aria-pressed={fav}
        disabled={!now}
        aria-label="Избранный пресет"
        title={now ? `${fav ? 'Убрать из избранного' : 'В избранное'} «${now.name}»` : 'Сначала выберите пресет'}
        onClick={() => library.setPresetFav(t.ref, now!.name, !fav)}
      >
        <Icon name="star" />
      </button>
    </>
  )
}

function measureToolbar(bar: HTMLDivElement | null) {
  const root = bar?.closest<HTMLElement>('#ui') // The panel sits outside the toolbar wrapper.
  if (!bar || !root) return
  const update = () => root.style.setProperty('--toolbar-bottom', `${bar.offsetHeight}px`)
  const observer = new ResizeObserver(update)
  update()
  observer.observe(bar)
  return () => {
    observer.disconnect()
    root.style.removeProperty('--toolbar-bottom')
  }
}

/** The overlay (spec §2.6): the top bar's five groups, left to right: the input, the scene, the audio analysis, the
 *  tools, the status (user 2026-11-21: «покрасивее, поудобнее, user-friendly»). A chip opens its popover; every action
 *  keeps its key (app.ts) and MIDI pad. Reads the store snapshot only, never per-frame values (but Level's own loop). */
export function Overlay() {
  const s = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const a = useSyncExternalStore(settings.onChange, settings.get)
  const status = useSyncExternalStore(library.onChange, library.status)
  const rotationError = useSyncExternalStore(library.onChange, library.rotationError)
  const count = useSyncExternalStore(library.onChange, rotationCount)
  const { order } = useSyncExternalStore(library.onChange, library.rotation)
  const [shown, setShown] = useState(true)
  const [studio, setStudio] = useState(false)
  const feedback = lookStatus()
  const studioButton = useRef<HTMLButtonElement>(null)
  const closeStudio = useCallback(() => {
    setShown(true)
    setStudio(false)
    requestAnimationFrame(() => studioButton.current?.focus())
  }, [])
  const [frame, setFrame] = useState(false)
  if (frame && (s.editor || s.shader || s.panel)) setFrame(false)
  const editFrame = () => {
    document.querySelector<HTMLElement>('#pop-input:popover-open')?.hidePopover()
    setPanel(false)
    setFrame(!frame)
  }
  const file = useRef<HTMLInputElement>(null) // "Видеофайл…": the camera source from a clip
  const clip = cameraChoice(s, null)
  const line = camLine(s)
  const d = s.debug
  const c = s.debugSync

  useEffect(() => {
    let timer = setTimeout(() => setShown(false), HIDE_MS)
    const wake = () => {
      setShown(true)
      clearTimeout(timer)
      timer = setTimeout(() => setShown(false), HIDE_MS)
    }
    addEventListener('mousemove', wake)
    addEventListener('keydown', wake)
    addEventListener('stageexit', wake)
    return () => {
      removeEventListener('mousemove', wake)
      removeEventListener('keydown', wake)
      removeEventListener('stageexit', wake)
      clearTimeout(timer)
    }
  }, [])

  const notice = s.notice && (
    // stage S (app.ts): the start after a GPU loss; it fades with the bar, so the projector shows it only briefly. Its
    // confirm also ends the AI's pause (C3 rule 5: pushes are refused until then)
    <p className="notice" role="status">
      {s.notice}
      {hasParkedWorld() && <button onClick={recoverWorld}>Восстановить черновик World</button>}
      <button onClick={resumeAi}>Возобновить удалённый ИИ</button>
    </p>
  )
  const recovery = !s.rehearsal && s.armedSet === null && (
    status === 'failed' || rotationError ? <RotationFailure /> : status === 'ready' && !safeStart && (!count || !s.edited) && (
      <>
        {count ? 'Нажмите →, чтобы начать показ.' : 'Нет сцен в ротации. В выбранном списке нет доступных сцен.'}
        <button onClick={() => setEditor(true)}>Выбрать список</button>
      </>
    )
  )
  const hint = recovery && <div role="status" className="notice" style={{ top: 'calc(var(--toolbar-bottom, 54px) + 12px)' }}>{recovery}</div>
  if (safeStart && !s.edited) return (
    <>
      {hint || notice}
      <select className="start" aria-label="Безопасный запуск · выберите сцену вручную" title="Автосмена сцен отключена в безопасном режиме" value="" onChange={e => startSafeScene(e.target.value)}>
        <option value="" disabled>Безопасный запуск · выберите сцену</option>
        {library.publicListed('all', 'all').filter(d => library.canTake(d.id)).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select>
    </>
  )
  // The editor screens have the whole window (2b S1) but the file transport, docked under them (user 2026-11-20), and
  // the loss notice (backlog L71: G is where the AI's pause bites)
  if (s.editor || s.shader)
    return (
      <>
        {notice}
        {s.source?.kind === 'file' && (
          <div className="bar transport docked" onPointerUp={release}>
            <Transport />
          </div>
        )}
      </>
    )
  const dev = s.source?.kind === 'device' ? s.source.id : null
  const hot = s.clipHint && dev !== null // clips spread over > 1 s on line-in: the mixer's gain is too high
  const bpm = a.bpm ?? s.bpm
  return (
    <>
      {studio && <Studio close={closeStudio} />}
      <div hidden={studio} inert={studio}>
      {notice || hint}
      {feedback && <div className="notice" role="status" style={{ top: 'auto', bottom: strobe.active ? 120 : 64 }}>{feedback}</div>}
      {strobe.active && (
        <div className="notice" style={{ top: 'auto', bottom: 64, opacity: 1, pointerEvents: 'auto' }}>
          <span role="status">Стробоскоп включён</span>
          <button aria-label="Выключить стробоскоп" onClick={strobe.stop}>Стоп</button>
        </div>
      )}
      {frame && <CameraFrame recording={s.recording} close={() => setFrame(false)} />}
      <div ref={measureToolbar} className={shown || frame || !s.edited ? 'bar top' : 'bar top hidden'} onPointerUp={release} onKeyDown={own}>
        <div className="group src" role="group" aria-label="Источники">
          <Pop
            id="pop-input" aria-label="Источники"
            className={s.clip ? 'chip input clipping' : 'chip input'}
            title={hot ? CLIPPING : `${inputLabel(s)}${s.clip ? ' · CLIP · перегрузка входа' : ''} · аудиовход, камера и клипы`}
            label={
              <>
                <Icon name={s.source?.kind === 'file' ? 'note' : 'wave'} />
                <span className={hot ? 'name warn' : 'name'}>{hot ? 'Убавьте уровень микшера' : inputLabel(s)}</span>{' '}
                {s.source && <Level />}{' '}
                {s.source && <span className={s.clip ? 'clip on' : 'clip'}>CLIP</span>}
                {(s.camera || line) && (
                  <span className={line ? 'cam warn' : 'cam'}>
                    <Icon name="cam" />
                  </span>
                )}
              </>
            }
          >
            <h3>Аудиовход</h3>
            {s.devices.length ? (
              s.devices.map((x) => (
                <button key={x.id} className="opt" aria-pressed={x.id === dev} onClick={() => x.id !== dev && void selectDevice(x.id)}>
                  <Icon name="check" />
                  {x.label}
                </button>
              ))
            ) : (
              <button onClick={() => void allowDevices()}>Разрешить аудиовход…</button>
            )}
            {hot && (
              <p className="err" role="status">
                {CLIPPING}
              </p>
            )}
            <p className="hint">{s.source?.kind === 'file' ? `Файл · ${s.source.name}` : 'Или перетащите аудиофайл на окно.'}</p>
            <h3>Камера</h3>
            {!s.cameras.length && <button onClick={() => void allowCameras()}>Разрешить камеру…</button>}
            <button onClick={allOff} disabled={!s.camera && !s.angles.some(a => a.enabled)}>Выключить все</button>
            {s.cameras.map((x) => {
              const { row, label, action } = cameraChoice(s, x.id)
              const live = row === s.camAir && s.angles[row]?.state === 'warm'
              return (
                <button key={x.id} className="opt" title={x.label} aria-pressed={live} disabled={!action && !live} onClick={() => {
                  if (action === 'open') setAngle(row, { source: { kind: 'device', ...x }, enabled: true })
                  if (action === 'take') takeAngle(row)
                }}>
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.label}</span>
                  {label}
                </button>
              )
            })}
            {s.angles.length === 4 && s.angles.every(a => a.source) && <p className="hint">Все 4 ракурса заняты. Замените источник в нужном ракурсе.</p>}
            <button className="opt" disabled={!clip.action} aria-pressed={s.camera?.kind === 'file'} onClick={() => file.current?.click()}>
              <Icon name="check" />
              {s.camera?.kind === 'file' ? `Видеофайл · ${s.camera.name}` : 'Видеофайл…'}
            </button>
            {line && (
              <p className="err" role="status">
                {line}
              </p>
            )}
            {s.camLive && (
              // Decision 1: hides the camera picture only, the masks keep working; session-only
              <button aria-pressed={s.camVideo} onClick={() => setVideo(!s.camVideo)}>
                Изображение {s.camVideo ? 'видно' : 'скрыто'}
              </button>
            )}
            <Angles s={s} why={(camFail) => camLine({ ...s, camFail })} />
            {/* plan_camera_overlay S2.2: the overlay's look (the Camera button and C switch it on); no key steps them */}
            <h3>Слой камеры</h3>
            <button onClick={editFrame}>Кадр камеры…</button>
            {Object.keys(LOOKS).map((n) => (
              <button key={n} className="opt" aria-pressed={n === s.camLook} onClick={() => setCamLook(n)}>
                <Icon name="check" />
                {n}
              </button>
            ))}
            {/* tracking S4.1 (rev 2 §R5): the app-wide points switch, kept in vjw.camPoints; no key, no pad */}
            <button aria-pressed={s.camPoints} onClick={() => setCamPoints(!s.camPoints)}>
              Точки рук и лица · {s.camPoints ? 'вкл.' : 'выкл.'}
            </button>
            {s.camPoints && s.camLive && s.ptsError && (
              // as the camera's own line: the points host's failure while the lane is wanted
              <p className="err" role="status">
                {s.ptsError.startsWith('Model missing') ? 'Модель точек отсутствует. Запустите node scripts/models.mjs.' : `Трекинг точек прервался (${s.ptsError}). Повторяем попытку.`}
              </p>
            )}
            <h3>Клипы</h3>
            <span className="line">
              <ClipsFolder />
            </span>
          </Pop>
          <input
            ref={file}
            type="file"
            accept="video/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = '' // the same clip can be picked again
              if (f && clip.action) void setSource(clip.row, { kind: 'file', name: f.name }, f)
            }}
          />
          <AllowClips />
        </div>

        <div className="group deck" role="group" aria-label="Сцена">
          <button className="icon" aria-label="Предыдущая сцена" title="Предыдущая сцена · ←" onClick={() => director.prev()}>
            <Icon name="left" />
          </button>
          <span className="name" title={s.sceneName}>
            {s.sceneName || '—'}
          </span>
          <button className="icon" aria-label="Следующая сцена" title="Следующая сцена · →" onClick={() => director.next()}>
            <Icon name="right" />
          </button>
          <PresetChip browse={s.browse} />
          <i className="sep" />
          {!safeStart && <Pop id="pop-rotation" aria-label="В эфире" className={order === 'shuffle' ? 'chip on' : 'chip'}
            title="Список и порядок смены сцен" disabled={status !== 'ready' || !!rotationError}
            label={<>{order === 'shuffle' && <span aria-hidden="true">⇄</span>}В эфире</>}>
            <RotationControls count={count} />
            <p className="hint">«Все» учитывает звезду в редакторе, «Избранное» — звезду на карточке. Для показа одной группы выберите её здесь.</p>
            <p className="hint">{order === 'shuffle'
              ? '→ выбирает сцену без повторов за круг. ← возвращает к предыдущей.'
              : 'После ручного выбора вне списка → начнёт с первой сцены, ← с последней. В «Все» стрелки продолжат с места сцены по алфавиту.'}</p>
            <button onClick={() => setEditor(true)}><Icon name="list" />Списки и библиотека · L</button>
          </Pop>}
          {!safeStart && <AutoChip />}
          <button className="icon" aria-pressed={s.hold} aria-label="Удержать сцену" title="Блокировка автосмены сцен · пробел" onClick={() => press('Space')}>
            <Icon name="lock" />
          </button>
        </div>

        <div className="group audio" role="group" aria-label="Анализ звука">
          <Pop
            id="pop-audio" aria-label="Анализ звука и BPM"
            className={a.analyser === 'off' ? 'chip on' : 'chip'}
            title="Анализ звука · жанр, чувствительность, дроп, BPM"
            label={
              <>
                <Icon name="sliders" />
                <span className="name">{audioSummary(a, s.style.detected, s.sceneGenre, s.reactOff)}</span>{' '}
                <span className={a.bpm ? 'bpm held' : s.confident ? 'bpm' : 'bpm unsure'}>
                  {bpm > 0 ? Math.round(bpm) : '—'} <small>BPM</small>
                  {a.bpm && <Icon name="lock" />}
                </span>
              </>
            }
          >
            <AudioMenu />
            <Bpm />
          </Pop>
        </div>

        <div className="group tools" role="group" aria-label="Управление">
          {!safeStart && <SetMenu />}
          {!safeStart && <button ref={studioButton} disabled={frame || s.panel || s.analysisView || s.browse}
            title="Студия сетов" onClick={() => {
              document.querySelector<HTMLElement>(':popover-open')?.hidePopover()
              setStudio(true)
            }}>Студия</button>}
          <Midi studio={studio} />
          <Tool icon="text" label="Текст" k="X" className="tool text" aria-pressed={s.text} title="Показ текстовых слоёв · X" onClick={() => showText(!s.text)} />
          <Tool icon="cam" label="Камера" k="C" aria-pressed={s.camOverlay} title="Показ слоя камеры. Вид меняется в меню источников · C" onClick={() => setCamOverlay(!s.camOverlay)} />
          <button className="tool" aria-label="Кадр камеры" title="Кадр камеры" aria-pressed={frame} onClick={editFrame}>
            <svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4m4 0h4v4m0 4v4h-4m-4 0H2v-4M5 5h6v6H5z" /></svg>
            <span className="label">Кадр камеры</span>
          </button>
          <MaskControls />
          {!studio && <Pop id="pop-look" aria-label="Эффекты и снимок" className={liveFx.glitch || liveFx.invert ? 'tool on' : 'tool'}
            title="Глитч, инверсия и снимок" label="FX">
            <LookControls />
            <p className="hint">Один снимок на этом устройстве. Сохраняет эффекты, маску и вид камеры без фото и видео.</p>
          </Pop>}
          <Tool icon="chart" label="Анализ" k="Y" aria-pressed={s.analysisView} title="История анализа за последние 30 с · Y" onClick={() => store.patch({ analysisView: !s.analysisView })} />
          <Tool icon="layers" label="Редактор" k="L" title="Редактор сцены · L" onClick={() => setEditor(true)} />
          <Tool icon="code" label="Шейдер" k="G" title="Редактор шейдера · G" onClick={() => setShader(true)} />
          <Tool icon="rec" label="REC" k="R" className={s.recording ? 'tool rec on' : 'tool rec'} aria-pressed={s.recording} aria-label={s.recording ? 'Остановить запись' : 'Начать запись'} title={s.recording ? 'Остановить запись · R' : 'Записать сцену в видеофайл · R'} onClick={() => press('KeyR')} />
          <button className="tool fullscreen" aria-label="На весь экран" aria-keyshortcuts={DEBUG ? undefined : 'F'}
            title={DEBUG ? 'На весь экран · выход по Esc' : 'На весь экран · F · выход по Esc или F'} onClick={toggleStage}>
            <svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4m4 0h4v4m0 4v4h-4m-4 0H2v-4M2 2l4 4m4 4 4 4M2 14l4-4m4-4 4-4" /></svg>
            <span className="label">На весь экран</span>
            {!DEBUG && <kbd>F</kbd>}
          </button>
        </div>

        <div className="group status" title="Качество · Q. 60A адаптивное, 60F полное, 30 кадр/с. Рядом масштаб и число опоздавших кадров.">
          {s.compiling && <span>{s.compiling}</span>}
          <button
            type="button"
            className="profile"
            disabled={s.recording}
            onClick={switchProfile}
            title={`Профиль GPU · ${s.profilePicked ? 'выбран вручную' : 'определён автоматически'}. Задаёт масштаб 60A. Переключить на ${s.profile === 'light' ? 'полный' : 'лёгкий'}. GPU · ${renderer}`}
          >
            {s.profile === 'light' ? 'Лёгкий' : 'Полный'}{s.profilePicked && '*'}
          </button>
          <span>{badge(s)}</span>
        </div>
      </div>
      <div className={shown || frame ? 'bar transport' : 'bar transport hidden'} onPointerUp={release} onKeyDown={own}>
        {s.gazeActive && (
          <div className="group gaze" role="group" aria-label="Взгляд">
            <button title="Сменить глаза · удерживайте V и нажмите + или −" onClick={() => stepGaze(1)}>
              Глаза · {gazeFaces[s.gazeFace] === 'Woman' ? 'жен.' : 'муж.'} <span>V ±</span>
            </button>
            <i className="sep" />
            <button aria-label="Смена глаз по дропу" aria-pressed={s.gazeAuto} onClick={() => store.patch({ gazeAuto: !s.gazeAuto })}>
              Авто по дропу · {s.gazeAuto ? 'вкл.' : 'выкл.'}
            </button>
          </div>
        )}
        {s.source?.kind === 'file' && <Transport />}
        <Cue />
      </div>
      {d && (
        <div className="debug">
          {(['l', 'r'] as const).map((ch) => (
            <div key={ch}>
              {ch.toUpperCase()} <meter min={-60} max={0} value={dbfs(d[ch])} /> {dbfs(d[ch]).toFixed(0)} dBFS
            </div>
          ))}
          <div>audio underruns {d.underruns ?? 'n/a'}</div>
          {c && (
            <div>
              beat |grid − onset| {num(c.med)} / p95 {num(c.p95)} ms · confident after {num(c.toConfident)} s · conf{' '}
              {c.confidence.toFixed(2)}
            </div>
          )}
          {c && (
            <div className="hits">
              hits kick {c.hits.kick} · snare {c.hits.snare} · hats {c.hits.hats}
            </div>
          )}
          {c && (
            <div className="hits">
              {Object.entries(c.bands).map(([id, v]) => (
                <span key={id}>
                  {id} <meter min={0} max={1} value={v} /> {v.toFixed(2)}{' '}
                </span>
              ))}
            </div>
          )}
          <pre>{JSON.stringify(d.settings, null, 1)}</pre>
        </div>
      )}
      <Presets />
      <Analysis />
      {s.needsStart && (
        <button className="start" onClick={() => void start()}>
          Запустить
        </button>
      )}
      </div>
    </>
  )
}

function MaskControls() {
  const [, refresh] = useReducer(n => n + 1, 0)
  const { pinned, held } = stageMask.status
  const selected = pinned ? '' : stageMask.manual
  const fixed = !!motion.active && motion.active === motion.pinned
  const pin = pinned ? 'По сету' : 'Закрепить маску'
  const title = maskStatus(stageMask.status) + ' · ' + maskTransition()
  const toggle = () => { masks.toggle(); refresh() }
  const select = (mode: typeof maskModes[number]) => { stageMask.mode = mode; refresh() }
  return <>
    <button id="mask-pin" className="tool" aria-label={pin} aria-keyshortcuts="M" title={`${pin} · M · ${title}`} aria-pressed={pinned} onClick={toggle}>
      <svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 2h6l-1 5 3 3H3l3-3ZM8 10v5" /></svg>
      <span className="label">{pin}</span><kbd>M</kbd>
    </button>
    <Pop id="pop-mask" aria-label="Общая маска" className={held || stageMask.mode !== 'Scene' ? 'tool on' : 'tool'} title={`Общая маска · ${title}`}
      label={<>
        <svg className="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M1 13 5 3l3 8 3-8 4 10M5 13l1-2m5 2-1-2" /></svg>
        <span className="label">Маска · {maskTransition()}</span>
      </>}>
      <h3 role="status">{title}</h3>
      <p>Весь экран, камера и запись</p>
      <div className="line">
        <button id="mask-toggle" aria-keyshortcuts="H" onClick={() => { press('KeyH'); refresh() }}>{masks.enabled ? 'Скрыть' : 'Показать'} маску · H (Р)</button>
        <button id="mask-next" aria-keyshortcuts="N" onClick={() => { press('KeyN'); refresh() }}>Следующая · N (Т)</button>
      </div>
      <label>Общая маска
        <select value={selected} onChange={e => {
          const mode = maskModes.find(m => m === e.target.value)
          if (mode) select(mode)
          e.currentTarget.blur()
        }}>
          {pinned && <option disabled value="">Закреплено</option>}
          {maskModes.map(m => <option key={m} value={m}>{maskModeName[m]}</option>)}
        </select>
      </label>
      <div className="line">
        <button aria-pressed={pinned} onClick={toggle}>{pin} · M</button>
        <button id="mask-open" aria-pressed={selected === 'Off'} onClick={() => select('Off')}>Открыть</button>
        {held && !pinned && <button onClick={() => select('Scene')}>По сету</button>}
      </div>
      <div className="seg"><span>Фигура вручную</span>
        {masks.shapes.map(([shape, mode]) =>
          <button key={shape} id={`mask-${shape}`} aria-pressed={selected === mode} onClick={() => select(mode)}>{maskModeName[mode]}</button>)}
      </div>
      <div className="seg" role="group" aria-label="Длительность фигуры"><span>Длительность фигуры</span>
        {[.5, 1, 2, 4, 8].map(n => <button key={n} aria-pressed={masks.duration === n} onClick={() => { masks.duration = n; refresh() }}>{n === .5 ? '½' : n}×</button>)}
      </div>
      <div className="seg" role="group" aria-label="Смена маски"><span>Смена маски</span>
        <button aria-pressed={!masks.seconds} onClick={() => { setMaskTransition(0); refresh() }}>Сразу</button>
        <button aria-pressed={!!masks.seconds} onClick={() => { setMaskTransition(); refresh() }}>Через чёрный</button>
      </div>
      {!!masks.seconds && <div className="seg" role="group" aria-label="Время в одну сторону"><span>Время в одну сторону</span>
        {[.2, .6, 1.2].map(n => <button key={n} aria-pressed={masks.seconds === n} onClick={() => { setMaskTransition(n); refresh() }}>{n.toLocaleString('ru')} с</button>)}
      </div>}
      <div className="seg" role="group" aria-label="Темп эффектов"><span>Темп эффектов</span>
        {[.25, .5, 1, 2].map(n => <button key={n} id={`fx-rate-${n * 100}`} aria-pressed={motion.rate === n} onClick={() => { motion.rate = n; refresh() }}>{n === .25 ? '¼' : n === .5 ? '½' : n}×</button>)}
      </div>
      {motion.active && <div className="seg">
        <span>{motion.active.label} · только в этой сцене</span>
        <button id="pattern-pin" aria-pressed={fixed} onClick={() => { motion.toggle(); refresh() }}>{fixed ? 'Отпустить рисунок' : 'Закрепить рисунок'}</button>
      </div>}
      <button id="motion-reset" onClick={() => { masks.duration = 1; setMaskTransition('reset'); motion.rate = 1; refresh() }}>Сбросить темп и переход</button>
      <p className="hint">N меняет и скрытую маску. M (Ь) закрепляет её. «По сету» вернёт автоматику.</p>
    </Pop>
  </>
}
