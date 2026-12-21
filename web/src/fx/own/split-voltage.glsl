// SPLIT VOLTAGE · VeeJay Wizard. Original generator after the screen in IMG_8709.MOV.
/*{
  "TITLE": "SPLIT VOLTAGE",
  "CREDIT": "VeeJay Wizard",
  "TAGS": ["2d", "geometric", "abstract"],
  "CONTROLS": [
    {"NAME": "Arc", "TYPE": "color", "DEFAULT": [0.012, 0.72, 1]},
    {"NAME": "Corona", "TYPE": "color", "DEFAULT": [1, 0.025, 0.43]},
    {"NAME": "rimWidth", "TYPE": "slider", "DEFAULT": 1, "MIN": 0, "MAX": 3},
    {"NAME": "detail", "TYPE": "slider", "DEFAULT": 1, "MIN": 0.2, "MAX": 1.8},
    {"NAME": "velocity", "TYPE": "slider", "DEFAULT": 1, "MIN": 0.1, "MAX": 3},
    {"NAME": "bass", "TYPE": "slider", "DEFAULT": 0, "MIN": 0, "MAX": 1},
    {"NAME": "hats", "TYPE": "slider", "DEFAULT": 0, "MIN": 0, "MAX": 1},
    {"NAME": "pressure", "TYPE": "slider", "DEFAULT": 0, "MIN": 0, "MAX": 1},
    {"NAME": "phrase", "TYPE": "slider", "DEFAULT": 0, "MIN": 0, "MAX": 1},
    {"NAME": "surge", "TYPE": "slider", "DEFAULT": 0, "MIN": 0, "MAX": 1},
    {"NAME": "hit", "TYPE": "slider", "DEFAULT": 0, "MIN": 0, "MAX": 1},
    {"NAME": "snap", "TYPE": "slider", "DEFAULT": 0, "MIN": 0, "MAX": 1}
  ],
  "VJW_FLASH": ["surge", "hit", "snap"],
  "VJW_CLOCK": {"drift": [[0.48,"velocity"], [0.65,"velocity","bass"], [0.85,"velocity","hats"]]}
}*/

uniform vec4 vjShape; // cutout clock, pressure, phrase and surge
uniform float vjHold; // sustained bolt shape and colour, independent of the light pulse

// Stagger the returns of the two edges so the waist of each bolt stays open.
float cutout(vec2 p) {
    float pitch = .467;
    float x = mod(abs(p.x), pitch);
    float y = .5 - p.y;
    float a = (.32 - x - .91 * y) * .74;
    float b = (x + .92 * y - .555) * .736;
    float left = max(a, max(min(a + .141, y - .315), min(a + .312, y - .633)));
    float right = min(b, min(max(b - .117, .209 - y), max(b - .265, .563 - y)));
    float channel = min(x, pitch - x);
    return min(channel - .018, max(.033 - channel, max(left, right)));
}

// Two rolling fields. Each fold bends the finer currents inside it.
vec2 cloud(vec2 p, float t) {
    vec2 q = p * vec2(3.3, 2.5) - vec2(.27, .33) * t;
    q += vec2(.62 * sin(q.y + t), .55 * cos(q.x - .67 * t));
    mat2 turn = mat2(1.69, 1.31, -1.31, 1.69);
    vec2 sum = vec2(0.);
    float gain = 1.;
    for (int i = 0; i < 7; ++i) {
        vec2 v = vec2(_noise(vec3(q, t)), _noise(vec3(q.yx + 41., t + 17.))) - .5;
        sum += gain * v;
        q = turn * q + vec2(v.y, -v.x) * 1.14 + 29.;
        gain *= i == 1 ? .53 * detail : .53;
        t *= 1.19;
    }
    return sum;
}

vec3 storm(vec2 p, float blue, float drop) {
    vec2 v = cloud(p, drift * .68);
    // Sibling streamers split, then rejoin at the zero crossings of both fields.
    float branch = abs(v.y);
    float d = abs(v.x - .64 * branch);
    float fork = abs(v.x + .76 * branch);
    float charge = .22 + 1.15 * smoothstep(-.19, .26, v.y);
    float aa = min(.042, .38 * fwidth(v.x));
    float fine = exp(-abs(d - .095) * 116.) + .55 * exp(-abs(fork - .077) * 120.);
    float core = exp(-d / (.022 + aa)) + .56 * exp(-fork / (.012 + aa));
    core *= .024 / (.024 + aa);
    float gas = exp(-d * 10.) + .64 * exp(-fork * 13.);
    float field = (.052 + .52 * gas + .23 * fine + 1.45 * core) * charge;
    field *= (.65 + .43 * blue + .24 * drop + .8 * hit);
    vec3 dye = mix(Corona, Arc, max(blue, vjHold));
    vec3 color = dye * field * mix(vec3(.48, .35, .94), vec3(1.), smoothstep(.07, .88, field));
    color += vec3(1.) * smoothstep(.84, 1.84, field);
    return color + .13 * Corona * exp(-fork * 23.);
}

vec4 renderMain() {
    vec2 p = _uvc;
    float drop = smoothstep(.19, .35, surge);
    float build = smoothstep(.08, .47, pressure);
    float swell = .5 + .5 * sin(.79 * TIME - .34);
    float cycle = mix(swell, phrase, .58);
    float blue = mix((1. - build) * smoothstep(.11, .72, cycle) * .82, 1., drop);
    float shapeCycle = mix(.5 + .5 * sin(.79 * vjShape.x - .34), vjShape.z, .58);
    float mask = mix((1. - .83 * smoothstep(.08, .47, vjShape.y)) * smoothstep(.035, .38, shapeCycle), 1., max(smoothstep(.19, .35, vjShape.w), vjHold));
    float px = 1. / RENDERSIZE.y;
    float d = cutout(p);
    float aperture = 1. - smoothstep(-px * .6, px * .6, d);
    vec3 color = storm(p, blue, drop) * mix(1., aperture, mask);

    float w = max(.00095, .72 * px) * rimWidth;
    float edge = 1. - smoothstep(w - .56 * px, w + .56 * px, abs(d));
    float glow = .42 * exp(-abs(d) * 255.) + .115 * exp(-abs(d) * 64.);
    float chase = .71 + .29 * cos(8. * p.y - 5. * abs(p.x) + 4.7 * drift);
    float line = mask * min(1., rimWidth) * (chase + snap * 1.33);
    color += line * (Corona * (1.43 * edge + glow) + vec3(.73) * edge * (chase + snap));
    return vec4(color, 1.);
}
