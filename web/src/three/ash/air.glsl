// Smoke lit from behind is silver, the wood itself still glows. Everywhere: x silver, y ember.
uniform sampler2D uNoise;
uniform vec3 uKey; // towards the brightest bank of smoke
uniform float uGlow, uHaze, uClear, uHeat, uCrawl, uSheen, uSeal, uAge;

vec4 noiseAt(vec2 p) {
    vec2 f = fract(p);
    return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.);
}
vec4 hash4(float i) {
    vec4 h = fract(i*vec4(.1031,.11369,.13787,.1099));
    h += dot(h,h.wzxy+19.19);
    return fract((h.xyzw+h.zwxy)*h.ywzx);
}
vec3 unit(vec3 v) { return v/max(length(v),1e-5); }
float through(float z) { return exp(-uHaze*max(0.,z-uClear)); }
// Char is black and shines like graphite: light only runs along its edges.
float graphite(vec3 n, vec3 v, float gloss) {
    float edge = 1.-abs(dot(n,v)), side = dot(n,uKey);
    return uGlow*(.016*max(0.,.2+side)+gloss*uSheen*(1.15*pow(max(0.,dot(n,unit(uKey+v))),34.)+.6*edge*edge*edge*max(.07,.35+side)));
}
// Charcoal is checked into small blocks, each with a face of its own. xyz: how the face leans and shines, w: 0 in the
// groove round it, 1 on top.
vec4 checked(vec2 q) {
    vec4 bend = noiseAt(q*vec2(37.,13.)), fine = noiseAt(q*vec2(97.,61.));
    vec2 c = vec2(q.x*74.+2.4*bend.r+.7*fine.r,0.);
    c.y = q.y*46.+7.7*fract(floor(c.x)*.618)+2.6*bend.g+.6*fine.g;
    vec2 off = abs(fract(c)-.5);
    return vec4(noiseAt(floor(c)).rgb,smoothstep(.5,.27,max(off.x,off.y)));
}
// Where the wood still burns inside: few places, and they breathe slowly.
float bed(vec2 q, float seed) {
    vec4 wide = noiseAt(vec2(q.x*1.1+seed*71.,q.y*.75+seed*13.+.05*uAge)), fine = noiseAt(vec2(q.x*4.7-seed*31.,q.y*3.1-.11*uAge)+wide.rg);
    return uHeat*(1.-uSeal)*smoothstep(.56,.84,wide.r+.42*(fine.g-.5))*(.45+.9*fine.b);
}
