import * as T from 'three'
import { expect, it } from 'vitest'
import { ground, lighting } from './world'

it('T3 shares static fill, key and cool rim across grounded rigs while retaining authored PBR', () => {
  const scene = new T.Scene()
  const light = lighting(scene)
  const rigs = [1, 2].map(id => {
    const material = new T.MeshStandardMaterial({ map: new T.Texture(), roughness: 0.25 })
    const root = new T.Mesh(new T.BoxGeometry(2, 4, 6), material)
    root.position.set(4, 6, -2)
    const actor = ground(root)
    actor.apply({ id: String(id), digest: '', rotation: [0, 90, 0], translation: [id, 0, 3], scale: 2, visible: true })
    scene.add(actor.model)
    expect(actor.bounds.min.toArray()).toEqual([-1, 0, -3])
    expect(root.position.toArray()).toEqual([4, 6, -2])
    expect(root.getWorldPosition(new T.Vector3()).toArray()).toEqual([id, 4, 3])
    expect(actor.model.rotation.y).toBeCloseTo(Math.PI / 2)
    return { material, root }
  })
  const fill = scene.getObjectByProperty('isHemisphereLight', true)
  const key = light({ fill: { color: '#ffaa77', intensity: 1 }, key: { color: '#5577aa', direction: [1, 3, 0], intensity: 4 } })
  const rim = scene.children.find((o: InstanceType<typeof T.Object3D>) => o.isDirectionalLight && o !== key)
  expect(key.position.toArray()).toEqual([1, 3, 0])
  expect(fill.color.getHexString()).toBe('ffaa77')
  light({ fill: { color: '#ffff77', intensity: 2 }, key: { color: '#115577', direction: [0, -3, 1], intensity: 0 } })
  expect([key.intensity, fill.intensity, rim.intensity]).toEqual([0, 2, 19])
  expect([key.color.getHexString(), fill.color.getHexString(), rim.color.getHexString()]).toEqual(['115577', 'ffff77', '91cdff'])
  expect(key.position.toArray()).toEqual([0, -3, 1])
  expect(scene.children).toHaveLength(5)
  for (const { root, material } of rigs) {
    expect(root.material).toBe(material)
    expect(material.roughness).toBe(.25)
  }
})

it('T6 refuses sampler 16 before uploading a skinned rig', () => {
  const material = new T.MeshStandardMaterial()
  const mesh = new T.SkinnedMesh(new T.BoxGeometry(), material)
  for (let i = 0; i < 16; i++) material['map' + i] = new T.Texture()
  expect(() => ground(mesh)).toThrow(/Reduce the texture maps/)
})

it('T6 releases shared hall resources once and leaves separately owned actors alone', async () => {
  const { hall } = await import('../world/hall')
  const scene = new T.Scene()
  const stage = hall(scene)
  const shared = scene.children.find((o: InstanceType<typeof T.Mesh>) => o.geometry?.type === 'BoxGeometry')
  const actor = new T.Mesh()
  scene.add(actor)
  let count = 0
  for (const mesh of [shared, actor]) {
    mesh.geometry.addEventListener('dispose', () => count++)
    mesh.material.addEventListener('dispose', () => count++)
  }
  stage.dispose()
  stage.dispose()
  expect(count).toBe(2)
})
