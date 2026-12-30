#version 300 es
// ДВА ВРЕМЕНИ · the print: two dyes on one black negative. They never mix, the stronger one takes the grain.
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
    vec2 x = max(vec2(0.),texture(uImage,uv).rb);
    // One iris for both lights. It meters what the trunks and the body leave of them, so no cut flashes the room.
    // Two readings, at exposures 3 and .6, give the one that would print to the level wanted. The last mip of such a
    // picture is only its middle, so the mean is taken over a grid of a coarse one.
    vec2 read = vec2(0.);
    float lod = max(0.,log2(uRes.y/8.));
    for (int i=0; i<15; i++) read += textureLod(uPlate,(vec2(i%5,i/5)+.5)/vec2(5.,3.),lod).ga/15.;
    read = clamp(read,.0004,.995);
    float slope = max(.15,log(read.x/read.y)/log(5.)), stop = 3.*pow(.19*uLight/read.x,1./slope);
    x *= clamp(stop/2.1,.06,5.)*uExpose*(1.-.5*smoothstep(.28,.82,length(at*vec2(1.05,.95))));
    float share = (x.x+1e-4)/(x.x+x.y+2e-4);
    x *= vec2(smoothstep(.3,.62,share),smoothstep(.62,.3,share)); // dark between the colours, never purple
    vec2 r = 1.-exp(-2.1*x);
    r = r*r*(1.7-.7*r)+.12*r*(1.-r); // toe of a pushed negative
    vec2 cell = gl_FragCoord.xy/(px*1.9)+vec2(hash(vec2(uFrame,3.)),hash(vec2(uFrame,7.)))*917.;
    float g = silver(cell)*.62+silver(cell*2.13+31.)*.38-.5;
    r = clamp(r+uGrain*g*(vec2(.045,.0)+.42*sqrt(r)*(1.-.72*r)),0.,1.);
    float hot = smoothstep(.72,1.,r.x), cold = r.y*r.y;
    outColor = vec4(r.x*.985+.34*cold*r.y,.004*r.x+.05*hot*hot+.26*r.y+.44*cold,.008*r.x+.035*r.x*r.x*r.x+.97*r.y,1.);
}
