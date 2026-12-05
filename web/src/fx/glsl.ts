// VeeJay Wizard, 2026
// GLSL ES 3.00 wrappers (design_effects.md E5, E7), pure: a Shadertoy `mainImage` paste or a gl-transitions
// `transition(uv)` source becomes a full program over the engine's triangle. The prefixes follow the documented hosts:
// https://www.shadertoy.com/howto and https://github.com/gl-transitions/gl-transitions ("GLSL ES 3.00 contract").
// A toy's `// @points` / `// @lines` pass gets a vertex stage (design_gpu_engine_2026-12-04 §2.3, plan step 3.1).
import { FOCAL, NEAR } from '../gl/view'
import type { Input } from './types'

/** `gl/engine.ts` VS, duplicated so this module stays pure (glsl.test.ts pins the two together). */
export const VS = `#version 300 es
in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`
const HEAD = `#version 300 es
precision highp float;
precision highp int;
`
// Today's toy uniforms: every pass kind gets them, a geometry pass's vertex stage too (iChannel0 = audio by default).
const UNIFORMS = `uniform vec3 iResolution;
uniform float iTime;
uniform float iTimeDelta;
uniform int iFrame;
uniform float iFrameRate;
uniform vec4 iMouse;
uniform vec4 iDate;
uniform float iSampleRate;
uniform float iChannelTime[4];
uniform vec3 iChannelResolution[4];
uniform sampler2D iChannel0;
uniform sampler2D iChannel1;
uniform sampler2D iChannel2;
uniform sampler2D iChannel3;
`
const TOY = `${HEAD}${UNIFORMS}out vec4 _o;
`
// A geometry pass: the code's entry point in the vertex stage; the wrapper owns the projection. `_vp`: gl/view.ts
// orbitVP(yaw, pitch, aspect), set by the engine. Size and width: px at a 1000 px tall target on the z = 0 plane
// (particles.ts uSize), × near = FOCAL / w, ≤ 3× (creatures.ts: 1 on that plane). Light × near ÷ the size factor near²
// for a sprite (its area), ÷ near for a line (its width): the perspective adds light × near at most, a size change
// none (particles.ts). Under 1 px it stays 1 px and dims. The colour is added (blend ONE, ONE), scaled by its alpha.
// Wrapper names start with `_`, as TOY's `_o`, so a code's own names and #defines leave them alone.
const GEO = `${HEAD}${UNIFORMS}uniform mat4 _vp;
float _near(float w) { return ${FOCAL.toFixed(9)} / max(w, ${(FOCAL / 3).toFixed(9)}); }
out vec3 _c;
`
const POINT_FS = `${HEAD}in vec3 _c;
in float _s;
out vec4 _o;
void main() { _o = vec4(_c * clamp(0.5 * _s + 0.5 - length(gl_PointCoord - 0.5) * (_s + 1.0), 0.0, 1.0), 1.0); } // round, a 1 px smooth edge
`
const LINE_FS = `${HEAD}in vec3 _c;
in float _d, _h;
out vec4 _o;
void main() { _o = vec4(_c * clamp(_h + 0.5 - abs(_d), 0.0, 1.0), 1.0); } // a 1 px smooth edge
`
// `_ps`: this GPU's largest gl_PointSize (gl/caps.ts pointSize, set by the engine). A sprite above it is cut to it and
// keeps its light (brighter per px), as one under 1 px stays 1 px and dims.
const pointMain = (count: number) => `uniform float _ps;
void main() {
  vec3 _p; float _w; vec4 _k;
  mainPoint(gl_VertexID, ${count}, _p, _w, _k);
  gl_Position = _vp * vec4(_p, 1.0);
  float _n = _near(gl_Position.w), _x = max(_w, 0.0) * iResolution.y / 1000.0 * _n; // its px
  _s = min(max(_x, 1.0), _ps - 1.0);
  _c = _k.rgb * _k.a * _x * _x / (_n * _s * _s);
  gl_PointSize = _s + 1.0; // + 1 px: the smooth edge's
}
`
// A corner of segment k's quad (a strip of 4 by gl_VertexID): end _e (vertex 2k + _e), side gl_VertexID >> 1. Each corner
// reads both ends; an end behind the eye is cut at the near plane (it would flip through the screen). Its across
// offset _d runs ±(half width + .5 px) in px: gl_Position.w = 1, so it interpolates linearly on screen.
// ponytail: butt ends, smoothed across only; a thick polyline shows a notch at a sharp joint: extend each end by its
// half width (or add round caps) when one does.
const lineMain = (count: number) => `void main() {
  int _e = gl_VertexID & 1;
  vec3 _p, _q; float _w, _u; vec4 _k, _l;
  mainLine(2 * gl_InstanceID + _e, ${count}, _p, _w, _k);
  mainLine(2 * gl_InstanceID + 1 - _e, ${count}, _q, _u, _l);
  vec4 _a = _vp * vec4(_p, 1.0), _b = _vp * vec4(_q, 1.0);
  float _z = ${NEAR.toFixed(6)};
  if (max(_a.w, _b.w) < _z) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  if (_a.w < _z) _a = mix(_a, _b, (_z - _a.w) / (_b.w - _a.w));
  if (_b.w < _z) _b = mix(_b, _a, (_z - _b.w) / (_a.w - _b.w));
  vec2 _r = 0.5 * iResolution.xy, _t = _b.xy / _b.w * _r - _a.xy / _a.w * _r; // px, this end to the other
  vec2 _m = (length(_t) > 1e-4 ? normalize(vec2(-_t.y, _t.x)) : vec2(0.0, 1.0)) * float(1 - 2 * _e); // one normal for both ends
  float _x = max(_w, 0.0) * iResolution.y / 1000.0 * _near(_a.w); // its px
  _h = 0.5 * max(_x, 1.0);
  _d = float(2 * (gl_VertexID >> 1) - 1) * (_h + 0.5);
  _c = _k.rgb * _k.a * _x / max(_x, 1.0);
  gl_Position = vec4(_a.xy / _a.w + _m * _d / _r, 0.0, 1.0);
}
`
const TRANSITION = `${HEAD}uniform sampler2D from, to;
uniform float progress, ratio;
uniform vec2 uRes;
out vec4 outColor;
vec4 getFromColor(vec2 uv) { return texture(from, uv); }
vec4 getToColor(vec2 uv) { return texture(to, uv); }
`
// `uniform <type> <name>; // = <default>` on one line; the default is a `vecN(…)` call or a single token.
const PARAM = /^\s*uniform\s+(float|int|bool|vec[234])\s+(\w+)\s*;[ \t]*\/\/[ \t]*=[ \t]*(?:(vec[234])\(([^)\n]*)\)|([^\s;]+))/gm

/**
 * Inputs from comment defaults (the gl-transitions convention): float/int → float/long in [min(0, 2·d), 2·|d| or 1],
 * bool, vec2 → point2D and vec3/vec4 → color from `vecN(a)` or `vecN(a, …)` of plain numbers. Anything else is skipped.
 */
export function commentParams(src: string): Input[] {
  const inputs: Input[] = []
  for (const [, type, name, ctor, args, lit] of src.matchAll(PARAM)) {
    if (type === 'bool') {
      if (lit === 'true' || lit === 'false') inputs.push({ name, type: 'bool', default: lit === 'true' })
    } else if (type === 'float' || type === 'int') {
      const d = Number(lit) // NaN for a non-number or a vecN(…) default
      if (Number.isFinite(d)) inputs.push({ name, type: type === 'int' ? 'long' : 'float', default: d, min: Math.min(0, 2 * d), max: 2 * Math.abs(d) || 1 })
    } else if (ctor === type) {
      const n = Number(type[3])
      const a = args.split(',').map(Number)
      const d = a.length === 1 ? Array<number>(n).fill(a[0]) : a
      if (d.length === n && d.every(Number.isFinite)) inputs.push({ name, type: n === 2 ? 'point2D' : 'color', default: d })
    }
  }
  return inputs
}

/** A Shadertoy `mainImage` paste → an ES 3.00 program. Compile-log line n is paste line n − prefixLines. Alpha 1, as
 *  Shadertoy shows it; `alpha` (a `// @image alpha` image, design C6 b; a buffer, GPU engine 4.4): the alpha the code
 *  wrote, straight. */
export function wrapToy(code: string, alpha?: boolean) {
  const fs = `${TOY}${code}\nvoid main() { mainImage(_o, gl_FragCoord.xy);${alpha ? '' : ' _o.a = 1.0;'} }\n`
  return { vs: VS, fs, inputs: commentParams(code), prefixLines: TOY.split('\n').length - 1 }
}

/** A `// @points` / `// @lines` pass's code → its program, drawn as `count` vertices (design §2.3, GEO above). The code
 *  writes `void mainPoint(in int id, in int count, out vec3 pos, out float size, out vec4 color)`, a point per
 *  gl_VertexID, or `mainLine(…, out float width, …)`: vertices 2k and 2k + 1 end segment k, a quad per gl_InstanceID. */
export function wrapGeo({ mode, count }: { mode: 'points' | 'lines'; count: number }, code: string) {
  return mode === 'points'
    ? { vs: `${GEO}out float _s;\n${code}\n${pointMain(count)}`, fs: POINT_FS }
    : { vs: `${GEO}out float _d, _h;\n${code}\n${lineMain(count)}`, fs: LINE_FS }
}

/** A toy's compile log, its line numbers already in the code (live.ts toyLog), as the shader editor lists it: one entry
 *  per ERROR line; line 0 when it names no line of the code's `lines` (main(), a missing mainImage). `pass`: a
 *  multipass toy's log names its pass where GL writes the source string number (`ERROR: B:12: …`); a number names
 *  none. A log without an ERROR line (a link failure, a length error) is one entry, line 0. */
export function toyErrors(log: string, lines: number): { pass?: string; line: number; msg: string }[] {
  const errs = [...log.matchAll(/^\s*ERROR:\s*(\w+):(-?\d+):\s*(.*)$/gm)].map(([, at, n, msg]) => ({ ...(/\D/.test(at) && { pass: at }), line: +n >= 1 && +n <= lines ? +n : 0, msg }))
  return errs.length ? errs : [{ line: 0, msg: log.trim() }]
}

/** A gl-transitions ES 3.00 source (params + `vec4 transition(vec2 uv)`) → a program over `from`/`to` at `progress`. */
export function wrapTransition(glsl: string) {
  const fs = `${TRANSITION}${glsl.replace(/^[ \t]*#version[^\n]*/m, '')}\nvoid main() { outColor = transition(gl_FragCoord.xy / uRes); }\n`
  return { vs: VS, fs, inputs: commentParams(glsl) }
}
