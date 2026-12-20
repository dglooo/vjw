import { mapsError, type Point, type Target, type Track } from '../automation'
import type { Fragment } from '../composition'

export type EditablePoint = Point & { speed?: number }

export function editPoint(fragment: Fragment, target: Target, unit: Track['unit'], at?: number, next?: EditablePoint): Fragment | string {
  const old = fragment.maps?.[target]
  if (old && old.unit !== unit) return 'Единица времени задана первой точкой.'
  const points: EditablePoint[] = at === undefined && !next ? [] : old?.points.filter(point => point.at !== at) ?? []
  if (next && points.some(point => point.at === next.at)) return 'На этой позиции уже есть точка.'
  if (next) points.push(next)
  points.sort((a, b) => a.at - b.at)
  const maps = { ...fragment.maps }
  if (!points.length) delete maps[target]
  else if (target === 'eyeOrbit') {
    const orbit = points.filter((point): point is Point & { speed: number } => typeof point.speed === 'number')
    if (orbit.length !== points.length) return 'Укажите скорость вращения.'
    maps.eyeOrbit = { unit, points: orbit }
  } else maps[target] = { unit, points }
  const result: Fragment = { ...fragment, maps }
  if (!Object.keys(maps).length) {
    delete result.maps
    return result
  }
  return mapsError({ ...result }, result.bars) ?? result
}
