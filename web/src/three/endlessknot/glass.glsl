float hash(vec2 p) { vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
// Value noise that closes on itself after K cells along the line.
float ring(vec2 p, float K) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    float x = mod(i.x,K), y = mod(i.x+1.,K);
    return mix(mix(hash(vec2(x,i.y)),hash(vec2(y,i.y)),f.x),mix(hash(vec2(x,i.y+1.)),hash(vec2(y,i.y+1.)),f.x),f.y);
}
/** One layer of glass hairs, about F to a unit, no two of one width. x: how thick the hair is here, y: its tilt across, z: light it carries (few carry much), w: glints. Too fine for the pixel, it turns into its mean. */
vec4 hairs(float u, float c, float F, float seed) {
    float y = c*F+1.5*ring(vec2(c*F*.43+seed,seed),4096.), id = floor(y)+seed, f = 2.*fract(y)-1., blur = smoothstep(.35,1.1,fwidth(c)*F);
    float slow = smoothstep(.22,.85,ring(vec2(u*58.,id*7.31),58.)), dash = ring(vec2(u*197.,id*3.77+40.),197.), own = hash(vec2(id,seed+2.));
    return mix(vec4(1.-f*f,f,(.12+.88*own*own)*slow,slow*own*dash*dash*dash*dash),vec4(.62,0.,.20,.05),blur);
}
/** Three soft boxes round the knot. */
float studio(vec3 r) {
    return 2.2*smoothstep(.10,.0,abs(r.y-.52-.12*r.x))*smoothstep(-.9,.1,r.z)+1.3*smoothstep(.09,.0,abs(r.x+.62-.2*r.y))*smoothstep(-.4,.5,r.z)+.6*smoothstep(.14,.0,abs(r.y+.66))+.05;
}
/** From nearly cold to molten: blood red, tangerine, lemon. Fitted to the colours of the picture. */
vec3 ember(float x) {
    x = max(x,0.);
    return 2.1*x*vec3(1.,.02+.62*(1.-exp(-1.25*max(x-.1,0.)))+.24*smoothstep(1.1,3.,x),.004+.03*min(x,1.)+.30*smoothstep(1.6,3.6,x));
}
