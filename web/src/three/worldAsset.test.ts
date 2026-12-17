import { expect, it, vi } from 'vitest'
import { MAX, inspect, parse, readAsset, type AssetCost } from './worldAsset'

const fsId = 'node:fs'
const { readFileSync } = await import(/* @vite-ignore */ fsId)
const wolf = new Uint8Array(readFileSync('public/models/Wolf.glb')).buffer

function pack(doc: object, bin: Uint8Array, total?: number) {
  const text = new TextEncoder().encode(JSON.stringify(doc))
  const n = (text.length + 3) & ~3
  const data = new ArrayBuffer(total ?? n + 28 + bin.length)
  const header = new DataView(data)
  const put = (p: number, value: number) => header.setUint32(p, value, true)
  put(0, 0x46546c67)
  put(4, 2)
  put(8, data.byteLength)
  put(12, data.byteLength - bin.length - 28)
  put(16, 0x4e4f534a)
  const start = data.byteLength - bin.length
  new Uint8Array(data, 20, start - 28).fill(32).set(text)
  put(start - 8, bin.length)
  put(start - 4, 0x004e4942)
  new Uint8Array(data, start).set(bin)
  return data
}

const minimal = {
  asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
  buffers: [{ byteLength: 128 }],
  bufferViews: [{ buffer: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 6 }, { buffer: 0, byteOffset: 44, byteLength: 84 }],
  accessors: [{ type: 'VEC3', componentType: 5126, count: 3, bufferView: 0 }, { type: 'SCALAR', componentType: 5123, count: 3, bufferView: 1 }],
}
function fixture(fields = {}, bytes = new Uint8Array(128)) {
  return pack({ ...minimal, ...fields }, bytes)
}

it('T4 preserves two independent PBR rigs with transform clips, removes imported cameras', async () => {
  const first = await parse(wolf)
  const second = await parse(wolf, 'runner.glb', first.cost)
  const rig = first.scene.getObjectByProperty('isSkinnedMesh', true)
  expect(rig.skeleton.bones.length).toBe(51)
  expect(rig.skeleton).not.toBe(second.scene.getObjectByProperty('isSkinnedMesh', true).skeleton)
  expect(rig.material.metalness).toBeCloseTo(0.4)
  expect(first.animations.find((a: { name: string }) => a.name === 'Gallop').tracks.length).toBeGreaterThan(0)
  const n = new DataView(wolf).getUint32(12, true)
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(wolf, 20, n)))
  doc.nodes[0].camera = 0
  doc.cameras = [{ type: 'perspective', perspective: { yfov: 1, znear: 0.1 } }]
  const model = await parse(pack(doc, new Uint8Array(wolf, n + 28)))
  expect(model.cameras).toHaveLength(0)
  expect(model.scene.getObjectByProperty('isCamera', true)).toBeUndefined()
})

it('T4 checks every chunk length, GLB version, JSON and the file limit', () => {
  expect(inspect(pack(minimal, new Uint8Array(128), MAX)).nodes).toBe(1)
  expect(() => inspect(new ArrayBuffer(MAX + 1), 'bad.glb')).toThrow(/bad.glb: .*8 MiB.*Reduce/)
  const ok = fixture()
  for (const at of [0, 4, 8, 12, 16, 20, ok.byteLength - 136, ok.byteLength - 132]) {
    const b = ok.slice(0)
    new Uint8Array(b)[at] ^= 1
    expect(() => inspect(b)).toThrow(/Re-export/)
  }
  expect(() => inspect(ok.slice(0, 15))).toThrow(/header/)
})

it('T4 rejects sidecars, decoders, bad references, cycles (including detached nodes), views and indices', () => {
  const [a, i] = minimal.accessors
  for (const fields of [
    { images: [{ uri: 'blob:injected' }] }, { buffers: [{ uri: 'data:,', byteLength: 128 }] },
    { asset: { version: '1.0' } }, { extensionsUsed: ['KHR_draco_mesh_compression'] },
    { nodes: [{ mesh: 0, extensions: {} }] }, { accessors: [{ ...a, sparse: {} }, i] },
    { buffers: [{ byteLength: 124 }] }, { buffers: [{ byteLength: 129 }] },
    { nodes: [{ mesh: 0 }, { children: [2] }, { children: [1] }] },
    { nodes: [{ mesh: 0, children: [1, 1] }, {}] }, { nodes: [{ mesh: 1 }] },
    { scenes: [{ nodes: [0] }, { nodes: [1] }], scene: 1, nodes: [{ mesh: 0 }, {}] },
    { scenes: [{ nodes: [2] }] }, { scene: 1 }, { nodes: [{ mesh: 0, skin: 1 }] }, { skins: [{ joints: [2] }] },
    { textures: [{ source: 1 }] }, { materials: [{ normalTexture: { index: -1 } }] },
    { bufferViews: [...minimal.bufferViews, { buffer: 0, byteOffset: 1, byteLength: 128 }] },
    { bufferViews: [{ buffer: 0, byteStride: 10, byteLength: 128 }] },
    { accessors: [{ ...a, bufferView: '0' }, i] }, { accessors: [{ ...a, byteOffset: 2 }, i] },
    { accessors: [a, { ...i, count: 4 }] }, { accessors: [a, { ...i, count: 2 }] },
    { accessors: [{ ...a, count: 500001 }, i] }, { accessors: [a, { ...i, componentType: 5122 }] },
    { meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 1 }] }] },
  ]) expect(() => inspect(fixture(fields))).toThrow(/Re-export/)
  const bytes = new Uint8Array(128)
  bytes[36] = 3
  expect(() => inspect(fixture({}, bytes))).toThrow(/Triangle index/)
  new Float32Array(bytes.buffer)[0] = Infinity
  expect(() => inspect(fixture({}, bytes))).toThrow(/Non-finite/)
})

function image(jpeg: boolean, w: number, h: number) {
  const bytes = new Uint8Array(128)
  const view = new DataView(bytes.buffer, 44)
  if (jpeg) {
    bytes.set([255, 216, 255, 225, 0, 4, 255, 192, 255, 194, 0, 11, 8], 44)
    view.setUint16(13, h)
    view.setUint16(15, w)
  } else {
    bytes.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82], 44)
    view.setUint32(16, w)
    view.setUint32(20, h)
  }
  return fixture({ images: [{ mimeType: jpeg ? 'image/jpeg' : 'image/png', bufferView: 2 }] }, bytes)
}

it.each([true, false])('T4 checks dimensions, aggregate pixels and corrupt headers, JPEG=%s', jpeg => {
  expect(inspect(image(jpeg, 4096, 4096)).pixels).toBe(4096 ** 2)
  for (const [w, h] of [[0, 1], [4097, 1], [1, 4097], [1, 0]]) expect(() => inspect(image(jpeg, w, h))).toThrow(/4096/)
  const broken = image(jpeg, 1, 1)
  new Uint8Array(broken)[broken.byteLength - 84] = 0
  expect(() => inspect(broken)).toThrow(/PNG|JPEG/)
  expect(() => inspect(image(jpeg, 1, 1), 'second', inspect(image(jpeg, 4096, 4096)))).toThrow(/pixels/)
})

it('T4 permits every world ceiling and rejects one unit more before a second parse', () => {
  const cost = inspect(wolf)
  const limits: AssetCost = {
    nodes: 256, accessors: 2048, views: 2 ** 24, expanded: 2 ** 24,
    draws: 256, indices: 750000, pixels: 4096 ** 2, tracks: 2048, keys: 100000,
  }
  const other = { ...limits }
  for (const k of Object.keys(cost) as (keyof AssetCost)[]) other[k] -= cost[k]
  expect(inspect(wolf, 'second', other)).toEqual(cost)
  for (const k of Object.keys(cost) as (keyof AssetCost)[]) {
    if (k === 'pixels') continue // real image pair above
    expect(() => inspect(wolf, 'second', { ...other, [k]: other[k] + 1 })).toThrow(k)
  }
})

it('T4 enforces the per-accessor cap and charges repeated draws of the same mesh', () => {
  const bytes = new Uint8Array(500044)
  const make = (count: number) => pack({
    ...minimal, buffers: [{ byteLength: bytes.length }],
    bufferViews: [...minimal.bufferViews, { buffer: 0, byteOffset: 44, byteLength: 500000 }],
    accessors: [...minimal.accessors, { bufferView: 3, count, componentType: 5121, type: 'SCALAR' }],
  }, bytes)
  expect(inspect(make(500000)).expanded).toBe(500042)
  expect(() => inspect(make(500001))).toThrow(/count/)
  expect(inspect(fixture({ scenes: [{ nodes: [0, 1] }], nodes: [{ mesh: 0 }, { mesh: 0 }] })).indices).toBe(6)
})

it('T4 rejects bad tracks, sampler indices, material animation, unordered times and mismatched output', () => {
  const make = (path: string, sampler = 0, count = 3, last = 2) => {
    const bytes = new Uint8Array(128)
    new Float32Array(bytes.buffer, 44).set([0, 1, last])
    return fixture({
      accessors: [...minimal.accessors, { type: 'SCALAR', componentType: 5126, count, bufferView: 2 }],
      animations: [{ samplers: [{ input: 2, output: 0 }], channels: [{ sampler, target: { path, node: 0 } }] }],
    }, bytes)
  }
  expect(inspect(make('translation')).keys).toBe(3)
  expect(() => inspect(make('material'))).toThrow(/transform/)
  expect(() => inspect(make('rotation'))).toThrow(/transform/)
  expect(() => inspect(make('translation', 1))).toThrow(/sampler/)
  expect(() => inspect(make('translation', 0, 2))).toThrow(/sampler/)
  expect(() => inspect(make('translation', 0, 3, 1))).toThrow(/increase/)
})

it('T4 rejects oversized picker and drop files before reading and identifies read failures', async () => {
  const file = new File(['glb'], 'local.glb')
  const read = vi.spyOn(file, 'arrayBuffer').mockRejectedValue(new Error())
  vi.spyOn(file, 'size', 'get').mockReturnValueOnce(MAX + 1)
  await expect(readAsset(file)).rejects.toThrow(/local.glb.*8 MiB/)
  expect(read).not.toHaveBeenCalled()
  await expect(readAsset(file)).rejects.toThrow(/local.glb.*Select/)
})
