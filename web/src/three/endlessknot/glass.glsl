float hash(vec2 p) { vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
// Value noise that closes on itself after K cells along the line.
float ring(vec2 p, float K) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    float x = mod(i.x,K), y = mod(i.x+1.,K);
    return mix(mix(hash(vec2(x,i.y)),hash(vec2(y,i.y)),f.x),mix(hash(vec2(x,i.y+1.)),hash(vec2(y,i.y+1.)),f.x),f.y);
}
/** One layer of hairs: thin across, long along. Too fine for the pixel, it turns into its mean. */
float hairs(float u, float c, float K, float F, float seed) { return mix(ring(vec2(u*K,c*F+seed),K),.5,smoothstep(.45,1.3,fwidth(c)*F)); }
/** Three soft boxes round the knot. */
float studio(vec3 r) {
    return 2.2*smoothstep(.10,.0,abs(r.y-.52-.12*r.x))*smoothstep(-.9,.1,r.z)+1.3*smoothstep(.09,.0,abs(r.x+.62-.2*r.y))*smoothstep(-.4,.5,r.z)+.6*smoothstep(.14,.0,abs(r.y+.66))+.05;
}
/** From molten to nearly cold. */
vec3 ember(float x) {
    x = max(x,0.);
    return vec3(1.05*smoothstep(-.02,.62,x)+.5*max(x-.6,0.),.30*x*x+.36*smoothstep(.55,1.5,x),.016*x+.30*smoothstep(1.15,2.6,x));
}
