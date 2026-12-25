import { BufferGeometry, Float32BufferAttribute } from 'three'
import { rest } from './gait'

// The near ground climbs toward the lens. The far ridges fall away into the sky.
export function valley(near: boolean) {
  const pos: number[] = [], uv: number[] = [], index: number[] = []
  const cols = 144, rows = 52
  for (let j=0; j<=rows; j++) {
    const y = near ? 428+910*j/rows : -390+1510*j/rows
    for (let i=0; i<=cols; i++) {
      const x = -694+3060*i/cols
      const hill = Math.sin(.015*x+.019*y)*Math.cos(.037*y-.006*x)
      const rise = Math.max(0,Math.min(1,(y-700)/284))
      const depth = near
        ? 522+769*rise+hill*127+Math.min(194,Math.abs(x-836)*.23)
        : -5118+3150*Math.max(0,Math.min(1,(y-490)/180))+218*hill
      const p = rest(x,y,depth)
      const k = pos.length/3
      pos.push(p.x,p.y,p.z)
      uv.push(x,y)
      if (i*j) index.push(k-cols-2,k-cols-1,k, k-cols-2,k,k-1)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(index)
  return g
}

export const valleyVertex = `
precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix;
in vec3 position;
in vec2 uv;
out vec2 vUv;
void main(){
    vUv = uv;
    gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
