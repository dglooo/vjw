// МНОГОРУКОСТЬ · the flesh of an arm of the fan. The forearm and the hand are his own, out of the tape; the sleeve behind them is drawn.
precision highp float;
precision highp sampler2DArray;
in vec2 vAt, vHere;
flat in int vArm;
flat in float vOwn;
uniform vec4 uTip[ARMS];
uniform vec4 uLook[ARMS];
uniform vec4 uFrom[ARMS]; // on the tape: fingertips, the way the forearm points
uniform vec4 uHead[ARMS]; // on the tape: head x, crown, half its width; which way round
uniform sampler2DArray uTape;
uniform float uWide, uDark;
layout(location=0) out vec4 frag;
float bone(vec2 p, vec2 a, vec2 b, float r, float s) { vec2 q = p-a, w = b-a; float t = clamp(dot(q,w)/dot(w,w),0.,1.); return length(q-w*t)-mix(r,s,t); }
float meld(float a, float b, float k) { float h = max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
vec2 ray(float a) { return vec2(cos(a),sin(a)); }
float hand(vec2 p, float a, float open, float turn) {
    vec2 x = ray(a), y = vec2(-x.y,x.x)*turn, palm = x*.052;
    float d = bone(p,x*.012,palm+x*.012,.024,.031);
    for (int i=0; i<4; i++) {
        float k = float(i)-1.5, s = a+turn*(k*open*.24-.1*k*k*open-.25);
        vec2 root = palm+x*.03+y*k*.0175, knee = root+ray(s)*(.036-.003*k*k), tip = knee+ray(s-turn*(.05*k+.35*(1.2-open)))*(.041-.004*k*k);
        d = meld(d,min(bone(p,root,knee,.0095,.0086),bone(p,knee,tip,.0086,.0058)),.01);
    }
    vec2 root = x*.03-y*.022, tip = root+ray(a-turn*(.5+.55*open))*.052;
    return meld(d,min(bone(p,root,tip,.0125,.0105),bone(p,tip,tip+ray(a-turn*(.25+.45*open))*.03,.0105,.007)),.014);
}
void main() {
    vec4 look = uLook[vArm], from = uFrom[vArm], head = uHead[vArm];
    float k = uTip[vArm].z, a = vAt.x, v = vAt.y, px = pixel(.86);
    // The sleeve: a drawn limb with folds, up to the wrist.
    float fold = texture(uStuff,vec2(a*.9+float(vArm)*.13,v*.7)).r-.5, w = mix(.031,.064,smoothstep(.2,.8,a))+.009*exp(-pow((a-.42)/.13,2.))+.012*fold*smoothstep(.3,.5,a);
    float limb = smoothstep(px*1.2,-px*1.2,length(vec2(max(0.,.235-a),v))-w), n = clamp(v/w,-1.,1.), side = smoothstep(.45,1.,abs(n)), m, detail, palm = smoothstep(.36,.26,a);
    if (vOwn > .5) {
        vec2 d = from.zw, s = from.xy-d*a/k+vec2(d.y,-d.x)*head.w*v/k, uv = s/vec2(uWide,1.);
        vec4 g = texture(uTape,vec3(uv,uTip[vArm].w));
        vec2 q = (s-vec2(head.x,head.y+1.5*head.z))/head.z;
        float body = min(length(q/vec2(1.42,2.05))-1.,max(abs(q.x)-2.1,1.7-q.y)); // no second head, no second trunk
        float in_ = step(0.,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)))*smoothstep(.02,.3,body)*smoothstep(1.,.8,abs(v)/mix(.27,.075,smoothstep(.2,.38,a)))*smoothstep(.5,.36,a);
        m = smoothstep(.3,.7,g.r)*in_;
        detail = g.g;
        float edge = 1.-smoothstep(.35,.95,g.b);
        side = mix(side,edge,m*smoothstep(.5,.3,a));
    } else {
        float d = hand(vec2(.222-a,v)/1.5,-(.5+.3*sin(float(vArm/2)*2.4+uTime*.31))*head.w,.5+.3*sin(float(vArm/2)*1.7+uTime*.23),head.w)*1.5;
        m = smoothstep(px,-px,d);
        side = mix(side,smoothstep(-.013,-.001,d)*.7,smoothstep(.3,.2,a));
        // Light from above and from the sun, on every finger.
        vec2 lean = vec2(dFdx(d),dFdy(d));
        float round_ = smoothstep(-.02,-.001,d);
        detail = .5+.3*round_*dot(lean/max(length(lean),1e-5),normalize(vec2(uSun.xy-vHere)*.6+vec2(0.,.9)))-.12*(1.-round_)+.3*(texture(uStuff,vAt*2.2+float(vArm/2)*.1).r-.5);
    }
    limb *= mix(1.,smoothstep(.2,.33,a),vOwn);
    m = max(m,limb);
    // Old gestures go to dust, from the fingertips and from the skin inwards.
    float crumbs = texture(uStuff,vHere*1.7+float(vArm)*.21).a*.6+texture(uStuff,vHere*5.1).a*.4, gone = look.z*(.35+.65*smoothstep(.6,-.05,a))+.16*side;
    m *= smoothstep(gone-.05,gone+.1,crumbs+.18*(1.-look.z));
    float shine = palm*mix(.5,1.25,smoothstep(.25,.72,detail)), solid = look.x*mix(.5,.94,smoothstep(.95,.25,a))*smoothstep(1.25,.7,a);
    vec3 c = mix(vec3(.2,.009,.006),vec3(.4,.029,.015),sqrt(1.-n*n))*(1.+1.6*fold);
    c = mix(c,vec3(.74,.165,.1)*shine*shine,palm*mix(.85,1.,look.y));
    c += vec3(1.1,.17,.035)*side*side*mix(.34,1.1,look.y)*(.6+.4*palm)+vec3(1.4,.4,.1)*look.y*side*side*side*.6;
    c = mix(c,vec3(1.2,.24,.05)*pow(side,3.),uDark);
    frag = vec4(c,1.)*clamp(m*solid,0.,1.);
}
