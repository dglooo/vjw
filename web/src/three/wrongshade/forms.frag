// Six forms on one sheet, 3 × 2: how far each point is from the outline. Outside > 0.
// The distance to a polygon is by Inigo Quilez, https://iquilezles.org/articles/distfunctions2d, MIT.
precision highp float;
uniform highp sampler2D uSides;
uniform int uFrom[7];
uniform vec2 uRes;
out vec4 frag;
void main() {
    vec2 at = gl_FragCoord.xy/uRes*vec2(3.,2.), p = (fract(at)*2.-1.)*SPAN;
    int k = int(at.x)+3*int(at.y);
    float d = 1e9, s = 1.;
    for (int i=uFrom[k]; i<uFrom[k+1]; i++) {
        vec4 v = texelFetch(uSides,ivec2(i,0),0);
        vec2 e = v.zw-v.xy, w = p-v.xy, b = w-e*clamp(dot(w,e)/dot(e,e),0.,1.);
        d = min(d,dot(b,b));
        bvec3 c = bvec3(p.y >= v.y,p.y < v.w,e.x*w.y > e.y*w.x);
        if (all(c) || !any(c)) s = -s;
    }
    frag = vec4(s*sqrt(d),0.,0.,1.);
}
