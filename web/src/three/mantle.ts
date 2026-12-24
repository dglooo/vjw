// Мантия 3D · Three.js r187 (MIT), loaded only for the optional storm.
import {
  CustomBlending, ExternalTexture, GLSL3, InstancedBufferGeometry, InstancedInterleavedBuffer,
  InterleavedBufferAttribute, LinearMipmapLinearFilter, MaxEquation, Mesh, PerspectiveCamera,
  PlaneGeometry, RawShaderMaterial, Scene, StreamDrawUsage, Vector2, Vector4, WebGLRenderTarget,
} from 'three'
import type { djType } from '../scenes/atletikaMotion'
import { MODEL_SPIKE } from '../scenes/model'
import { RENDER_LIST, three } from './host'
import { mantleStorm, stride } from './mantleStorm'
import vertexShader from './mantle.vert?raw'
import fragmentShader from './mantle.frag?raw'

const renderState = [...RENDER_LIST, 'VERTEX_ARRAY_BINDING', 'BLEND', 'blendEquation', 'DEPTH_TEST',
  'DEPTH_WRITEMASK', 'CULL_FACE', 'SCISSOR_TEST']

// Resolve the first silhouette crossing on twelve scanlines once per frame.
// RG stores its displacement from the rest pose. Blue says an edge was found.
const scan = `
precision highp float;
uniform sampler2D uMask;
uniform vec4 uFit;
uniform vec2 uAim[12];
uniform float uAspect;
out vec4 result;

bool inside(float x, float y) {
  vec2 uv = vec2(x,y) * uFit.xy + uFit.zw;
  vec2 border = min(uv,1.-uv);
  return border.x > .01 && border.y > .006 && textureLod(uMask,uv,0.).r >= .51;
}

void main() {
  result = vec4(0.);
  if (uFit.y <= 0.) return;
  vec2 rest = uAim[int(gl_FragCoord.x)];
  float x = sign(rest.x)*min(.5*uAspect,.74);
  float stepX = (-sign(x)*.19-x)/52.;
  for (int i=0; i<52; i++) {
    float prev = x;
    x += stepX;
    if (!inside(x,rest.y)) continue;
    for (int j=0;j<5;j++) {
      float mid = (prev+x)*.5;
      if (inside(mid,rest.y)) x = mid; else prev = mid;
    }
    float shift = (x-rest.x+1.)*127.5;
    result = vec4(floor(shift)/255., fract(shift), 1., 1.);
    return;
  }
}`

export function mantle(gl: WebGL2RenderingContext) {
  const { R, guard, texture } = three(gl, MODEL_SPIKE)
  const camera = new PerspectiveCamera(2 * Math.atan(.5) * 180 / Math.PI, 1, .04, 5)
  const storm = mantleStorm()
  const quad = new PlaneGeometry(2, 2)
  const mask = new ExternalTexture(), fit = new Vector4(), res = new Vector2()
  const aspect = { value: 1 }
  const rim = new WebGLRenderTarget(12, 1, { depthBuffer: false })
  const field = new WebGLRenderTarget(1, 1, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter })
  const reader = new RawShaderMaterial({
    glslVersion: GLSL3, depthTest: false, depthWrite: false,
    uniforms: { uMask: { value: mask }, uFit: { value: fit }, uAim: { value: storm.aim }, uAspect: aspect },
    vertexShader: 'in vec3 position; void main(){gl_Position=vec4(position,1.);}',
    fragmentShader: scan,
  })
  const sample = new Mesh(quad, reader)
  sample.frustumCulled = false
  const profile = new Scene().add(sample)

  const geometry = new InstancedBufferGeometry().copy(quad)
  const stream = new InstancedInterleavedBuffer(storm.data, stride).setUsage(StreamDrawUsage)
  geometry.setAttribute('aStart', new InterleavedBufferAttribute(stream, 4, 0))
  geometry.setAttribute('aEnd', new InterleavedBufferAttribute(stream, 4, 4))
  geometry.setAttribute('aCharge', new InterleavedBufferAttribute(stream, 4, 8))
  const material = new RawShaderMaterial({
    glslVersion: GLSL3, depthTest: false, depthWrite: false, transparent: true,
    blending: CustomBlending, blendEquation: MaxEquation, blendEquationAlpha: MaxEquation,
    uniforms: { uStormRes: { value: res }, uRim: { value: rim.texture } },
    vertexShader, fragmentShader,
  })
  const arcs = new Mesh(geometry, material)
  arcs.frustumCulled = false
  const scene = new Scene().add(arcs)
  return {
    render(w: number, h: number, time: number, layout: ReturnType<typeof djType>, xf: number[] | null,
      source: WebGLTexture, crossing: boolean, snap: number, hats: number) {
      aspect.value = w / h
      res.set(w, h)
      if (xf) fit.fromArray(xf)
      else fit.set(0, 0, 0, 0)
      mask.sourceTexture = xf ? source : null
      // An off-axis frustum pins every z=0 contact to the 2D print and mask.
      // Only the trunks in the air and the flying metal see the camera sway.
      const x = .083 * Math.sin(.96 * time) + .029 * snap
      const y = .038 * Math.sin(1.19 * time) - .035 * snap
      camera.position.set(x, .5 + y, 1)
      camera.setViewOffset(w, h, -x * h, y * h, w, h)
      geometry.instanceCount = storm.draw(time, aspect.value, layout, !!xf, crossing, snap, hats)
      stream.clearUpdateRanges()
      stream.addUpdateRange(0, geometry.instanceCount * stride)
      stream.needsUpdate = true
      return guard('render', () => {
        gl.bindVertexArray(null)
        field.setSize(w, h)
        R.setRenderTarget(rim)
        R.render(profile, camera)
        R.setRenderTarget(field)
        R.render(scene, camera)
        return texture(field)
      }, field.width === w && field.height === h ? renderState : undefined)
    },
    dispose() {
      guard('dispose', () => {
        for (const resource of [geometry, material, quad, reader, field, rim, mask]) resource.dispose()
      })
    },
  }
}
