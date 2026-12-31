// The lens: what lies out of focus opens over the iris. Alpha holds one over the distance.
precision highp float;
uniform sampler2D uWorld;
uniform vec2 uRes;
uniform vec3 uFocus; // distance, strength, limit in pixels
out vec4 frag;
float iris(float near) { return clamp(uFocus.y*abs(near-1./uFocus.x),0.,uFocus.z); }
float hash(vec2 p) { return fract(52.98*fract(dot(p,vec2(.06711,.00584)))); }
void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    vec4 c = textureLod(uWorld,uv,0.);
    float own = iris(c.w), turn = 6.283*hash(gl_FragCoord.xy), total = 1.;
    vec3 light = min(c.rgb,vec3(6.));
    if (uFocus.y > 0.) for (int i=0; i<36; i++) {
        float r = uFocus.z*sqrt((float(i)+.5)/36.), a = turn+float(i)*2.39996;
        vec4 s = textureLod(uWorld,uv+r*vec2(cos(a),sin(a))/uRes,0.);
        float b = iris(s.w);
        if (s.w < c.w) b = min(b,own*1.5); // the far never bleeds onto the near
        float w = smoothstep(r-1.,r+1.,b);
        light += min(s.rgb,vec3(6.))*w;
        total += w;
    }
    frag = vec4(light/total,1.);
}
