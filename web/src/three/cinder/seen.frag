// What the scene knows of the person: r the mask, g mask × light, b the light of the whole picture. Row 0 is the top.
// Without a person it draws one: somebody of ash, who slowly lifts a hand.
precision highp float;
uniform sampler2D uMask, uImage, uWas;
uniform vec2 uRes;
uniform float uLive, uKeep, uPose, uWide;
out vec4 frag;
float bone(vec2 p, vec2 a, vec2 b, float r, float s) {
    vec2 q = p-a, w = b-a;
    float t = clamp(dot(q,w)/dot(w,w),0.,1.);
    return length(q-w*t)-mix(r,s,t);
}
float meld(float a, float b, float k) { float h = max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
vec2 ray(float a) { return vec2(cos(a),sin(a)); }
float hand(vec2 p, vec2 wrist, float a, float open, float turn) {
    vec2 x = ray(a), y = vec2(-x.y,x.x)*turn, palm = wrist+x*.052;
    float d = bone(p,wrist+x*.012,palm+x*.012,.026,.034);
    for (int i=0; i<4; i++) {
        float k = float(i)-1.5, s = a+turn*k*open*.24;
        vec2 root = palm+x*.03+y*k*.0185, knee = root+ray(s)*(.036-.003*k*k), tip = knee+ray(s-turn*.05*k)*(.041-.004*k*k);
        d = meld(d,min(bone(p,root,knee,.0105,.0098),bone(p,knee,tip,.0098,.0075)),.012);
    }
    vec2 root = wrist+x*.03-y*.024, tip = root+ray(a-turn*(.5+.55*open))*.058;
    return meld(d,min(bone(p,root,tip,.0135,.0115),bone(p,tip,tip+ray(a-turn*(.25+.45*open))*.032,.0115,.0085)),.016);
}
float somebody(vec2 p) {
    float t = uPose, sway = .014*sin(t*.61)+.008*sin(t*1.07+1.), nod = .1*sin(t*.43+.6);
    p.x -= sway*(1.2+p.y);
    vec2 q = p-vec2(.012*sin(t*.37),.305);
    q = mat2(cos(nod),sin(nod),-sin(nod),cos(nod))*q;
    float head = length(q*vec2(1.,.79)+vec2(0.,.012*step(q.y,0.)))-.083, jaw = length(q-vec2(0.,-.055))-.06;
    float d = meld(meld(head,jaw,.05),bone(p,vec2(0.,.2),vec2(0.,.1),.047,.056),.03);
    float trunk = bone(p,vec2(-.115,.045),vec2(.115,.045),.075,.075);
    trunk = meld(trunk,bone(p,vec2(-.075,-.06),vec2(-.06,-.6),.1,.09),.08);
    trunk = meld(trunk,bone(p,vec2(.075,-.06),vec2(.06,-.6),.1,.09),.08);
    d = meld(d,trunk,.09);
    // One arm goes up with an open hand, the other hangs and only breathes.
    float lift = .5+.5*sin(t*.31-.6), reach = .5+.5*sin(t*.47+1.1), s = 3.3+.42*(1.-lift)+.12*sin(t*.53), e = 1.95+.5*(1.-lift)-.35*reach;
    vec2 shoulder = vec2(-.17,.05), elbow = shoulder+ray(s)*.255, wrist = elbow+ray(e)*.235;
    float arm = meld(bone(p,shoulder,elbow,.058,.042),bone(p,elbow,wrist,.042,.027),.025);
    d = meld(d,min(arm,1.25*hand(wrist+(p-wrist)/1.25,wrist,e-.12+.2*sin(t*.41),.62+.5*reach,-1.)),.05);
    float o = -1.18+.1*sin(t*.39), f = -1.75-.25*lift;
    vec2 far = vec2(.175,.04), low = far+ray(o)*.27, end = low+ray(f)*.23;
    d = meld(d,meld(bone(p,far,low,.058,.042),bone(p,low,end,.041,.028),.025),.05);
    return min(d,hand(p,end,f,.25,1.));
}
void main() {
    vec2 uv = gl_FragCoord.xy/uRes, e = .5/uRes;
    float mask, light;
    if (uLive > .5) {
        mask = light = 0.;
        for (int i=0; i<4; i++) {
            vec2 q = uv+e*vec2(i%2==0 ? -.5 : .5,i<2 ? -.5 : .5);
            mask += texture(uMask,q).r*.25;
            light += dot(texture(uImage,q).rgb,vec3(.2126,.7152,.0722))*.25;
        }
        mask = smoothstep(.3,.75,mask);
    } else {
        float d = somebody(vec2((uv.x-.5)*uWide,.5-uv.y));
        mask = smoothstep(.004,-.004,d);
        light = .5+.2*(1.-uv.y);
    }
    vec4 was = texture(uWas,uv);
    mask = mix(mask,was.r,uKeep);
    light = mix(light,was.b,uKeep);
    frag = vec4(mask,mask*light,light,1.);
}
