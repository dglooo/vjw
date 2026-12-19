// VeeJay Wizard · PRIMITIV CHROMA. Colour study after Meebs' PRIMITIV_logik.
// Reference: ../syn/primitiv_logik.glsl (VS2, donor/visual_system_2/scenes/release/primitiv_logik.synScene).
// Author of reference: Meebs. URL and license unknown, personal use only. Check before release.
/*{
  "TITLE": "PRIMITIV CHROMA",
  "CREDIT": "VeeJay Wizard · inspired by Meebs",
  "TAGS": ["2d", "geometric", "retro"],
  "PASSES": [{"TARGET": "ink", "FLOAT": true, "WRAP": "clamp"}],
  "CONTROLS": [
    {"NAME": "Circle", "TYPE": "color", "DEFAULT": [0.025, 0.88, 1]},
    {"NAME": "Triangle", "TYPE": "color", "DEFAULT": [0.67, 1, 0.015]},
    {"NAME": "Hexagon", "TYPE": "color", "DEFAULT": [1, 0.52, 0.012]},
    {"NAME": "Square", "TYPE": "color", "DEFAULT": [1, 0.025, 0.58]},
    {"NAME": "Diamond", "TYPE": "color", "DEFAULT": [0.46, 0.12, 1]},
    {"NAME": "radius", "TYPE": "slider", "DEFAULT": 1.24, "MIN": 0.5, "MAX": 2},
    {"NAME": "bass", "TYPE": "slider", "DEFAULT": 0, "MIN": 0, "MAX": 1},
    {"NAME": "twitch", "TYPE": "slider", "DEFAULT": 0, "MIN": 0, "MAX": 1},
    {"NAME": "grain", "TYPE": "slider", "DEFAULT": 0, "MIN": 0, "MAX": 1}
  ],
  "VJW_CLOCK": {"bassTime": [["bass"]]}
}*/

// The kick translates the entire plate. Hats scatter the grain along the radius.
float outline(int figure) {
    vec2 p = _uvc * (1.0 + (_rand(_uv + TIME) - .5) * (.0405 + .09 * grain));
    p += .065 * twitch * vec2(_statelessContinuousChaotic(.5*bassTime), _statelessContinuousChaotic(.7*bassTime));
    float y = p.y;
    p = abs(p);
    float d;
    if (figure == 0) d = length(p) - .30 * radius;
    else if (figure == 1) d = max(.848*p.x + .53*y - .1378*radius, -y - .18*radius);
    else if (figure == 2) d = max(p.y, dot(p, vec2(.8660254, .5))) - .25 * radius;
    else if (figure == 3) d = max(p.x, p.y) - .25 * radius;
    else d = (p.x + p.y - .304 * radius) * .7071068;
    return 1.0 - smoothstep(0., .064, abs(d)) + .1 * _rand(_uv + 77. - TIME);
}

// Keep the fan of wavelengths separate until grading. Its two ends bend
// the selected hue in opposite directions while the shared core stays true.
vec3 refractInk(float density) {
    vec2 axis = (_uv - .5) + _rotate(vec2(0., 1.), 6.2831853*density) + vec2(0., 1.);
    vec2 shift = .04 * _rotate(axis, .25*bassTime);
    vec3 energy = vec3(0.), total = vec3(0.);
    for (int i = 0; i < 16; i++) {
        float t = float(i) / 16.;
        float mid = t*(1.-t);
        vec3 w = vec3(t*t, 46.6666*mid*mid*mid, (1.-t)*(1.-t));
        energy += w * texture(ink, _uv + t*shift).r;
        total += w;
    }
    vec3 signal = 1. / (1. + exp(8.25*(.50 - energy/total)));
    return max(vec3(0.), signal - .025) * (1. + density);
}

vec4 renderMain() {
    int figure = int(mod(floor(.5 * syn_BeatTime), 5.));
    if (PASSINDEX == 0) return vec4(outline(figure));

    vec3 dye = figure == 0 ? Circle : figure == 1 ? Triangle :
               figure == 2 ? Hexagon : figure == 3 ? Square : Diamond;
    float density = clamp(texture(ink, _uv).r, 0., 1.);
    vec3 ray = refractInk(density);
    float peak = max(ray.r, max(ray.g, ray.b));
    float split = (ray.b - ray.r) / max(.001, peak);
    vec3 hsv = _rgb2hsv(dye);
    hsv.x += .135 * split;
    hsv.y *= 1. - .27*smoothstep(1., 1.85, min(ray.r, min(ray.g, ray.b)));
    hsv.z *= min(1., peak);
    return vec4(_hsv2rgb(hsv), 1.);
}
