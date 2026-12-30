// Blackened steel. Cold light only on what is machined, wet or worn; the acid light comes out of the gaps and climbs the sides.
precision highp float;
precision highp int;
uniform sampler2D uTop, uSide;
uniform highp sampler2D uVeil;
uniform vec4 uPool; // a lit shaft that one top mirrors: where, how large, how bright
uniform vec4 uMist; // z, w: the low haze, how bright and how high
uniform vec3 uKey; // where the cold light hangs
uniform vec2 uCold; // how much of it reaches the tops, the sides
uniform float uAcid, uFar; // the light under the field, how far one can see
flat in vec4 vLot, vTops;
flat in vec3 vLit, vFace;
in vec3 vP;
in vec2 vAt;
out vec4 frag;
// One long soft light and a small hard one beside it; the rest of the hall is black.
float sky(vec3 d, float soft) {
    float c = dot(d,uKey);
    if (c < .08) return 0.;
    vec3 u = normalize(vec3(-uKey.z,0.,uKey.x)), v = cross(u,uKey);
    vec2 q = vec2(dot(d,u),dot(d,v))/c, e = smoothstep(vec2(.8,.15)+soft,vec2(.8,.15)-soft,abs(q)), p = (q-vec2(-.5,.24))/(vec2(.12,.07)+.6*soft);
    // Low over the horizon the hall is not quite black: the furthest tops mirror that.
    return e.x*e.y*(.35+.65*exp(-1.6*dot(q,q)))+min(3.,.03/(.012+soft*soft))*exp(-dot(p,p))+.34*smoothstep(-.01-.8*min(soft,.2),.04+.8*min(soft,.2),d.y)*exp(-6.*max(0.,d.y));
}
// Light from a gap on the steel beside it: hard at the foot, thin further up. Below the foot it is the shaft itself, and it only gets brighter far down.
float rake(float d) { return d > 0. ? .28*exp(-d/.15)+.015*exp(-d/.8) : .295+.55*(1.-exp(1.7*d))+.7*(1.-exp(.085*d)); }
// From some depth on the light is everywhere.
uniform vec4 uDeep; // where that begins, over how many units it comes, how bright; how much the gaps, too, wait for that depth
float deep(float y) { return y < uDeep.x ? 1.-exp((y-uDeep.x)/uDeep.y) : 0.; }
float line(float e, float w) {
    float px = max(fwidth(e),1e-5), q = max(w,.75*px);
    return smoothstep(q+.5*px,q-.5*px,e)*min(1.,w/q);
}
// The haze that lies on the ground throws light of its own at what stands in it.
float glowing(vec2 at, float spread) { return textureLod(uVeil,(at+.5)/128.,spread).y; }
// Where the field falls away behind a pillar, its upper edge stands against the light: the bright line along whatever rises.
float against(float h, vec3 V) {
    vec2 on = -normalize(V.xz), back = vP.xz+2.*on;
    return smoothstep(.2,1.,h-cell(beside(back.x,int(round(back.y)))).x)*smoothstep(8.,13.,distance(vP,uEyeAt))*exp(-max(0.,h-2.)/4.)*glowing(vP.xz+5.*on,3.);
}
// What a top mirrors: the side of a taller neighbour with the light on it, or the open hall (y = 0). Rough steel mirrors it blurred.
vec2 mirrored(ivec2 c, vec3 P, vec3 r, float blur) {
    vec2 go = sign(r.xz), sum = vec2(0.);
    float was = vP.y;
    for (int i=0; i<5 && sum.y<.97; i++) {
        vec2 t = (vec2(c)+vec2(off(c.y),0.)+.5*go-P.xz)/(r.xz+go*1e-5);
        bool x = t.x < t.y;
        float k = max(0.,x ? t.x : t.y), y = P.y+r.y*k, soft = .004+blur*k;
        ivec2 o = x ? c+ivec2(int(go.x),0) : beside(P.x+r.x*k,c.y+int(go.y));
        float far = cell(o).x, cover = (1.-sum.y)*smoothstep(-soft,soft,far-y);
        if (cover > 0.) sum += cover*vec2(rake(y-was)*(x ? cell(min(c,o)).y : cell(go.y > 0. ? c : o).z),1.);
        was = far;
        c = o;
    }
    return sum;
}
#ifdef TOPS
vec2 look(vec3 V) {
    ivec2 c = beside(vP.x,int(round(vP.z)));
    float half_ = .5-uGap*(.8+.5*vLot.x), turn = floor(vLot.x*3.99)*1.5708, px = fwidth(vAt.x)+fwidth(vAt.y);
    mat2 m = mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
    vec2 uv = m*vAt*.42+vLot.yz*9., q = vAt-(vLot.zw-.5)*1.3;
    vec4 s = texture(uTop,uv), chip = texture(uTop,uv*9.3+.1);
    // The rim is chipped: small bites that reach into the top.
    float e = half_-max(abs(vAt.x),abs(vAt.y))-.008*smoothstep(.56,.68,chip.x), r = length(q)+1e-4, wiped = smoothstep(.3,.7,s.z);
    vec2 o = q/r;
    // What the cutter left: hair lines, worn away in most places. Over them scratches from everywhere.
    float line_ = smoothstep(.6,.84,texture(uSide,vec2(r*.5+vLot.w,.3*o.x+vLot.y)).r)*smoothstep(.4,.65,s.z), away = distance(vP,uEyeAt), fine = .2+.8*smoothstep(1.,2.6,away), cut = (line_+1.7*s.y)*fine; // too near a scratch would be a stroke of chalk
    // No top is quite plane, and no two are alike: near the lens the light gathers in one part of it, the rest stays black. In a closed floor they lie even.
    float close = 1.-smoothstep(4.,11.,away);
    vec2 bow = (vLot.xw-.5)*(.12+.26*close)+close*vAt*(.1+.45*fract(7.*vLot.y))*smoothstep(.1,.6,abs(vP.y));
    vec3 N0 = normalize(vec3(bow.x,1.,bow.y)), R0 = reflect(-V,N0);
    float grazing = pow(1.-clamp(V.y,0.,1.),4.);
    float sheen = sky(R0,.16+.2*s.z)+.5*sky(reflect(-V,normalize(N0+vec3(o.x,0.,o.y)*.07*(s.w-.2))),.5);
    float cold = mix(.25,.34,close)*sheen*sheen*(.5+1.5*grazing)*(.12+wiped)*(.4+.4*s.w+1.9*cut)+mix(.05,.026,close)*sky(R0,.9)*(.2+wiped)*(.55+.35*s.w+1.2*cut)+mix(.012,.006,close)*s.y+.002*(.5+s.z);
    vec2 g = mirrored(c,vP,R0,.35);
    cold *= 1.-.7*g.y;
    float haze = glowing(vP.xz+R0.xz*2.2,1.5)*exp(-max(0.,vP.y)/9.)*smoothstep(1.,9.,away);
    float acid = (g.x*(.03+.35*grazing)+.55*haze*grazing*grazing)*(.45+.7*wiped+.8*cut)+uDeep.z*deep(vP.y)*(.3+wiped)*(.7+.5*cut);
    acid += 2.6*against(vP.y,V)*pow(1.-clamp(V.y,0.,1.),3.)*(.4+.6*wiped+.6*cut);
    vec2 on = -normalize(V.xz);
    vec2 to = vP.xz-uPool.xy, pool = vec2(dot(to,vec2(-on.y,on.x)),.4*dot(to,on))/uPool.z;
    acid += uPool.w*exp(-dot(pool,pool))*(.25+1.1*wiped+.6*cut);
    // Oil lies on it, black and smooth. Only where its wet edge leans to the light it glints.
    float level = .615+.09*vLot.w, oil = smoothstep(level,level+.006+px*.1,s.x);
    if (oil > 0.) {
        vec2 h = vec2(texture(uTop,uv+vec2(.0009,0.)).x,texture(uTop,uv+vec2(0.,.0009)).x)-s.x, rim = (h*m)*smoothstep(level+.05,level,s.x)*46.;
        vec3 N = normalize(N0+vec3(-rim.x,0.,-rim.y)), R = reflect(-V,N);
        float F = .05+.95*pow(1.-max(0.,dot(N,V)),5.), bent = min(1.,length(rim)*3.);
        vec2 w = mirrored(c,vP,vec3(R.x,max(.02,R.y),R.z),.04);
        cold = mix(cold,(1.-w.y)*sky(R,.03)*F*(.4+3.*bent*smoothstep(.45,.8,chip.w))+.0012,oil);
        acid = mix(acid,w.x*min(1.,F*2.+.03)+.5*haze*grazing*grazing+uPool.w*exp(-dot(pool,pool))*.35+.5*bent*bent*smoothstep(.62,.9,chip.w)*glowing(vP.xz,2.5),oil);
    }
    // The bevel is worn bright, but not everywhere; towards an open gap it is acid.
    bool x = abs(vAt.x) > abs(vAt.y);
    ivec2 n = x ? ivec2(int(sign(vAt.x)),0) : ivec2(0,int(sign(vAt.y))), by = x ? c+n : beside(vP.x,c.y+n.y);
    float lit = x ? cell(min(c,by)).y : cell(n.y > 0 ? c : by).z;
    float worn = smoothstep(.36,.66,texture(uTop,uv*2.1+.4).z), edge = line(max(0.,e),.003+.005*worn), nh = cell(by).x;
    vec3 B = normalize(vec3(n.x,1.4,n.y));
    cold = mix(cold,(.05+.7*sky(reflect(-V,B),.7))*(.12+1.9*worn*worn)*(.6+.8*chip.w)*fine,edge)*smoothstep(-.012,-.002,e);
    float drop_ = max(0.,vP.y-nh);
    acid += exp(-.03*distance(vP,uEyeAt))*(edge*(.05+.25*exp(-drop_/1.6))+.05*exp(-max(0.,e)/.05)*rake(drop_))*lit*step(nh,vP.y+.02)*(.3+worn);
    return vec2(cold*uCold.x,acid);
}
#else
vec2 look(vec3 V) {
    float h = vTops.x, y = vP.y, half_ = .5-uGap*(.8+.5*vLot.x), hn = vTops.y, lit = vLit.x, a = vAt.x;
    if (vFace.x == 0.) { // in front stand two of the next row
        int go = int(vFace.z), z = int(round(vP.z-.5*vFace.z));
        ivec2 o = beside(vP.x,z+go);
        hn = cell(o).x;
        lit = cell(go > 0 ? beside(vP.x,z) : o).z*(.35+.9*vLot.y);
    }
    float foot = min(h,hn), d = y-foot;
    vec2 uv = vec2(a*.62+vLot.z*7.+vFace.x*.31,(y-h)*.13+vLot.w*5.);
    vec4 s = texture(uSide,uv);
    float broad = texture(uSide,vec2(uv.x*.6+.3,uv.y*.5)).y, brushed = (.8+.3*s.x)*mix(.6,1.2,smoothstep(.3,.7,broad))*mix(.5,1.15,smoothstep(.3,.66,s.z));
    float run = s.w*smoothstep(2.4,.2,vAt.y);
    // A side seen edge-on is thinner than a pixel: then only its mean counts.
    float thin = min(1.,fwidth(a)), l = mix(clamp(half_+a,0.,1.),.4,thin), r = mix(clamp(half_-a,0.,1.),.4,thin), w = .022+.3*thin;
    float corner = min(l,r), deep_ = 1.+.55*clamp(h-hn,0.,4.), acid; // out of a deep shaft it climbs higher
    if (uDeep.w > 0.) { // in the fall the light climbs in tongues: every streak of the brushing carries it to a height of its own
        float reach = (.3+1.1*smoothstep(.3,.75,s.y)+3.*pow(smoothstep(.52,.86,s.x),2.)*smoothstep(.35,.6,broad)+.8*exp(-corner/.1))*deep_;
        acid = rake(d > 0. ? d/reach : d)*lit*(1.+.6*exp(-corner/.1))*(d > 0. ? brushed*(1.-.75*run) : brushed);
    } else { // dark steel first: the light stays low, and only along the corners it runs up in broken streaks
        float rim = exp(-corner/.07), streak = smoothstep(.45,.78,s.x)*smoothstep(.35,.6,broad), reach = (.75+.5*s.y+2.6*rim*streak)*deep_;
        acid = rake(d > 0. ? d/reach : d)*lit*(d > 0. ? (.3+.9*rim+1.1*rim*streak)*(.75+.5*s.z)*(1.-.5*run) : .85+.3*s.x)*(.3+.7*exp(-max(0.,y)/5.));
        acid += uMist.z*glowing(vP.xz+.7*vFace.xz,1.)*exp(-max(0.,y)/uMist.w)*step(0.,d)*(.05+.12*rim+.1*streak)*(1.-.6*run); // and from the haze it stands in
    }
    // Where a gap opens into a shaft its mouth is darker than its depth.
    vec2 mouth = smoothstep(.1,1.2,y-vTops.zw);
    if (d < 0.) acid *= mix(1.,.1+.9*smoothstep(0.,.75,l),mouth.x)*mix(1.,.1+.9*smoothstep(0.,.75,r),mouth.y);
    // Round the corner comes the light of the crossing gap: only the worn edge catches it.
    acid += .022/w*(exp(-l/w)*rake(y-min(h,vTops.z))*vLit.y+exp(-r/w)*rake(y-min(h,vTops.w))*vLit.z)*(.25+.6*s.x)*smoothstep(.0,.3,vAt.y+.1);
    if (uDeep.w > 0.) { // in the fall: the gaps are lit from below only, and the cutter's stops run past as rings of light
        float stop_ = abs(fract(y*.29+vLot.w*7.)-.5)/.29, lip = line(stop_,.02+.03*s.z);
        acid = acid*(.05+1.1*deep(y))+lip*(.03+.5*deep(y+7.))*(.3+1.4*s.x);
    }
    acid += uDeep.z*deep(y)*brushed*(1.-.7*run);
    if (vAt.y < .4) acid += 2.8*against(h,V)*exp(-vAt.y/.045);
    float hair = smoothstep(.7,.9,s.x), open = exp(-max(0.,-d)*2.2), cold = (.016*exp(-vAt.y/.7)+.0045)*(.75+.5*s.x)*mix(.55,1.35,smoothstep(.25,.7,s.z))*(.7+1.6*hair)*(1.-.45*run)*open;
    float worn = smoothstep(.36,.66,s.z), edge = line(vAt.y,.003+.005*worn);
    vec3 B = normalize(vec3(vFace.x,1.4,vFace.z));
    cold += uDeep.w*.02*exp(-abs(y-uEyeAt.y+2.5)/3.)*brushed*brushed*(.1+2.2*broad*broad*s.y); // a cold light falls with the lens
    cold = mix(cold,(.05+.6*sky(reflect(-V,B),.7))*(.12+1.9*worn*worn),edge*step(-.02,d));
    return vec2(cold*uCold.y,acid);
}
#endif
void main() {
    vec3 V = normalize(uEyeAt-vP);
    vec2 c = look(V);
#ifdef TOPS // At the bottom lies the light itself.
    c.y += smoothstep(-34.,-44.,vP.y)*(.5+1.5*texture(uTop,vAt*.42+vLot.yz*9.).z);
#endif
    float z = dot(vP-uEyeAt,uLook[2]);
    c *= exp(-pow(z/uFar,2.));
    frag = seen(c.x,c.y*uAcid,z);
}
