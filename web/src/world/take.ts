import { Box3, Matrix4, type Object3D, Quaternion, Vector3 } from 'three'
import { directedCrossing, nightPhase } from './night'
import { directionCast, parseDirection, type Direction, type DirectionKey, type Shot, type Vec3, type WorldSpec } from './spec'
import { interpolateShot, shotClipping, shotPosition } from './travel'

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
