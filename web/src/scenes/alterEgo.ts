// Alter Ego · VeeJay Wizard. ICT FaceKit by USC Institute for Creative
// Technologies (MIT, public/vs3/visage/LICENSE.txt).
import { bindFramebufferInfo, setUniforms } from 'twgl.js'
import { cam, camPts, pts, video } from '../camera/camera'
import * as users from '../camera/users'
import { createBloom } from '../gl/bloom'
import { fullscreenProgram, program, renderTarget } from '../gl/engine'
import { glState, PASS_LIST, restore } from '../gl/glstate'
import { heatStep } from '../gl/post'
import type { NativeDef } from '../gl/scene'
import { alterEgoBind, alterTurn } from './alterEgoMotion'
import { PORTRAIT_VS, PROJECTION } from './alterPortrait'
import portraitFS from './alterPortrait.frag?raw'
import { echoMotion, facePose } from './echoSkinMotion'
import { faceMuscles, trackedFace } from './faceKit'
import { COMPOSITE_FS, LINEAR_FS } from './particles'
import { HASH } from './points'

const TRAIL_VS = `#version 300 es
precision highp float;
${HASH}
${PROJECTION}
uniform float uSpark;
out vec3 ink;
void main(){
  uint id=uint(gl_InstanceID);
  float r=hash(id), k=hash(id+431u), h=hash(id+1216u);
  float u=float(gl_VertexID)/59.;
  float fan=floor(r*11.)/11.;
  float w=fan+.047*(k-.5);
  float phase=fan*44.+h*.46;
  float stream=uTime*1.72+phase;
  float spread=.37*uTurn+.16*uBass;
  float wave=sin(6.*u-stream)*(.047+.047*uTurn)+.011*sin(16.*u-stream*1.25);
  float bend=sin(phase)*spread+.29*(fan-.38)+.055*uHats;
  vec2 p=anchor(1.)+vec2(mix(.05,.2,uTurn)+u*(1.08-.25*r),w*.85-.52+wave+u*bend);
  p.y+=.048*sin(phase+u*12.-stream*.46)*u+.12*u*(k-.5);
  float gleam=.18+.82*bell((fract(u*.94-.21*uTime+h)-.5)/.084);
  ink=vec3(.49,.238,.87)*(.26+1.16*pow(h,3.))*(gleam+.097);
  ink*=(1.+.61*uSpark)*(1.-smoothstep(.49,1.,u))*min(1.,uRes.y/870.);
  gl_Position=vec4(project(p),.91,1.);
}`

const DUST_VS = `#version 300 es
precision highp float;
${HASH}
${PROJECTION}
uniform float uSpark;
out vec3 ink;
void main(){
  uint id=uint(gl_VertexID);
  float h=hash(id),r=hash(id+1216u),k=hash(id+13u);
  float u=fract(k+(.091+.091*h)*uTime+.65*uTurn);
  float drift=.031*sin(6.*u+2.*uTime+71.*r);
  vec2 p=anchor(0.)+vec2(.343+u*(.31+.35*uTurn),r-.65+drift+.029*uHats*h);
  gl_Position=vec4(project(p),.038,1.);
  ink=vec3(.72,.79,1.3)*(.03+1.6*pow(h,7.))*sin(3.14159*u)*(1.+uSpark);
  gl_PointSize=max(1.4,uRes.y/480.*(1.+h));
}`

const FX_FS = `#version 300 es
precision highp float;
in vec3 ink;
out vec4 color;
void main(){color=vec4(ink,1.);}`

interface Block { name: string; offset: number; length: number; q: number }
let head: { bytes: Uint8Array; blocks: Record<string, Block> } | undefined
let loading: Promise<void> | undefined

function load() {
  return loading ??= fetch(import.meta.env.BASE_URL + 'vs3/visage/head.bin').then(async r => {
    if (!r.ok) throw new Error('FaceKit HTTP ' + r.status)
    const raw = await r.arrayBuffer()
    const view = new DataView(raw)
    if (view.getUint32(0, true) !== 0x48475356) throw new Error('Invalid FaceKit file')
    const n = view.getUint32(4, true)
    const header: { blocks: Block[] } = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 8, n)))
    const blocks = Object.fromEntries(header.blocks.map(b => [b.name, b]))
    const bytes = new Uint8Array(raw, 8 + n)
    if (blocks.idx.offset + 2*blocks.idx.length > bytes.length) throw new Error('Truncated FaceKit index')
    head = { bytes, blocks }
  }).catch((e: unknown) => {
    console.error('Alter Ego could not load the head', e)
    loading = undefined
  })
}

const STATE = [...PASS_LIST, 'BLEND', 'VERTEX_ARRAY_BINDING', 'DEPTH_TEST', 'CULL_FACE', 'RENDERBUFFER_BINDING']

export const alterEgo: NativeDef = {
  id: 'native/alter-ego', name: 'Alter Ego', kind: 'generator', credit: 'VeeJay Wizard · ICT FaceKit (MIT)',
  tags: ['camera','face','portrait','particles','3d'],
  inputs: [
    { name: 'rate', label: 'turn speed', type: 'float', min: .5, max: 2, default: 1 },
    { name: 'hold', label: 'hold (beats)', type: 'float', min: 8, max: 16, default: 12 },
    { name: 'reveal', label: 'reveal', type: 'float', bindable: false, min: 0, max: 1, default: 0 },
    { name: 'follow', label: 'face response', type: 'float', min: 0, max: 1, default: 1 },
    { name: 'expression', label: 'facial expression', type: 'float', min: 0, max: 2, default: 1, bindable: false },
    ...Object.keys(alterEgoBind).map(name => ({ name, type: 'float' as const, min: 0, max: 1, default: 0 })),
  ],
  bind: alterEgoBind, flash: ['snare'],
  warm() {
    program(PORTRAIT_VS,portraitFS)
    return load()
  },
  create(gl, size) {
    void load()
    const face = program(PORTRAIT_VS,portraitFS), trails = program(TRAIL_VS,FX_FS), dust = program(DUST_VS,FX_FS)
    const composite = fullscreenProgram(COMPOSITE_FS), linear = fullscreenProgram(LINEAR_FS)
    const light = renderTarget(true), bloom = createBloom(gl)
    const depth = gl.createRenderbuffer()
    const motion = echoMotion(), turn = alterTurn()
    const release = users.usePoints(size ? 0 : users.FACE)
    const vao = gl.createVertexArray(), buffer = gl.createBuffer(), triangles = gl.createBuffer()
    let quant: number[] | undefined
    let spark=0, width=0, height=0
    return {
      hidden: () => !head,
      draw(f,v) {
        if (!head) return
        const picture = !size && cam.live && cam.video && cam.w>0 && cam.h>0
        const lock = picture && !!(users.need() & users.FACE) && !camPts.error && trackedFace(pts.face, performance.now()/1000)
        const follow = lock ? pts.face.on * +v.follow : 0
        const pose = follow ? facePose(pts.face.pts, cam.w/cam.h, cam.xf[0]<0, 0).pose : undefined
        const muscles = lock ? faceMuscles(pts,pts.face.on,+v.expression,+v.bass) : [0,0,0,0]
        const source = lock ? (video.srcObject as MediaStream | null)?.id ?? video.src : null
        const time = f.layerTime ?? f.time
        const { live,echo } = motion(time,f.sync.bpm,0,source,pose,follow,f.fxRate,f.time,muscles)
        const reveal = turn(time,f.sync.bpm,+v.drop,+v.rate,+v.hold,+v.reveal)
        spark = heatStep(spark,+v.snare,f.maskDt ?? f.dt)
        const keep = glState(gl,STATE), out = gl.getParameter(gl.FRAMEBUFFER_BINDING)
        const w=f.width, h=f.height
        const uniforms = {
          uRes:[w,h], uTime:f.time, uPose:[...live,...echo],
          uBass:v.bass, uHats:v.hats, uSpark:spark, uTurn:reveal,
        }
        light.fit(w,h)
        bindFramebufferInfo(gl,light)
        if (width!==w || height!==h) {
          gl.bindRenderbuffer(gl.RENDERBUFFER,depth)
          gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h)
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)
          width=w
          height=h
        }
        gl.clearColor(0,0,0,1)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        gl.bindVertexArray(vao)
        if (!quant) {
          const { bytes, blocks } = head
          const { idx, pos, dFem, dStrong, dBlink } = blocks
          gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
          gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.STATIC_DRAW)
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,triangles)
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(bytes.buffer,bytes.byteOffset+idx.offset,idx.length),gl.STATIC_DRAW)
          const attrs = [pos,blocks.nrm,blocks.ao,dFem,blocks.nFem,dStrong,blocks.nStrong,dBlink]
          for (const [i,b] of attrs.entries()) {
            const type = b.q ? gl.SHORT : b === blocks.ao ? gl.UNSIGNED_BYTE : gl.BYTE
            gl.enableVertexAttribArray(i)
            gl.vertexAttribPointer(i,b === blocks.ao ? 1 : 3,type,!b.q,0,b.offset)
          }
          gl.bindBuffer(gl.ARRAY_BUFFER,null)
          quant = [pos.q,dFem.q,dStrong.q,dBlink.q]
        }
        gl.disable(gl.CULL_FACE)
        gl.enable(gl.DEPTH_TEST)
        gl.disable(gl.BLEND)
        gl.useProgram(face.program)
        setUniforms(face,{ ...uniforms, uQuant:quant, uPart:0 })
        gl.drawElementsInstanced(gl.TRIANGLES,head.blocks.idx.length,gl.UNSIGNED_SHORT,0,4)
        if (reveal>.52) {
          setUniforms(face,{ uPart:1 })
          gl.drawArraysInstanced(gl.TRIANGLES,0,24*16*6,2)
        }
        setUniforms(face,{ uPart:2 })
        gl.drawArraysInstanced(gl.TRIANGLES,0,68*5*6,4)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE,gl.ONE)
        gl.useProgram(trails.program)
        setUniforms(trails,uniforms)
        gl.drawArraysInstanced(gl.LINE_STRIP,0,60,size ? 152 : 1056)
        gl.useProgram(dust.program)
        setUniforms(dust,uniforms)
        gl.drawArrays(gl.POINTS,0,size ? 48 : 380)
        gl.bindVertexArray(null)
        gl.disable(gl.DEPTH_TEST)
        gl.disable(gl.BLEND)
        const src = f.hdr || size ? light.attachments[0] : bloom.apply(light.attachments[0],w,h,.67)
        gl.bindFramebuffer(gl.FRAMEBUFFER,out)
        gl.viewport(0,0,w,h)
        ;(f.hdr ? linear : composite)({ uSrc:src, uRes:[w,h] })
        restore(gl,keep)
      },
      dispose(){
        release()
        gl.deleteVertexArray(vao)
        gl.deleteBuffer(buffer)
        gl.deleteBuffer(triangles)
        gl.deleteRenderbuffer(depth)
        gl.deleteTexture(light.attachments[0])
        gl.deleteFramebuffer(light.framebuffer)
        bloom.dispose()
      },
    }
  },
}
