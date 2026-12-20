// Source: donor/visual_system_2/scenes/release/beamers.synScene (main.glsl + scene.json; script.js sets script_time, read by no line: dropped) · unknown
// Author: sheltron
// License: unknown (the donor's CREDIT names sheltron only; shipped inside a commercial app; personal use, ⚠️ check before release)
// VeeJay Wizard, 2026: ported for fx/syn.ts; body: int literals → float (ES 3.00). Controls: color_palette (the donor's
// bang counter: each press steps the palette) is a 0…9 slider; monochrome_color gets a default (the donor file has none).
// res .5 → .85 (2026-11-19, agents/guides/guide_syn_res_085.md): res only
/*{
  "TITLE": "Beamers",
  "CREDIT": "sheltron",
  "TAGS": ["2d", "media", "dark", "central", "donor"],
  "PASSES": [{"TARGET": "limitSize", "WIDTH": 1200, "HEIGHT": 720}],
  "CONTROLS": [
    {"NAME": "num_beams", "TYPE": "slider", "DEFAULT": 21, "MIN": 1, "MAX": 30},
    {"NAME": "beam_width", "TYPE": "slider", "DEFAULT": 0.015, "MIN": -0.1, "MAX": 0.4},
    {"NAME": "wobble_on", "TYPE": "toggle", "DEFAULT": 0.0, "MIN": 0, "MAX": 0.4},
    {"NAME": "separation", "TYPE": "slider smooth", "DEFAULT": 10.0, "MIN": -50.0, "MAX": 50.0},
    {"NAME": "spiral", "TYPE": "toggle smooth", "DEFAULT": 0, "MIN": 0, "MAX": 1},
    {"NAME": "direct_shot", "TYPE": "toggle smooth", "DEFAULT": 0, "MIN": 0, "MAX": 1},
    {"NAME": "random", "TYPE": "toggle smooth", "DEFAULT": 0, "MIN": 0, "MAX": 1},
    {"NAME": "monochrome", "TYPE": "toggle", "DEFAULT": 0, "MIN": 0, "MAX": 1},
    {"NAME": "monochrome_color", "TYPE": "color", "DEFAULT": [1, 1, 1], "DEF_COLOR": [1.0, 1.0, 1.0]},
    {"NAME": "color_palette", "TYPE": "slider", "DEFAULT": 0, "MIN": 0, "MAX": 9}
  ]
}*/
vec3 colorPaletteChooser(float colReg, float var){
  vec3 paletteCol = vec3(0.5);
  if (colReg < 1.0){
    paletteCol = _palette(var, vec3(0.500, 0.500, 0.520), vec3(0.500, 0.500, 0.500), vec3(0.780, 0.765, 0.750), vec3(0.360, 0.570, 0.680));
  } else if (colReg < 2.0){
    paletteCol = _palette(var, vec3(0.500, 0.580, 0.500), vec3(0.190, 0.460, 0.500), vec3(0.760, 0.740, 0.580), vec3(1.000, 0.300, 0.490));
  } else if (colReg < 3.0){
    paletteCol = _palette(1.0-var,vec3(0.500, 0.940, 0.900), vec3(0.600, 0.640, 0.350), vec3(0.680, 1.020, 0.405), vec3(0.380, 0.440, 0.095));
  } else if (colReg < 4.0){
    paletteCol = _palette(var,vec3(0.500, 0.500, 0.500), vec3(0.500, 0.500, 0.500), vec3(0.500, 0.825, 0.750), vec3(0.500, 0.500, 0.500));
  } else if (colReg < 5.0){
    paletteCol = _palette(1.0-var,vec3(0.000, 0.580, 0.453), vec3(0.848, 0.703, 0.110), vec3(0.700, 0.175, 0.542), vec3(0.000, 0.182, 0.915));
  } else if (colReg < 6.0){
    paletteCol = _palette(var,vec3(0.129, 0.359, 0.072), vec3(0.933, 0.561, 0.616), vec3(0.334, 1.013, 0.882), vec3(0.597, 0.050, 0.885));
  } else if (colReg < 7.0){
    paletteCol = _palette(var,  vec3(-0.060, -0.340, 0.100), vec3(0.940, 0.840, 0.713), vec3(0.600, 0.735, 0.7191), vec3(0.500, 0.260, 0.335));
  } else if (colReg < 8.0){
    paletteCol = _palette(var,  vec3(-0.060, -0.340, 0.100), vec3(0.940, 0.840, 0.713), vec3(0.600, 0.735, 0.2191), vec3(0.500, 0.260, 0.335));
  } else if (colReg < 9.0){
    paletteCol = _palette(var,vec3(0.000, 0.040, 0.073), vec3(0.000, 0.530, 0.420), vec3(0.485, 0.930, 0.931), vec3(0.400, 0.599, 0.520));
  } else if (colReg < 10.0){
    paletteCol = _palette(1.0-var,vec3(1.040, 0.180, 0.260), vec3(0.053, 0.775, 0.330), vec3(0.142, 0.523, 0.800), vec3(0.242, 0.887, 0.000));
  }
  return paletteCol;
}

// Rework: project the nearest blade from each of three moving heads.
// The outer heads rake across the stage while the upstage fan opens on bass.
vec4 renderMain() {
  if (PASSINDEX == 1) return texture(limitSize, _uv);

  float t = 0.26 * TIME + 0.61 * syn_Time;
  float swing = sin(t + 0.58 * syn_BassTime);
  float roll = 0.085 * sin(0.84 * t) + 0.045 * sin(1.6 * syn_HighTime);
  float spread = 0.85 + 0.009 * separation;
  float width = 0.0022 + 0.014 * beam_width;
  float radial = mix(spiral, 1.0, direct_shot);
  float count = max(1.0, floor(num_beams + 0.5));

  // Fold the lower fifth back into the beams for a broken, foreshortened reflection.
  vec2 p = _uvc;
  float extent = min(1.0, RENDERSIZE.x / RENDERSIZE.y * 0.5);
  float floorY = -0.278;
  float depth = max(0.0, floorY - p.y) * (1.0 - radial);
  float ripple = _noise(p * vec2(12.0, 305.0) + t * 0.31);
  p.y += depth * (3.9 + 0.22 * ripple);
  p.x += depth * 0.25 * (ripple - 0.5);

  vec2 air = p * vec2(3.7, 5.6) + vec2(-0.27, 0.08) * t;
  float fog = _fbm(air + 0.8 * _noise(air * 0.86 + 0.45 * t), 4.0);
  float density = 0.41 + 1.55 * fog * fog;
  vec3 light = vec3(0.0);
  for (int bank = 0; bank < 3; ++bank) {
    float n = ceil((count - float(bank)) / 3.0);
    if (n < 1.0) continue;
    float side = bank == 0 ? 0.0 : (bank == 1 ? -1.0 : 1.0);
    float wing = abs(side);
    vec2 head = vec2(side * extent * (0.76 + 0.048 * swing), floorY);
    head.x += 0.043 * sin(t * 0.65) * (1.0 - 0.6 * wing);
    vec2 q = p - head * (1.0 - radial);
    float radius = length(q);
    float angle = atan(q.x, q.y + 0.000001);
    float aim = -side * (atan(2.0 * extent) + 0.121 * swing + 0.044 * syn_HighLevel);
    aim += roll + random * 0.32 * sin((1.4 + 0.37 * side) * t + 9.1 * side);
    float wobble = wobble_on * (0.42 * syn_BassHits + 0.19 * syn_BassLevel) * sin(4.7 * t + side * 2.0);
    float fan = mix(0.48 + 0.23 * syn_BassPresence + 0.12 * syn_BassLevel + 0.09 * swing,
                    0.25 + 0.072 * syn_Presence + 0.055 * cos(t), wing);
    float stepAngle = fan * spread * 2.0 / max(n - 1.0, 1.0);
    float offset = angle - aim - wobble;
    float edge = 0.5 * (n - 1.0);
    float ray = clamp(floor(offset / stepAngle + edge + 0.5), 0.0, n - 1.0) - edge;
    float error = abs(offset - ray * stepAngle);
    if (radial > 0.0) {
      // Share one axis in direct and spiral mode. Interleave the three combs.
      float twist = (1.0 - direct_shot) * radius * (1.4 + syn_Presence) * spread;
      float pitch = PI / n;
      float phase = (angle + twist - t * 0.42 - wobble) / pitch + side / 3.0;
      error = mix(error, abs(fract(phase + 0.5) - 0.5) * pitch, radial);
    }

    float d = radius * error;
    float w = width * (0.74 + 1.21 * radius) + 0.8 / RENDERSIZE.y + depth * 0.05;
    float shaft = d / w;
    float core = 1.0 / (1.0 + shaft * shaft);
    float halo = 1.0 / (1.0 + 0.036 * shaft * shaft);
    float curtain = 1.0 - smoothstep(fan * spread, fan * spread + 0.19, abs(offset));
    float scatter = mix(curtain, 1.0, radial);
    float reach = 1.0 / (1.0 + (1.45 - wing) * radius * radius);

    float hue = mix(0.96, 0.214 + side * 0.042, wing) + 0.043 * sin(0.7 * t + side);
    vec3 tint = abs(colorPaletteChooser(mod(color_palette, 10.0), hue));
    vec3 hot = mix(tint, vec3(1.0), 0.48);
    if (monochrome > 0.5) {
      tint = monochrome_color;
      hot = monochrome_color;
    }
    float profile = 0.83 + 0.24 * cos(12.0 * angle + 0.57 * TIME);
    vec3 blade = profile * (1.84 * hot * core + tint * 0.64 * halo) + tint * 0.106 * scatter;
    light += blade * density * reach;
    light += tint * (0.009 + 0.019 * fog) * fog;

    // A hot aperture, with a narrow streak grazing the stage.
    vec2 streak = q * vec2(9.0, 235.0);
    light += hot * (3.1 / (1.0 + 7100.0 * dot(q,q)) + 0.47 / (1.0 + dot(streak,streak)));
  }

  light *= mix(1.0, (0.11 + 0.35 * ripple) / (1.0 + 9.0 * depth), smoothstep(0.0, 0.018, depth));
  vec3 color = 1.23 * light / (1.0 + light);
  if (_isMediaActive()) color *= _loadMedia().rgb;
  return vec4(color, 1.0);
}
