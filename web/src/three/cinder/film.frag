#version 300 es
// ЧЕЛОВЕК ИЗ ПЕПЛА · the print: a cold silver negative, and one dye for the embers.
precision highp float;
uniform sampler2D uImage, uPlate; // with the halation of the bloom chain, and without it (mipmapped)
uniform vec2 uRes, uWeave;
uniform float uFrame, uExpose, uGrain, uLight;
out vec4 outColor;

float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx)*.1031);
    q += dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
float silver(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
void main() {
    float px = uRes.y/1080.;
    vec2 uv = .5+((gl_FragCoord.xy+uWeave*px)/uRes-.5)*.994, at = uv-.5;
    vec2 x = max(vec2(0.),texture(uImage,uv).rb), bare = max(vec2(0.),textureLod(uPlate,uv,0.).rb);
    float burnt = smoothstep(.02,.05,bare.y/(bare.x+bare.y+.002)); // the mist is cold, burnt paper is not: a trace of the dye says which is which
    // The iris meters what the trunks leave of the light at two exposures, over a grid of a coarse mip (ДВА ВРЕМЕНИ), so no cut flashes the room.
    vec2 read = vec2(0.);
    float lod = max(0.,log2(uRes.y/8.));
    for (int i=0; i<15; i++) read += textureLod(uPlate,(vec2(i%5,i/5)+.5)/vec2(5.,3.),lod).ga/15.;
    read = clamp(read,.0004,.995);
    float slope = max(.15,log(read.x/read.y)/log(5.)), stop = clamp(3.*pow(.19*uLight/read.x,1./slope)/2.1,.06,5.);
    float fall = uExpose*(1.-.5*smoothstep(.28,.82,length(at*vec2(1.05,.95))));
    x *= vec2(stop,mix(1.,stop,.35))*fall; // the embers are lamps: the iris moves them less
    vec2 r = 1.-exp(-2.1*x);
    r = r*r*(1.7-.7*r)+.12*r*(1.-r); // toe of a pushed negative
    vec2 cell = gl_FragCoord.xy/(px*1.9)+vec2(hash(vec2(uFrame,3.)),hash(vec2(uFrame,7.)))*917.;
    float g = silver(cell)*.62+silver(cell*2.13+31.)*.38-.5;
    r = clamp(r+uGrain*g*(vec2(.02,.0)+vec2(.17,.16)*sqrt(r)*(1.-.72*r)),0.,1.);
    // Fire on black, or silver. Where both fall together one of them wins, so nothing turns pink.
    float part = r.y/(r.x+r.y+.02), e = r.y*smoothstep(.22,.5,part), s = r.x*smoothstep(.62,.3,part);
    vec3 tint = mix(vec3(.9,.965,1.),vec3(1.03,.985,.95),burnt);
    outColor = vec4(s*tint+vec3(.97*pow(e,.8),.36*pow(e,2.1),.05*pow(e,4.)),1.);
}
