import * as T from 'three'
import { KEYS } from '../gl/glstate'
import type { WorldFinish, WorldSpec } from '../world/spec'

type Renderer = InstanceType<typeof T.WebGLRenderer>
type Root = InstanceType<typeof T.Object3D>
type Material = InstanceType<typeof T.MeshStandardMaterial>
export interface StageInput {
  spec: WorldSpec
  actors: ReadonlyMap<string, { root: Root; model: Root }>
  installing: boolean
  hidden?: Root
}

const guarded = KEYS.filter(k => k.endsWith('.SAMPLER')).length

/** Count slots, not unique images. r187 also binds a DFG lookup for Standard materials. */
export function checkMaterial(material: Material, skinned: boolean, limit = guarded) {
  const maps = Object.values(material).filter(v => v instanceof T.Texture).length
  if (!material.isMeshStandardMaterial || maps + Number(skinned) + 1 > Math.min(limit, guarded)) {
    throw Error('Unsupported World material. Reduce the texture maps and use core glTF PBR.')
  }
}

// Three's resetState() only resets the binding cache and current target. Preserve the
// renderer's own settings too, before the host restores the caller's raw GL state.
export function auxiliaryPass<A>(R: Renderer, work: () => A): A {
  const target = R.getRenderTarget(), face = R.getActiveCubeFace(), mip = R.getActiveMipmapLevel()
  const viewport = R.getViewport(new T.Vector4()), scissor = R.getScissor(new T.Vector4())
  const test = R.getScissorTest(), color = R.getClearColor(new T.Color()), alpha = R.getClearAlpha()
  const { autoClear, autoClearColor, autoClearDepth, autoClearStencil, toneMapping } = R
  const xr = R.xr.enabled, shadows = R.shadowMap.autoUpdate
  try {
    R.xr.enabled = R.shadowMap.autoUpdate = false
    R.autoClear = R.autoClearColor = R.autoClearDepth = R.autoClearStencil = true
    return work()
  } finally {
    Object.assign(R, { autoClear, autoClearColor, autoClearDepth, autoClearStencil, toneMapping })
    R.xr.enabled = xr
    R.shadowMap.autoUpdate = shadows
    if (!R.getContext().isContextLost()) {
      R.setClearColor(color, alpha)
      R.setViewport(viewport)
      R.setScissor(scissor)
      R.setScissorTest(test)
      R.setRenderTarget(target, face, mip)
    }
  }
}

// A thrown CubeCamera pass can leave an r187 render list on the shared renderer.
const studioFaults = new WeakMap<Renderer, Error>()

// The studio only lights the coated actors. Keep the stage lights and environment untouched.
function studio(R: Renderer) {
  const fault = studioFaults.get(R)
  if (fault) throw fault
  const room = new T.Scene()
  room.background = new T.Color(.026, .039, .064)
  const geometry = new T.PlaneGeometry()
  function card(x: number, y: number, z: number, w: number, h: number, r: number, g: number, b: number) {
    const panel = new T.Mesh(geometry, new T.MeshBasicMaterial({ color: new T.Color(r, g, b), toneMapped: false }))
    panel.scale.set(w, h, 1)
    panel.position.set(x, y, z)
    panel.lookAt(0, 0, 0)
    room.add(panel)
  }
  for (const x of [-2.3, .8]) card(x, 2.6, 4.8, 2, 4.4, 1.12, 1.85, 2.85)
  card(5, 1.8, .3, 2.5, 6, .39, .79, 1.3)
  card(1, 5, -2, 7, 1.35, 1.15, 1.82, 2.4)
  card(-4.9, 1.1, -2, 1.26, 5, 2.65, 1.2, .39)
  card(0, -4, 0, 11, 10, .095, .14, .21)
  card(0, -1.6, 5, 9, .42, .62, .85, 1.1)
  card(-1, 1.2, -5, 8, .56, .76, 2.4, 4.65)

  const generator = new T.PMREMGenerator(R)
  const target = R.getRenderTarget()
  try {
    return generator.fromScene(room, 0, .1, 20, { size: 128 })
  } catch (error) {
    // r187's CubeCamera leaves the output bound on a failed prefilter pass.
    const partial = R.getRenderTarget()
    if (partial !== target && partial?.texture.isPMREMTexture) partial.dispose()
    const fault = Error('World environment unavailable. Reload to recover. ' + String(error))
    studioFaults.set(R, fault)
    throw fault
  } finally {
    generator.dispose()
    geometry.dispose()
    for (const panel of room.children) panel.material.dispose()
  }
}

const tints = {
  chrome: [.56, .57, .58],
  copper: [.95, .48, .27],
  obsidian: [.044, .076, .148],
}

// Bind-space grain follows the skin, including on the UV-less Night Shift cast.
const grain = `
#include <roughnessmap_fragment>
float crease = dot(localP, vec3(108., 1183., -18.)) + 2.*sin(localP.z*11.+localP.y*97.);
float scratches = pow(.5+.5*sin(crease+sin(crease*.37)),7.);
roughnessFactor = clamp(roughnessFactor + .013*sin(dot(localP,vec3(6.,24.,10.)))
  + .019*scratches*(1.-smoothstep(.6,2.4,fwidth(crease))),.04,1.);
`

function coat(root: Root, texture: InstanceType<typeof T.Texture>, limit: number) {
  const clones = new Map<Material, Material>()
  const meshes: { mesh: Root; source: Material; coated: Material }[] = []
  function copy(source: Material) {
    if (source.name === 'Eyes_Black' || source.name === 'Nose') return source
    if (clones.has(source)) return clones.get(source)
    const material = source.clone()
    clones.set(source, material)
    material.envMap = texture
    material.metalnessMap = null // A black metal channel must not cancel the override.
    material.onBeforeCompile = (shader: { vertexShader: string; fragmentShader: string }) => {
      shader.vertexShader = 'varying vec3 localP;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nlocalP = position.xzy * 100.;')
      shader.fragmentShader = 'varying vec3 localP;\n' + shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>', grain)
    }
    material.customProgramCacheKey = () => 'world-finish'
    return material
  }
  function dispose() {
    for (const material of clones.values()) material.dispose()
  }
  try {
    root.traverse((mesh: Root) => {
      if (!mesh.isMesh) return
      const source = mesh.material
      const coated = Array.isArray(source) ? source.map(copy) : copy(source)
      for (const mat of [coated].flat()) checkMaterial(mat, !!mesh.isSkinnedMesh, limit)
      meshes.push({ mesh, source, coated })
    })
  } catch (error) {
    dispose()
    throw error
  }
  function set(finish?: WorldFinish) {
    for (const { mesh, source, coated } of meshes) mesh.material = finish ? coated : source
    if (!finish) return
    for (const material of clones.values()) {
      const light = material.name === 'Main_Light'
      material.color.setRGB(...tints[finish.kind]).multiplyScalar(light ? 1.13 : 1)
      material.metalness = finish.kind === 'obsidian' ? .88 : 1
      material.roughness = Math.min(1, finish.roughness + (light ? .08 : 0))
      material.envMapIntensity = finish.strength
    }
  }
  return { set, dispose }
}

export function finishStage(R: Renderer, limit: number) {
  const active = new Map<Root, { coat: ReturnType<typeof coat>; finish: WorldFinish }>()
  let env: ReturnType<typeof studio> | undefined
  function retire() {
    if (active.size) return
    env?.dispose()
    env = undefined
  }
  function release(root: Root) {
    const old = active.get(root)
    if (!old) return
    old.coat.set()
    old.coat.dispose()
    active.delete(root)
    retire()
  }

  function draw(input: StageInput, render: (firstUse: boolean) => WebGLTexture) {
    const changes: ((commit: boolean) => void)[] = []
    let success = false, firstUse = false
    try {
      for (const { id, finish } of input.spec.instances) {
        const actor = input.actors.get(id)
        if (!actor || (finish && !actor.model.visible)) continue
        const root = actor.root
        const old = active.get(root)
        const before = old?.finish
        if (before?.kind === finish?.kind && before?.strength === finish?.strength &&
            before?.roughness === finish?.roughness) continue
        if (!old) firstUse = true
        const layer = old?.coat ?? coat(root, (env ??= auxiliaryPass(R, () => studio(R))).texture, limit)
        changes.push(commit => {
          if (!commit) {
            layer.set(before)
            if (!old) layer.dispose()
          } else if (finish) active.set(root, { coat: layer, finish })
          else {
            layer.dispose()
            active.delete(root)
          }
        })
        layer.set(finish)
      }
      const texture = render(firstUse)
      success = true
      return texture
    } finally {
      if (success || !R.getContext().isContextLost()) {
        for (const settle of changes) settle(success)
        retire()
      }
    }
  }
  function dispose(lost: boolean) {
    if (!lost) for (const root of active.keys()) release(root)
    active.clear()
    env = undefined
  }
  return { draw, release, dispose }
}
