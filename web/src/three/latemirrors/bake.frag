// ОПОЗДАВШИЕ ЗЕРКАЛА · baked once: the wet on the glass, and the noise for water and mist. Both repeat without a seam.
precision highp float;
uniform vec2 uRes;
layout(location=0) out vec4 wet;  // rg slope of the drops, b drop, a streaks
layout(location=1) out vec4 wave; // r waves, g wide noise, b fine noise, a threads
float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx)*.1031);
    q += dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
float noise(vec2 uv, vec2 n, float seed) {
    vec2 p = uv*n, i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    vec4 k = mod(vec4(i,i+1.),n.xyxy)+seed;
    return mix(mix(hash(k.xy),hash(k.zy),f.x),mix(hash(k.xw),hash(k.zw),f.x),f.y);
}
float fbm(vec2 uv, vec2 n, float seed) {
    float s = 0., a = .5;
    for (int i=0; i<5; i++) { s += a*noise(uv,n,seed+17.*float(i)); n *= 2.; a *= .5; }
    return s/.97;
}
vec3 drops(vec2 uv, float n, float seed, float some) {
    vec2 p = uv*n, i = floor(p), f = fract(p)-.5;
    float a = hash(i+seed), r = mix(.14,.4,pow(hash(i+seed+7.),2.2));
    if (a > some) return vec3(0.);
    vec2 d = (f-(vec2(hash(i+seed+3.),hash(i+seed+5.))-.5)*(1.-2.*r)*.95)/r*vec2(1.12,.86);
    float l = length(d);
    return vec3(d*smoothstep(1.,.8,l)*l,smoothstep(1.,.75,l));
}
void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    float clump = smoothstep(.38,.62,fbm(uv,vec2(6.,3.),40.));
    vec3 d = drops(uv,60.,11.,.12+.2*clump), e = drops(uv+.37,118.,57.,.16+.34*clump), f = drops(uv+.71,215.,91.,.3+.3*clump);
    d = d.z > 0. ? d : e.z > 0. ? e : f;
    // Water that ran down here a while ago.
    float fine = noise(uv,vec2(260.,3.),3.)*.55+noise(uv,vec2(120.,5.),5.)*.45, broad = noise(uv,vec2(34.,2.),9.);
    wet = vec4(.5+.5*d.xy,d.z,clamp((fine-.36)*2.3,0.,1.)*mix(.35,1.,broad));
    float r = 1.-abs(2.*noise(uv,vec2(8.),60.)-1.), s = 1.-abs(2.*noise(uv+.3,vec2(19.),63.)-1.);
    wave = vec4(.5*r*r+.3*s*s+.2*fbm(uv,vec2(38.),66.),fbm(uv,vec2(4.),70.),fbm(uv,vec2(23.),75.),fbm(uv,vec2(48.,3.),80.));
}
