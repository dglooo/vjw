import { Box3, Group, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { crossing, directedCrossing, nightMotion, nightPhase } from './night'
import { emptyWorld, type Direction, type DirectionKey, type WorldInstance } from './spec'
import { createTake } from './take'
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
      const b = wet(step, .1, 1, Number(i === 80 || i === 90), true)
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
