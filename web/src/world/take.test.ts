import { Box3, Group, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { crossing, directedCrossing, nightMotion, nightPhase } from './night'
import { emptyWorld, parseWorld, parseWorldEdit, type Direction, type DirectionKey, type WorldInstance } from './spec'
import { createDirector, createTake } from './take'
import { shotPosition } from './travel'

const wolf = '16ac96339d06f7def9af20d5d9b27622d61e53580dab43970c9edb1bffbe8f84'

function key(beat: number, fields: Partial<DirectionKey> = {}): DirectionKey {
  return { beat, anchor: 'lead', yaw: 0, lift: 0, distance: 5, fov: 48, ...fields }
}

function fixture(night = false) {
  const spec = emptyWorld()
  const lead: WorldInstance = {
    id: 'a', digest: wolf, visible: true, translation: [0, 0, 0], rotation: [0, 0, 0], scale: 1,
  }
  const runner: WorldInstance = { ...lead, id: 'b', scale: .75 }
  if (night) {
    spec.stage = 'night-shift'
    lead.role = 'lead'
    lead.rotation = [0, -1.24 * 180 / Math.PI, 0]
    runner.role = 'runner'
  }
  spec.assets = [wolf]
  spec.instances = night ? [runner, lead] : [lead]
  const ready = new Map([lead, runner].map(item => {
    const model = new Group()
    model.scale.setScalar(item.scale)
    model.rotation.y = item.rotation[1] * Math.PI / 180
    return [item.id, { model, bounds: new Box3(new Vector3(-.5, 0, -.5), new Vector3(.5, 2, .5)) }]
  }))
  const direction: Direction = { cue: 'manual', keys: [key(0), key(8), key(16), key(32)] }
  const make = () => createTake(spec, ready, direction)
  return { spec, lead, runner, ready, direction, make }
}

describe('T4 camera limits and live cast', () => {
  it('uses scaled local height, rotated center and generic +X yaw on one ready rig', () => {
    const { ready, direction, make } = fixture()
    const { model } = ready.get('a')!
    model.position.set(5, 3, 1)
    model.rotation.z = Math.PI / 2
    model.scale.setScalar(2)
    direction.keys[0] = key(0, { yaw: 30, lift: .25, distance: 2 })
    const shot = make().sample(0)
    expect(shot.target).toEqual([3, expect.closeTo(3), 1])
    expect(shotPosition(shot)).toEqual([expect.closeTo(7), expect.closeTo(4), expect.closeTo(1 + Math.sqrt(48))])
    ready.delete('a')
    expect(make).toThrow(/load/)
  })

  it('rejects a floor strike, zero height, near clipping and an invalid joint', () => {
    const { direction, ready, make } = fixture()
    direction.keys[2].lift = -.5
    expect(make).toThrow(/floor/)
    direction.keys[2].lift = 0
    const { model, bounds } = ready.get('a')!
    bounds.max.y = 0
    expect(make).toThrow(/bounds/)
    bounds.max.y = .1
    model.position.y = 2
    model.scale.setScalar(.01)
    expect(make).toThrow(/clip/)
    model.scale.setScalar(1)
    model.position.x = 10_001
    expect(make).toThrow(/clip/)
  })

  it('rejects a collision between clear keys, without moving either actor', () => {
    const { spec, runner, direction, ready, make } = fixture()
    spec.instances.push(runner)
    const obstacle = ready.get('b')!.model
    obstacle.position.z = 10
    direction.keys = [key(0, { yaw: -30 }), key(8, { yaw: 30 }), key(16, { yaw: 30 }), key(32, { yaw: 30 })]
    expect(make).toThrow(/cast/)
    expect(obstacle.position.toArray()).toEqual([0, 0, 10])
    runner.visible = false
    expect(make().sample(4).yaw).toBe(0)
  })

  it('keeps the last valid camera if a runtime transform becomes unsafe', () => {
    const { make, ready } = fixture()
    const take = make()
    const good = take.sample(1)
    ready.get('a')!.model.position.y = -2
    expect(take.sample(2)).toBe(good)
    expect(take.failed).toBe(true)
  })
})

describe('T9 directed staging', () => {
  it('approaches from behind, merges onto the original route and retains bass and first-drop response', () => {
    const { spec } = fixture(true)
    const dry = nightMotion(), wet = nightMotion(), once = nightMotion()
    const [from, end] = spec.shots
    expect(directedCrossing(0).at.z).toBeLessThan(crossing(0, false).at.z)
    expect(directedCrossing(.4).at).toEqual(crossing(.4, false).at)
    for (let i = 0; i <= 160; i++) {
      const step = { from, end, to: 1 as const, shot: from, progress: i / 160, duration: 16 }
      const a = dry(step, .1, 0, 0, true)
      const hand = { action: undefined, owned: false, active: false, busy: false, reversible: false }
      const b = wet(step, .1, 1, Number(i === 80 || i === 90), true, hand)
      expect(hand.busy).toBe(i >= 80 && i <= 86) // only the first pull, through its final .6 s sample
      expect(hand.active).toBe(false)
      expect(once(step, .1, 1, Number(i === 80), true).t).toBe(b.t)
      if (i === 70) {
        expect(b.at.x).toBeGreaterThan(0)
        expect(b.at.z).toBeLessThan(0)
      }
      if (i === 81) expect(b.t).toBeGreaterThan(a.t)
      if (i === 90) expect(b.at.z).toBeGreaterThan(0)
      if (i === 160) expect(b.gait - a.gait).toBeCloseTo(.72)
    }
  })

  it('uses roles after reorder and samples the staged midpoint after transforms', () => {
    const { make, ready, runner, spec, direction } = fixture(true)
    ready.get('a')!.model.position.set(5, 2, 3)
    runner.translation = [1, 0, 2]
    direction.keys[1].anchor = 'pair'
    direction.keys[2].anchor = 'runner'
    const take = make()
    expect(take.staged).toBe(true)
    expect(take.sample(0).target).toEqual([5, 3, 3])
    const t = nightPhase(.25, 16)
    const cast = directedCrossing(t)
    const pair = take.sample(8, { t, ...cast })
    expect(pair.target).toEqual([expect.closeTo((6 + cast.at.x) / 2), 1.875, expect.closeTo((5 + cast.at.z) / 2)])
    const before = take.sample(16)
    spec.instances.reverse()
    expect(make().sample(16)).toEqual(before)
    expect(take.failed).toBe(false)
  })

  it('transforms only the calibrated eye and refuses stale eye takes on replacement', () => {
    const { lead, ready, direction, make } = fixture(true)
    direction.keys[0] = key(0, { anchor: 'eye', yaw: 31 })
    const { model } = ready.get('a')!
    model.position.set(4, 2, 1)
    model.scale.setScalar(2)
    const first = make().sample(0)
    expect(first.target).toEqual([expect.closeTo(.18), expect.closeTo(6.31), expect.closeTo(2.44)])
    expect(first.yaw).toBeCloseTo(-31)
    lead.digest = 'a'.repeat(64)
    expect(make).toThrow(/anchor/)
    lead.digest = wolf
    delete lead.role
    expect(make).toThrow(/anchor/)
  })
})

describe('T10 physical push and stationary lens', () => {
  it('latches a moving runner at entry, including missed frames, and leaves from the same pose', () => {
    const { make, direction } = fixture(true)
    const runner = key(8, { anchor: 'runner' })
    direction.keys = [key(0), runner, { ...runner, beat: 16, fov: 30 }, key(32, { fov: 30 })]
    const take = make()
    const start = take.sample(8)
    expect(take.sample(12)).toEqual({ ...start, fov: 39 })
    expect(make().sample(12)).toEqual({ ...start, fov: 39 })
    expect(take.sample(16)).toEqual({ ...start, fov: 30 })
    const after = take.sample(16.0001)
    expect(after.target).toEqual(start.target.map(x => expect.closeTo(x, 6)))
    expect(take.sample(32).target).toEqual([0, 1, 0])
    expect(take.failed).toBe(false)
  })

  it('uses the short turn through 180 degrees and preserves FOV while pushing', () => {
    const { ready, make, direction } = fixture(true)
    ready.get('a')!.model.rotation.y += Math.PI
    direction.keys[0].yaw = 20
    direction.keys[1] = key(8, { yaw: -20, distance: 3 })
    const take = make()
    expect(take.sample(0)).toMatchObject({ radius: 10, fov: 48 })
    const mid = take.sample(4)
    expect(Math.abs(mid.yaw)).toBeCloseTo(180)
    expect(mid).toMatchObject({ radius: 8, fov: 48 })
    expect(take.sample(8)).toMatchObject({ radius: 6, fov: 48 })
  })
})

function live() {
  const { spec, ready, direction } = fixture(true)
  direction.cue = 'phrase8'
  direction.keys[2].anchor = 'pair'
  spec.direction = direction
  spec.trigger = 'phrase'
  let time = 0
  const camera = createDirector(() => spec, ready, () => true, () => time)
  const d = camera.direction
  const context = { scene: 'x', layer: 0, generation: 1, owner: 1 }
  const unbind = d.bind(() => context)
  function draw(t: number, bar = 0, bpm = 0, manual = false, confidence = .3, width = 640) {
    const dt = t - time
    time = t
    return camera.frame({ time: 2 * t, dt, width, height: 360, sync: { bar, beat: 4 * bar, bpm, confidence } }, 0, 0, manual)
  }
  const first = draw(0)
  const reply = () => JSON.stringify({ v: 1, ticket: d.request().ticket, ...direction })
  return { d, context, unbind, first, draw, camera, ready, spec, reply }
}

describe('T4/T6 single owner and eight-bar cue', () => {
  it('defers a late arm, ignores duplicate, stale, unlocked and reset crossings and latches one BPM', () => {
    const { d, draw } = live()
    d.preview('saved', true)
    expect(() => d.preview('saved', true)).toThrow(/running/)
    draw(.01, 7.99, 120)
    draw(.02, 8, 120)
    draw(.8, 7.99, 120)
    draw(1, 8, 120)
    draw(2, 15.99, 120, false, .29)
    draw(3, 16, 120)
    draw(4, 32, 120)
    draw(5)
    draw(6, 7.99, 128)
    expect(d.mode).toBe('Armed')
    expect(d.starts).toBe(0)
    draw(6.01, 8, 96)
    expect(d.mode).toBe('Take')
    expect(d.beat).toBe(0)
    draw(6.02, 7.99, 128)
    draw(6.03, 8.01, 128)
    draw(16.01)
    expect(d.beat).toBeCloseTo(16)
    draw(26.01, 16, 150)
    expect(d.mode).toBe('Held')
    expect(d.beat).toBe(32)
    draw(42, 23.99, 150)
    draw(42.01, 24, 150)
    expect(d.starts).toBe(1)
  })

  it('runs once in silence for sixteen unscaled seconds, with an armed fallback and a fresh replay', () => {
    const { d, draw } = live()
    d.preview('saved', true)
    draw(1)
    d.playNow()
    draw(2)
    expect(d.beat).toBe(0)
    draw(17.99)
    expect(d.mode).toBe('Take')
    draw(18)
    expect(d.mode).toBe('Held')
    d.preview('saved', true)
    draw(24, 7.99, 120)
    draw(24.02, 8.01, 120)
    expect(d.starts).toBe(2)
    expect(d.beat).toBe(0)
  })

  it('holds the entire previous staging on a live sampling failure', () => {
    const { d, ready, draw } = live()
    d.preview('saved')
    draw(1)
    const good = draw(8)
    ready.get('a')!.model.visible = false
    expect(draw(9)).toBe(good)
    expect(d.mode).toBe('Held')
    expect(d.error).toMatch(/safe/)
    const held = draw(10)
    expect(held.cast!.at).toEqual(good.cast!.at)
    expect(held.cast!.gait).toBeGreaterThan(good.cast!.gait)
  })
})

describe('T11 handoff', () => {
  it('cancels preroll and returns to a paused stock flight with continuous facing and gait', () => {
    const { d, draw } = live()
    draw(0, 0, 0, true)
    const saved = draw(1.5)
    d.preview('saved', true)
    draw(2.1)
    d.stop()
    expect(d.mode).toBe('Return')
    const end = draw(9)
    expect(end.shot).toEqual(saved.shot)
    expect(end.cast!.at.distanceTo(saved.cast!.at)).toBeLessThan(1e-7)
    expect(Math.cos(end.cast!.facing - saved.cast!.facing)).toBeCloseTo(1)
    expect(d.starts).toBe(0)
    expect(d.mode).toBe('Manual')
    const resumed = draw(9.001)
    expect(resumed.cast!.gait).toBeCloseTo(end.cast!.gait, 2)
    expect(resumed.cast!.at.distanceTo(end.cast!.at)).toBeLessThan(.1)
  })

  it.each([0, 1])('hands the visible crossing off toward endpoint %i', target => {
    const { d, draw, spec, camera } = live()
    if (!target) {
      draw(0, 0, 0, true)
      draw(3)
    }
    d.preview('saved')
    draw(9)
    const pass = draw(18)
    d.stop()
    const hold = draw(18.1)
    expect(hold.shot).toEqual(pass.shot)
    expect(hold.cast!.at).toEqual(pass.cast!.at)
    expect(hold.cast!.gait).toBeGreaterThan(pass.cast!.gait)
    expect(draw(18.2, 0, 0, true)).toBe(hold)
    expect(camera.destination).toBe(target)
    const first = draw(18.2 + 1 / 60)
    expect(first.cast!.at.distanceTo(hold.cast!.at)).toBeLessThan(.01)
    expect(Math.cos(first.cast!.facing - hold.cast!.facing)).toBeGreaterThan(.999)
    expect(first.cast!.gait).toBeCloseTo(hold.cast!.gait, 3)
    const end = draw(24.2, 7.99, 120)
    expect(end.shot).toEqual(spec.shots[target])
    const after = draw(24.21, 8, 120)
    expect(after.shot).toEqual(end.shot)
    expect(after.cast!.at).toEqual(end.cast!.at)
    expect(after.cast!.gait).toBeCloseTo(end.cast!.gait)
    expect(camera.traveling).toBe(false)
  })
})

describe('T4 bound direction', () => {
  it('dismisses tickets and previews but leaves saved preroll, arm, playback and hold on stage', () => {
    const { d, reply, draw } = live()
    const expired = reply()
    d.dismiss()
    expect(() => d.accept(expired)).toThrow(/new take/)
    d.accept(reply())
    d.preview('pending')
    draw(1)
    d.dismiss()
    expect(d.mode).toBe('Return')
    expect(() => d.apply()).toThrow()
    draw(8)
    d.preview('saved', true)
    d.dismiss()
    draw(9)
    d.dismiss()
    expect(d.mode).toBe('Armed')
    d.playNow()
    draw(10)
    d.dismiss()
    expect(d.mode).toBe('Take')
    d.stop()
    d.dismiss()
    expect(d.mode).toBe('Held')
    d.invalidate()
    expect(d.mode).toBe('Return')
    draw(17)
    expect(d.mode).toBe('Manual')
  })

  it('consumes only valid replies and refuses stale starts even after a valid paste', () => {
    const { d, reply, draw, context } = live()
    const valid = reply()
    expect(() => d.accept(valid.replace('"lift":0', '"lift":-0.5'))).toThrow(/floor/)
    d.accept(valid)
    expect(() => d.accept(valid)).toThrow(/used/)
    d.preview('pending', true)
    draw(1, 7.99, 120)
    context.owner++
    draw(1.02, 8, 120)
    expect(d.mode).toBe('Return')
    expect(d.starts).toBe(0)
    expect(() => d.apply()).toThrow()
  })

  it('rejects an old viewport, generation or detached runtime and never interrupts a running take on bad JSON', () => {
    const { d, reply, context, draw, unbind } = live()
    d.accept(reply())
    draw(.01, 0, 0, false, 0, 800)
    draw(.02)
    expect(() => d.preview('pending')).toThrow()
    d.accept(reply())
    context.generation++
    expect(() => d.apply()).toThrow()
    d.accept(reply())
    d.preview('pending')
    draw(1)
    reply()
    expect(() => d.accept('bad')).toThrow()
    draw(2)
    expect(d.mode).toBe('Take')
    unbind()
    expect(() => d.request()).toThrow()
    expect(d.mode).toBe('Return')
  })

  it('retires dependent anchors only on a cast edit, leaving history, unrelated takes and strict imports intact', () => {
    const { spec } = live()
    const next = structuredClone(spec)
    next.instances[0].visible = false
    expect(() => parseWorld(next)).toThrow(/anchor/)
    expect(parseWorldEdit(spec, next).direction).toBeUndefined()
    expect(parseWorld(spec).direction).toEqual(spec.direction)
    next.direction!.keys[2].anchor = 'eye'
    expect(parseWorldEdit(spec, next).direction).toEqual(next.direction)
    next.direction!.keys[2].anchor = 'runner'
    expect(() => parseWorldEdit(spec, next)).toThrow(/anchor/)
  })
})
