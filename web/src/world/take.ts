import { Box3, Matrix4, type Object3D, Quaternion, Vector3 } from 'three'
import type { FrameInput } from '../frame'
import { createDirectionExchange, snapshot, type DirectionBinding } from './direction'
import { crossing, directedCrossing, nightMotion, nightPhase } from './night'
import { directionCast, parseDirection, type Direction, type DirectionKey, type Shot, type Vec3, type WorldSpec } from './spec'
import { createPhraseCue, createTravel, interpolateShot, shotClipping, shotPosition } from './travel'

type Rig = { bounds: InstanceType<typeof Box3>; model: InstanceType<typeof Object3D> }
type Motion = { t: number; at: InstanceType<typeof Vector3>; facing: number }

const degrees = 180 / Math.PI
// Portrait center measured in the stock side view, brought back to the Wolf's local pivot.
const portrait = new Vector3(-1.91, 2.155, .72).applyAxisAngle(new Vector3(0, 1, 0), 1.24)

function lens(a: DirectionKey, b: DirectionKey) {
  return a.anchor === b.anchor && a.distance === b.distance && a.yaw === b.yaw && a.lift === b.lift && a.fov !== b.fov
}

/** Validate a full pass without advancing the live mixers. Make a new sampler for each playback. */
export function createTake(spec: WorldSpec, ready: ReadonlyMap<string, Rig>, direction: Direction, duration = 16) {
  const { actors, anchors, staged } = directionCast(spec)
  const { keys } = parseDirection(direction, anchors)
  if (!Number.isFinite(duration) || duration <= 0) throw Error('Invalid take duration')
  const cast = actors.map(item => {
    const rig = ready.get(item.id)
    if (!rig?.model.visible) throw Error('Wait for visible models to load')
    const { bounds, model } = rig
    const size = bounds.getSize(new Vector3()).multiplyScalar(model.scale.y)
    if (!(size.y > 0) || !Number.isFinite(size.length())) throw Error('Invalid camera bounds')
    return { item, bounds, model, height: size.y, matrix: new Matrix4(), center: new Vector3() }
  })
  const [lead, runner] = cast
  const calibrated = anchors.includes('eye')
  const box = new Box3()
  const local = new Vector3()
  const inverse = new Matrix4()

  function stage(motion?: Motion) {
    box.makeEmpty()
    for (const { item, model, matrix, bounds, center } of cast) {
      if (!model.visible) throw Error('Camera subject no longer visible')
      if (staged && item.role === 'runner') {
        if (!motion) throw Error('Missing runner pose')
        const rotation = model.rotation.clone()
        rotation.y = item.rotation[1] / degrees + motion.facing
        const position = new Vector3(...item.translation).add(motion.at)
        matrix.compose(position, new Quaternion().setFromEuler(rotation), model.scale)
      } else {
        matrix.compose(model.position, model.quaternion, model.scale)
      }
      bounds.getCenter(center).applyMatrix4(matrix)
      box.union(bounds.clone().applyMatrix4(matrix))
    }
  }

  function pose(key: DirectionKey): Shot {
    const { anchor, lift, distance, yaw, fov } = key
    const mark = anchor === 'eye' ? portrait.clone().applyMatrix4(lead.matrix)
      : anchor === 'pair' ? lead.center.clone().lerp(runner.center, .5)
      : anchor === 'runner' ? runner.center : lead.center
    const angle = calibrated ? (lead.model.rotation.y + 1.24) * degrees - yaw : yaw
    return {
      target: mark.toArray() as Vec3, yaw: ((angle + 540) % 360) - 180,
      radius: lead.height * Math.hypot(distance, lift), pitch: Math.atan2(lift, distance) * degrees, fov,
    }
  }

  function check(shot: Shot) {
    const position = new Vector3(...shotPosition(shot))
    const floor = spec.stage ? .12 : .01
    if (!Number.isFinite(position.length()) || position.y <= floor) throw Error('Camera intersects floor')
    const clip = shotClipping(shot, { min: box.min.toArray(), max: box.max.toArray() })
    // Match the extra depth reserved for the floor by worldStage.draw.
    const near = spec.stage || spec.ground ? Math.min(clip.near, .06) : clip.near
    const far = spec.stage || spec.ground ? Math.max(clip.far, 110) : clip.far
    if (!(near < shot.radius && shot.radius < far) || shot.radius > 1e7 ||
      shot.target.some(x => Math.abs(x) > 10_000)) throw Error('Camera outside clip limits')
    for (const { matrix, model, bounds } of cast) {
      local.copy(position).applyMatrix4(inverse.copy(matrix).invert())
      // Check the actual oriented box. The world AABB includes empty space beside a turned rig.
      if (bounds.distanceToPoint(local) * model.scale.y <= .01) throw Error('Camera intersects cast')
    }
    return shot
  }

  function nominal(beat: number) {
    if (!staged) return
    const t = nightPhase(beat / 32, duration)
    return { t, ...directedCrossing(t) }
  }

  function track() {
    const locked: (Shot | undefined)[] = []
    let index = 0, previousBeat = 0, previousPhase = 0
    return (beat: number, live?: Motion) => {
      const motion = live ?? nominal(beat)
      if (!(beat >= previousBeat && beat <= 32)) throw Error('Invalid camera time')
      // Resolve each crossed lens entry even if a frame skipped the joint.
      for (;;) {
        const a = keys[index], b = keys[index + 1]
        if (lens(a, b) && !locked[index + 1]) {
          if (!locked[index]) {
            if (live && beat > a.beat) {
              const t = previousPhase + (live.t - previousPhase) * (a.beat - previousBeat) / (beat - previousBeat)
              stage({ t, ...directedCrossing(t) })
            } else stage(live ?? nominal(a.beat))
            locked[index] = pose(a)
          }
          locked[index + 1] = { ...locked[index]!, fov: b.fov }
        }
        if (beat <= b.beat) break
        index++
      }
      previousBeat = beat
      previousPhase = motion?.t ?? 0
      stage(motion)
      const a = keys[index], b = keys[index + 1]
      const first = locked[index] ?? pose(a)
      const last = locked[index + 1] ?? pose(b)
      const shot = interpolateShot(first, last, (beat - a.beat) / (b.beat - a.beat))
      return check(lens(a, b) ? { ...first, fov: shot.fov } : shot)
    }
  }

  // 60 Hz at 120 BPM, including every key and both endpoints.
  const verify = track()
  let last = verify(0)
  for (let i = 1; i <= 960; i++) verify(i / 30)
  const resolve = track()
  let failed = false
  function sample(beat: number, motion?: Motion) {
    if (!failed) {
      try { last = resolve(beat, motion) }
      catch { failed = true }
    }
    return last
  }
  return { staged, sample, get failed() { return failed } }
}

type Selection = () => Pick<DirectionBinding, 'scene' | 'layer' | 'generation' | 'owner'> | null
type Cast = Motion & { gait: number; idle: number }
type Pose = { shot: Shot; cast?: Cast; lane: number }
type Glide = 'Preroll' | 'Return' | 'Travel'
type Mode = 'Manual' | Glide | 'Armed' | 'Take' | 'Held'

const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from))
const ease = (p: number) => p >= 1 ? 1 : p * p * (3 - 2 * p)

// Move along the lane instead of cutting across the lead on the way back.
function route(t: number, lane: number) {
  const stock = crossing(t, false)
  const pass = directedCrossing(t)
  return { at: stock.at.lerp(pass.at, lane), facing: stock.facing + lane * (pass.facing - stock.facing) }
}

function blend(from: Pose, goal: Pose, prior: Pose, p: number, dt: number): Pose {
  const u = ease(p)
  const shot = interpolateShot(from.shot, goal.shot, p)
  const lane = from.lane + (goal.lane - from.lane) * u
  const a = from.cast, b = goal.cast, last = prior.cast
  if (!a || !b || !last) return { shot, lane }
  const t = a.t + (b.t - a.t) * u
  const path = route(t, lane)
  const reverse = b.t < a.t ? Math.PI : 0
  const entry = turn(route(a.t, from.lane).facing + reverse, a.facing)
  const exit = turn(route(b.t, goal.lane).facing + reverse, b.facing)
  const facing = a.t === b.t ? a.facing + u * turn(a.facing, b.facing)
    : path.facing + reverse + entry * (1 - ease(5 * p)) + exit * (1 - ease(5 * (1 - p)))
  return { shot, lane, cast: { t, at: path.at, facing,
    gait: last.gait + Math.abs(last.t - t) * 6, idle: last.idle + dt } }
}

/** One owner ahead of projection. The layer's scaled clock only drives stock travel. */
export function createDirector(world: () => WorldSpec, ready: ReadonlyMap<string, Rig>,
  available: () => boolean, clock = () => performance.now() / 1000) {
  let selection: Selection | undefined
  let width = 0, height = 0
  function current() {
    const context = selection?.()
    if (!context || !available() || !width) return null
    const sizes = new Map<string, Vec3>()
    for (const [id, { bounds, model }] of ready) {
      if (model.visible) sizes.set(id, bounds.getSize(new Vector3()).multiplyScalar(model.scale.y).toArray() as Vec3)
    }
    return { ...context, runtime: ready, width, height, spec: world(), sizes }
  }
  const exchange = createDirectionExchange(current)
  let pending: Direction | undefined
  let prepared: ReturnType<typeof createTake> | undefined
  let take: ReturnType<typeof createTake> | undefined
  let binding: ReturnType<typeof snapshot> | undefined
  let mode: Mode = 'Manual', error = ''
  let playingSaved = false
  let travel = createTravel(), cue = createPhraseCue()
  const staged = world().stage === 'night-shift'
  let night = staged ? nightMotion() : undefined
  let run: ReturnType<typeof nightMotion> | undefined
  let pose: Pose = { shot: world().shots[0], lane: 0 }
  let saved: Pose | undefined, from = pose, goal = pose
  let destination: 0 | 1 = 0, traveling = false, armed = false, fresh = false
  let layerTime = 0, offset = 0, gaitOffset = 0, idleOffset = 0
  let beat = 0, starts = 0, duration = 0, start = 0, now = 0

  function glide(kind: Glide, end: Pose, seconds?: number) {
    mode = kind
    from = pose
    goal = end
    start = clock()
    duration = seconds ?? Math.max(.8, 6 * Math.abs((from.cast?.t ?? 0) - (goal.cast?.t ?? 0)))
    traveling = kind === 'Travel'
  }

  function revert() {
    if (saved && mode !== 'Return') glide('Return', saved)
    playingSaved = false
    binding = take = run = undefined
  }

  function dismiss() {
    // Closing the inspector discards drafts. A committed take can stay on the clean stage.
    exchange.invalidate()
    pending = prepared = undefined
    if (!playingSaved) revert()
  }

  function invalidate() {
    playingSaved = false
    dismiss()
  }

  function bind(read: Selection) {
    invalidate()
    selection = read
    return () => {
      if (selection !== read) return
      selection = undefined
      invalidate()
    }
  }

  function request() {
    if (mode === 'Preroll' || mode === 'Armed') throw Error('Cancel the armed take first')
    pending = prepared = undefined
    return exchange.request()
  }

  function accept(text: string) {
    pending = exchange.accept(text, d => { prepared = createTake(world(), ready, d) })
    return pending.cue
  }

  function checked() {
    if (!pending) throw Error('Validate a reply first')
    try {
      exchange.check(pending)
      return pending
    } catch (e) {
      pending = prepared = undefined
      throw e
    }
  }

  function preview(source: 'pending' | 'saved', arm = false) {
    if (mode !== 'Manual' && mode !== 'Held') throw Error('Stop or revert the running take')
    const spec = world()
    const direction = source === 'pending' ? checked() : spec.direction
    if (!direction) throw Error('No saved direction')
    if (arm && direction.cue !== 'phrase8') throw Error('This take is manual')
    const live = snapshot(current())
    const sampler = source === 'pending' && prepared ? prepared : createTake(spec, ready, direction)
    const shot = sampler.sample(0)
    if (sampler.failed) throw Error('Camera start is no longer safe')
    if (source === 'pending') prepared = undefined
    playingSaved = source === 'saved'
    saved ??= pose
    binding = live
    take = sampler
    armed = arm
    error = ''
    cue = createPhraseCue()
    beat = 0
    const cast = sampler.staged && pose.cast ? { ...pose.cast, ...directedCrossing(0), t: 0 } : pose.cast
    glide('Preroll', { shot, cast, lane: sampler.staged ? 1 : pose.lane })
  }

  function begin(bpm: number, bass: number, drop: number, hand: FrameInput['manualDrop']) {
    try {
      const live = snapshot(current())
      if (binding?.stamp !== live.stamp || binding.spec !== live.spec) throw Error('World changed. Preview again')
    } catch (e) {
      invalidate()
      error = String(e)
      return
    }
    start = now
    mode = 'Take'
    starts++
    duration = 32 * 60 / bpm
    run = take?.staged ? nightMotion(pose.cast) : undefined
    // Latch a drop that landed on beat zero itself.
    const [a, b] = world().shots
    run?.({ from: a, end: b, shot: a, to: 1, progress: 0, duration }, 0, bass, drop, true, hand)
  }

  function stop() {
    if (mode === 'Preroll' || mode === 'Armed') revert()
    else if (mode === 'Take') mode = 'Held'
  }

  function wait(dt: number) {
    const cast = pose.cast
    if (cast) pose = { ...pose, cast: { ...cast, gait: cast.gait + dt, idle: cast.idle + dt } }
  }

  function frame(f: Pick<FrameInput, 'time' | 'dt' | 'width' | 'height' | 'sync' | 'manualDrop'>, bass: number, drop: number, manual: boolean) {
    const spec = world()
    if (width !== f.width || height !== f.height) {
      invalidate()
      width = f.width
      height = f.height
    }
    const previous = now
    now = Math.max(now, clock())
    const dt = now - previous
    if (manual && mode !== 'Manual') {
      saved = undefined
      invalidate()
      destination = destination ? 0 : 1
      const cast = pose.cast && { ...pose.cast, t: destination, ...crossing(destination, false) }
      const { bpm, confidence } = f.sync
      glide('Travel', { shot: spec.shots[destination], cast, lane: 0 },
        confidence >= .3 && Number.isFinite(bpm) && bpm > 0 ? 16 * 60 / bpm : 6)
      return pose
    }
    if (mode === 'Manual') {
      layerTime = f.time - offset
      const step = travel(spec, layerTime, f.sync, manual, fresh)
      fresh = false
      destination = step.to
      traveling = step.progress < 1
      const cast = night?.(step, f.dt, bass, drop, false, f.manualDrop)
      if (cast) {
        cast.gait += gaitOffset
        cast.idle += idleOffset
      }
      pose = { shot: cast?.shot ?? step.shot, cast, lane: 0 }
    } else if (mode === 'Held' || mode === 'Armed') {
      wait(dt)
      if (mode === 'Armed' && (!armed || cue(f.sync))) begin(armed ? f.sync.bpm : 120, bass, drop, f.manualDrop)
    } else {
      const p = Math.max(0, Math.min(1, (now - start + 1e-9) / duration))
      if (mode === 'Take') {
        const next = 32 * p
        const [a, b] = spec.shots
        const cast = run?.({ from: a, end: b, shot: a, to: 1, progress: p, duration }, dt, bass, drop, true, f.manualDrop)
        const shot = take!.sample(next, cast)
        if (take!.failed) {
          error = 'Camera held at the last safe pose'
          mode = 'Held'
        } else {
          beat = next
          if (!cast) wait(dt)
          pose = { shot, cast: cast ?? pose.cast, lane: pose.lane }
          if (p === 1) mode = 'Held'
        }
      } else {
        pose = blend(from, goal, pose, p, dt)
        if (mode === 'Preroll') {
          const crossed = armed && cue(f.sync)
          if (p === 1) {
            if (armed && !crossed) mode = 'Armed'
            else begin(armed ? f.sync.bpm : 120, bass, drop, f.manualDrop)
          }
        } else if (p === 1) {
          if (mode === 'Travel') {
            travel = createTravel(destination)
            night = staged ? nightMotion(pose.cast) : undefined
            gaitOffset = idleOffset = 0
          } else {
            offset = f.time - layerTime
            if (pose.cast && saved?.cast) {
              gaitOffset += pose.cast.gait - saved.cast.gait
              idleOffset += pose.cast.idle - saved.cast.idle
            }
          }
          saved = undefined
          traveling = false
          fresh = true
          mode = 'Manual'
        }
      }
    }
    return pose
  }

  const direction = {
    bind, request, accept, preview, stop, revert, invalidate, dismiss,
    get ticket() { return exchange.ticket },
    playNow: () => { armed = false },
    apply: () => structuredClone(checked()),
    get pending() { return pending?.cue },
    get mode() { return mode },
    get error() { return error },
    get beat() { return beat },
    get starts() { return starts },
  }
  return { direction, frame, get destination() { return destination }, get traveling() { return traveling } }
}
