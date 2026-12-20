import { useEffect, useReducer, useRef, useState, useSyncExternalStore, type DragEvent } from 'react'
import { armSet, director, settings } from '../app'
import { docs } from '../edit'
import { adjustForSource, insertIndex } from '../editor/dnd'
import { transitions } from '../fx/catalog'
import { panel } from '../gl/live'
import { download, library } from '../library'
import { maskModes, stageMask } from '../scenes/stageMask'
import { BARS, SLIT_LOOP_SCENE, deleteCue, duplicateCue, importSets, reorder, seconds, setFile, slitLoop, targetDrop, type Cue, type SetList } from '../setlist'
import { clock, store } from '../store'
import { Icon, Pop } from './Pop'

const sceneDoc = (id: string) => docs.get(id) ?? library.get(id)
const sceneName = (id: string) => sceneDoc(id)?.name
const available = (id: string) => !library.quarantine.has(id) && !!sceneDoc(id)
const presetsFor = (id: string) => {
  const doc = sceneDoc(id)
  return doc && panel.presetNode(doc)
}
const fxNames = { scanlines: 'Scanlines', vignette: 'Vignette' } as const
const cueLabel = (c: Cue, i: number) => `#${i + 1} ${c.preset ?? sceneName(c.scene) ?? c.scene}`
function destination(c: Cue, cues: readonly Cue[]) {
  const action = c.onDrop
  return typeof action === 'object' ? cues.findIndex((row) => row.id === action.cueId) : -1
}
const short = (id: string) => id.slice(id.indexOf('/') + 1) // gl/Swirl → Swirl
const mid = (el: Element, across: boolean) => {
  const r = el.getBoundingClientRect()
  return across ? r.left + r.width / 2 : r.top + r.height / 2
}
const length = (bars: Cue['bars']) => (bars === 'hold' ? 'Hold' : `${bars} bar${bars === 1 ? '' : 's'}`)
/** A cue's switches (setlist.ts): the select's label and title. */
const SWITCHES = {
  text: 'The text layers (X) as this cue starts',
  analysis: 'The analysis (A) as this cue starts; off: the scenes hear a steady idle signal',
} as const

/** The top bar's Set menu (setlist.ts, user 2026-11-20: the groundwork; a popover since 2026-11-21): pick, make, rename
 *  or delete a set; add the scene on stage with its preset as a cue; drag the cues into order by their names; give each
 *  its bars or a hold and a transition into it; delete one; arm / disarm the set (app.ts armSet). Armed, its button
 *  reads the cue on stage.
 *  Step 2 (user 2026-11-21): export the set or all sets as a .json file, import one (the button, or a drop on the menu);
 *  a timeline strip, the cues as blocks sized by their bars: armed, the cue on stage lit with a playhead through it on
 *  the bar clock, a click plays a block's cue from the next bar line (director.jump); the blocks drag into order too;
 *  each cue's switches: the text layers and the analysis on, off or as they are as it starts (app.ts frame), and its
 *  track time, m:ss: a playing file starts it there, the cue before holding until then. */
export function SetMenu() {
  const sets = useSyncExternalStore(library.onChange, library.sets)
  const armed = useSyncExternalStore(store.subscribe, () => store.getSnapshot().armedSet)
  const warning = useSyncExternalStore(store.subscribe, () => store.getSnapshot().setWarning)
  const cue = useSyncExternalStore(store.subscribe, () => store.getSnapshot().cue) // re-renders the cue on stage too
  const [expanded, setExpanded] = useState(-1)
  const [pick, setPick] = useState(() => armed ?? 0)
  const [naming, setNaming] = useState(false)
  const [sure, setSure] = useState(false) // delete set: the second click deletes
  const [line, setLine] = useState(-1) // a drag's insert line: above cue `line` (the cue count: the end)
  const [open, setOpen] = useState(false)
  const [, rerender] = useReducer((n: number) => n + 1, 0) // a jump's block outlined at once
  const drag = useRef<number | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLElement>(null)
  const [note, setNote] = useState<{ text: string; dropped: string[] } | null>(null) // the last import's report
  const i = Math.min(pick, sets.length - 1) // -1: no set yet
  const set = sets[i] as SetList | undefined
  const playing = armed === i ? director.cue() : null
  const on = playing?.authoredIndex ?? -1
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const analyser = useSyncExternalStore(settings.onChange, () => settings.get().analyser)
  const starterNode = open && available(SLIT_LOOP_SCENE) ? presetsFor(SLIT_LOOP_SCENE) : undefined
  const starter = open && slitLoop(sets, starterNode?.ref, starterNode?.list.map((p) => p.name) ?? [])
  const dest = playing && set ? destination(playing.of, set.cues) : -1
  const dropCue = dest >= 0 ? set?.cues[dest] : undefined
  const unavailable = dropCue && !available(dropCue.scene)
  const target = dropCue ? cueLabel(dropCue, dest) : 'Next'
  const dropReady = !!playing?.of.onDrop && !unavailable && analyser !== 'off'
  const nextCondition = playing?.waitsForTime ? 'Waiting for timecode'
    : snap.hold ? (snap.panel ? 'Locked by effects panel' : 'Locked')
    : playing?.of.bars === 'hold' ? (dropReady ? `Wait for drop → ${target}` : 'Manual')
    : dropReady ? `Timer or drop → ${target}` : 'Timer'

  // The playhead, open and armed: through the cue on stage's block by its bars played, round a hold's each bar. One rAF
  // loop writes its transform, no React state (as the input meter).
  useEffect(() => {
    if (!open || armed !== i || !set) return
    let raf = 0
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const c = director.cue()
      const el = c && (strip.current?.children[c.authoredIndex] as HTMLElement | undefined)
      if (!c || !el) return
      const f = c.of.bars === 'hold' ? c.at % 1 : Math.min(1, c.at / c.of.bars)
      head.current!.style.transform = `translateX(${el.offsetLeft + el.offsetWidth * f}px)`
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [open, armed, i, set])
  const save = (next: SetList) => library.setSets(sets.with(i, next))
  const edit = (k: number, c: Cue) => save({ ...set!, cues: set!.cues.with(k, c) })
  const choose = (k: number) => {
    setPick(k)
    setExpanded(-1)
    setNote(null)
    setSure(false)
    setNaming(false)
  }
  function create() {
    let n = sets.length + 1
    while (sets.some((s) => s.name === `Set ${n}`)) n++
    library.setSets([...sets, { name: `Set ${n}`, cues: [] }])
    choose(sets.length)
  }
  function remove() {
    const a = store.getSnapshot().armedSet
    if (a !== null && a >= i) store.patch({ armedSet: a > i ? a - 1 : null }) // before the change, which re-arms by index
    library.setSets(sets.toSpliced(i, 1))
    choose(Math.max(0, i - 1))
  }
  function add() {
    const { edited } = store.getSnapshot()
    const preset = panel.presetNode()?.now?.name
    if (edited) save({ ...set!, cues: [...set!.cues, { scene: edited, bars: 16, ...(preset && { preset }) }] })
  }
  /** A set file's sets after the user's, the first picked (setlist.ts importSets: a taken name gets a suffix), and the
   *  report: what came in, each left-out set or cue with its reason. */
  async function load(f: File) {
    const have = library.sets()
    const { sets: got, dropped } = importSets(have, await f.text())
    if (got.length) {
      library.setSets([...have, ...got])
      choose(have.length)
    }
    setNote({ text: got.length ? `Imported ${got.map((s) => `"${s.name}"`).join(', ')}` : `No set in ${f.name}`, dropped })
  }
  /** The drop's insert index under the pointer (the strip's blocks across, the list's rows down), or null for a drag
   *  that is not a cue's (a file: this menu imports a set file, the document plays the rest). */
  const over = (e: DragEvent<HTMLElement>) => {
    if (drag.current === null) return null
    e.preventDefault()
    const across = e.currentTarget === strip.current
    return insertIndex(across ? e.clientX : e.clientY, Array.from(e.currentTarget.querySelectorAll(':scope > :is(.cue, .blk)'), (el) => mid(el, across)))
  }
  const end = () => {
    drag.current = null
    setLine(-1)
  }
  const dragOver = (e: DragEvent<HTMLElement>) => {
    const at = over(e)
    if (at !== null) setLine(at)
  }
  const drop = (e: DragEvent<HTMLElement>) => {
    const at = over(e)
    const from = drag.current
    end()
    if (at === null || from === null || adjustForSource(at, from) === from) return
    const cues = reorder(set!.cues, from, at)
    setExpanded(cues.indexOf(set!.cues[expanded]))
    save({ ...set!, cues })
  }
  const dragStart = (e: DragEvent<HTMLElement>, k: number) => {
    e.dataTransfer.effectAllowed = 'move'
    drag.current = k
  }
  return (
    // A set file dropped on the button or the menu comes in; audio: the document's drop plays it
    <span
      className="drop"
      onDrop={(e) => {
        const f = e.dataTransfer.files[0]
        if (!f?.name.toLowerCase().endsWith('.json')) return
        e.preventDefault()
        e.stopPropagation()
        void load(f)
      }}
    >
      <Pop
        id="pop-set"
        className={armed === null ? 'tool set-tool' : 'tool set-tool on'}
        title={cue ? `The set on stage: ${cue}` : 'The set list: cues that play in place of the autopilot'}
        label={
          <>
            <Icon name="list" />
            <span className={cue ? 'set-badge' : 'label'}>{cue || 'Set'}</span>
          </>
        }
        onToggle={(e) => {
          setOpen(e.newState === 'open')
          if (e.newState !== 'open') setNote(null)
        }}
      >
        {naming && set ? (
          // Not a prompt(): it blocks the main thread and the picture freezes (PresetSelect's naming). app.ts skips keys typed here.
          <form
            className="line"
            onKeyDown={(e) => {
              if (e.code !== 'Escape') return
              e.preventDefault() // the menu stays open: the next Esc closes it
              setNaming(false)
            }}
            onSubmit={(e) => {
              e.preventDefault()
              const name = String(new FormData(e.currentTarget).get('name')).trim()
              if (name) save({ ...set, name })
              setNaming(false)
            }}
          >
            <input name="name" aria-label="Set name" defaultValue={set.name} required autoFocus autoComplete="off" spellCheck={false} />
            <button>OK</button>
            <button type="button" onClick={() => setNaming(false)}>
              Cancel
            </button>
          </form>
        ) : (
          <span className="line">
            {set && (
              <select
                aria-label="Set"
                value={i}
                onChange={(e) => {
                  e.currentTarget.blur() // a focused select would eat hotkeys as type-ahead
                  choose(+e.currentTarget.value)
                }}
              >
                {sets.map((s, k) => (
                  <option key={k} value={k}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            <button onClick={create}>new set</button>
            {set && <button onClick={() => setNaming(true)}>rename</button>}
            {set && <button onClick={() => (sure ? remove() : setSure(true))}>{sure ? 'delete? yes' : 'delete'}</button>}
          </span>
        )}
        <button className="set-starter" disabled={!starter} title={starter ? 'Create an editable copy and leave it disarmed' : 'Requires SLIT VISION II and its Clean Drop, Original and Phaser presets'} onClick={() => {
          if (!starter) return
          library.setSets([...sets, starter])
          choose(sets.length)
        }}>Add SLIT VISION II loop</button>
        {set && (
          <>
            <span className="line">
              <button aria-pressed={armed === i} disabled={!set.cues.length} title="The set plays its cues in place of the autopilot; ← / → step" onClick={() => armSet(armed === i ? null : i)}>
                {armed === i ? 'armed · disarm' : 'arm'}
              </button>
              {armed === i && <button onClick={() => director.next()}>Next cue</button>}
            </span>
            {playing && (
              <div className="set-live">
                <strong>{cue || `Cue ${on + 1} / ${playing.authoredCount}`}</strong>
                <span>{nextCondition}</span>
                <span>{snap.setMask ? `${snap.setMask} · Live default ${stageMask.manual}` : `Live mask · ${stageMask.manual}`}</span>
                {playing.suspended && <span>Manual cut · cue look paused until next entry</span>}
                {unavailable && <span>{target} unavailable · drop action skipped</span>}
                {analyser === 'off'} && <span>Analysis off · drop actions paused</span>}
                {snap.muted.includes('drop') && <span>Drop visual source muted · navigation still enabled</span>}
              </div>
            )}
            {set.cues.length > 0 && (
              <div className="strip" ref={strip} onDragOver={dragOver} onDrop={drop} onDragEnd={end}>
                {set.cues.map((c, k) => (
                  <button
                    key={k}
                    className={`blk${k === on ? ' on' : ''}${c === playing?.jump ? ' next' : ''}${available(c.scene) ? '' : ' gone'}${line === k ? ' ins' : ''}${line === set.cues.length && k === line - 1 ? ' end' : ''}`}
                    style={{ flex: c.bars === 'hold' ? 'none' : `${c.bars} 1 0` }}
                    draggable
                    title={`${k + 1}. ${sceneName(c.scene) ?? 'missing scene'} · ${length(c.bars)}${c.time === undefined ? '' : ` · at ${clock(c.time)}`}${armed === i ? ' · click: from the next bar line' : ''} · drag to reorder`}
                    onDragStart={(e) => dragStart(e, k)}
                    onClick={() => {
                      if (armed !== i) return
                      director.jump(c)
                      rerender()
                    }}
                  >
                    {k + 1}
                    {c.bars === 'hold' ? ' ∞' : ` ${sceneName(c.scene) ?? ''}`}
                  </button>
                ))}
                <i ref={head} className="head" hidden={armed !== i} />
              </div>
            )}
            <div onDragOver={dragOver} onDrop={drop} onDragEnd={end}>
              {set.cues.map((c, k) => {
                const active = k === on
                const expandedHere = k === expanded
                const dropTo = destination(c, set.cues)
                const names = expandedHere ? [...new Set(presetsFor(c.scene)?.list.map((p) => p.name))] : []
                const missingPreset = c.preset && !names.includes(c.preset)
                const action = c.onDrop === 'next' ? 'Next' : dropTo >= 0 ? cueLabel(set.cues[dropTo], dropTo) : ''
                return (
                  <div key={k} className={`cue${active ? ' active' : ''}${line === k ? ' ins' : ''}`}>
                    <button
                      className="cue-summary"
                      aria-expanded={expandedHere}
                      aria-current={active ? 'step' : undefined}
                      draggable
                      onDragStart={(e) => dragStart(e, k)}
                      onClick={() => setExpanded(expandedHere ? -1 : k)}
                      title={`${sceneName(c.scene) ?? c.scene} · ${c.preset ?? 'Keep current'} · Mask ${c.mask ?? 'Live default'} · FX ${c.stageFx ? fxNames[c.stageFx] : 'Live'} · drag to reorder`}
                    >
                      <span className="cue-number">#{k + 1}</span>
                      <span className="cue-name">{c.preset ?? sceneName(c.scene) ?? c.scene}{!available(c.scene) && ' · unavailable'}</span>
                      <span className="cue-detail">{length(c.bars)}{action && ` · ↯ ${action}`}</span>
                      <span aria-hidden="true">{expandedHere ? '−' : '+'}</span>
                    </button>
                    {expandedHere && <div className="cue-fields">
                      <label>Preset<select value={c.preset ?? ''} onChange={(e) => edit(k, { ...c, preset: e.target.value || undefined })}>
                        <option value="">Keep current</option>
                        {missingPreset && <option value={c.preset}>{c.preset} (unavailable)</option>}
                        {names.map((name) => <option key={name}>{name}</option>)}
                      </select></label>
                      <label>Duration<select value={c.bars} onChange={(e) => {
                        const v = e.target.value
                        edit(k, { ...c, bars: v === 'hold' ? 'hold' : +v })
                      }}>
                        {typeof c.bars === 'number' && !BARS.includes(c.bars) && <option value={c.bars}>{length(c.bars)}</option>}
                        {[...BARS, 'hold' as const].map((b) => <option key={b} value={b}>{length(b)}</option>)}
                      </select></label>
                      <label>On drop<select value={c.onDrop === 'next' ? 'next' : dropTo < 0 ? '' : dropTo} onChange={(e) => {
                        const v = e.target.value
                        save({ ...set, cues: targetDrop(set.cues, k, v === 'next' ? 'next' : v === '' ? null : +v) })
                      }}>
                        <option value="">Off</option>
                        <option value="next">Next</option>
                        {set.cues.map((row, j) => j !== k && <option key={j} value={j}>{cueLabel(row, j)}{!available(row.scene) && ' (unavailable)'}</option>)}
                      </select></label>
                      <label>Mask<select value={c.mask ?? ''} onChange={(e) => {
                        const next = { ...c }
                        const mode = maskModes.find((m) => m === e.target.value)
                        if (mode) next.mask = mode
                        else delete next.mask
                        edit(k, next)
                      }}>
                        <option value="">Live default</option>
                        {maskModes.map((mode) => <option key={mode}>{mode}</option>)}
                      </select></label>
                      <label>Stage FX<select value={c.stageFx ?? ''} onChange={(e) => {
                        const next = { ...c }
                        const v = e.target.value
                        if (v === 'scanlines' || v === 'vignette') next.stageFx = v
                        else delete next.stageFx
                        edit(k, next)
                      }}>
                        <option value="">Live</option>
                        {Object.entries(fxNames).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                      </select></label>
                      <label title="Applies when entering from a different scene">Transition in<select value={c.transition ?? ''} onChange={(e) => edit(k, { ...c, transition: e.target.value || undefined })}>
                        <option value="">Random</option>
                        {c.transition && !transitions.includes(c.transition) && <option value={c.transition}>{c.transition} (unavailable)</option>}
                        {transitions.map((id) => <option key={id} value={id}>{short(id)}</option>)}
                      </select></label>
                      {(['text', 'analysis'] as const).map((key) => (
                        <label key={key} title={SWITCHES[key]}>{key === 'text' ? 'Text' : 'Analysis'}
                          <select value={c[key] === undefined ? '' : c[key] ? 'on' : 'off'} onChange={(e) => {
                            const v = e.target.value
                            edit(k, { ...c, [key]: v ? v === 'on' : undefined })
                          }}>
                            <option value="">Keep current</option>
                            <option value="on">On</option>
                            <option value="off">Off</option>
                          </select>
                        </label>
                      ))}
                      <label title="A playing file starts this cue at its track time">
                        Track time<input
                          key={c.time ?? ''}
                          placeholder="m:ss"
                          defaultValue={c.time === undefined ? '' : clock(c.time)}
                          autoComplete="off"
                          spellCheck={false}
                          onKeyDown={(e) => e.code === 'Enter' && e.currentTarget.blur()}
                          onBlur={(e) => {
                            const v = e.currentTarget.value.trim()
                            const t = v ? seconds(v) : undefined
                            if (t === null) e.currentTarget.value = c.time === undefined ? '' : clock(c.time)
                            else if (t !== c.time) edit(k, { ...c, time: t })
                          }}
                        />
                      </label>
                      <p className="hint cue-note">Transitions apply between different scenes.</p>
                      <div className="line cue-actions">
                        <button onClick={() => {
                          save({ ...set, cues: duplicateCue(set.cues, k) })
                          setExpanded(k + 1)
                          setNote(null)
                        }}>Duplicate cue</button>
                        <button onClick={() => {
                          const { cues, cleared } = deleteCue(set.cues, k)
                          save({ ...set, cues })
                          setExpanded(-1)
                          setNote(cleared ? { text: `Cleared ${cleared} drop ${cleared === 1 ? 'action' : 'actions'} pointing at the deleted cue.`, dropped: [] } : null)
                        }}>Delete cue</button>
                      </div>
                    </div>}
                  </div>
                )
              })}
              <button className={line === set.cues.length ? 'ins' : undefined} onClick={add}>
                + scene on stage
              </button>
            </div>
          </>
        )}
        <span className="line">
          {set && (
            <button title="Download this set as a .json file" onClick={() => download(`veejay-set-${set.name}.json`, setFile([set]))}>
              export
            </button>
          )}
          {sets.length > 1 && (
            <button title="Download every set as one .json file" onClick={() => download('veejay-sets.json', setFile(sets))}>
              export all
            </button>
          )}
          <button title="Add the sets of a .json set file (or drop one on this menu)" onClick={() => file.current!.click()}>
            import…
          </button>
          <input
            ref={file}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = '' // the same file can come in again
              if (f) void load(f)
            }}
          />
        </span>
        {warning && <p role="status">{warning}</p>}
        {note && <p role="status">{note.text}</p>}
        {note?.dropped.map((d, k) => (
          <p key={k} className="err">
            left out: {d}
          </p>
        ))}
      </Pop>
    </span>
  )
}
