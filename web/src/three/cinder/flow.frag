// How the picture moved between two camera frames (Lucas–Kanade, one level of a pyramid). xy: uv per camera frame,
// z: how hard it moves, remembered for a while.
precision highp float;
uniform sampler2D uNow, uWas, uCoarse, uPast;
uniform vec2 uRes;
uniform float uLevel, uFade, uWide;
out vec4 frag;
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, e = 1./uRes, d = texture(uCoarse,uv).xy;
    float xx = 0., xy = 0., yy = 0., xt = 0., yt = 0., own = textureLod(uNow,uv,uLevel).r;
    for (int j=-2; j<=2; j++) for (int i=-2; i<=2; i++) {
        vec2 q = uv+vec2(i,j)*e;
        vec2 c = textureLod(uNow,q,uLevel).rb, r = textureLod(uNow,q+vec2(e.x,0.),uLevel).rb, l = textureLod(uNow,q-vec2(e.x,0.),uLevel).rb;
        vec2 u = textureLod(uNow,q+vec2(0.,e.y),uLevel).rb, o = textureLod(uNow,q-vec2(0.,e.y),uLevel).rb, was = textureLod(uWas,q-d,uLevel).rb;
        // The outline counts as well as the light: a dark sleeve on a dark wall still moves.
        vec2 w = vec2(.35,1.)*exp(-.22*float(i*i+j*j))*mix(1.,.25,abs(c.x-own)), gx = .5*(r-l), gy = .5*(u-o), gt = c-was;
        xx += dot(w,gx*gx);
        xy += dot(w,gx*gy);
        yy += dot(w,gy*gy);
        xt += dot(w,gx*gt);
        yt += dot(w,gy*gt);
    }
    xx += 6e-4;
    yy += 6e-4;
    vec2 v = -vec2(yy*xt-xy*yt,xx*yt-xy*xt)/(xx*yy-xy*xy);
    v *= min(1.,1.5/max(1e-4,length(v)));
    d += v*e;
    // Only a motion that explains the picture better than none counts: a chest does not follow the arm in front of it.
    float still = 4e-3, moved = 4e-3;
    for (int j=-1; j<=1; j++) for (int i=-1; i<=1; i++) {
        vec2 q = uv+vec2(i,j)*e, c = textureLod(uNow,q,uLevel).rb;
        still += dot(vec2(.35,1.),abs(c-textureLod(uWas,q,uLevel).rb));
        moved += dot(vec2(.35,1.),abs(c-textureLod(uWas,q-d,uLevel).rb));
    }
    d *= smoothstep(1.,.75,moved/still);
    float speed = length(d*vec2(uWide,1.));
    frag = vec4(d,max(speed*smoothstep(.2,.6,own),texture(uPast,uv-d).z*uFade),1.);
}
