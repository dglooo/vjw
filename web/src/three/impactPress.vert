precision highp float;

uniform mat4 projectionMatrix, viewMatrix;
uniform vec4 uPhase, uRhythm, uStrokes;
in vec3 position;
in float plate;
centroid out vec3 vWorld;
centroid out vec2 vDisc, vSlope, vEdge;
flat out vec2 vLayer;

float peak(vec4 x) {
    vec4 v = exp2(-x*x);
    return max(max(v.x,v.y),max(v.z,v.w));
}

void main() {
    float t = uPhase.x, flow = uPhase.y, open = uPhase.z, wave = uPhase.w;
    float row = floor(.5*plate), side = 1.-2.*mod(plate,2.);
    float beat = peak((uStrokes-.038)*14.)*uRhythm.x;
    float pulse = peak((uStrokes*17.-row)*.63)*uRhythm.x;
    float phase = .92*row-1.64*flow+.39*side;
    float pitch = .116*(1.-.086*beat-.058*uRhythm.y*uRhythm.x+.042*sin(.83*flow));
    float level = (row+.5)*pitch + .017*sin(phase);
    level -= (row < .5 ? .012 : .055)*pulse;

    vec2 q = position.xz;
    float centre = row < .5 ? open : 0.;
    float fan = open*exp2(-.26*max(0.,row-1.));
    vec2 slope = vec2(-.147*fan, .019*open + .012*cos(phase));
    float height = level + .191*open + dot(slope,q);
    vec2 p = q*1.332 + .032*vec2(sin(.4*t),cos(phase));
    if (row < .5) {
        // Advect the curl across the upper lip. Carry its exact tangent into
        // the anisotropic reflection so the highlights turn with the fold.
        float x = q.x;
        float bend, derivative;
        if (side > 0.) {
            float a = clamp(x/.72,0.,1.);
            float f = a*a*(3.-2.*a);
            float curl = 13.*x-2.55 + .84*sin(4.1*wave)+.35*uRhythm.y;
            float rim = .098+.085*sin(curl);
            float plane = .217-.183*x;
            bend = mix(plane,rim,f);
            derivative = mix(-.183,1.105*cos(curl),f)+(rim-plane)*6.*a*(1.-a)/.72;
        } else {
            float flex = 5.*x-3.6*wave;
            bend = .193-.145*x+.026*sin(flex);
            derivative = -.145+.13*cos(flex);
        }
        float strain = 1.+.067*cos(3.55*wave+side)-.122*beat;
        float scale = (.65+.35*q.y)*strain;
        height = mix(level+.012*cos(phase)*q.y,.012+bend*scale,open);
        slope = mix(vec2(0.,.012*cos(phase)),vec2(derivative*scale,.35*bend*strain),open);
        p += open*vec2(-.083-.053*side+.054*sin(wave*3.+side),
                       .837-.057*side+.113*sin(3.8*wave+.67*side)+.06*pulse);
    }
    float lean = (.073+.055*sin(.57*t))*(1.-.8*open);
    float y = height*side + position.y*(.67+.47*centre);
    vWorld = vec3(p.x + lean*y, y - lean*p.x + .028*sin(.79*t)*p.y, p.y);
    vSlope = slope*side/1.332 + vec2(-lean,.028*sin(.79*t));
    vEdge = vec2(smoothstep(.9945,1.,length(q)),position.y*200.);
    vDisc = q;
    vLayer = vec2(plate,centre);
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld,1.);
}
