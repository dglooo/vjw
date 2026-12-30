// Water that leaves the cloth. A shock throws it off, speed tears it off, and the hem drips.
precision highp float;
precision highp int;
layout(location=0) out vec4 place; // xyz, age; below zero it waits
layout(location=1) out vec4 run;   // velocity, radius
uniform highp sampler2D uDrop, uRun, uWas;
uniform float uStep, uDice; // sim s since the last frame, a new throw for every frame
uniform vec4 uWave[4];

void main() {
    ivec2 c = ivec2(gl_FragCoord.xy);
    vec4 d = texelFetch(uDrop,c,0), r = texelFetch(uRun,c,0);
    if (d.w>=0. && d.y>0. && d.w<4.) {
        r.xyz *= exp(-uStep*.3);
        r.y -= 9.8*uStep;
        place = vec4(d.xyz+r.xyz*uStep,d.w+uStep);
        run = r;
        return;
    }
    float id = float(c.x+c.y*DROPS.x);
    vec4 h = hash4(id*1.371+uDice*.617), k = hash4(id*2.113+uDice*.331+40.);
    bool hem = c.y*8<DROPS.y;
    ivec2 cell = ivec2(h.xy*vec2(GRID-1));
    if (hem) cell.y = 0;
    vec3 p = at(cell), v = (p-texelFetch(uWas,cell,0).xyz)*60.;
    float want = hem ? .5 : 14.*smoothstep(6.,20.,length(v));
    for (int i=0; i<4; i++) {
        float age = uWave[i].z, x = (distance(p.xy,uWave[i].xy)-WAVE*age)/.5;
        want += hem ? 0. : 1.1*abs(uWave[i].w)*exp(-x*x-2.2*age);
    }
    place = vec4(0.,-9.,0.,-1.);
    run = vec4(0.);
    if (k.x>=1.-exp(-want*uStep)) return;
    vec3 off = vec3(k.yz-.5,.25+.75*k.w*k.w);
    place = vec4(p+vec3(0.,0.,.05),0.);
    run = vec4(hem ? v*.5 : v*.8+off*vec3(3.,3.5,5.5)+vec3(0.,.8,0.),.006+.02*h.z*h.z*h.z*h.z);
}
