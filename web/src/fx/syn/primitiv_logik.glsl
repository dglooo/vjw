// Source: donor/visual_system_2/scenes/release/primitiv_logik.synScene (main.glsl + scene.json) · unknown
// Author: Meebs
// License: unknown (the donor's CREDIT names Meebs only; shipped inside a commercial app; personal use, ⚠️ check before release)
// VeeJay Wizard, 2026: ported for fx/syn.ts. script.js (not run) makes
// beatTime a tap-tempo clock (TOGGLE_ON_BEAT tapped on the beat; 1 per second until tapped): here it is our beat
// grid, and the TOGGLE_ON_BEAT control is dropped. No media
// input yet: the dispersion reads the shape pass (the donor's no-media branch). PASSES: FLOAT added (the donor's
// default target is HDR).
// 2026-12-21: four-beat poses, staggered bevelled outlines and centred spectral sampling.
/*{
  "TITLE": "PRIMITIV_logik",
  "CREDIT": "Meebs",
  "TAGS": ["2d", "geometric", "retro", "donor"],
  "WIDTH": 1920,
  "HEIGHT": 1080,
  "PASSES": [{"TARGET": "mainRender", "FLOAT": true}],
  "CONTROLS": [
    {"NAME": "bass_rotate", "TYPE": "toggle", "DEFAULT": 1.0, "MIN": 0, "MAX": 1.0},
    {"NAME": "extra_noise", "TYPE": "toggle", "DEFAULT": 1.0, "MIN": 0, "MAX": 1},
    {"NAME": "dispersion_amount", "TYPE": "slider smooth", "DEFAULT": 0.2, "MIN": -0.4, "MAX": 0.4},
    {"NAME": "dispersion_contrast", "TYPE": "slider smooth", "DEFAULT": 0.5, "MIN": 0, "MAX": 1},
    {"NAME": "extra_brightness", "TYPE": "slider smooth", "DEFAULT": 0.0, "MIN": 0, "MAX": 2},
    {"NAME": "bass_twitcher", "TYPE": "knob smooth", "DEFAULT": 0.0, "MIN": 0, "MAX": 1},
    {"NAME": "stroke_thickness", "TYPE": "slider smooth", "DEFAULT": 0.4, "MIN": 0, "MAX": 1.0},
    {"NAME": "radius", "TYPE": "slider smooth", "DEFAULT": 1.4, "MIN": 0, "MAX": 2},
    {"NAME": "fuzz_shape", "TYPE": "slider smooth", "DEFAULT": 0.3, "MIN": 0, "MAX": 1},
    {"NAME": "fuzz_high_hits", "TYPE": "slider smooth", "DEFAULT": 0.3, "MIN": 0, "MAX": 1},
    {"NAME": "media_on", "TYPE": "toggle", "DEFAULT": 1.0, "MIN": 0, "MAX": 1},
    {"NAME": "mask_shape", "TYPE": "slider", "DEFAULT": 0.5, "MIN": 0, "MAX": 1},
    {"NAME": "shape_affect_media", "TYPE": "toggle", "DEFAULT": 1.0, "MIN": 0, "MAX": 1},
    {"NAME": "media_affect_dispersion", "TYPE": "toggle", "DEFAULT": 1.0, "MIN": 0, "MAX": 1}
  ]
}*/
float circleDist(vec2 p, float radius)
{
    return length(p) - radius;
}

float triangleDist(vec2 p, float radius)
{
    return max( abs(p).x * 0.866025 + 
                p.y * 0.5, -p.y) 
                -radius * 0.5;
}

float boxDist(vec2 p, vec2 size, float radius)
{
    size -= vec2(radius);
    vec2 d = abs(p) - size;
    return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - radius;
}

float sdHexagon( in vec2 p, in float r )
{
    const vec3 k = vec3(-0.866025404,0.5,0.577350269);
    p = abs(p);
    p -= 2.0*min(dot(k.xy,p),0.0)*k.xy;
    p -= vec2(clamp(p.x, -k.z*r, k.z*r), r);
    return length(p)*sign(p.y);
}

float mix5(float col1, float col2, float col3, float col4, float col5, float mixVal){
    mixVal *= 4.0;
    float mix1 = clamp(mixVal,0.0,1.0);
    float mix2 = clamp(mixVal-1.0, 0.0, 1.0);
    float mix3 = clamp(mixVal-2.0, 0.0, 1.0);
    float mix4 = clamp(mixVal-3.0, 0.0, 1.0);

    float firstTwo = mix(mix(col1, col2, mix1), mix(col2, col3, mix2), step(1.0, mixVal));
    float lastTwo = mix(mix(col3, col4, mix3), mix(col4, col5, mix4), step(3.0, mixVal));

    return mix(firstTwo, lastTwo, step(2.0, mixVal));
}

float outline(vec2 p, float r, float pose) {
    float t = mod(pose, 4.0);
    float circle = circleDist(p, r);
    return mix5(circle, triangleDist(p + vec2(0.0, 0.29*r), 1.16*r),
                sdHexagon(p, 0.94*r), boxDist(p, vec2(0.91*r), 0.08*r), circle,
                (floor(t) + smoothstep(0.65, 1.0, fract(t))) * 0.25);
}

// A long strip light reflected across the face, flanked by two opposing bevels.
float chrome(vec2 p, vec2 normal, vec2 light, float u, float aa) {
    float facing = dot(normal, light);
    float t = dot(p, light)*0.56 + 0.38*facing + 0.55*u;
    float face = 0.12 + 0.1*sin(6.0*t)
               + 0.86*(1.0-smoothstep(0.04, 0.40, abs(t-0.2)))
               + 0.54*(1.0-smoothstep(0.0, 0.10, abs(t+0.67)));
    float side = 0.5+0.5*sign(u)*facing;
    float bevel = 0.06 + 0.68*side*side;
    float a = abs(u);
    float metal = mix(face, bevel, smoothstep(0.48, 0.57, a));
    return metal + 0.73*(1.0-smoothstep(0.01, 0.08+aa, abs(a-0.90)));
}

vec3 renderAllShapes(){
    float grain = _rand(_xy)-0.5;
    float fuzz = grain*(0.034*pow(fuzz_shape, 3.0) + 0.045*fuzz_high_hits*fuzz_high_hits*syn_HighHits);
    float turn = 0.28*TIME + 0.65*syn_BassTime*bass_rotate;
    float kick = bass_twitcher*bass_twitcher*syn_OnBeat;

    // BeatTime is integral. Undo the twitcher's exponential easing for the morph.
    float beat = floor(syn_BPMTwitcher) - log(max(0.0025, 1.0-fract(syn_BPMTwitcher)))/6.0;
    float pose = syn_BPM > 0.0 && syn_BeatTime > 0.0 ? beat*0.25 : TIME*0.38;
    float r = max(0.001, 0.31*radius/(0.77 + 0.45*radius));
    vec2 light = _rotate(vec2(-0.6, 0.8), turn);
    vec2 axis = _rotate(vec2(1.0, 0.0), 0.40*sin(turn));
    vec2 uv = _uvc / min(1.0, RENDERSIZE.x/RENDERSIZE.y);
    uv += 0.028*kick*light;
    vec3 col = vec3(0.009,0.012,0.018);

    for(int i = 2; i >= 0; --i) {
        float z = float(i);
        vec2 p = uv + (z-0.85)*axis*(0.056+0.026*kick);
        p = _rotate(p, 0.075*sin(turn-0.46*z));
        float d = outline(p, r*(1.0-0.10*z), pose-0.052*z);
        vec2 gradient = vec2(dFdx(d), dFdy(d));
        float pixel = max(0.00001, length(gradient));
        float width = max(pixel, stroke_thickness*(0.08+0.06*stroke_thickness)*(1.0-0.32*z));
        float u = (d+fuzz)/width;
        float aa = 0.73*pixel/width;
        float silver = chrome(p/r, gradient/pixel, light, u, aa);
        float cover = 1.0-smoothstep(1.0-aa, 1.0+aa, abs(u));
        col *= 0.58+0.42*smoothstep(1.0,1.55,abs(u));
        col = mix(col, vec3(0.91,0.96,1.0)*silver*exp2(-1.22*z), cover);
    }
    return (col + 0.013*grain*extra_noise)*smoothstep(0.0,0.02,min(radius,stroke_thickness));
}

#define SAMPLES 8

/*
	This function supplies a weight vector for each color channel.
	It's analogous to (but not a physically accurate model of)
	the response curves for each of the 3 cone types in the human eye.
	The three functions for red, green, and blue have the same integral
    over [0, 1], which is 1/3.
    Here are some other potential terms for the green weight that 
	integrate to 1/3:
        2.0*(1-x)*x
        10.0*((1-x)*x)^2
        46.667*((1-i)*i)^3
        210.0*((1-x)*x)^4
        924.0*((1-x)*x)^5
    By the way, this series of coefficients is OEIS A004731 divided by 3,
    which is a pretty interesting series: https://oeis.org/A002457
*/
vec3 sampleWeights(float i) {
	return vec3(i * i, 46.6666*pow((1.0-i)*i,3.0), (1.0 - i) * (1.0 - i));
}

vec3 sampleDisp(sampler2D source, vec2 uv, vec2 offset) {
    vec3 col = vec3(0.0);
    vec3 denom = vec3(0.0);
    for(int i = 0; i < SAMPLES; i++) {
        float wl = (float(i)+0.5) / float(SAMPLES);
        vec3 sw = sampleWeights(wl);
        denom += sw;
        col += sw * texture(source, clamp(uv + offset*(wl-0.5), 0.0, 1.0)).xyz;
    }
    return col / denom;
}

vec4 renderMain(void)
{
    if (PASSINDEX == 0.0) return vec4(renderAllShapes(), 1.0);

    vec3 base = texture(mainRender, _uv).rgb;
    float lum = clamp(base.g, 0.0, 1.0);
    float mediaLum = _luminance(_loadMedia());
    vec2 dir = _rotate(vec2(0.0,1.0), syn_BassTime*bass_rotate*0.25 + 0.7
                      + 0.95*lum*shape_affect_media + (0.37+2.0*PI*mediaLum)*media_affect_dispersion);
    vec2 offset = dir * vec2(RENDERSIZE.y/RENDERSIZE.x,1.0) * 0.046*dispersion_amount;
    vec3 col;
    if (media_on > 0.5 && _isMediaActive()) {
        col = sampleDisp(syn_Media, _correctMediaCoords(), offset);
    } else {
        col = mix(base, sampleDisp(mainRender, _uv, offset), 0.48);
    }

    col *= _mix3(0.8, 1.0, lum, mask_shape);
    col = pow(max(col, 0.0), vec3(mix(0.84, 1.28, dispersion_contrast)));
    return vec4(0.98*(1.0-exp(-col*(2.55+extra_brightness*extra_brightness))), 1.0);
}
