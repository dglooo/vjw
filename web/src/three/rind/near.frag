// An eighth of the size: how far every bundle of rays can go before anything is near.
precision highp float;
precision highp int;
out vec4 frag;
void main() {
    vec3 d = ray(gl_FragCoord.xy/uRes*2.-1.);
    float t = .04, was = t, wide = 4.*uTan.y/uRes.y;
    for (int i=0; i<120; i++) {
        float s = scene(uEyeAt+d*t);
        if (s<0.) t = was;
        if (s<t*wide || t>uFar) break;
        was = t;
        t += .45*(s-t*wide*.5);
    }
    frag = vec4(t*.97-.03,0.,0.,1.);
}
