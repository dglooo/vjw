import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { SceneId } from '../doc'
import { live, panel } from '../gl/live'
import { store } from '../store'
import { directionInstructions } from '../world/direction'
import type { WorldControl } from '../world/native'
import type { WorldSpec } from '../world/spec'

function inspect(id: SceneId, layer: number, control: WorldControl) {
  return control.inspect(layer, () => live(id).world(layer) === control)
}

function prompt(request: { anchors: string[]; crossing: number[] | null }) {
  const move = request.crossing && request.anchors.includes('eye')
    ? 'Show both wolves low over the wet floor. Track the runner side-on. Bring both heads together on the drop, leaving floor below the paws. Push in to the lead eye, then zoom from 48° to 30° without cropping the ears or muzzle.'
    : 'Open wide and low. Track sideways, then push in for a close shot of the lead. Keep the subject in frame.'
  return [move, 'Use phrase8 for one eight-bar take in 4/4.', directionInstructions, JSON.stringify(request)].join('\n')
}

export const directionModeLabel = {
  Manual: 'Вручную', Preroll: 'Подготовка', Armed: 'Ожидание старта', Take: 'Дубль',
  Held: 'Остановлено', Return: 'Возврат', Travel: 'Переход',
} as const

type Props = { id: SceneId; layer: number; control: WorldControl; spec: WorldSpec; busy: boolean; muted: boolean }

export function WorldDirection({ id, layer, control, spec, busy, muted }: Props) {
  const rt = control.runtime
  const d = rt?.direction
  const pending = useSyncExternalStore(store.subscribe, () => d?.pending)
  const ticket = useSyncExternalStore(store.subscribe, () => d?.ticket)
  const fault = useSyncExternalStore(store.subscribe, () => d?.error)
  const beat = useSyncExternalStore(store.subscribe, () => Math.floor(d?.beat ?? 0))
  const [request, show] = useState('')
  const [error, fail] = useState('')
  const [copied, mark] = useState(false)
  const reply = useRef<HTMLTextAreaElement>(null)
  const text = useRef<HTMLTextAreaElement>(null)
  const visible = spec.instances.filter(i => i.visible)
  const blocked = muted ? 'Покажите слой World, чтобы настроить движение камеры.'
    : busy ? 'Дождитесь загрузки моделей.'
    : !visible.length ? 'Добавьте или покажите модель, чтобы настроить движение камеры.'
    : !rt || visible.some(i => !rt.clips(i.id)) ? 'Восстановите связь с файлами моделей или скройте эти модели.' : ''
  useLayoutEffect(() => {
    if (blocked) {
      d?.invalidate()
      return
    }
    return inspect(id, layer, control)
  }, [blocked, control, d, id, layer])

  const mode = d?.mode
  const idle = mode === 'Manual'
  const available = !blocked && (idle || mode === 'Held')
  const running = mode === 'Preroll' || mode === 'Armed' || mode === 'Take'
  const saved = spec.direction
  const expired = idle && request && !ticket && !pending
  function act(action: () => void) {
    try {
      if (store.getSnapshot().edited !== id || live(id).world(layer) !== control ||
        control.pending || control.runtime !== rt || live(id).doc.layers[layer].world !== spec)
        throw Error('Слой World изменился. Дождитесь обновления и повторите попытку.')
      fail('')
      action()
    } catch (e) {
      fail(e instanceof SyntaxError ? 'Вставьте JSON без Markdown и комментариев.'
        : e instanceof Error ? e.message : String(e))
    }
    control.notify()
  }

  function commit(remove: boolean) {
    const next = structuredClone(spec)
    if (remove) delete next.direction
    else {
      next.direction = d!.apply()
      if (JSON.stringify(saved) === JSON.stringify(next.direction)) throw Error('Этот дубль уже применён.')
    }
    panel.setWorld(layer, next)
    show('')
  }

  async function copy() {
    const box = text.current!
    try {
      await navigator.clipboard.writeText(box.value)
      if (text.current === box) mark(true)
    } catch {
      if (text.current !== box) return
      box.select()
      fail('Скопируйте выделенный запрос клавишами Ctrl+C или ⌘C.')
    }
  }

  return <div className="world-direction" role="group" aria-label="Движение камеры">
    <div className="world-title">
      <strong>Движение камеры</strong>
      <span aria-live={mode === 'Take' ? 'off' : 'polite'}>{mode === 'Take' ? `Доля ${beat} / 32` : mode === 'Held' ? `Пауза · ${beat} / 32`
        : mode && !idle ? directionModeLabel[mode] : pending ? 'Проверено' : ticket ? 'Ожидание ответа' : saved ? 'Применено' : 'Вручную'}</span>
    </div>
    {blocked ? <span>{blocked}</span> : d && <>
      {mode === 'Armed' && <span>Дубль ждёт начала следующих 8 тактов. Если запустить сейчас, он продлится 16 секунд.</span>}
      {(running || mode === 'Held') && <div className="world-actions">
        {mode === 'Armed' && <button onClick={() => act(d.playNow)}>Запустить сейчас</button>}
        {running && <button onClick={() => act(d.stop)}>Остановить</button>}
        <button onClick={() => act(d.revert)}>Вернуть ракурс</button>
      </div>}
      {pending && <>
        <span>Предпросмотр доступен в этой панели. Примените дубль, чтобы сохранить его в сцене.</span>
        <div className="world-actions">
          <button disabled={!available} onClick={() => act(() => d.preview('pending'))}>Предпросмотр</button>
          {pending === 'phrase8' &&
            <button disabled={!available} onClick={() => act(() => d.preview('pending', true))}>Ждать начала 8 тактов</button>}
          <button disabled={!available} onClick={() => act(() => commit(false))}>Применить дубль</button>
        </div>
      </>}
      {saved && !ticket && !pending && <>
        <span>Ключей: {saved.keys.length} · 32 доли · {saved.cue === 'phrase8' ? 'старт по 8 тактам' : 'ручной старт'}. Дубль продолжится после закрытия панели.</span>
        <div className="world-actions">
          <button disabled={!available} onClick={() => act(() => d.preview('saved'))}>Воспроизвести</button>
          {saved.cue === 'phrase8' &&
            <button disabled={!available} onClick={() => act(() => d.preview('saved', true))}>Поставить дубль на старт</button>}
          <button disabled={!idle} onClick={() => act(() => commit(true))}>Удалить дубль</button>
        </div>
      </>}
      {idle && <>
        <span>Скопируйте запрос с размерами моделей в Codex и вставьте ответ сюда.</span>
        <div className="world-actions">
          <button onClick={() => act(() => {
            show(prompt(d.request()))
            mark(false)
          })}>Новый запрос</button>
          {(ticket || pending) && <button onClick={() => act(() => {
            d.dismiss()
            show('')
          })}>Удалить черновик</button>}
        </div>
        {ticket && request && <fieldset key={ticket} onKeyDown={e => {
          if (e.target instanceof HTMLTextAreaElement && e.key !== 'Escape') e.stopPropagation()
        }}>
          <textarea aria-label="Запрос к Codex" rows={4} spellCheck={false} ref={text} readOnly value={request} />
          <button onClick={copy}>Копировать запрос</button>
          {copied && <span aria-live="polite">Запрос скопирован. Оставьте панель открытой.</span>}
          <textarea aria-label="Ответ Codex" rows={3} spellCheck={false} ref={reply}
            placeholder="Вставьте JSON из Codex (до 8 КиБ)" />
          <button onClick={() => act(() => d.accept(reply.current!.value))}>Проверить ответ</button>
        </fieldset>}
      </>}
    </>}
    {!blocked && (expired || error || fault) && <div className="err" role="alert">
      {expired ? 'Срок черновика истёк. Создайте новый запрос для текущего ракурса.' : error || fault}
    </div>}
  </div>
}
