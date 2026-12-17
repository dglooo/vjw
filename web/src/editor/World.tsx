import { useState, useSyncExternalStore } from 'react'
import type { SceneId } from '../doc'
import { stage } from '../gl/engine'
import { live, panel } from '../gl/live'
import { store } from '../store'
import { duplicateInstance, type Vec3, type WorldSpec } from '../world/spec'

type Control = { label: string; value: number; min: number; max: number; step: number; change(n: number): void }

function NumberBox({ label, value, min, max, step, change }: Control) {
  // Allow intermediate text like a minus sign without sending it to the renderer.
  const [text, setText] = useState<string>()
  return <input type="number" aria-label={label} value={text ?? +value.toFixed(3)} min={min} max={max} step={step}
    onFocus={e => e.target.select()} onBlur={() => setText(undefined)}
    onKeyDown={e => {
      if (e.key === 'Backspace' || e.key === 'Delete') e.stopPropagation()
      if (e.key === 'Enter') e.currentTarget.blur()
    }}
    onChange={e => {
      const n = e.target.valueAsNumber
      setText(e.target.value)
      if (n >= min && n <= max) change(n)
    }} />
}

function Slider(props: Control & { span?: number }) {
  const { label, min, max, step, value, change, span = max } = props
  return <div className="world-slider">
    <span>{label}</span>
    <input type="range" aria-label={label + ' slider'} min={min} max={Math.max(value, span)} step={step}
      value={value} onChange={e => change(e.target.valueAsNumber)} />
    <NumberBox {...props} />
  </div>
}

function Vector({ label, value, angle, change }: {
  label: string; value: Vec3; angle?: boolean; change(v: Vec3, axis: number): void
}) {
  const limit = angle ? 360 : 10000
  return <div className="world-vector">
    <span>{label}</span>
    {value.map((v, i) => <label key={i}>
      {'XYZ'[i]}
      <NumberBox label={label + ' ' + 'XYZ'[i]} value={v} min={-limit} max={limit} step={angle ? 1 : .05}
        change={n => {
          const next: Vec3 = [...value]
          next[i] = n
          change(next, i)
        }} />
    </label>)}
  </div>
}

export function World({ id, layer }: { id: SceneId; layer: number }) {
  useSyncExternalStore(store.subscribe, () => store.getSnapshot().worldRev)
  const control = live(id).world(layer)
  const rt = control?.runtime
  const spec = live(id).doc.layers[layer].world!
  const { instances, lights, shots } = spec
  const [selected, select] = useState('')
  const [error, fail] = useState('')
  const [loading, setLoading] = useState(false)
  const index = Math.max(0, instances.findIndex(item => item.id === selected))
  const item = instances[index]
  const clips = item && rt?.clips(item.id)
  const busy = control?.pending || loading
  const active = useSyncExternalStore(store.subscribe, () => rt?.destination ?? 0)
  const moving = useSyncExternalStore(store.subscribe, () => rt?.traveling ?? false)
  if (!control) return <div className="err">World unavailable. Check the scene errors.</div>
  const shot = shots[active]

  function update(write: (d: WorldSpec) => void, key?: string) {
    if (store.getSnapshot().edited !== id || live(id).world(layer) !== control) return
    try {
      const next = structuredClone(live(id).doc.layers[layer].world!)
      write(next)
      panel.setWorld(layer, next, key)
      fail('')
    } catch (e) {
      fail(String(e))
    }
  }

  async function duplicate() {
    const copy = duplicateInstance(item)
    setLoading(true)
    try {
      if (await panel.loadWorld(layer, copy)) {
        select(copy.id)
        fail('')
      }
    } catch (e) {
      fail(String(e))
    } finally {
      setLoading(false)
    }
  }

  const name = spec.stage === 'night-shift' ? 'Night Shift' : 'World'
  return <div className="world" aria-label="World controls" role="group">
    <div className="world-title">
      <strong>{name}</strong>
      <span>{busy ? 'Loading…' : `${instances.length} / 2 models`}</span>
    </div>
    {error && <div className="err" role="alert">{error}</div>}
    {Array.from(control.issues, ([key, why]) => <div className="err" key={key}>{why}</div>)}
    {item && <>
      <div className="world-actions">
        {instances.map((model, i) => <button key={model.id} aria-pressed={index === i} onClick={() => select(model.id)}>
          {model.role === 'lead' ? 'Lead' : model.role === 'runner' ? 'Runner' : `Model ${i + 1}`}
        </button>)}
        <button onClick={() => update(d => { d.instances[index].visible = !item.visible })}>
          {item.visible ? 'Hide' : 'Show'}
        </button>
        <button disabled={busy || instances.length === 2 || !clips} onClick={duplicate}>Duplicate</button>
        <button disabled={loading} onClick={() => update(d => {
          d.instances.splice(index, 1)
          d.assets = d.instances.map(i => i.digest)
        })}>Remove</button>
      </div>
      <label className="world-line">Clip
        <select aria-label="Clip" disabled={!clips?.length} value={item.clip ?? ''} onChange={e => update(d => {
          if (e.target.value) d.instances[index].clip = +e.target.value
          else delete d.instances[index].clip
        })}>
          <option value="">Still</option>
          {clips?.map((clip, i) => <option key={i} value={i}>{clip || `Clip ${i + 1}`}</option>)}
        </select>
      </label>
      <Vector label="Position" value={item.translation} change={(v, i) =>
        update(d => { d.instances[index].translation = v }, item.id + '/position/' + i)} />
      <Vector label="Rotate °" angle value={item.rotation} change={(v, i) =>
        update(d => { d.instances[index].rotation = v }, item.id + '/rotation/' + i)} />
      <Slider label="Scale" value={item.scale} min={.01} max={100} span={4} step={.01}
        change={n => update(d => { d.instances[index].scale = n }, item.id + '/scale')} />
    </>}

    <div className="world-title">
      <strong>Camera</strong>
      <span>{moving ? 'Travel to' : 'Editing shot'} {'AB'[active]}</span>
    </div>
    <div className="world-actions">
      <button className="travel" disabled={moving || !rt} onClick={() => rt?.manual()}>
        Travel to {'AB'[1 - active]}
      </button>
      <select aria-label="Travel trigger" value={spec.trigger} onChange={e => update(d => {
        d.trigger = e.target.value === 'phrase' ? 'phrase' : 'manual'
      })}>
        <option value="manual">Manual</option>
        <option value="phrase">Every 8 bars</option>
      </select>
      <button disabled={!rt || busy || !item || moving} onClick={() => update(d => {
        d.shots[active] = rt!.frame(stage.width / stage.height, shot)
      })}>Frame</button>
    </div>
    <fieldset disabled={moving}>
      {([
        ['Orbit °', 'yaw', -180, 180, 1],
        ['Tilt °', 'pitch', -89, 89, 1],
        ['Distance', 'radius', .01, 1e7, .01, 20],
        ['Lens °', 'fov', 10, 100, 1],
      ] as const).map(([label, k, min, max, step, span]) => (
        <Slider key={k} label={label} min={min} max={max} step={step} span={span} value={shot[k]}
          change={n => update(d => { d.shots[active][k] = n }, active + '/' + k)} />
      ))}
      <Vector label="Target" value={shot.target} change={(v, i) =>
        update(d => { d.shots[active].target = v }, active + '/target/' + i)} />
    </fieldset>
    <div className="world-actions">
      {shots.map((_, i) => <button key={i} disabled={!rt} title="Store the current camera view in this shot"
        onClick={() => update(d => { d.shots[i] = moving ? rt!.view : shot })}>Store {'AB'[i]}</button>)}
    </div>

    <div className="world-title"><strong>Lighting</strong></div>
    {(['key', 'fill'] as const).map(k => {
      const label = k === 'key' ? 'Key' : 'Fill'
      return <div key={k} className="world-light">
        <Slider label={label} value={lights[k].intensity} min={0} max={100} span={20} step={.01}
          change={n => update(d => { d.lights[k].intensity = n }, k + '/intensity')} />
        <input type="color" aria-label={label + ' color'} value={lights[k].color}
          onChange={e => update(d => { d.lights[k].color = e.target.value }, k + '/color')} />
      </div>
    })}
    <Vector label="Key axis" value={lights.key.direction} change={(v, i) =>
      update(d => { d.lights.key.direction = v }, 'key/direction/' + i)} />
  </div>
}
