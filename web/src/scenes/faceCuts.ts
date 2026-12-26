// Face Cuts · VeeJay Wizard. Top-down stage rectangles, each with a different lens
// on the same live frame. No image history, including across a camera switch.
import { cam, camPts, clipStatus, pts } from '../camera/camera'
import * as users from '../camera/users'
import { fullscreenProgram } from '../gl/engine'
import type { NativeDef } from '../gl/scene'
import { faceCutsBind, faceCutsMotion } from './faceCutsMotion'
import { smooth } from './flight'

// In screen order. Rank keeps both eyes and mouth even with only three windows.
// rank, x, y, width, height, feature, offset from feature (eye spans), magnification, print density
const cuts = [
  [ 4, .055, .592, .046, .184, 0, -.22,  .85, .54, .62],
  [ 6, .163, .397, .071,  .75, 0, -.23, -.08, .48, .81],
  [ 1, .292, .500, .095, 1.00, 0,  .00,  .09, .59, 1],
  [11, .371, .272, .028, .355, 0,  .19,  .10, .52, .67],
  [ 3, .430, .735, .074, .286, 3,  .01,  .03, .75, .90],
  [ 7, .440, .341, .056, .183, 0,  .00,  .00, .72, .76],
  [ 8, .580, .577, .083,  .75, 2,  .04, -.07, .60, .96],
  [10, .688, .696, .046, .175, 3,  .36,  .08, .67, .68],
  [ 2, .733, .296, .092, .408, 1,  .00,  .05, .56, 1],
  [ 9, .845, .500, .077, 1.00, 3,  .32,  .82, .26, .80], // pull back below the mouth to include the shoulders
  [12, .900, .776, .024, .260, 3, -.24,  .19, .62, .75],
  [ 5, .943, .395, .057, .213, 1,  .29, -.26, .55, .82],
]

const FS = `#version 300 es
precision highp float;
uniform sampler2D uCam, uRef;
uniform vec2 uRes;
uniform vec4 uBox[${cuts.length}], uCrop[${cuts.length}];
uniform vec3 uHero;
uniform float uAspect, uJoin;
uniform int uCount;
out vec4 outColor;
float gray(vec2 c) {
  return dot(texture(uCam, c).rgb, vec3(.255, .645, .1));
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uRes;
  vec2 scale = vec2(uAspect, 1.);
  outColor = vec4(0., 0., 0., 1.);
  for (int i = 0; i < uCount; i++) {
    vec4 box = uBox[i];
    vec2 q = p - box.xy;
    if (any(greaterThan(abs(q), box.zw * .5))) continue;
    vec4 crop = uCrop[i];
    vec2 hero = uHero.xy + (p - .5) * scale * uHero.z;
    vec2 c = mix(crop.xy + q * scale * crop.z, hero, uJoin);
    // A silver print with a little local contrast on eyes, hair and skin.
    vec2 d = 2.25 / vec2(textureSize(uCam, 0));
    float g = gray(c);
    float low = .25 * (gray(c+d) + gray(c-d) + gray(c+vec2(d.x,-d.y)) + gray(c+vec2(-d.x,d.y)));
    float ink = smoothstep(.03, .87, g + .96 * (g - low));
    ink = mix(ink, sqrt(ink), .55); // open the shadows while keeping the black point
    vec2 ref = texelFetch(uRef, ivec2(0), 0).rg;
    float dim = min(1., ref.r / max(ref.g, 1e-4)); // native/camera at limit 1
    outColor.rgb = vec3(ink * dim * mix(crop.w, 1., uJoin));
    break;
  }
}`

const fit = (p: number, radius: number) => Math.max(radius, Math.min(1 - radius, p))
const mix = (a: number, b: number, t: number) => a + t * (b - a)

export const faceCuts: NativeDef = {
  id: 'native/face-cuts', name: 'Face Cuts', kind: 'generator', credit: 'VeeJay Wizard',
  inputs: [
    { name: 'strips', type: 'long', values: cuts.map((_, i) => i + 1).slice(2), default: 10, bindable: false },
    { name: 'height', type: 'float', min: .45, max: 1.4, default: 1 },
    { name: 'width', type: 'float', min: .35, max: 1.3, default: 1 },
    { name: 'zoom', label: 'crop zoom', type: 'float', min: .6, max: 1.8, default: 1 },
    { name: 'eyeX', label: 'eye center X', type: 'float', group: 'manual framing', min: 0, max: 1, default: .5 },
    { name: 'eyeY', label: 'eye line Y', type: 'float', group: 'manual framing', min: 0, max: 1, default: .445 },
    { name: 'span', label: 'eye spacing', type: 'float', group: 'manual framing', min: .06, max: .45, default: .2 },
    ...Object.keys(faceCutsBind).map(name => ({ name, type: 'float' as const, group: 'rhythm', min: 0, max: 1, default: 0 })),
  ],
  flash: ['cut', 'reply'], bind: faceCutsBind,
  create(_gl, size) {
    const out = fullscreenProgram(FS)
    const release = users.usePoints(size ? 0 : users.FACE)
    const motion = faceCutsMotion()
    const box = new Float32Array(4 * cuts.length), crop = new Float32Array(box.length)
    return {
      hidden: () => !cam.live || !cam.video || !cam.w || !cam.h,
      dispose: release,
      draw(f, v) {
        const lock = !size && (users.need() & users.FACE) && !camPts.error ? pts.face : undefined
        const follow = lock && lock.last > -Infinity ? lock.on : 0
        const { groups, time, join, overlap, light } = motion(f.dt, f.sync.bpm, +v.cut, +v.reply, +v.build, +v.drop, +v.bass, lock, clipStatus().generation, f.manualDrop)
        const count = Math.min(cuts.length, Math.max(3, Math.round(+v.strips)))
        const mirror = cam.xf[0] < 0, dx = (mirror ? -1 : 1) * cam.h / cam.w
        const aspect = dx * f.width / f.height
        // Landmarks use raw camera UV. Convert horizontal distances from image
        // heights and swap the irises for a mirrored device (a clip is unmirrored).
        const x = mirror ? 1 - +v.eyeX : +v.eyeX, y = +v.eyeY
        const point = (index: number, u: number, w: number) => {
          const px = x + u * dx * +v.span, py = y + w * +v.span
          if (!lock || !follow) return [px, py]
          return [mix(px, lock.pts[index * 3], follow), mix(py, lock.pts[index * 3 + 1], follow)]
        }
        const left = point(mirror ? 473 : 468, -.5, 0), right = point(mirror ? 468 : 473, .5, 0)
        const features = [left, right, point(1, 0, .45), point(13, 0, .84)]
        const span = Math.max(.055, Math.hypot((right[0] - left[0]) / dx, right[1] - left[1]))
        // Frame the head and shoulders. Limit automatic enlargement before applying the operator's zoom.
        const zoom = Math.max(.6, +v.zoom)
        // Only the two iris inserts use the extra source detail (3× at 720p, 4× at 1080p).
        const eyeLimit = Math.min(4, Math.max(2, 1 + cam.h / 360))
        const portrait = Math.min(1.55, .23 / span)
        const scale = Math.min(1, 1 / Math.abs(aspect), 1 / (portrait * zoom))
        const hero = [fit((left[0] + right[0]) / 2, Math.abs(aspect) * scale / 2),
          fit((left[1] + right[1]) / 2 + .135 * scale, scale / 2), scale]

        let i = 0
        for (const [rank, cx, cy, width, height, feature, u, w, lens, density] of cuts) {
          if (rank > count) continue
          const group = groups[(rank - 1) % groups.length]
          const shutter = smooth((time - group.at) / .16)
          const shift = [0, .082, -.063, .036][group.take] * (rank % 3 ? 1 : -1)
          // Tall prints keep their full aperture even at the bottom of a shutter dip.
          const tall = height >= .75
          const h = Math.min(1, height * +v.height * (tall ? 1 : 1 - shift * 1.5))
          const slide = rank === 6 ? .071 : rank === 2 && count >= 9 ? .052 : 0
          const b = Math.min(width * +v.width, .72 * h * f.height / f.width)
          const cyNow = fit(cy + shift, h / 2)
          const [ax, ay] = features[feature]
          const j = 4 * i
          box[j] = mix(cx + slide * overlap, (i + .5) / count, join)
          box[j + 1] = mix(cyNow, .5, join)
          box[j + 2] = mix(b, 1 / count + 1 / f.width, join)
          box[j + 3] = mix(tall ? h : h * (.8 + .2 * shutter), 1, join)
          // Fit the entire moving aperture before sampling, including during the join.
          const bw = box[j + 2] * Math.abs(aspect), bh = box[j + 3]
          const eye = rank === 2 || rank === 7
          const detail = Math.min(eye ? eyeLimit : 2, (eye ? .88 : .44) * lens * (1 + shift * 2) / span)
          const z = Math.min(1 / bw, 1 / bh, 1 / (detail * zoom))
          const pan = eye ? 0 : shift * (1 - .6 * follow) // keep each iris centered even on a cut
          crop[j] = fit(ax + (u + pan) * dx * span, bw * z / 2)
          crop[j + 1] = fit(ay + (w - pan) * span, bh * z / 2)
          crop[j + 2] = z
          crop[j + 3] = density * (.43 + .57 * shutter) * light
          i++
        }
        out({ uCam: cam.tex, uRef: cam.ref, uRes: [f.width, f.height], uAspect: aspect,
          uBox: box, uCrop: crop, uHero: hero, uCount: count, uJoin: join })
      },
    }
  },
}
