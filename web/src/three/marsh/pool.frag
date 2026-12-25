precision highp float;
uniform sampler2D uReflection, uNoise;
uniform vec2 uRes;
uniform float uStrokes[4];
uniform float uClock, uFlow, uStroke, uPressure, uFlutter, uSnare, uRunoff, uRain;
in vec3 vPoint;
out vec4 frag;

float bell(float v) { return exp2(-v*v); }

// Analytic circular wave normal and specular lobe. Widen sub-pixel
// highlights and fade the shorter waves before they reach the forest.
vec2 crest(float phase, float footprint) {
    float fade = 1.-smoothstep(.68,3.10,footprint);
    float slope = sin(phase);
    float light = smoothstep(.91-.055*min(footprint,3.),1.,cos(phase));
    return fade*vec2(slope,light/(1.+.17*footprint));
}

void main() {
    vec2 p = vPoint.xz;
    vec2 q = p-vec2(278.,-1640.);
    float r = length(q);
    vec2 dir = q/max(r,1.);
    float footprint = fwidth(r);
    float phase = r*.064+1.49*sin(r*.012)-uFlow*1.76;
    vec2 wave = .86*crest(phase,.064*footprint)+.29*crest(phase*2.16-.66*uClock,.138*footprint);
    float wake = r-102.;
    for (int i=0;i<4;i++) {
        float age = uStrokes[i];
        float d = wake-854.*age;
        float life = smoothstep(0.,.12,age)*(1.-smoothstep(1.14,1.96,age));
        float pulse = bell((d+64.)/137.);
        wave += (1.73-.41*min(age,2.))*uStroke*life*pulse*crest(d*.057,.057*footprint);
    }
    float shore = 169920./max(-p.y,1.);
    float reach = smoothstep(38.,78.,shore);
    float focus = 1.-smoothstep(173.,441.,shore);
    float mass = uStroke*uPressure;
    wave *= (.38+.52*uStroke+.36*mass+.44*uRunoff)*smoothstep(74.,262.,r);
    vec2 wet = vec2(p.x*2360./(-p.y),shore);
    vec2 gust = vec2(.0027*uFlow,.0022*uClock);
    vec3 wind = texture(uNoise,wet*vec2(.000049,.0011)+gust).rgb-.5;
    vec3 fine = texture(uNoise,wet*vec2(.00017,.00224)-gust*.68).rgb-.5;
    vec2 surface = wind.xy+.38*fine.xy;
    vec2 N = surface*(.73+.33*uRain+.3*mass)+wave.x*dir;
    vec2 uv = gl_FragCoord.xy/uRes;
    vec2 shift = N*vec2(8.9,3.5)*(.52+.79*reach);
    shift.y += (1.-reach)*1.96;
    vec3 mirror = texture(uReflection,uv+shift*vec2(1.,-1.)/vec2(1672.,941.)).rgb;
    float light = smoothstep(.13,.75,mirror.r);
    float sky = smoothstep(.11,.74,mirror.r+.16*reach);
    float glint = (.39+.18*mass+.11*uFlutter)*smoothstep(.26,.58,surface.y+.34*wind.b);
    float fresnel = .4+.33*focus+.11*(1.-reach);
    float trough = max(.09,.82+.32*surface.x+.18*wind.b-.23*abs(wave.x));
    vec3 c = mirror*fresnel*trough;
    float ribbon = .43*sky+.55*light;
    c.r += (.008+.015*reach)+ribbon*(glint+.054+.11*wind.y);
    c.r += min(1.,wave.y)*(.76+.11*uSnare+.14*wind.r)*(.22+.78*ribbon);
    frag = vec4(c,1.);
}
