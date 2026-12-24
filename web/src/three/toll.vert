precision highp float;
precision highp int;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform mat3 normalMatrix;
uniform sampler2D uNoise;
uniform int uPart;
uniform float uClock, uFlow, uOpen, uFlutter, uSnare, uScale, uTide;
uniform vec4 uStrokes;
uniform vec2 uRes;
in vec3 position, normal;
out vec3 vP, vN, vLocal;
out vec3 vGrain;

void main() {
    vGrain = vec3(0.);
    vec3 p = position;
    vLocal = p;
    vN = normalMatrix*normal;
    if (uPart == 0) {
        vec2 q = vec2(p.x + .65*p.z, p.y + .23*p.z);
        vec2 grit = textureLod(uNoise, q*.16, 0.).rg;
        p += normal*(.005*(grit.r-.5)+.003*(grit.g-.5));
    } else if (uPart == 2) {
        gl_Position = vec4(p.xy, .9999, 1.);
        return;
    } else if (uPart == 3) {
        int id = gl_VertexID;
        vec4 a = texelFetch(uNoise, ivec2(id%256, id/256), 0);
        vec4 b = texelFetch(uNoise, ivec2(id%256, 40 + id/256), 0);
        float r;
        if (id < 448) {
            // Four independent launches. Each bead follows a ballistic arc back into the water.
            float t = (uStrokes[id%4] - b.z*.068)/(.17 + .46*a.w);
            if (t < 0. || t > 1. || uTide == 0.) {
                gl_Position = vec4(2.,2.,2.,1.);
                gl_PointSize = 1.;
                return;
            }
            float angle = a.x*6.2831853;
            float radius = .25 + 1.46*sqrt(a.y) + t*(.08+.44*b.w);
            float y = t*(1.-t)*(.17 + 1.54*a.w*a.w);
            p = vec3(radius*cos(angle), .035+y*uTide, radius*sin(angle));
            r = (.87 + 8.1*pow(a.z,5.))*(.65+.4*uOpen)*smoothstep(0.,.055,min(t,1.-t));
            vGrain = vec3(1., b.x, .78 + .22*b.y);
        } else {
            float phase = fract(a.w + uClock*(.054 + .245*b.z));
            float heat = step(.80,a.z);
            p = vec3((a.x-.5)*7., 3.8*phase, a.y*3.8-2.7);
            p = mix(p, vec3((a.x-.5)*2.45, .86*phase, .42+1.4*a.y), heat);
            float wind = uFlow + 6.28*b.y;
            p.xy += vec2(sin(wind), cos(.67*wind))*(.064+.019*uFlutter+.022*uSnare)*b.x;
            r = .44 + 1.59*pow(b.w,6.) + heat*b.y*1.1;
            vGrain = vec3(0., heat, sin(phase*3.14159)*(.125+.56*b.w*b.w));
        }
        gl_PointSize = max(1., 2.*r*uRes.y*uScale/940.);
    }
    vP = (modelViewMatrix*vec4(p,1.)).xyz;
    gl_Position = projectionMatrix*vec4(vP,1.);
}
