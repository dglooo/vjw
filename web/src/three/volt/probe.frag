// The outline of the person, row by row from the top: both ends of the widest stretch where somebody is, in 16 bits each.
precision highp float;
uniform sampler2D uNow;
uniform vec2 uRes;
out vec4 frag;
void main() {
    float v = gl_FragCoord.x/uRes.x, a = 0., b = 0., from = -1.;
    for (int i=0; i<=224; i++) {
        float u = (float(i)+.5)/224.;
        bool is = i < 224 && textureLod(uNow,vec2(u,v),0.).r > .5;
        if (is && from < 0.) from = u;
        if (!is && from >= 0.) {
            if (u-from > b-a) { a = from; b = u-1./224.; }
            from = -1.;
        }
    }
    frag = vec4(floor(a*255.),floor(fract(a*255.)*255.),floor(b*255.),floor(fract(b*255.)*255.))/255.;
}
