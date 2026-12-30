// Where every flake is. It sits on the person and is carried along; a blow, the wind or a fast hand takes it off; it hangs,
// and comes home to a seat that has moved on.
precision highp float;
uniform sampler2D uNow, uCrowd; // r: the mask, with mips; how many layers lie where
uniform sampler2D uA, uB, uC, uD; // place + hold · speed + seconds in the air · seat, size, patience · slope, kind
uniform vec4 uWindow; // where the person is in the picture
uniform vec4 uBlow; // a blow: its middle and reach
uniform vec4 uBase; // the lens has cut to a body of another size, somewhere else: everything in the air goes with it
uniform vec3 uShove, uWind, uAt; // what it does; the wind; from where a burst comes
uniform vec2 uCarry; // camera frames that pass now, and in a second
uniform float uDt, uStep, uFresh, uGrip, uHome, uCall, uStop, uSwell, uBurst, uHang, uFling, uGust, uFirst, uBack, uPart, uRoot;
layout(location=0) out vec4 oA;
layout(location=1) out vec4 oB;
layout(location=2) out vec4 oC;
layout(location=3) out vec4 oD;
// How well a place is covered, 1: as it should be.
float full(vec2 q, float id) {
    vec2 layers = textureLod(uCrowd,q,0.).xy;
    return (id < uFirst ? layers.y/2.4 : layers.x/9.)/(textureLod(uNow,q,4.).r+.05);
}
bool seated(float id, int tries, inout vec2 seat) {
    for (int k=0; k<tries; k++) {
        vec4 r = hash4(id*.3171+float(k)*3.77+mod(uStep,997.)*11.31+1.);
        vec2 q = uWindow.xy+(uWindow.zw-uWindow.xy)*r.xy;
        vec4 m = textureLod(uRelief,q,0.);
        // Where little lies there is room; what the wind has already taken gets few of them.
        if (m.b > .5 && (id > uFirst || leaf(m.a) > .04) && r.w > .72*torn(point(q,0.)) && r.z < .3*(1.-smoothstep(.4,1.,full(q,id)))) { seat = q; return true; }
    }
    return false;
}
// A hand is faster than any flow can follow. A seat that has lost the body runs to its nearest part.
vec2 chase(vec2 q) {
    vec2 px = 1./vec2(textureSize(uNow,0));
    for (int k=0; k<4 && textureLod(uRelief,q,0.).b < .5; k++) for (int l=1; l<6; l++) {
        float r = exp2(float(l)), at = float(l);
        if (textureLod(uNow,q,at).r < .06) continue;
        vec2 e = r*px, g = vec2(textureLod(uNow,q+vec2(e.x,0.),at).r-textureLod(uNow,q-vec2(e.x,0.),at).r,textureLod(uNow,q+vec2(0.,e.y),at).r-textureLod(uNow,q-vec2(0.,e.y),at).r);
        q += g/max(length(g),.02)*e*.8;
        break;
    }
    return q;
}
// The storm: one long current with slow coils in it.
vec3 storm(vec3 p, vec4 h) {
    vec2 q = p.xy/uStand.z*.55+vec2(-.35*uTorn.x*uAge,.05*uAge);
    vec4 wide = noiseAt(q+3.), fine = noiseAt(q*3.1+wide.rg*1.3+9.);
    vec3 coil = vec3(wide.r-.5,wide.g-.5,wide.b-.5)*2.6+vec3(fine.g-.5,fine.b-.5,fine.r-.5)*1.7;
    return uWind*(.45+1.1*wide.a+.5*h.x)+uStand.z*(uGust*coil-vec3(0.,.1+.22*h.w,0.));
}
// Out of the dark, up over the whole side, and down. What goes to the arm that reaches out leaves the head in an arc.
vec3 source(vec3 to, vec4 g, out vec3 v) {
    float big = uStand.z, arm = smoothstep(.2,.34,-uTorn.x*(to.x-uStand.x)/big);
    v = big*mix(vec3(.5*uTorn.x,-.1,-.1),vec3(-1.5*uTorn.x,1.1,.6),arm);
    return mix(to+big*vec3(-uTorn.x*(.05-.4*g.x),.1+.4*g.y*g.y,.12*g.z),uHead.xyz+big*.05*(g.xyz-.5),step(.5,arm));
}
// Seen as a whole, the body grows out of the ground: a skirt of ash runs up to it.
bool rises(float dice, vec4 h, vec4 g, inout vec3 p, inout vec3 v) {
    if (uFoot < .5 || uCall > 0. || dice > 0.) return false;
    float turn = 6.283*g.x, up = sqrt(g.y), wide = uStand.z*(.06+.36*g.z)*(1.25-.75*up); // wide and thin on the ground, close under the body
    p = vec3(uStand.x,mix(.03,uRoot-.25*uStand.z,up),uStand.y)+wide*vec3(cos(turn),0.,.6*sin(turn));
    v = uStand.z*vec3(-.9*sin(turn),.3+.9*h.x,.5*cos(turn));
    return true;
}
// A sheet stays, a crumb comes and goes: that is how a new pose gets its skin.
float life(float id, float k) { return id < uFirst ? 2.5+5.*k : .35+1.5*k; }
void main() {
    ivec2 at = ivec2(gl_FragCoord.xy);
    float id = float(at.x)+float(at.y)*float(textureSize(uA,0).x);
    vec4 a = texelFetch(uA,at,0), b = texelFetch(uB,at,0), c = texelFetch(uC,at,0), d = texelFetch(uD,at,0), h = hash4(id*1.37+5.), g = hash4(id*.91+mod(uStep,811.)*7.7+2.);
    vec2 seat = c.xy;
    float hold = a.w, air = b.w, size = c.z, wait = c.w, kind = d.w;
    vec3 p = a.xyz*uBase.w+uBase.xyz, v = b.xyz*uBase.w, n = d.xyz;
    float big = uStand.z;
    if (uFresh > .5) {
        hold = seated(id,40,seat) ? 1. : 0.;
        size = hold*step(h.w,.4);
        wait = life(id,h.y);
        air = kind = 0.;
        v = vec3(0.);
        n = vec3(0.,0.,1.);
    }
    // The person carries the seat, also while the flake is away.
    vec4 run = textureLod(uFlow,seat,0.);
    seat = chase(seat+run.xy*uCarry.x);
    vec4 m = textureLod(uRelief,seat,0.);
    vec3 home = point(seat,m.r), move = vec3(run.xy*uPlace.xy,0.)*uCarry.y*uStand.z, slant = slope(seat);
    float pace = length(move)/big, wild = torn(home), inside = step(.42,m.b)*step(.004,seat.x)*step(seat.x,.996)*step(.004,seat.y)*step(seat.y,.985);
    home += slant*(id < uFirst ? .011+.013*h.z : .002+.008*h.z)*uStand.z; // the big sheets lie on top, the small ones close the gaps
    n = unit(mix(n,slant,1.-exp(-uDt*14.)));
    if (uFresh > .5) { p = home; n = slant; }
    if (uStop < .5) {
        air += uDt;
        wait -= uDt*(1.+60.*uBack*step(.5,kind)*step(kind,1.5)+5.*step(1.,hold)*smoothstep(1.2,2.5,full(seat,id)));
        bool sits = hold >= 1.;
        if (sits) {
            // Off it goes: the ground is gone, the wind has it, a hand was too fast, or something struck.
            float far = length(p-uBlow.xyz), hit = uBlow.w*(.75+.5*h.x);
            if (uBurst > 0. && (uPart > .5 || uTorn.x*own(p).x > .12*(h.x-.5)-.03)) { // all of the person, or one half
                vec3 away = unit(p-uAt+.5*(h.xyz-.5));
                v = uBurst*(away*(.25+1.6*h.w*h.w)+.5*(g.xyz-.5)+.55*uWind*h.y);
                hold = air = 0.; kind = 2.; wait = 9.+3.*h.z;
            } else if (uSwell > 0.) {
                v = slant*uSwell*(.3+1.7*h.w*h.w*h.w)+uSwell*.4*(g.xyz-.5);
                hold = air = 0.; kind = 1.; wait = uHang*(.85+.3*h.z);
            } else if (far < hit) {
                v = (uShove+.35*length(uShove)*slant)*(1.-.75*smoothstep(.2,1.,far/hit))*(.75+.5*h.y)+.2*length(uShove)*(g.xyz-.5);
                hold = air = 0.; kind = 1.; wait = uHang*(.85+.3*h.z);
            } else if (size >= 1. && pace > uFling*(1.+6.*h.x) || inside < .5 && pace > .35 && h.w < .3) {
                v = move*(.55+.6*h.y)+big*(slant*.3+.35*(g.xyz-.5));
                hold = air = 0.; kind = 1.; wait = .5+1.5*h.w;
            } else if (wait < 0. && wild > .04+1.6*h.w) {
                v = uWind*(.2+.4*g.x)+slant*.5*big;
                hold = air = 0.; kind = 0.; wait = .45+2.4*g.y*g.y;
            } else if (wait < 0. || inside < .5) kind = 3.; // on the whole side a flake crumbles, and another one takes its place
        }
        if (hold >= 1. && kind == 3.) {
            size -= uDt*(inside < .5 ? 12. : 5.);
            if (size <= 0.) {
                if (seated(id,10,seat)) { m = textureLod(uRelief,seat,0.); p = point(seat,m.r); v = vec3(0.); n = slope(seat); kind = 0.; wait = life(id,g.x); if (id > uFirst && rises(g.w-.2,h,g,p,v)) { hold = .01; kind = 4.; } }
                size = 0.;
            }
        } else if (hold > 0.) { // home, or on the way
            hold = min(1.,hold+uDt*uHome*(kind == 4. ? .38 : 1.));
            float w = uGrip*(.65+.7*h.y)*mix(.16,1.,hold*hold), e = exp(-w*uDt);
            vec3 off = p-home, rel = v-move, push = (rel+w*off)*uDt;
            // An arc, not a line.
            p = home+(off+push)*e+(1.-hold)*uDt*.9*length(off)*vec3(-off.y,off.x,.4*off.x)/max(.15*big,length(off));
            v = (rel-w*push)*e+move;
            size = min(1.,size+uDt*mix(6.,30.,hurry(seat)));
            if (hold >= 1. && kind != 3.) { if (kind != 0. || wait < 0.) wait = mix(life(id,g.x),.2+1.3*g.y,step(.1,wild)); kind = 0.; }
            if (inside < .5 && hold < 1.) seated(id,10,seat);
        } else {
            bool thrown = kind == 1.;
            vec3 to = thrown ? vec3(0.,-.12*big,0.) : storm(p,h);
            float drag = thrown ? 7. : kind == 2. ? mix(1.2,7.,h.x*h.x) : 1.6+2.*h.y;
            v = to+(v-to)*exp(-drag*uDt);
            p += v*uDt;
            p.y = max(p.y,.01+.02*h.x);
            if (kind == 0. && wait < .4) size = max(0.,size-uDt*2.6); // the storm grinds it to dust
            if (uCall > h.z*.999 || wait < 0. && kind != 2.) {
                bool same = thrown && inside > .5;
                if (same || seated(id,10,seat)) {
                    if (!same && uCall <= 0. && size <= .02 && uStop < .5 && id > uFirst) { // out of the dark, up over the whole side, and down to the hand
                        p = source(point(seat,textureLod(uRelief,seat,0.).r),g,v);
                        if (rises(g.w-.7,h,g,p,v)) kind = 4.;
                    }
                    hold = .01;
                }
            }
        }
    }
    oA = vec4(p,hold);
    oB = vec4(v,air);
    oC = vec4(seat,size,wait);
    oD = vec4(n,kind);
}
