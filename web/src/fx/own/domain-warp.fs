// VeeJay Wizard, 2026
/*{
    "CREDIT": "VeeJay Wizard",
    "DESCRIPTION": "Fluid: noise warped by noise warped by noise (domain warping, after Inigo Quilez, https://iquilezles.org/articles/warp/), a pool of black metal and pearlescent ink. Warp folds it deeper.",
    "ISFVSN": "2",
    "CATEGORIES": ["Liquid"],
    "INPUTS": [
        { "NAME": "warp", "LABEL": "Warp", "TYPE": "float", "DEFAULT": 1.5, "MIN": 0, "MAX": 5 },
        { "NAME": "speed", "LABEL": "Speed", "TYPE": "float", "DEFAULT": 1, "MIN": 0, "MAX": 3 },
        { "NAME": "scale", "LABEL": "Scale", "TYPE": "float", "DEFAULT": 1, "MIN": 0.3, "MAX": 4 },
        { "NAME": "hue", "LABEL": "Hue", "TYPE": "float", "DEFAULT": 0.3, "MIN": 0, "MAX": 1 }
    ],
    "VJW_BIND": {
        "warp": { "source": "bass", "amount": 1, "attack": 0.05, "release": 0.4, "min": 1, "max": 2.2 }
    }
}*/

//
// Description : Array and textureless GLSL 2D simplex noise function.
//      Author : Ian McEwan, Ashima Arts.
//  Maintainer : stegu
//     Lastmod : 20110822 (ijm)
//     License : Copyright (C) 2011 Ashima Arts. All rights reserved.
//               Distributed under the MIT License. See LICENSE file.
//               https://github.com/ashima/webgl-noise
//               https://github.com/stegu/webgl-noise
//

vec3 mod289(vec3 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec2 mod289(vec2 x) {
  return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec3 permute(vec3 x) {
  return mod289(((x*34.0)+10.0)*x);
}

float snoise(vec2 v)
  {
  const vec4 C = vec4(0.211324865405187,  // (3.0-sqrt(3.0))/6.0
                      0.366025403784439,  // 0.5*(sqrt(3.0)-1.0)
                     -0.577350269189626,  // -1.0 + 2.0 * C.x
                      0.024390243902439); // 1.0 / 41.0
  vec2 i  = floor(v + dot(v, C.yy) );
  vec2 x0 = v -   i + dot(i, C.xx);
  vec2 i1;
  i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i); // Avoid truncation effects in permutation
  vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 ))
		+ i.x + vec3(0.0, i1.x, 1.0 ));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
  m = m*m ;
  m = m*m ;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
  vec3 g;
  g.x  = a0.x  * x0.x  + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}
// (end of webgl-noise)

// A pair of counter-rotating eddies folds the entire surface around two moving centres.
vec2 eddy(vec2 p, vec2 centre, float twist, float falloff, inout mat2 basis) {
    vec2 d = p - centre;
    float a = twist * exp(-falloff * dot(d, d));
    float c = cos(a), s = sin(a);
    mat2 turn = mat2(c, s, -s, c);
    vec2 v = turn * d;
    // The angle changes with radius. Carry the resulting shear through both eddies.
    vec2 shear = -2.0 * falloff * a * vec2(-v.y, v.x);
    basis = (turn + mat2(shear * d.x, shear * d.y)) * basis;
    return centre + v;
}

// Broaden subpixel reflections at half resolution and preserve their energy.
float strip(float d, float width, float pixel) {
    float w = sqrt(width * width + pixel * pixel);
    return width * w / (w * w + d * d);
}

void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * RENDERSIZE) / RENDERSIZE.y;
    mat2 basis = mat2(0.94, -0.34, 0.34, 0.94);
    vec2 p = basis * uv * scale;
    float t = TIME * speed * 0.065;
    vec2 drift = vec2(sin(t * 1.7), cos(t * 2.1));
    vec2 q = vec2(snoise(0.8 * p + vec2(0.0, t)), snoise(0.8 * p + vec2(5.2 - t, 1.3)));
    vec2 u = p + 0.12 * warp * q;
    vec2 r = vec2(snoise(u + vec2(1.7, 9.2) + 0.7 * t), snoise(u + vec2(8.3, 2.8) - 0.6 * t));
    p += 0.064 * warp * r;
    p = eddy(p, vec2(-0.46, -0.08) - 0.09 * drift.yx, -1.45 - 0.49 * warp, 10.0, basis);
    p = eddy(p, vec2(0.17, 0.02) + 0.11 * drift, 2.45 + 0.61 * warp, 5.7, basis);
    float d = p.y + 0.081 * snoise(1.2 * p + 0.19 * r) + 0.014 * snoise(3.5 * p - 0.3 * t);

    // Light follows the broad fold. Allow extra pixel width for the finer noise.
    vec2 slope = vec2(0.0, 1.0) * basis;
    float pixel = (0.22 + 0.55 * length(slope)) * scale / RENDERSIZE.y;
    vec2 facing = normalize(vec3(slope, 0.32)).xy;
    float key = 0.5 + 0.5 * dot(facing, vec2(-0.6, 0.8));
    float ridge = d - 0.04 * r.x;
    float glint = strip(ridge, 0.006, pixel) + 0.56 * strip(ridge + 0.019, 0.002, pixel);
    float silver = strip(ridge - 0.024, 0.065, pixel) * smoothstep(-0.01, 0.045, ridge);
    float rim = strip(d + 0.185 + 0.08 * q.y, 0.012, pixel);
    float fill = strip(d - 0.27 - 0.11 * r.y, 0.052, pixel);

    // The coloured film lies under the neutral specular reflection.
    vec3 oil = 0.5 + 0.5 * cos(6.28318 * (hue + vec3(0.0, 0.333, 0.667))
                               + 3.1 * q.x + 1.6 * r.y + 31.0 * ridge);
    vec3 col = vec3(0.008, 0.012, 0.021);
    col += (vec3(0.035, 0.054, 0.078) + 0.29 * oil) *
           (strip(ridge + 0.04, 0.052, pixel) + 0.72 * fill + 0.9 * rim);
    col += vec3(0.72, 0.85, 1.0) * (silver * (0.18 + 0.58 * key) + 0.15 * fill);
    col += vec3(1.0, 0.95, 0.86) * (glint * (0.4 + 0.71 * key) + rim * (0.68 - 0.56 * key));
    col *= 1.0 - 0.47 * smoothstep(0.24, 1.0, length(uv));
    gl_FragColor = vec4(col, 1.0);
}
