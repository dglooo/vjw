// Source: donor/visual_system_2/scenes/release/filter_blown.synScene (main.glsl + scene.json) · unknown
// Author: Meebs
// License: unknown (the donor's CREDIT names Meebs only; shipped inside a commercial app; personal use, ⚠️ check before release)
// VeeJay Wizard, 2026: the woven grille replaces the donor’s kick-only diamond mask.
// Keep the two float buffers for the rail trails and media mix. Only syn_OnBeat adds light.
/*{
  "TITLE": "Filter Blown",
  "CREDIT": "Meebs",
  "TAGS": ["2d", "dark", "media", "retro", "donor"],
  "PASSES": [{"TARGET": "firstBuffer", "FLOAT": true}, {"TARGET": "secondBuffer", "FLOAT": true}],
  "IMAGES": [],
  "VJW_FLASH": ["syn_OnBeat"],
  "CONTROLS": [
    {"NAME": "MODE_1_OR_2", "TYPE": "toggle", "DEFAULT": 1.0, "MIN": 0.0, "MAX": 1.0},
    {"NAME": "color_palette", "TYPE": "bang counter", "DEFAULT": 0.0, "MIN": 0.0, "MAX": 1.0},
    {"NAME": "invert_regime", "TYPE": "toggle", "DEFAULT": 0.0, "MIN": 0.0, "MAX": 1.0},
    {"NAME": "color_oscillator", "TYPE": "toggle", "DEFAULT": 0.0, "MIN": 0.0, "MAX": 1.0},
    {"NAME": "motion_blur", "TYPE": "slider", "DEFAULT": 0.5, "MIN": 0.0, "MAX": 0.99},
    {"NAME": "contrast", "TYPE": "slider", "DEFAULT": 1.0, "MIN": 0.0, "MAX": 3.0},
    {"NAME": "animation_style", "TYPE": "slider", "DEFAULT": 1.1, "MIN": 0.0, "MAX": 2.9},
    {"NAME": "manual_animation", "TYPE": "bang smooth", "DEFAULT": 0.0, "MIN": 0.0, "MAX": 1.0}
  ]
}*/

float strip(float x, float width, float aa) {
  return 1.0 - smoothstep(width - aa, width + aa, abs(x));
}

// Each slat rises at one crossing and dives underneath at the next.
vec4 slat(float x, float id, float width, float rise, float aa, vec3 accent, float kick) {
  float d = abs(x);
  float face = strip(x, width, aa);
  float rim = strip(d - width + 0.012, 0.012, aa);
  float rail = strip(d - width - 0.049, 0.012, aa);
  float groove = strip(x + width - 0.052, 0.009, aa);

  vec3 bone = vec3(1.0, 0.949, 0.818);
  vec3 enamel = id == 0.0 ? accent : bone;
  float facet = smoothstep(-aa, aa, x + 0.018);
  float shine = 0.85 - 0.19 * facet - 0.16 * x / width;
  vec3 surface = enamel * shine * (0.98 - 0.74 * groove);
  surface = mix(surface, x < 0.0 ? mix(enamel, bone, 0.54) : enamel * 0.23, rim);
  if (MODE_1_OR_2 < 0.5) {
    surface *= 0.12 + 0.88 * max(rim, groove);
  }
  surface = mix(surface, enamel * 0.64, rail);
  surface *= 0.68 + 0.32 * rise;
  surface += kick * bone * (0.42 * rail + 0.28 * rim);
  return vec4(surface, max(face, rail));
}

vec4 firstPass() {
  vec2 p = (gl_FragCoord.xy - RENDERSIZE.xy * 0.5) / min(RENDERSIZE.x * 1.18, RENDERSIZE.y);
  float activeStyle = step(1.0, animation_style);
  float swing = syn_BPMConfidence * syn_BPMSin2;
  float drive = activeStyle * (0.11 * syn_BassLevel + 0.038 * swing + 0.18 * manual_animation);
  float kick = activeStyle * syn_OnBeat;

  // Fold both halves toward the viewer. The central diamond stays in shot.
  p.x = abs(p.x);
  float bend = sin(TIME * 0.47 + p.x * 3.1);
  p.y += 0.038 * bend + activeStyle * (0.019 * syn_BPMSin4 + 0.016 * syn_HighHits * bend);
  if (animation_style >= 2.0) {
    p.y += 0.14 * sin(5.0 * p.x + TIME * 0.73 + manual_animation);
  }
  float depth = 1.0 + 0.52 * p.x * p.x + 0.18 * p.y;
  p *= (2.04 - drive + 0.065 * sin(TIME * 0.36)) * depth;
  p.x *= 1.0 + 0.064 * activeStyle * syn_Presence;
  p.y *= 1.0 + 0.06 * activeStyle * syn_HighLevel;

  vec2 weave = vec2(p.x + p.y, p.x - p.y);
  vec2 aa = max(vec2(0.0002), 0.55 * fwidth(weave));
  vec2 id = floor(weave);
  vec2 local = fract(weave) - 0.5;
  vec2 widths = 0.124 + 0.064 * mod(id + 1.0, 2.0);
  float over = 1.0 - mod(id.x + id.y, 2.0);
  vec2 rise = (2.0 * vec2(over, 1.0 - over) - 1.0) * cos(PI * local.yx);

  float cool = mix(mod(color_palette, 2.0), 0.5 + 0.5 * sin(TIME * 0.46), color_oscillator);
  vec3 accent = mix(vec3(1.0, 0.112, 0.034), vec3(0.014, 0.76, 0.77), cool);
  vec4 a = slat(local.x, id.x, widths.x, rise.x, aa.x, accent, kick);
  vec4 b = slat(local.y, id.y, widths.y, rise.y, aa.y, accent, kick);

  vec4 upper = mix(b, a, over);
  vec4 lower = mix(a, b, over);
  float clearance = mix(abs(local.y) - widths.y, abs(local.x) - widths.x, over);
  lower.rgb *= 0.25 + 0.75 * smoothstep(0.0, 0.16, clearance);
  vec3 ink = vec3(0.021, 0.023, 0.029);
  vec3 grille = mix(mix(ink, lower.rgb, lower.a), upper.rgb, upper.a);

  // Keep the moving silhouettes in alpha so build trails leave the faces sharp.
  float coverage = max(upper.a, lower.a);
  float history = texture(firstBuffer, _uv).a;
  float trail = mix(coverage, history, 0.97 - 0.76 * motion_blur * motion_blur);
  return vec4(grille, trail);
}

vec4 secondPass() {
  vec4 grille = texture(firstBuffer, _uv);
  vec3 col = grille.rgb + vec3(0.108, 0.088, 0.072) * max(0.0, grille.a - 3.0 * grille.g);
  if (_isMediaActive()) {
    col = mix(col, _loadMedia().rgb, 0.36);
  }
  return vec4(col, 1.0);
}

vec4 renderMain() {
  if (PASSINDEX == 0.0) return firstPass();
  if (PASSINDEX == 1.0) return secondPass();
  vec3 col = texture(secondBuffer, _uv).rgb;
  col = pow(max(col, vec3(0.0)), vec3(0.5 + 0.5 * contrast));
  return vec4(mix(col, 1.0 - min(col, vec3(1.0)), invert_regime), 1.0);
}
