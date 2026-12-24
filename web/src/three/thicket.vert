precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform float uClock, uFlow, uOpen, uWave, uFlutter, uPressure, uStroke, uSnare;
uniform vec4 uStrokes;
in vec3 position, normal, sway;
in vec2 uv;
out vec3 vP, vN;
out vec2 vBark;
out float vRoot;

void main() {
    vec3 p = position;
    float depth = max(1., -p.z);
    float h = smoothstep(0., 3.8, p.y);
    float root = step(.01, abs(sway.x));
    float flex = sway.y*h;
    float gust = sin(uFlow + .8*p.x + .4*p.z - .53*p.y);
    float twist = sin(4.1*uFlow + sway.z + 1.13*p.y);

    if (root > .5) {
        // Each bundle folds into a different stand of trees. Keep the
        // grounded ends planted while the crown bows into the clearing.
        float arch = smoothstep(.18, 1.29, p.y/depth);
        float delay = .012*abs(p.x) + .013*max(0.,14.-p.y);
        vec4 age = uStrokes-delay;
        vec4 t = clamp(age,0.,1.);
        vec4 hit = smoothstep(vec4(-.039),vec4(.035),age)*exp(-9.*t)*cos(20.*t-.82);
        float kick = uStroke*clamp(dot(hit,vec4(1.)),-.51,1.);
        float weight = .59*uPressure + .41*kick;
        float align = uOpen + .22*weight*(1.-uOpen);
        float peel = 1.-smoothstep(.0,1., align + .13*sin(sway.x*13.)*align*(1.-align));
        float bow = sin(1.77*uFlow-.8*arch + .49*p.x);
        vec3 apart = vec3(sway.x*depth-.32*p.x, depth*(.08+.27*arch), -.17*depth);
        p += h*peel*apart;
        p.x += h*depth*(.013*bow + .009*gust - .023*weight*sign(sway.x));
        p.y += h*depth*(.011*bow - .032*arch*weight + .017*kick*(1.-arch));
        p.z += h*arch*(.22*sin(.83*uWave + uClock*.53) + .27*weight);
    }
    float wind = (.057*gust + (.023+.076*uFlutter)*twist + .082*uSnare*sin(sway.z));
    p.x += flex*wind;
    p.y += flex*.47*wind;
    p.z -= flex*.071*gust;
    vP = p;
    vN = normal;
    vBark = uv;
    vRoot = root;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
}
