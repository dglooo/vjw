// The room and its air together, and how far out of focus each pixel is (in pixels, > 0 in front of the focus).
precision highp float;
uniform sampler2D uDeep, uHaze;
uniform float uSmoke;
out vec4 frag;
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, px = 1./vec2(textureSize(uHaze,0));
    vec4 w = textureLod(uDeep,uv,0.);
    // The air is half size: read it only from places as deep as this one.
    vec3 air = vec3(0.);
    float all = 1e-4;
    for (int i=0; i<4; i++) {
        vec4 h = textureLod(uHaze,uv+px*(vec2(i&1,i>>1)-.5)*1.2,0.);
        float k = 1./(.03+abs(h.a-w.a)/w.a);
        air += h.rgb*k;
        all += k;
    }
    vec3 c = w.rgb*exp(-.06*uSmoke*max(0.,w.a-1.))+air/all;
    float z = max(w.a,.05), b = uFocus.y*(uFocus.x-z)/z;
    frag = vec4(any(isnan(c)) || any(isinf(c)) ? vec3(0.) : min(c,vec3(24.)),clamp(b,-1.5*uFocus.y,1.5*uFocus.y));
}
