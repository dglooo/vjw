uniform sampler2D uField, uStuff, uSlope, uNoise;
uniform vec3 uEyeAt, uThroat; // uThroat: squeeze, its age, twist
uniform mat3 uLook;
uniform vec2 uTan, uBend;
uniform float uFar, uHoleA, uHoleB, uHigh;
const float THICK = .1;
float inside, height; // of the last sample: how far behind the edge of its leaf, how high over the bark

float over(vec3 p) { vec2 b = p.xz-uEyeAt.xz; return p.y+dot(uBend,b*b); } // the trunk is round
float bark(vec3 p) {
    vec4 f = textureLod(uField,toMap(p.xz),0.);
    height = over(p);
    float y = height-f.y, h = f.x, k = floor((y+DEEP)/DY);
    float d = (y-h+1.1*DY)*min(1.,f.z*2.2);
    inside = 1.;
    for (int i=0; i<2; i++) {
        float n = k+float(i), top = n*DY-DEEP;
        vec4 t = textureLod(uStuff,p.xz*.27+vec2(n*.381+y*.31,n*.617-y*.07),0.);
        float m = (h-top)*f.z+(t.z-.5)*(.26+.3*f.z)+.05*(t.x-.45)-.15*f.z;
        top += (.02+.07*t.w)*exp(-max(m,0.)/.06);
        vec2 e = vec2(-m,abs(y-top+THICK*.5)-THICK*.5)+.014;
        float s = length(max(e,0.))+min(max(e.x,e.y),0.)-.014;
        if (s<d) { d = s; inside = m; }
    }
    return max(d,max(height-uHigh,.8*(y-f.w)-.22)); // nothing stands higher
}
// Below the bark: the hollow of the tree. Torn leaves of wood, one under the other, each with its own ragged hole.
const float LEAF = .62;
vec2 axis(float s) { return vec2(2.3*sin(s*.19),1.9*sin(s*.14+.4)-.74)*smoothstep(3.,10.,s); } // it winds, so the fire stays behind the next bend
float hollow(vec3 p) {
    float s = -p.y-SILL, d = 1e3, i = floor(s/LEAF);
    vec2 q = p.xz-axis(s);
    float r = length(q), a = atan(q.y,q.x)/6.28319, widest = 0.;
    inside = 1.;
    for (int j=0; j<2; j++) {
        float k = max(0.,i+float(j));
        vec4 w = texelFetch(uNoise,ivec2(int(k)&255,77),0);
        float narrow = 1./(1.+.085*k), lens = abs(q.x)-uHoleA*narrow*max(0.,1.-q.y*q.y/(LID*LID*narrow)), pulse = k*.55-uThroat.y*9.;
        float big = uHoleB*(1.+.36*(w.y-.5)+.17*sin(6.28319*(2.*a+w.z)))*(1.-uThroat.x*exp(-pulse*pulse*.2));
        float turn = a+uThroat.z*(w.x-.5);
        vec4 t = textureLod(uStuff,vec2(turn*2.+w.z,r*.12+w.w*3.),1.5);
        float split = textureLod(uStuff,vec2(turn*6.+w.w,r*.1+w.x*3.),1.5).x; // splinters point inwards
        float clear = length(p.xz-uEyeAt.xz)-1.05+max(0.,abs(p.y-uEyeAt.y)-1.6); // no leaf closes over the lens
        float m = min(mix(lens,r-big,smoothstep(7.,13.,k)),clear)+1.1*(t.z-.5)+mix(.12,.42,smoothstep(3.,12.,k))*(split-.42);
        float curl = (.75*w.x-.2)*exp(-max(m,0.)/.4)+.1*(t.w-.5);
        vec2 e = vec2(-m,abs(s-(k+.5)*LEAF+curl)-.012-.05*w.y*w.y);
        float x = length(max(e,0.))+min(max(e.x,e.y),0.);
        if (x<d) { d = x; inside = m; }
        widest = max(widest,big);
    }
    return min(d,mix(9.,widest+.75-r,smoothstep(2.,8.,s)));
}
float scene(vec3 p) {
    float h = over(p)+SILL;
    return h > 0. ? min(bark(p),h+.12) : hollow(p);
}
vec3 ray(vec2 uv) { return normalize(uLook*vec3(uv*uTan,1.)); }
