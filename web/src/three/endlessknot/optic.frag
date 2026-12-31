// The lens: what lies out of focus opens over the iris. Alpha holds one over the distance.
precision highp float;
uniform sampler2D uWorld;
uniform vec2 uRes;
uniform vec3 uFocus; // distance, strength, limit in pixels
out vec4 frag;
float iris(float near) { return clamp(uFocus.y*abs(near-1./uFocus.x),0.,uFocus.z); }
void main() {
    vec2 uv = gl_FragCoord.xy/uRes;
    vec4 c = textureLod(uWorld,uv,0.);
    float own = iris(c.w), total = 1.;
    vec3 light = min(c.rgb,vec3(6.));
    if (uFocus.y > 0.) for (int i=0; i<52; i++) { // the same holes for every pixel: a turning iris would leave grain in the blur
        float r = uFocus.z*sqrt((float(i)+.5)/52.), a = float(i)*2.39996;
        vec4 s = textureLod(uWorld,uv+r*vec2(cos(a),sin(a))/uRes,0.);
        float b = iris(s.w);
        if (s.w < c.w) b = min(b,own*1.5); // the far never bleeds onto the near
        float w = smoothstep(r-1.5,r+1.5,b);
        light += min(s.rgb,vec3(6.))*w;
        total += w;
    }
    frag = vec4(light/total,1.);
}
