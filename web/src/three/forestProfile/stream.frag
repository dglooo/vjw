precision highp float;
uniform sampler2D uReflection, uNoise;
uniform vec2 uRes;
uniform float uClock, uFlow, uStroke, uRain, uPressure, uFlutter, uSnare;
uniform vec4 uStrokes;
in vec3 vPoint;
out vec4 frag;

float bell(float x) { return exp2(-x*x); }

void main() {
    vec2 p = vPoint.xz;
    vec2 at = p-vec2(372.,-3410.);
    float r = length(at), footprint = fwidth(r);
    float fade = 1.-smoothstep(23.,92.,footprint);
    float mass = uPressure*uStroke;
    float slope = .29*sin(.051*r-2.57*uFlow);
    float crest = 0.;
    for (int i=0; i<4; ++i) {
        float age = uStrokes[i], d = r-1130.*age;
        float life = smoothstep(0.,.073,age)*(1.-smoothstep(1.03,1.82,age));
        float wave = bell((d+67.)/168.)*life*uStroke;
        slope += wave*sin(.045*d);
        crest += wave*smoothstep(.68,.98,cos(.045*d));
    }
    vec2 wind = vec2(-.0053*uFlow,.0041*uClock);
    vec2 flow = vec2(p.x*1930.,308000.)/max(-p.y,1.);
    vec3 chop = texture(uNoise,flow*vec2(.00012,.0022)+wind).rgb-.5;
    vec2 fine = texture(uNoise,flow*vec2(.00037,.00359)-.63*wind).rg-.5;
    vec2 normal = (chop.xy+.65*fine)*(.91+.48*uRain+.69*mass);
    normal += at/max(r,1.)*slope*fade*(.77+.47*mass);
    // Fine rain rings on a horizontal surface, moving with the current.
    vec2 cell = p/128.+vec2(.12,.25)*uFlow;
    vec3 seed = texture(uNoise,(floor(cell)+.5)/256.).rgb;
    vec2 q = fract(cell)-.26-.48*seed.xy;
    float age = fract(1.54*uClock+seed.z);
    float drip = bell((length(q)-.24*age)/.033)*(1.-age)*uRain*fade;
    normal += q*drip;
    vec2 uv = gl_FragCoord.xy/uRes;
    vec2 shift = normal*vec2(8.71,-3.24);
    float shade = texture(uReflection,uv+shift/vec2(1672.,941.)).r;
    float light = smoothstep(.14,.73,shade);
    float silk = .61+.39*chop.x+.21*fine.y-.17*abs(slope)*fade;
    float streak = smoothstep(.28,.63,chop.z+.54*fine.x);
    float glint = streak*(.33+.22*mass+.23*uFlutter)+.52*drip;
    glint += min(1.,crest)*fade*(.48+.21*uSnare);
    float c = .009+shade*silk+glint*(.15+.79*light);
    frag = vec4(c,0.,0.,1.);
}
