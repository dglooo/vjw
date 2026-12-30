precision highp float;
precision highp int;
uniform vec2 uRes;
layout(location=0) out vec4 outColor;

/** Which way the metal faces, and in w how sharply it bends. `h` is its distance at p. */
vec4 slope(vec3 p, float e, float h) {
    const vec2 k = vec2(1.,-1.);
    int m = who(p);
    vec4 d = vec4(map(p+k.xyy*e,m),map(p+k.yyx*e,m),map(p+k.yxy*e,m),map(p+k.xxx*e,m));
    return vec4(normalize(k.xyy*d.x+k.yyx*d.y+k.yxy*d.z+k.xxx*d.w),abs(dot(d,vec4(.25))-h)*2./(e*e));
}
float gRest;
/** First sight: long jumps over the grid, the true shape near the metal. */
float march(vec3 o, vec3 d, float t, float end) {
    for (int i = 0; i < 90 && t < end; i++) {
        vec3 p = o+d*t;
        float h = coarse(p);
        if (h > NEAR) h -= .6*NEAR;
        else {
            gRest = h = map(p,who(p));
            if (h < .0005*t) return t;
            h *= .8;
        }
        t += h;
    }
    return 99.;
}
void main() {
    vec3 d = sight(gl_FragCoord.xy/uRes);
    vec2 c = crate(uEyeAt,d);
    float t = c.y > c.x ? march(uEyeAt,d,c.x+.002,c.y) : 99., floor_ = d.y < 0. ? uEyeAt.y/-d.y : 99.;
    vec3 col = vec3(0.);
    if (t < min(floor_,50.)) {
        vec3 p = uEyeAt+d*t;
        vec4 bend = slope(p,.0011*t,gRest);
        vec3 n = bend.xyz;
        n = normalize(n-d*max(0.,dot(n,d)+.001)); // never away from the eye
        vec3 r = reflect(d,n);
        // How much of the studio one pixel gathers: many degrees on a sharp edge, next to nothing on a flat face.
        float soft = clamp(1.3*bend.w*t*2.*uTan.y/uRes.y/max(-dot(n,d),.2),.001,.4);
        col = metal(MERCURY,d,n)*back(p+n*.012,r,soft);
    } else if (floor_ < 60.) {
        t = floor_;
        vec3 p = uEyeAt+d*t, n = water(p.xz,t), r = reflect(d,n);
        r.y = abs(r.y);
        col = fresnel(dot(-d,n))*back(p+vec3(0.,.004,0.),r,.012+.004*t);
        gl_FragDepth = clamp(t*dot(d,uLook[2])/64.,0.,1.);
        // The lens focuses on the image in the water, not on the water.
        outColor = vec4(min(max(col,vec3(0.)),vec3(24.)),(t+min(gFar,4.))*dot(d,uLook[2]));
        return;
    } else t = 60.;
    float z = t*dot(d,uLook[2]);
    outColor = vec4(min(max(col,vec3(0.)),vec3(24.)),z);
    gl_FragDepth = clamp(z/64.,0.,1.);
}
