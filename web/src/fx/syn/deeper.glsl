// Source: donor/visual_system_2/scenes/release/deeper.synScene (main.glsl + scene.json) · unknown
// Author: Meebs
// License: unknown (the donor's CREDIT names Meebs only; shipped inside a commercial app; personal use, ⚠️ check before release)
// VeeJay Wizard, 2026: ported for fx/syn.ts. Changes for ES 3.00: 1500 -> 1500.0, 2*PI -> 2.0*PI, 1/columns ->
// 1.0/columns. script.js (not run) restated: script_time = the bar count (bpm / 4 per minute) = syn_BeatTime / 4
// (our grid's beat count), script_bass_time adds (syn_BassLevel / 2)^2 per frame = the clock 15 * level^2 per second
// (x 60). fly_in_out (a traveler slider) = a clock on the new fly_speed slider. The script's camera_pos / camera_look
// are not read by the body. PASSES: FLOAT added (the donor's default target is HDR: lattix and swarm show it; ours
// is 8-bit unless FLOAT); WRAP clamp (a repeating target draws the bloom's edge taps as a line on the frame's border).
// res .6 → .85 (2026-11-19, agents/guides/guide_syn_res_085.md): res only
/*{
  "TITLE": "Deeper",
  "CREDIT": "Meebs",
  "TAGS": ["raymarching", "3d", "dark", "grayscale", "tunnel", "infinite", "donor"],
  "PASSES": [{"TARGET": "backbuffer", "WIDTH": 1024, "HEIGHT": 576, "FLOAT": true, "WRAP": "clamp"}],
  "VJW_CLOCK": {
    "script_bass_time": [[15, "syn_BassLevel", "syn_BassLevel"]],
    "fly_in_out": [[30, "fly_speed"]]
  },
  "CONTROLS": [
    {"NAME": "fly_speed", "TYPE": "slider", "DEFAULT": 0, "MIN": -1, "MAX": 1},
    {"NAME": "rotating", "TYPE": "toggle", "DEFAULT": 0.0},
    {"NAME": "beams_on", "TYPE": "toggle smooth", "DEFAULT": 0.0},
    {"NAME": "many_beams", "TYPE": "toggle", "DEFAULT": 0.0},
    {"NAME": "beam_glow", "TYPE": "slider smooth", "DEFAULT": 0.0, "MIN": 0, "MAX": 0.5},
    {"NAME": "undulating", "TYPE": "toggle", "DEFAULT": 0.0},
    {"NAME": "wave_pulse", "TYPE": "bang smooth", "DEFAULT": 0.0, "MIN": 0, "MAX": 1},
    {"NAME": "light_chaser", "TYPE": "toggle", "DEFAULT": 0.0, "MIN": 0, "MAX": 1},
    {"NAME": "lights_react", "TYPE": "toggle", "DEFAULT": 0.0, "MIN": 0, "MAX": 1},
    {"NAME": "colorful", "TYPE": "toggle", "DEFAULT": 0.0},
    {"NAME": "walls_texture", "TYPE": "slider", "DEFAULT": 0.0}
  ]
}*/
// VJW 2026-12-21: keep the donor's flight clocks and two passes. Intersect
// thick annular rotors directly instead of accumulating 1/d along a march.
#define script_time (syn_BeatTime*0.25)

vec3 rotateX(vec3 p, float angle)
{
    float c = cos(angle);
    float s = sin(angle);
    return vec3(p.x, c*p.y+s*p.z, -s*p.y+c*p.z);
}

vec3 rotateY(vec3 p, float angle)
{
    float c = cos(angle);
    float s = sin(angle);
    return vec3(c*p.x-s*p.z, p.y, s*p.x+c*p.z);
}

float groove(float x, float width, float aa) {
  return 1.0 - smoothstep(width - aa, width + aa, abs(x));
}

vec3 raycast() {
  float roll = syn_BassTime*0.1*rotating;
  float thrust = syn_BassLevel - 0.5;
  float spread = 0.026*syn_HighPresence + 0.036*syn_HighHits;
  vec3 ray = vec3(1.62*_uvc, 1.0);
  ray = rotateX(ray, 0.082*sin(script_time*PI*0.25));
  ray = rotateY(ray, 0.130*sin(script_time*PI*0.125));
  vec2 slope = ray.xy / max(ray.z, 0.2);
  float k = max(length(slope), 0.001);
  float angle = atan(slope.y, slope.x + 0.000001) - roll;
  float turn = angle/(2.0*PI);
  float count = many_beams > 0.5 ? 16.0 : 8.0;
  float drive = TIME*0.072 + syn_BassTime*0.33;
  float flight = fly_in_out + script_bass_time + 0.55*thrust;
  const float pitch = 5.8;
  const float depth = 1.62;
  const float shell = 10.5;
  float wallZ = shell/k;

  // The camera sits on the axis. Every point along a ray shares one
  // azimuth, and its radius increases by k for each unit of depth.
  float z = pitch - mod(flight, pitch);
  float rotor = floor(flight/pitch) + 1.0;
  float x = 0.0;
  float tip = 0.0;
  float radius = 0.0;
  float bore = 0.0;
  for (int i = 0; i < 12; ++i) {
    if (z > wallZ || z > 64.0) break;
    float hand = 1.0 - 2.0*mod(rotor, 2.0);
    x = fract(turn*count*hand + drive + 0.21*rotor) - 0.5;
    float wave = undulating*sin(0.93*rotor - script_time*PI);
    float pulse = groove(z - 50.0*(1.0-wave_pulse), 4.0, 3.0)*wave_pulse;
    bore = 6.65 + 0.44*wave - 0.32*syn_Presence - 0.38*syn_BassPresence - pulse;
    // Swept tips, a steep cutting edge and a long trailing flank.
    float flank = max((x - 0.20 - spread)*19.0, (-x - 0.24 - spread)*14.0);
    float blade = bore + 1.16*x + max(0.0, flank);
    float root = mix(min(blade, 9.42), 9.42, smoothstep(0.4, 0.5, abs(x)));
    tip = mix(8.65 + 0.21*wave, root, beams_on);
    radius = k*z;
    if (radius + k*depth >= tip) break;
    z += pitch;
    rotor += 1.0;
  }

  float hitZ = min(z, wallZ);
  vec3 pit = vec3(0.008, 0.009, 0.015) + vec3(0.12, 0.022, 0.004)*smoothstep(0.04, 0.15, k);
  if (hitZ >= 64.0) return mix(vec3(dot(pit, vec3(0.3,0.6,0.1))), pit, colorful);

  float aa = 1.65*hitZ/RENDERSIZE.y;
  float lightAngle = angle + 0.18*sin(TIME*0.45) + lights_react*0.35*thrust;
  float sky = pow(0.5 + 0.5*cos(3.0*lightAngle - 0.37*rotor), 5.0);
  float chase = light_chaser*groove(fract(hitZ/44.0 - script_time) - 0.5, 0.09, 0.08);
  float steel;
  float fire;
  float spill;
  if (wallZ < z) {
    // Recessed rails behind the moving blades.
    float bay = fract(turn*32.0) - 0.5;
    float end = mod(wallZ + flight, pitch);
    steel = (0.042 + 0.16*sky)*smoothstep(0.04, 0.42, abs(bay));
    steel += 0.25*groove(end - 2.4, 0.06, aa);
    fire = 0.62*groove(bay, 0.045, aa*0.55);
    spill = 0.15*groove(bay, 0.14, 0.10);
  } else {
    // One coordinate across the bevel: positive on the face, negative
    // along the exposed inner wall. The cooling slot sits behind the lip.
    float v = (radius - tip) / (radius < tip ? k : 1.0);
    float oblique = smoothstep(0.0, 0.14, abs(x) - 0.18);
    float lineAA = aa*(1.0 + 2.2*oblique);
    float glint = groove(v, 0.066, lineAA);
    float side = 1.0 - smoothstep(-0.07, 0.07, v);
    float facet = 0.52 + 0.48*cos(2.0*PI*(x + 0.16));
    float polish = 0.5 + 0.5*sin(6.0*PI*x + v*1.4 + 2.0*lightAngle);
    float grain = walls_texture*sin(42.0*v + 6.0*PI*x)*(1.0-smoothstep(0.03, 0.09, lineAA));
    steel = (0.068 + 0.24*sky + 0.034*grain)*(0.42 + 0.58*facet);
    steel += (0.19 + 0.26*sky)*pow(polish, 9.0);
    steel *= 1.0 - 0.70*side;
    steel += glint*(0.28 + 0.66*sky);
    steel *= 1.0 - 0.83*groove(radius - 9.73, 0.13, aa)*(1.0-side);
    float vent = groove(v + 0.52, 0.12, lineAA);
    float slot = x + 0.14 - (radius - bore)*0.052;
    float lamp = groove(radius - bore - 1.39, 1.06, aa)*beams_on;
    fire = vent*(0.36 + 0.64*facet) + lamp*groove(slot, 0.026, aa*0.37);
    fire += 0.45*groove(radius - 9.93, 0.045, aa);
    spill = 0.36*groove(v + 0.62, 0.39, 0.37);
    spill += 0.24*lamp*groove(slot, 0.086, 0.064);
  }

  vec3 color = vec3(0.47, 0.76, 0.98)*steel;
  color += vec3(1.0, 0.119, 0.014)*spill*(1.15 + 6.0*beam_glow);
  color += vec3(3.2, 0.59, 0.074)*fire*(1.0 + chase);
  color += vec3(0.1, 0.46, 0.24)*smoothstep(0.70, 1.25, fire);
  color = 1.0 - exp(-color);
  color = mix(color, pit, smoothstep(12.0, 64.0, hitZ));
  return mix(vec3(dot(color, vec3(0.3,0.6,0.1))), color, colorful);
}

vec4 renderMain() {
  if (PASSINDEX == 0) return vec4(raycast(), 1.0);
  // Resolve the fixed-size target with a unit-weight kernel.
  vec2 texel = 0.85/vec2(textureSize(backbuffer, 0));
  vec2 dx = vec2(texel.x, 0.0);
  vec2 dy = vec2(0.0, texel.y);
  vec3 color = 0.68*texture(backbuffer, _uv).rgb;
  color += 0.08*(texture(backbuffer, _uv + dx).rgb + texture(backbuffer, _uv - dx).rgb
               + texture(backbuffer, _uv + dy).rgb + texture(backbuffer, _uv - dy).rgb);
  float vignette = smoothstep(0.12, 0.52, dot(_uv - 0.5, _uv - 0.5));
  return vec4(color*(1.0 - 0.42*vignette), 1.0);
}
