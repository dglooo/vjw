uniform sampler2D uWet, uWave;
uniform highp sampler2DArray uTape;
uniform vec4 uReel; // the newest picture, how many there are, how many hold him, pictures a second
uniform float uDrift;
uniform vec4 uBeam[4]; // the beam and the second one: where from, how strong · its way, how wide
const vec2 STAGE = vec2(2.4,2.1); // metres of one picture of him, his feet on its lower edge
const vec3 COLD = vec3(.86,.97,1.);
/** He, `late` seconds ago: lit from the left, there or not, lit from the right, from the front. */
vec4 him(vec2 m, float late) {
    vec2 uv = vec2(m.x/STAGE.x+.5,m.y/STAGE.y);
    float a = floor(late*uReel.w+.5);
    if (a >= uReel.z || uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return vec4(0.);
    return textureLod(uTape,vec3(uv,mod(uReel.x-a+uReel.y,uReel.y)),0.);
}
/** A beam seen from the side: the light it leaves in the mist along the way from eye to `far`. */
float shaft(vec4 from, vec4 way, vec3 eye, vec3 d, float far) {
    vec3 w = eye-from.xyz;
    float b = dot(d,way.xyz), e = dot(way.xyz,w), f = dot(d,w), k = max(1e-3,1.-b*b);
    float s = max(0.,(e-b*f)/k), t = max(0.,b*s-f);
    vec3 p = eye+d*t, q = from.xyz+way.xyz*s;
    float r = .12+s*way.w, x = length(p-q)/r;
    vec3 side = normalize(cross(way.xyz,vec3(0.,1.,0.)));
    float thread = textureLod(uWave,vec2(dot(p-q,cross(side,way.xyz))/r*.21+.3,.02*s+.013*uDrift),0.).a, smoke = textureLod(uWave,p.xy*.13+vec2(.02*uDrift,-.012*uDrift),0.).g;
    return from.w*exp(-1.5*x*x)*exp(-.85*s)*smoothstep(-.35,.35,far-t)*(.3+1.4*thread*thread*1.6)*(.3+1.4*smoke)*smoothstep(0.,.5,s)*min(1.8,1./sqrt(k));
}
