// Blackened steel. Cold light only on what is machined, wet or worn; the acid light comes out of the gaps and climbs the sides.
precision highp float;
precision highp int;
uniform sampler2D uTop, uSide;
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
    vec2 q = vec2(dot(d,u),dot(d,v))/c, e = smoothstep(vec2(.24,.1)+soft,vec2(.24,.1)-soft,abs(q)), p = (q-vec2(-.5,.24))/(vec2(.12,.07)+.6*soft);
    // Low over the horizon the hall is not quite black: the furthest tops mirror that.
    return e.x*e.y*(.35+.65*exp(-1.6*dot(q,q)))+min(3.,.03/(.012+soft*soft))*exp(-dot(p,p))+.34*smoothstep(-.02,.05,d.y)*exp(-6.*max(0.,d.y));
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
    float half_ = .5-uGap*(.8+.5*vLot.x), turn = floor(vLot.x*3.99)*1.5708, e = max(0.,half_-max(abs(vAt.x),abs(vAt.y))), px = fwidth(vAt.x)+fwidth(vAt.y);
    mat2 m = mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
    vec2 uv = m*vAt*.42+vLot.yz*9., q = vAt-(vLot.zw-.5)*1.6;
    vec4 s = texture(uTop,uv);
    float r = length(q)+1e-4;
    vec2 o = q/r;
    float ring = texture(uSide,vec2(r*.9+vLot.w,.4*o.x)).r, cut = smoothstep(.72,.95,texture(uSide,vec2(r*.22+vLot.x,.5*o.y)).r);
    vec3 N0 = normalize(vec3((vLot.x-.5)*.11,1.,(vLot.w-.5)*.11));
    // The cutter left rings: their slopes spread the light along the radius, never along the groove.
    float cold = 0., rough = .05+.22*s.z*s.z;
    for (int i=-2; i<3; i++) {
        float k = float(i);
        cold += sky(reflect(-V,normalize(N0+vec3(o.x,0.,o.y)*(k*.03+.16*(ring-.5)))),rough)*exp(-.32*k*k);
    }
    cold *= 1.6*smoothstep(.5,3.4,cold); // steel, not stone: what is not bright is dark
    float grazing = pow(1.-max(0.,V.y),4.), dirt = smoothstep(.2,.75,s.z);
    cold *= .2*(.5+1.6*grazing)*mix(.05,1.8,dirt*dirt)*(.34+.2*ring*ring+1.7*cut)*(.8+.4*s.w);
    cold += .2*s.y*(sky(reflect(-V,N0),.9)+.06);
    vec2 g = mirrored(c,vP,reflect(-V,N0),.35);
    cold = cold*(1.-.7*g.y)+.002*(.5+s.z);
    float acid = g.x*(.05+.35*grazing)*(.4+.9*dirt)+uDeep.z*deep(vP.y)*(.2+dirt)*(.6+.6*ring);
    // Oil lies on it, black and smooth; its rim bends what it mirrors.
    float level = .62+.09*vLot.w, oil = smoothstep(level,level+.018+px*.2,s.x);
    if (oil > 0.) {
        vec2 h = vec2(texture(uTop,uv+vec2(.0016,0.)).x,texture(uTop,uv+vec2(0.,.0016)).x)-s.x, rim = (h*m)*smoothstep(level+.09,level,s.x)*34.;
        vec3 N = normalize(N0+vec3(-rim.x,0.,-rim.y)), R = reflect(-V,N);
        float F = .05+.95*pow(1.-max(0.,dot(N,V)),5.);
        vec2 w = mirrored(c,vP,vec3(R.x,max(.02,R.y),R.z),.04);
        cold = mix(cold,(1.-w.y)*sky(R,.05)*F*(.45+2.6*min(1.,length(rim)*4.))+.0015,oil);
        acid = mix(acid,w.x*min(1.,F*2.+.03),oil);
    }
    // The rim is worn bright. Whatever way it leans it finds some light; towards an open gap it is acid.
    bool x = abs(vAt.x) > abs(vAt.y);
    ivec2 n = x ? ivec2(int(sign(vAt.x)),0) : ivec2(0,int(sign(vAt.y))), by = x ? c+n : beside(vP.x,c.y+n.y);
    float lit = x ? cell(min(c,by)).y : cell(n.y > 0 ? c : by).z;
    float worn = texture(uTop,uv*1.7+.4).z, edge = line(e,.004+.02*worn*worn), nh = cell(by).x;
    vec3 B = normalize(vec3(n.x,1.4,n.y));
    cold = mix(cold,(.05+.6*sky(reflect(-V,B),.7))*(.1+2.4*worn*worn),edge);
    float drop_ = max(0.,vP.y-nh);
    acid += exp(-.03*distance(vP,uEyeAt))*(edge*(.05+.25*exp(-drop_/1.6))+.05*exp(-e/.05)*rake(drop_))*lit*step(nh,vP.y+.02)*(.3+worn);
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
    // The light climbs in tongues: every streak of the brushing carries it to a height of its own.
    float reach = .3+1.1*smoothstep(.3,.75,s.y)+3.*pow(smoothstep(.52,.86,s.x),2.)*smoothstep(.35,.6,broad)+.8*exp(-min(l,r)/.1);
    reach *= 1.+.55*clamp(h-hn,0.,4.); // out of a deep shaft it climbs higher
    float acid = rake(d > 0. ? d/reach : d)*lit*(1.+.6*exp(-min(l,r)/.1));
    acid *= d > 0. ? brushed*(1.-.75*run) : brushed;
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
    float open = exp(-max(0.,-d)*2.2), cold = (.013*exp(-vAt.y/.5)+.0024)*(.65+.7*s.x)*mix(.4,1.4,s.z)*(1.-.6*run)*open;
    float edge = line(vAt.y,.004+.016*s.z*s.z);
    vec3 B = normalize(vec3(vFace.x,1.4,vFace.z));
    cold += uDeep.w*.02*exp(-abs(y-uEyeAt.y+2.5)/3.)*brushed*brushed*(.1+2.2*broad*broad*s.y); // a cold light falls with the lens
    cold = mix(cold,(.05+.6*sky(reflect(-V,B),.7))*(.1+2.4*s.y*s.y),edge*step(-.02,d));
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
