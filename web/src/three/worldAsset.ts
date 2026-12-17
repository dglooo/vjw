import type * as T from 'three'

export const MAX = 8 * 1024 * 1024 // per file, also check File.size before reading

const limits = {
  nodes: 256, accessors: 2048, views: MAX * 2, expanded: MAX * 2,
  draws: 256, indices: 750000, pixels: 4096 ** 2, tracks: 2048, keys: 100000,
}
export type AssetCost = typeof limits

type View = { buffer: number; byteOffset?: number; byteLength: number; byteStride?: number }
type Accessor = {
  bufferView: number; byteOffset?: number; componentType: number; type: string
  count: number; normalized?: boolean; min?: number[]; max?: number[]
}
type MapRef = { index: number; texCoord?: number }
type Material = {
  normalTexture?: MapRef; occlusionTexture?: MapRef; emissiveTexture?: MapRef
  pbrMetallicRoughness?: { baseColorTexture?: MapRef; metallicRoughnessTexture?: MapRef }
}
type Model = {
  asset: { version: string }; buffers: { byteLength: number }[]; bufferViews: View[]; accessors: Accessor[]
  images?: { bufferView: number; mimeType: string }[]; textures?: { source: number; sampler?: number }[]
  samplers?: object[]; materials?: Material[]; cameras?: object[]
  scene?: number; scenes: { nodes: number[] }[]
  nodes: { camera?: number; mesh?: number; skin?: number; children?: number[]
    translation?: number[]; rotation?: number[]; scale?: number[]; matrix?: number[] }[]
  meshes: { primitives: { attributes: Record<string, number>; indices: number; material?: number; mode?: number }[] }[]
  skins?: { joints: number[]; skeleton?: number; inverseBindMatrices?: number }[]
  animations?: {
    channels: { sampler: number; target: { node: number; path: string } }[]
    samplers: { input: number; output: number; interpolation?: string }[]
  }[]
}

function check(ok: unknown, reason: string): asserts ok {
  if (!ok) throw new Error(reason)
}

function integer(x: number, max: number, min = 0) {
  return Number.isSafeInteger(x) && x >= min && x <= max
}

function ref<T>(rows: T[], i: number, what: string) {
  check(integer(i, rows.length - 1), 'Invalid ' + what + ' index')
  return rows[i]
}

function vector(values: number[] | undefined, width: number) {
  if (values !== undefined) check(Array.isArray(values) && values.length === width && values.every(Number.isFinite), 'Invalid vector')
}

function dimensions(b: DataView, mime: string) {
  if (mime === 'image/png') {
    check(b.byteLength >= 33 && b.getUint32(0) === 0x89504e47 && b.getUint32(4) === 0x0d0a1a0a &&
      b.getUint32(8) === 13 && b.getUint32(12) === 0x49484452, 'Invalid PNG header')
    return [b.getUint32(16), b.getUint32(20)]
  }
  check(mime === 'image/jpeg' && b.byteLength >= 4 && b.getUint16(0) === 0xffd8, 'Expected embedded PNG or JPEG')
  // Skip length-prefixed metadata. Never search inside EXIF thumbnails for the frame size.
  for (let p = 2; p + 4 <= b.byteLength && b.getUint8(p++) === 255;) {
    while (p < b.byteLength && b.getUint8(p) === 255) p++
    if (p + 3 > b.byteLength) break
    const tag = b.getUint8(p++), n = b.getUint16(p)
    if (n < 2 || p + n > b.byteLength || tag === 0xda || tag === 0xd9) break
    if (tag === 0xc0 || tag === 0xc2) {
      check(n >= 11 && b.getUint8(p + 2) === 8, 'Invalid JPEG frame')
      return [b.getUint16(p + 5), b.getUint16(p + 3)]
    }
    p += n
  }
  throw Error('Expected a baseline or progressive JPEG')
}

function unpack(data: ArrayBuffer) {
  const bytes = new DataView(data)
  const word = (p: number) => bytes.getUint32(p, true)
  check(data.byteLength <= MAX, 'File exceeds 8 MiB. Reduce the model size')
  check(data.byteLength >= 28 && word(0) === 0x46546c67 && word(4) === 2 && word(8) === data.byteLength &&
    word(16) === 0x4e4f534a, 'Invalid GLB 2.0 header')
  const start = 28 + word(12)
  check(start <= data.byteLength && start % 4 === 0 && word(start - 4) === 0x004e4942 &&
    word(start - 8) % 4 === 0 && start + word(start - 8) === data.byteLength, 'Expected one JSON and one BIN chunk')
  const json = new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(data, 20, word(12)))
  const doc: Model = JSON.parse(json, (k, v) => {
    if (k === 'name') check(typeof v === 'string', 'Invalid name')
    check(k !== 'uri', 'External resources are disabled. Embed every image and buffer')
    check(!['extensions', 'extensionsUsed', 'extensionsRequired', 'sparse', 'parameters', 'targets', 'weights', 'isBone', 'isSkinnedMesh', '__proto__'].includes(k),
      'Unsupported ' + k + '. Remove extensions, sparse accessors and morph targets')
    check(v !== null && (typeof v !== 'number' || Number.isFinite(v)), 'Invalid JSON value')
    return v
  })
  const length = data.byteLength - start
  check(doc.asset?.version === '2.0' && Array.isArray(doc.buffers) && doc.buffers.length === 1 &&
    integer(doc.buffers[0].byteLength, length, Math.max(1, length - 3)), 'Invalid GLB version or embedded buffer length')
  for (const k of ['nodes', 'meshes', 'scenes', 'bufferViews', 'accessors'] as const)
    check(Array.isArray(doc[k]) && doc[k].length, 'Missing ' + k)
  for (const k of ['images', 'textures', 'materials', 'samplers', 'skins', 'animations', 'cameras'] as const)
    check(doc[k] === undefined || Array.isArray(doc[k]), 'Invalid ' + k)
  for (const rows of [doc.nodes, doc.meshes, doc.scenes, doc.bufferViews, doc.accessors, doc.images, doc.textures,
    doc.materials, doc.samplers, doc.skins, doc.animations, doc.cameras]) {
    for (const entry of rows ?? []) check(typeof entry === 'object' && !Array.isArray(entry), 'Invalid GLB definition')
  }
  return { doc, start, bytes }
}

function checkLimit(k: keyof AssetCost, value: number) {
  check(value <= limits[k], 'World exceeds ' + limits[k] + ' ' + k + '. Simplify the models')
}

export function checkCost(cost: AssetCost, other: AssetCost) {
  for (const k of Object.keys(limits) as (keyof AssetCost)[])
    checkLimit(k, cost[k] + other[k])
}

function validate(data: ArrayBuffer, other?: AssetCost) {
  const { doc, start, bytes } = unpack(data)
  const { bufferViews, accessors, nodes, meshes, skins = [], materials = [], textures = [], scenes } = doc
  const cost: AssetCost = { nodes: 0, accessors: 0, views: 0, expanded: 0, draws: 0, indices: 0, pixels: 0, tracks: 0, keys: 0 }
  function add(k: keyof AssetCost, value: number) {
    cost[k] += value
    checkLimit(k, cost[k] + (other?.[k] ?? 0))
  }
  add('nodes', nodes.length)
  add('accessors', accessors.length)
  for (const { buffer, byteOffset = 0, byteLength, byteStride } of bufferViews) {
    check(buffer === 0 && integer(byteOffset, doc.buffers[0].byteLength) &&
      integer(byteLength, doc.buffers[0].byteLength - byteOffset, 1), 'Invalid buffer view bounds')
    if (byteStride !== undefined) check(integer(byteStride, 252, 4) && byteStride % 4 === 0, 'Invalid byte stride')
    // Three slices the whole view, including unused bytes and overlapping ranges.
    add('views', byteLength)
  }
  const widths = new Map([['SCALAR', 1], ['VEC2', 2], ['VEC3', 3], ['VEC4', 4], ['MAT4', 16]])
  const sizes = new Map([[5120, 1], [5121, 1], [5122, 2], [5123, 2], [5125, 4], [5126, 4]])
  const ranges = accessors.map((a) => {
    const v = ref(bufferViews, a.bufferView, 'buffer view')
    const size = sizes.get(a.componentType), width = widths.get(a.type), offset = a.byteOffset ?? 0
    check(size && width && integer(a.count, 500000, 1) && integer(offset, v.byteLength) &&
      (a.type !== 'MAT4' || a.componentType === 5126), 'Invalid accessor type, count or offset')
    check(a.normalized === undefined || (typeof a.normalized === 'boolean' && (!a.normalized || a.componentType < 5125)),
      'Invalid normalized accessor')
    const stride = v.byteStride ?? size * width, at = start + (v.byteOffset ?? 0) + offset
    check(at % size === 0 && offset % size === 0 && stride >= size * width &&
      offset + (a.count - 1) * stride + size * width <= v.byteLength, 'Invalid accessor bounds')
    if (stride !== size * width) check(offset % stride + size * width <= stride &&
      (Math.floor(offset / stride) + a.count) * stride <= v.byteLength, 'Incomplete interleaved accessor')
    add('expanded', a.count * stride)
    vector(a.min, width)
    vector(a.max, width)
    if (a.componentType === 5126) {
      for (let i = 0; i < a.count; i++)
        for (let c = 0; c < width; c++)
          check(Number.isFinite(bytes.getFloat32(at + stride * i + c * 4, true)), 'Non-finite accessor value')
    }
    return { ...a, at, stride, size, packed: !v.byteStride }
  })

  const imageViews = new Set<number>()
  const pixels = (doc.images ?? []).map(({ bufferView, mimeType }) => {
    const v = ref(bufferViews, bufferView, 'image view')
    check(!v.byteStride && !imageViews.has(bufferView), 'Use a separate buffer view for each image')
    imageViews.add(bufferView)
    const [w, h] = dimensions(new DataView(data, start + (v.byteOffset ?? 0), v.byteLength), mimeType)
    check(integer(w, 4096, 1) && integer(h, 4096, 1), 'Resize images to at most 4096 px per edge')
    add('pixels', w * h)
    return w * h
  })
  const used = new Set<number>()
  for (const { source, sampler } of textures) {
    const n = ref(pixels, source, 'texture source')
    if (sampler !== undefined) ref(doc.samplers ?? [], sampler, 'sampler')
    if (used.has(source)) add('pixels', n)
    used.add(source)
  }
  for (const m of materials) {
    const pbr = m.pbrMetallicRoughness
    for (const map of [m.normalTexture, m.occlusionTexture, m.emissiveTexture, pbr?.baseColorTexture, pbr?.metallicRoughnessTexture]) {
      if (map === undefined) continue
      ref(textures, map.index, 'material texture')
      check(integer(map.texCoord ?? 0, 3), 'Invalid texture coordinate set')
    }
  }

  for (const skin of skins) {
    check(Array.isArray(skin.joints) && skin.joints.length && new Set(skin.joints).size === skin.joints.length, 'Invalid skin joints')
    for (const j of skin.joints) ref(nodes, j, 'joint')
    if (skin.skeleton !== undefined) ref(nodes, skin.skeleton, 'skeleton')
    if (skin.inverseBindMatrices !== undefined) {
      const a = ref(ranges, skin.inverseBindMatrices, 'inverse bind matrix')
      check(a.type === 'MAT4' && a.packed && a.count === skin.joints.length, 'Invalid inverse bind matrices')
    }
  }

  const jointMax = new Map<number, number>()
  const geometry = meshes.map((mesh) => {
    check(Array.isArray(mesh.primitives) && mesh.primitives.length, 'Missing mesh primitives')
    let count = 0, maxJoint = -1, skinned = true
    for (const { indices, attributes, material, mode = 4 } of mesh.primitives) {
      const pos = ref(ranges, attributes.POSITION, 'position')
      const idx = ref(ranges, indices, 'triangle accessor')
      if (material !== undefined) ref(materials, material, 'material')
      check(mode === 4 && idx.type === 'SCALAR' && idx.packed && !idx.normalized &&
        [5121, 5123, 5125].includes(idx.componentType) && idx.count % 3 === 0, 'Expected indexed triangles')
      count += idx.count
      add('indices', idx.count)
      add('draws', 1)
      const Index = idx.size === 4 ? Uint32Array : idx.size === 2 ? Uint16Array : Uint8Array
      for (const i of new Index(data, idx.at, idx.count)) check(i < pos.count, 'Triangle index outside positions')
      if (attributes.JOINTS_0 === undefined) skinned = false
      check((attributes.JOINTS_0 === undefined) === (attributes.WEIGHTS_0 === undefined), 'Incomplete skin attributes')
      for (const [key, index] of Object.entries(attributes)) {
        const a = ref(ranges, index, 'vertex attribute')
        const float = a.componentType === 5126, small = a.componentType === 5121 || a.componentType === 5123
        const format = float || (small && a.normalized)
        check(a.count === pos.count && (
          (['POSITION', 'NORMAL'].includes(key) && float && a.type === 'VEC3') ||
          (key === 'TANGENT' && float && a.type === 'VEC4') ||
          (/^TEXCOORD_[0-3]$/.test(key) && format && a.type === 'VEC2') ||
          (key === 'COLOR_0' && format && ['VEC3', 'VEC4'].includes(a.type)) ||
          (key === 'WEIGHTS_0' && format && a.type === 'VEC4') ||
          (key === 'JOINTS_0' && small && !a.normalized && a.type === 'VEC4')
        ), 'Invalid vertex attribute ' + key)
        if (key === 'JOINTS_0') {
          if (!jointMax.has(index)) {
            let max = 0
            for (let i = 0; i < a.count; i++) for (let c = 0; c < 4; c++) {
              const at = a.at + a.stride * i + c * a.size
              max = Math.max(max, a.size === 1 ? bytes.getUint8(at) : bytes.getUint16(at, true))
            }
            jointMax.set(index, max)
          }
          maxJoint = Math.max(maxJoint, jointMax.get(index)!)
        }
      }
    }
    return { count, maxJoint, skinned, draws: mesh.primitives.length }
  })

  const parents = new Set<number>(), placed = new Set<number>()
  for (const node of nodes) {
    vector(node.matrix, 16)
    vector(node.translation, 3)
    vector(node.rotation, 4)
    vector(node.scale, 3)
    check(!node.matrix || !(node.translation || node.rotation || node.scale), 'Conflicting node transforms')
    if (node.camera !== undefined) ref(doc.cameras ?? [], node.camera, 'camera')
    if (node.mesh !== undefined) {
      const model = ref(geometry, node.mesh, 'mesh')
      if (placed.has(node.mesh)) {
        add('indices', model.count)
        add('draws', model.draws)
      }
      placed.add(node.mesh)
      if (node.skin !== undefined) {
        const skin = ref(skins, node.skin, 'skin')
        check(model.skinned && integer(model.maxJoint, skin.joints.length - 1), 'Skin joint out of range')
      }
    } else check(node.skin === undefined, 'Skin without mesh')
    check(node.children === undefined || Array.isArray(node.children), 'Invalid child list')
    for (const child of node.children ?? []) {
      ref(nodes, child, 'child')
      check(!parents.has(child), 'Node has multiple parents')
      parents.add(child)
    }
  }
  const seen = new Set<number>()
  function visit(i: number) {
    const node = ref(nodes, i, 'node')
    check(!seen.has(i), 'Repeated or cyclic node')
    seen.add(i)
    for (const child of node.children ?? []) visit(child)
  }
  const main = ref(scenes, doc.scene ?? 0, 'scene')
  for (const scene of [main, ...scenes.filter(s => s !== main)]) {
    check(Array.isArray(scene.nodes) && scene.nodes.length, 'Invalid scene roots')
    for (const root of scene.nodes) {
      check(!parents.has(root), 'Scene root has a parent')
      visit(root)
    }
    if (scene === main) check([...seen].some(i => nodes[i].mesh !== undefined), 'No mesh in the active scene')
  }
  for (let i = 0; i < nodes.length; i++) if (!seen.has(i) && !parents.has(i)) visit(i)
  check(seen.size === nodes.length, 'Cyclic node graph')

  const timed = new Set<number>()
  for (const { channels, samplers } of doc.animations ?? []) {
    check(Array.isArray(channels) && channels.length && Array.isArray(samplers), 'Invalid animation')
    add('tracks', channels.length)
    const targets = new Set<string>()
    for (const { input, output, interpolation = 'LINEAR' } of samplers) {
      const t = ref(ranges, input, 'key time'), a = ref(ranges, output, 'key value')
      check(['LINEAR', 'STEP', 'CUBICSPLINE'].includes(interpolation) &&
        t.type === 'SCALAR' && t.componentType === 5126 && t.packed && a.componentType === 5126 && a.packed &&
        ['VEC3', 'VEC4'].includes(a.type) && a.count === t.count * (interpolation === 'CUBICSPLINE' ? 3 : 1),
        'Invalid animation sampler')
      if (!timed.has(input)) {
        let prev = -1
        for (const time of new Float32Array(data, t.at, t.count)) {
          check(time >= 0 && time > prev, 'Animation key times must increase')
          prev = time
        }
        timed.add(input)
      }
    }
    for (const { sampler, target: { path, node } } of channels) {
      const { input, output } = ref(samplers, sampler, 'animation sampler')
      const id = node + ':' + path
      check(!ref(nodes, node, 'animated node').matrix && !targets.has(id) &&
        ['translation', 'rotation', 'scale'].includes(path) &&
        ranges[output].type === (path === 'rotation' ? 'VEC4' : 'VEC3'), 'Expected unique transform tracks')
      targets.add(id)
      add('keys', ranges[input].count)
    }
  }
  return { cost, clips: doc.animations?.length ?? 0 }
}

/** Charge the surviving instance even when both instances reference the same stored file. */
export function inspect(data: ArrayBuffer, name = 'model.glb', other?: AssetCost): AssetCost {
  return inspectModel(data, name, other).cost
}

export function inspectModel(data: ArrayBuffer, name: string, other?: AssetCost) {
  try {
    return validate(data, other)
  } catch (error) {
    const reason = error instanceof Error && error.constructor === Error ? error.message : 'Malformed model data'
    throw Error(`${name}: ${reason}. Re-export as a self-contained GLB 2.0.`, { cause: error })
  }
}

// Picker and scoped drop share the same bound before allocating a buffer.
export async function readAsset(file: File) {
  if (file.size > MAX) throw Error(`${file.name}: File exceeds 8 MiB. Reduce the model size.`)
  try {
    return await file.arrayBuffer()
  } catch (cause) {
    throw Error(`${file.name}: File could not be read. Select an accessible local GLB.`, { cause })
  }
}

export async function parse(data: ArrayBuffer, name = 'model.glb', other?: AssetCost) {
  // Library and portable validation must not pull Three into the startup path.
  const [{ LoadingManager }, { GLTFLoader }] = await Promise.all([
    import('three'), import('three/addons/loaders/GLTFLoader.js'),
  ])
  const cost = inspect(data, name, other)
  const manager = new LoadingManager()
  // No source URI can reach this manager. Three creates blob URLs only for embedded image views.
  manager.setURLModifier((url: string) => {
    check(url.startsWith('blob:'), 'Unexpected external resource')
    return url
  })
  let failed = false
  manager.onError = (url: string) => {
    failed = true
    URL.revokeObjectURL(url) // Three revokes only successful decodes.
  }
  const loader = new GLTFLoader(manager)
  loader.register(({ json }: { json: Model }) => {
    for (const node of json.nodes) delete node.camera
    delete json.cameras
    return { name: 'WorldCamera' }
  })
  try {
    const result = await loader.parseAsync(data, '')
    // GLTFLoader otherwise resolves broken texture maps as null.
    if (failed) {
      releaseTrees(result.scenes)
      throw Error('Image decoding failed')
    }
    return Object.assign(result, { cost })
  } catch (cause) {
    throw Error(`${name}: ${failed ? 'Image' : 'Model'} decoding failed. Re-export with embedded PNG or JPEG maps.`, { cause })
  }
}

// A GLB can share materials, skeletons and even one bitmap across several textures and scenes.
type Tree = InstanceType<typeof T.Object3D>
type Texture = InstanceType<typeof T.Texture>
export function releaseTrees(roots: Tree[]) {
  const resources = new Set<{ dispose(): void }>()
  const bitmaps = new Set<ImageBitmap>()
  for (const root of roots) {
    root.traverse((node: Tree) => {
      if (node.geometry) resources.add(node.geometry)
      if (node.skeleton) resources.add(node.skeleton)
      if (!node.material) return
      for (const material of [node.material].flat()) {
        if (resources.has(material)) continue
        resources.add(material)
        for (const map of Object.values(material) as Texture[]) {
          if (!map?.isTexture || typeof map.dispose !== 'function') continue
          resources.add(map)
          if (map.image?.close) bitmaps.add(map.image)
        }
      }
    })
  }
  for (const resource of resources) resource.dispose()
  for (const bitmap of bitmaps) bitmap.close()
}
