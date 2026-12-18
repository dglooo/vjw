import { describe, expect, it, vi } from 'vitest'
import * as T from 'three'
import { parseLibrary, type SceneDoc } from '../doc'
import { codec } from './portable'
import { emptyWorld, parseWorld, parseWorldEdit, type WorldPlace, type WorldSpec } from './spec'
import { buildPlace } from './places'

const max = 0xffffffff
const key = new T.Vector3(4, 3, -2.8)

function scene(world: WorldSpec): SceneDoc {
  return {
    v: 1, id: 'place-example', name: 'Place example', star: false,
    layers: [{ gen: { ref: 'native/world' }, world, fx: [], blend: 'normal', opacity: 1, speed: 1, res: 1 }],
  }
}

describe('T-I1 World v1 place', () => {
  it('keeps legacy omission and tolerates unrelated outer fields', () => {
    expect(parseWorld({ ...emptyWorld(), future: true })).toStrictEqual(emptyWorld())
  })

  it('round-trips legacy and edited specs through the library', () => {
    const legacy = scene(emptyWorld())
    expect(parseLibrary(JSON.parse(JSON.stringify(legacy)))).toStrictEqual([legacy])
    const before = legacy.layers[0].world!
    const after = parseWorldEdit(before, { ...before, place: { kind: 'city', seed: max } })
    expect(before).not.toHaveProperty('place')
    const edited = scene(after)
    expect(parseLibrary(JSON.parse(JSON.stringify({ v: 1, scenes: [edited, legacy] })))).toStrictEqual([edited, legacy])
    const off = { ...after }
    delete off.place
    expect(parseWorldEdit(after, off)).toStrictEqual(before)
    expect(() => parseWorldEdit(after, { ...after, place: { kind: 'city', seed: max + 1 } })).toThrow(/place.seed/)
    expect(after.place).toStrictEqual({ kind: 'city', seed: max })
  })

  it('rejects malformed settings without editing the source', () => {
    const place = { kind: 'city', seed: 0 }
    const bad = [
      null, [], Object.assign([], place), {}, { seed: 0 }, { kind: 'city' },
      { ...place, kind: 'ocean' }, { ...place, scale: 1 }, Object.create(place),
      ...['1', true, null, undefined, -1, .1, NaN, Infinity, -Infinity, max+1].map(seed => ({ ...place, seed })),
    ]
    for (const value of bad) {
      const input = Object.freeze({ ...emptyWorld(), place: value })
      expect(() => parseWorld(input)).toThrow(/world\.place/)
      expect(input.place).toBe(value)
    }
  })
})

it('T-I2 round-trips a real Wolf bundle with the place and existing World settings', async () => {
  const fs = 'node:fs'
  const { readFileSync } = await import(/* @vite-ignore */ fs)
  const bytes = new Uint8Array(readFileSync('public/models/Wolf.glb'))
  const wolf = '16ac96339d06f7def9af20d5d9b27622d61e53580dab43970c9edb1bffbe8f84'
  const before: WorldSpec = {
    ...emptyWorld(), stage: 'night-shift', assets: [wolf],
    instances: [{
      id: 'wolf', role: 'lead', digest: wolf, visible: true, scale: 1, clip: 11,
      translation: [0, 0, 0], rotation: [0, 0, 0], finish: { kind: 'copper', roughness: .3, strength: .64 },
    }],
    ground: { mode: 'wet', roughness: .23, strength: .87 },
    direction: {
      cue: 'phrase8',
      keys: [
        { beat: 0, anchor: 'lead', yaw: -35, lift: 0, distance: 6, fov: 48 },
        { beat: 8, anchor: 'lead', yaw: -18, lift: 0, distance: 5, fov: 45 },
        { beat: 16, anchor: 'lead', yaw: 0, lift: .1, distance: 3, fov: 42 },
        { beat: 32, anchor: 'eye', yaw: 31, lift: .035, distance: 1, fov: 30 },
      ],
    },
  }
  const input = { ...before, place: { kind: 'planet', seed: max } } satisfies WorldSpec
  expect(parseWorldEdit(before, input)).toStrictEqual(input)
  const file = await codec({ scenes: [scene(input)], blobs: new Map([[wolf, new Blob([bytes])]]) })
  if (!(file instanceof Blob)) throw Error('Expected a portable file')
  const imported = await codec(file)
  if (imported instanceof Blob) throw Error('Expected imported scenes')
  expect(imported.scenes).toStrictEqual([scene(input)])
  expect(new Uint8Array(await imported.blobs.get(wolf)!.arrayBuffer())).toStrictEqual(bytes)

  const data = JSON.parse(await file.text())
  data.scenes[0].layers[0].world.place.seed = max + 1
  await expect(codec(new Blob([JSON.stringify(data)]))).rejects.toThrow(/world.place.seed/)
})

// Order is part of the v1 layout, including instanced spires and the sky.
function layout(kind: WorldPlace['kind'], seed: number) {
  const settings = { kind, seed }
  const { place } = parseWorld({ ...emptyWorld(), place: settings })
  expect(place).toStrictEqual(settings)
  expect(place).not.toBe(settings)
  const { group, bounds, dispose } = buildPlace(place!, key)
  try {
    expect(group.parent).toBeNull()
    expect(bounds.isEmpty()).toBe(false)
    expect([...bounds.min.toArray(), ...bounds.max.toArray()].every(Number.isFinite)).toBe(true)
    expect(bounds.max.z).toBeLessThan(-2.5)
    const bytes: Uint8Array[] = []
    let triangles = 0, digest = 2166136261
    function hash(data: ArrayBufferView) {
      const chunk = new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
      bytes.push(chunk)
      for (const byte of chunk) digest = Math.imul(digest ^ byte, 16777619)
    }
    group.updateMatrixWorld()
    const meshes = group.children as InstanceType<typeof T.Mesh>[]
    expect(meshes.length).toBeLessThanOrEqual(8)
    expect(meshes[0].frustumCulled).toBe(false)
    expect(meshes[0].material.depthWrite).toBe(false)
    for (const mesh of meshes) {
      expect(mesh.material.uniforms.key.value).toBe(key)
      const { index, attributes } = mesh.geometry
      hash(attributes.position.array)
      hash(index!.array)
      hash(new Float32Array(mesh.matrixWorld.elements))
      if (mesh instanceof T.InstancedMesh) {
        expect(mesh.count).toBeLessThanOrEqual(96)
        hash(mesh.instanceMatrix.array)
      }
      triangles += index!.count / 3 * (mesh instanceof T.InstancedMesh ? mesh.count : 1)
    }
    expect(triangles).toBeLessThanOrEqual(16000)
    // First tower height, crest vertex, or crescent centre.
    const solid = meshes[1]
    const landmark = solid instanceof T.InstancedMesh ? solid.instanceMatrix.array[5]
      : kind === 'mountain' ? solid.geometry.attributes.position.getY(53*97+56) : meshes[2].position.x
    expect(Number.isFinite(landmark)).toBe(true)
    return { bytes, digest: digest >>> 0, landmark }
  } finally {
    dispose()
  }
}

// S3 49f7f04. Freeze both uint32 endpoints independently of future rebuilds.
const reference = {
  city: [123843796, 2956555676],
  mountain: [1241049850, 2197690627],
  planet: [1839941694, 174679763],
}

describe.each(['city', 'mountain', 'planet'] as const)('T5-R4 / T5-S3 %s', kind => {
  it('repeats ordered geometry exactly and varies a visible landmark', () => {
    const landmarks = [0, max].map((seed, i) => {
      const first = layout(kind, seed)
      const second = layout(kind, seed)
      expect(first.digest).toBe(reference[kind][i])
      expect(second.bytes.length).toBe(first.bytes.length)
      first.bytes.forEach((chunk, j) => {
        expect(second.bytes[j].length).toBe(chunk.length)
        expect(chunk.every((byte, k) => second.bytes[j][k] === byte)).toBe(true)
      })
      return first.landmark
    })
    expect(landmarks[0]).not.toBe(landmarks[1])
  })

  it('keeps clearance and cost bounded between endpoints', () => {
    for (const seed of [1, 7, 127, 65537, 0x7fffffff, 0x80000000, 0xbeefcafe, max-1]) layout(kind, seed)
  })
})

it('releases the group and each resource once, including instancing', () => {
  const place = buildPlace({ kind: 'city', seed: 0 }, key)
  new T.Scene().add(place.group)
  const [sky, boxes] = place.group.children
  const spies = [sky.geometry, sky.material, boxes, boxes.geometry, boxes.material].map(r => vi.spyOn(r, 'dispose'))
  place.dispose()
  place.dispose()
  for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1)
  expect(place.group.parent).toBeNull()
  expect(place.group.children).toHaveLength(0)
})

it('releases partially built resources when filling a tower fails', () => {
  const geometry = vi.spyOn(T.BufferGeometry.prototype, 'dispose')
  const material = vi.spyOn(T.Material.prototype, 'dispose')
  const fail = vi.spyOn(T.InstancedMesh.prototype, 'setMatrixAt').mockImplementationOnce(() => {
    throw Error('tower')
  })
  try {
    expect(() => buildPlace({ kind: 'city', seed: 7 }, key)).toThrow('tower')
    expect(geometry).toHaveBeenCalledTimes(2)
    expect(material).toHaveBeenCalledTimes(2)
  } finally {
    fail.mockRestore()
    material.mockRestore()
    geometry.mockRestore()
  }
})
