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
  const blocked = muted ? 'Unmute this World to direct the camera.'
    : busy ? 'Wait for models to load.'
    : !visible.length ? 'Add or show a model to direct the camera.'
    : !rt || visible.some(i => !rt.clips(i.id)) ? 'Relink or hide missing models first.' : ''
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
        throw Error('World changed. Wait for the current selection and try again.')
      fail('')
      action()
    } catch (e) {
      fail(e instanceof SyntaxError ? 'Paste plain JSON without Markdown or comments.'
        : e instanceof Error ? e.message : String(e))
    }
    control.notify()
  }

  function commit(remove: boolean) {
    const next = structuredClone(spec)
    if (remove) delete next.direction
    else {
      next.direction = d!.apply()
      if (JSON.stringify(saved) === JSON.stringify(next.direction)) throw Error('This take is already applied.')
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
      fail('Copy the selected request with Ctrl+C or ⌘C.')
    }
  }

  return <div className="world-direction" role="group" aria-label="Camera direction">
    <div className="world-title">
      <strong>Camera direction</strong>
      <span aria-live={mode === 'Take' ? 'off' : 'polite'}>{mode === 'Take' ? `Beat ${beat} / 32` : mode === 'Held' ? `Held · ${beat} / 32`
        : !idle ? mode : pending ? 'Validated' : ticket ? 'Awaiting reply' : saved ? 'Applied' : 'Manual'}</span>
    </div>
    {blocked ? <span>{blocked}</span> : d && <>
      {mode === 'Armed' && <span>Waiting for the next 8 bars. Play now runs for 16 seconds.</span>}
      {(running || mode === 'Held') && <div className="world-actions">
        {mode === 'Armed' && <button onClick={() => act(d.playNow)}>Play now</button>}
        {running && <button onClick={() => act(d.stop)}>Stop</button>}
        <button onClick={() => act(d.revert)}>Revert</button>
      </div>}
      {pending && <>
        <span>Preview stays in this panel. Apply the take to keep it in the scene.</span>
        <div className="world-actions">
          <button disabled={!available} onClick={() => act(() => d.preview('pending'))}>Preview now</button>
          {pending === 'phrase8' &&
            <button disabled={!available} onClick={() => act(() => d.preview('pending', true))}>Arm</button>}
          <button disabled={!available} onClick={() => act(() => commit(false))}>Apply take</button>
        </div>
      </>}
      {saved && !ticket && !pending && <>
        <span>{saved.keys.length} keys · 32 beats · {saved.cue === 'phrase8' ? '8-bar cue' : 'manual'}. Playback continues with the panel closed.</span>
        <div className="world-actions">
          <button disabled={!available} onClick={() => act(() => d.preview('saved'))}>Replay</button>
          {saved.cue === 'phrase8' &&
            <button disabled={!available} onClick={() => act(() => d.preview('saved', true))}>Arm saved</button>}
          <button disabled={!idle} onClick={() => act(() => commit(true))}>Remove take</button>
        </div>
      </>}
      {idle && <>
        <span>Codex runs outside the app. You copy the prompt and model dimensions, then paste its reply here.</span>
        <div className="world-actions">
          <button onClick={() => act(() => {
            show(prompt(d.request()))
            mark(false)
          })}>New request</button>
          {(ticket || pending) && <button onClick={() => act(() => {
            d.dismiss()
            show('')
          })}>Discard draft</button>}
        </div>
        {ticket && request && <fieldset key={ticket} onKeyDown={e => {
          if (e.target instanceof HTMLTextAreaElement && e.key !== 'Escape') e.stopPropagation()
        }}>
          <textarea aria-label="Codex request" rows={4} spellCheck={false} ref={text} readOnly value={request} />
          <button onClick={copy}>Copy request</button>
          {copied && <span aria-live="polite">Copied. Keep this panel open.</span>}
          <textarea aria-label="Codex reply" rows={3} spellCheck={false} ref={reply}
            placeholder="Paste JSON from Codex · 8 KiB max" />
          <button onClick={() => act(() => d.accept(reply.current!.value))}>Validate reply</button>
        </fieldset>}
      </>}
    </>}
    {!blocked && (expired || error || fault) && <div className="err" role="alert">
      {expired ? 'Draft expired. Make a new request for this view.' : error || fault}
    </div>}
  </div>
}
