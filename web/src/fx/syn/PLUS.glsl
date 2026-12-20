// Source: donor/visual_system_2/scenes/release/PLUS.synScene (main.glsl + scene.json) · unknown
// Author: Meebs
// License: unknown (the donor's CREDIT names Meebs only; shipped inside a commercial app; personal use, ⚠️ check before release)
// VeeJay Wizard, 2026: redrawn as a stack of pierced plates over a rippling cross grid.
// Ported for fx/syn.ts. The donor HARD_TRANSITIONS uniforms type and resoMod are editor controls.
// ⚡ syn_HighHits is flash-gated: a hit fattens every cross (more white).
/*{
  "TITLE": "PLUS",
  "CREDIT": "Meebs",
  "TAGS": ["2d", "grayscale", "media", "donor"],
  "VJW_FLASH": ["syn_HighHits"],
  "CONTROLS": [
    {"NAME": "x_mod", "TYPE": "slider", "DEFAULT": 1.0, "MIN": 0.0, "MAX": 3.0},
    {"NAME": "y_mod", "TYPE": "slider", "DEFAULT": 1.0, "MIN": 0.0, "MAX": 3.0},
    {"NAME": "pop", "TYPE": "bang smooth", "DEFAULT": 0, "MIN": 0.0, "MAX": 1.0},
    {"NAME": "type", "TYPE": "slider", "DEFAULT": 0, "MIN": 0, "MAX": 2},
    {"NAME": "resoMod", "TYPE": "slider", "DEFAULT": 0, "MIN": 0, "MAX": 30}
  ]
}*/
#line 0

float plusDistance(vec2 p, float arm, float bar) {
    p = abs(p);
    return max(max(p.x, p.y) - arm, min(p.x, p.y) - bar);
}

float field(vec2 p, float t, float hit) {
    // Bend the paper, then measure each glyph in the local grid to keep the strokes crisp.
    p = _rotate(p, 0.16 * sin(t * 0.42) + 0.32 * type);
    float r = length(p * vec2(0.87, 1.14));
    float wave = 16.0 * r - 2.4 * t + type * 3.0 * p.y;
    p *= (1.0 + 0.028 * sin(wave)) / (1.0 + 0.45 * r);
    vec2 grid = p * (18.0 + 0.5 * resoMod);
    vec2 cell = floor(grid + 0.5);
    float crest = 0.5 + 0.5 * cos(0.9 * length(cell) - 2.3 * t + 0.23 * cell.x);
    vec2 glyph = (grid - cell) * clamp(vec2(x_mod, y_mod), 0.8, 2.0);
    float aa = 0.55 * max(length(dFdx(grid)), length(dFdy(grid)));
    float d = plusDistance(glyph, 0.19 + 0.16 * crest, 0.036 + 0.035 * crest + 0.028 * hit);
    return (1.0 - smoothstep(-aa, aa, d)) * (0.12 + 0.48 * crest * crest);
}

vec4 renderMain() {
    float t = 1.35 * syn_Time;
    float hit = clamp(syn_HighHits + pop, 0.0, 1.0);
    float scale = min(1.0, RENDERSIZE.x / RENDERSIZE.y);
    float aa = 0.85 / (RENDERSIZE.y * scale);
    vec2 p = _uvc / scale;
    float ink = field(p, t, hit);
    float tilt = 0.22 * sin(0.59 * t + 0.4);
    vec2 axis = vec2(0.29 * cos(0.7 * t), 0.17 * sin(0.7 * t + 0.5));
    axis *= 0.85 + 0.55 * syn_Level;
    vec2 stretch = 1.0 + 0.14 * (vec2(x_mod, y_mod) - 1.0);

    // Back to front. Each opening shows the rim of the next plate through it.
    for (int i = 6; i >= 0; --i) {
        float depth = float(i) / 6.0;
        float size = 1.0 - 0.39 * depth;
        vec2 q = _rotate(p + (depth - 0.42) * axis, tilt + 0.22 * depth * sin(t));
        q *= stretch;
        float d = plusDistance(q, 0.348 * size, 0.119 * size);
        float inset = (0.068 + 0.011 * sin(t - 2.2 * depth) + 0.013 * hit) * size;
        float plate = max(d, -inset - d);
        float rim = 0.0028 + 0.0024 * hit;
        float face = i == 0 ? 1.0 : (1.0 - 0.66 * depth) * smoothstep(-rim - aa, -rim + aa, plate);
        ink = mix(ink, 0.0, 1.0 - smoothstep(0.012 - aa, 0.012 + aa, plate));
        ink = mix(ink, face, 1.0 - smoothstep(-aa, aa, plate));
    }

    vec3 color = ink * vec3(1.0, 0.972, 0.9);
    if (_isMediaActive()) color *= _loadMedia().rgb;
    return vec4(color, 0.0);
}
