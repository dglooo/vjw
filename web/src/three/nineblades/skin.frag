// ДЕВЯТЬ ЛЕЗВИЙ · one tiling skin for iron, gold and ash: slope of the relief, its height, large patches of wear.
precision highp float;
uniform vec2 uRes;
out vec4 frag;
float hash(vec2 p, float n) {
    vec3 q = fract(vec3(mod(p,n).xyx)*vec3(.1031,.1030,.0973)+n*.013);
    q += dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
float value(vec2 p, float n) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*f*(f*(f*6.-15.)+10.);
    return mix(mix(hash(i,n),hash(i+vec2(1.,0.),n),f.x),mix(hash(i+vec2(0.,1.),n),hash(i+1.,n),f.x),f.y);
}
float pits(vec2 p, float n) {
    vec2 i = floor(p), f = fract(p);
    float d = 9.;
    for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) {
        vec2 c = vec2(x,y), o = vec2(hash(i+c,n),hash(i+c+vec2(3.,7.),n));
        float size = hash(i+c+vec2(5.,2.),n);
        d = min(d,length((c+o-f)*mat2(1.,.4*o.x,-.3*o.y,1.3-.6*size))/(.04+.8*size*size));
    }
    return smoothstep(.05,.62,d);
}
float relief(vec2 p) {
    float h = 0., a = .5;
#ifdef DUST // ash: soft clods and wind ripples, no pits
    vec2 w = p+.035*vec2(value(p*5.,5.),value(p*5.+2.,5.));
    for (float n=5.; n<600.; n*=2.) { h += a*abs(value(w*n+.5,n)-.5)*1.5; a *= .6; }
    return h+.05*value(p*331.,331.);
#endif
    for (float n=6.; n<400.; n*=2.) { h += a*value(p*n,n); a *= .56; }
    h -= .34*(1.-pits(p*18.,18.));
    h -= .16*(1.-pits(p*47.,47.));
    vec2 q = p*vec2(3.,130.)+vec2(0.,2.*value(p*3.,3.));
    return h+.07*value(q,390.);
}
void main() {
    vec2 p = gl_FragCoord.xy/uRes, e = vec2(1./uRes.x,0.);
    float h = relief(p), wear = 0., a = .55;
    for (float n=4.; n<140.; n*=2.) { wear += a*value(p*n+.37*n,n); a *= .55; }
    frag = vec4((relief(p+e)-relief(p-e))/(2.*e.x),(relief(p+e.yx)-relief(p-e.yx))/(2.*e.x),h,wear);
}
