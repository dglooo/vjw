import { Mesh, Scene, Vector3 } from 'three'
import { floor, jamb, skeleton, type Gesture } from './motion'
import { boot, greatcoat, hand, head, knocker, oak, sleeve } from './sculpt'

const up = new Vector3(0,1,0)
const { sin, cos } = Math
type Point = InstanceType<typeof Vector3>

export function actor(scene: InstanceType<typeof Scene>, material: InstanceType<typeof Mesh>['material']) {
  function add(geometry: InstanceType<typeof Mesh>['geometry'], casts = true) {
    const o = new Mesh(geometry,material)
    o.frustumCulled = false
    if (casts) o.layers.enable(1)
    scene.add(o)
    return o
  }
  const coat = add(greatcoat()), face = add(head()), feet = [add(boot()),add(boot())]
  const door = add(oak(),false), ring = add(knocker(),false)
  const arms = [0,1].map(() => ({ upper: add(sleeve(false)), lower: add(sleeve(true)), palm: add(hand()) }))
  function link(mesh: InstanceType<typeof Mesh>, a: Point, b: Point, length: number) {
    const d = b.clone().sub(a)
    mesh.position.copy(a)
    mesh.scale.y = d.length()/length
    mesh.quaternion.setFromUnitVectors(up,d.normalize())
  }
  function bend(i: number, a: Point, b: Point) {
    const { upper, lower, palm } = arms[i]
    const d = b.clone().sub(a), span = d.length()
    d.normalize()
    const pole = i ? new Vector3(.17,-1,.32) : new Vector3(-1,.1,.26)
    pole.addScaledVector(d,-d.dot(pole)).normalize()
    const reach = (span*span + 124**2 - 113**2)/(2*span)
    const elbow = a.clone().addScaledVector(d,reach).addScaledVector(pole,Math.sqrt(Math.max(0,124**2-reach**2)))
    link(upper,a,elbow,124)
    link(lower,elbow,b,113)
    palm.position.copy(b)
    return palm
  }
  return (g: Gesture, casting: boolean) => {
    const p = skeleton(g,casting), { yaw, hip, turn } = p
    coat.position.copy(hip)
    coat.rotation.set(0,yaw,.025*sin(g.flow*.86)-.025*g.wind)
    face.position.copy(hip).add(new Vector3(9+11*turn,591+2*sin(.68*g.flow),-5+16*turn))
    face.rotation.set(.23-.14*turn+.051*sin(.64*g.t),p.glance,.033-.135*turn,'YXZ')
    feet[0].position.copy(p.boot)
    feet[0].rotation.set(-.34*sin(g.step*Math.PI),3.37+1.37*g.step,0,'YXZ')
    feet[1].position.set(81,floor,14)
    feet[1].rotation.y = 1.81
    const free = hip.clone().add(new Vector3(-82*cos(yaw),538,82*sin(yaw)))
    const hand = free.clone().add(new Vector3(-7-33*g.step,-228,-17+47*g.step))
    bend(0,free,hand).rotation.set(.05,yaw,3.11)
    bend(1,p.shoulder,p.wrist).rotation.set(0,g.angle,-.16,'YXZ')
    door.position.set(jamb,floor,0)
    door.rotation.y = g.angle
    ring.position.set(296,436,23).applyQuaternion(door.quaternion).add(door.position)
    ring.rotation.set(-.052-.16*Math.abs(g.wind),g.angle,-.044*sin(g.flow*1.36)-.11*g.wind,'YXZ')
  }
}
