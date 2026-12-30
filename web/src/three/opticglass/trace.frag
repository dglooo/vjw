// СТЕКЛО · the picture: every pixel goes the way of the light, in at one face, out at another, mirrored where it cannot leave, until it reaches the wall.
precision highp float;
precision highp int;
uniform sampler2D uWear;
uniform vec2 uRes, uTan;
uniform vec3 uEyeAt;
uniform mat3 uLook;
uniform int uWithin;        // the piece the camera is in, or -1
uniform float uAlone;       // every body draws for itself: what has passed one does not meet the others
uniform vec4 uGlass;        // how amber the glass is, how worn, how far the colours part, how bright the stripes are without glass
uniform vec4 uEye;          // where the bodies stand in line: x, y; how far the stripes have closed into rings there, how much amber
uniform float uPour;        // how much amber lies in the balls
uniform vec2 uDust;         // how far it has drifted, how much it glints
uniform vec4 uBubble[10];
uniform float uRush[MOST];  // how many pairs of stripes a second run through a body that is on its way: a long exposure smears them
layout(location=0) out vec4 outColor;
const int EVENTS = 10;

uniform vec3 uSun;
bool shaded(vec3 p) {
    for (int i = 0; i < uCount; i++) {
        vec3 m = uBall[i].xyz-p;
        float s = dot(m,-uSun);
        vec2 t;
        ivec2 f;
        if (dot(m,m)-s*s < uBall[i].w*uBall[i].w && crosses(i,unspin(uTurn[i],-m)+uHeart[i].xyz,unspin(uTurn[i],-uSun),t,f)) return true;
    }
    return false;
}
float polish(float y) { return .26+.74*pow(1.-abs(y),4.); }
vec4 worn(vec3 p, vec3 n, float lod) {
    vec3 a = abs(n);
    vec2 uv = a.x > a.y && a.x > a.z ? p.zy : a.y > a.z ? p.xz : p.xy;
    return textureLod(uWear,uv*.42+.37*vec2(float(a.x > a.y),float(a.z > a.y)),lod);
}
/** Dust in the lamplight, two layers of it: it drifts, and the hats make it glint. */
vec3 motes(vec2 at, float pixel) {
    vec3 c = vec3(0.);
    for (int l = 0; l < 2; l++) {
        float size = l == 0 ? .16 : .085;
        vec2 x = (at+vec2(.013,.021)*uDust.x*(l == 0 ? 1.6 : 1.)+vec2(uEyeAt.x*.03,0.))/size+float(l)*7.3, i = floor(x);
        vec4 r = fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3)),dot(i,vec2(113.5,71.9)),dot(i,vec2(41.3,289.1))))*43758.5453);
        float d = length((x-i-.2-.6*r.xy)*size)/pixel, wide = (l == 0 ? 2.6 : 1.5)*(.6+.8*r.z)*uRes.y/1600.;
        c += mix(CREAM,AMBER,.5*r.w)*smoothstep(wide,wide*.25,d)*step(.55,r.w)*(.1+uDust.y*step(.8,r.w)*.9)*(l == 0 ? .8 : .6);
    }
    return c;
}
void main() {
    vec2 at = (gl_FragCoord.xy/uRes*2.-1.)*uTan;
    vec3 o = uEyeAt, d = normalize(uLook*vec3(at,1.)), before = d, pass = vec3(1.), sum = vec3(0.);
    float pixel = 2.*uTan.y/uRes.y, far = 0., first = 0., soft = .07, dim = uGlass.w, spread = 0.;
    int in_ = uWithin, last = -1, faced = 0;
    float mine = -1., rush = 0.;
    bool torn = false; // it has left a splinter: splinters do not look through each other
    bool wet = false;
    vec2 gone = vec2(0.);
    if (in_ >= 0) dim = 1.;
    for (int e = 0; e < EVENTS; e++) {
        if (in_ < 0) {
            float best = 1e4;
            int who = -1, face = -1;
            for (int i = 0; i < uCount; i++) if (i != last && (mine < 0. || floor(uWork[i].w/32.) == mine) && !(torn && uSeam[i] > 0.)) {
                vec3 m = uBall[i].xyz-o;
                float s = dot(m,d), h = uBall[i].w*uBall[i].w-dot(m,m)+s*s;
                if (h < 0. || s+sqrt(h) < 0. || s-sqrt(h) > best) continue;
                vec2 t;
                ivec2 f;
                if (!crosses(i,unspin(uTurn[i],-m)+uHeart[i].xyz,unspin(uTurn[i],d),t,f)) continue;
                if (t.x > -.02 && t.x < best) { best = max(t.x,0.); who = i; face = f.x; }
            }
            float down = d.y < 0. && o.y > 0. ? -o.y/d.y : 1e4, back = d.z < 0. ? (uWall.z-o.z)/d.z : 1e4;
            if (down < best && down < back && !wet && faced == 0) { // the polished floor, once
                vec3 p = o+d*down;
                far += down;
                first = far;
                sum += pass*ground(p.xz);
                vec4 w = textureLod(uWear,p.xz*.3,max(0.,log2(300.*far*pixel)));
                pass *= mix(vec3(1.,.8,.6),vec3(1.),.3)*polish(d.y)*(.4+.8*w.b);
                o = p;
                d.y = -d.y;
                d = normalize(d+.02*(w.xyz-.4));
                before = d;
                soft = .22;
                wet = true;
                last = -1;
                continue;
            }
            if (who < 0 || min(down,back) < best) break;
            // in
            vec3 p = o+d*best, q = unspin(uTurn[who],p-uBall[who].xyz)+uHeart[who].xyz, n = flank(who,face,q), m;
            far += best;
            if (shut(who,face,q)) { o = p; in_ = who; continue; }
            if (first == 0.) first = far;
            float gap = brink(who,face,q,m), lod = max(0.,log2(430.*far*pixel));
            bool own = native_(who,face);
            vec4 w = worn(q,n,lod);
            float bevel = (own ? .022 : .01)*(1.+1.6*(w.b-.4)+2.*smoothstep(.6,.95,w.b)), rim = 1.-smoothstep(bevel*.7,bevel,gap);
            vec3 k = relief(who,q,n,own);
            if (rim > 0.) k = normalize(mix(k,normalize(n+m),rim*.92));
            vec3 g = spin(uTurn[who],k), flat_ = spin(uTurn[who],n);
            float c = max(-dot(d,g),.02), fr = .043+.957*pow(1.-c,5.);
            vec3 back_ = reflect(d,g);
            // old faces: scratches catch the lamp, dust and fingers dull it
            float lamp = pow(max(dot(back_,normalize(vec3(-5.5,6.,8.)-p)),0.),7.), hurt = uGlass.y*(w.r*.9+w.g*.8+.07*smoothstep(.45,.9,w.b)), rough = rim*(.35+.65*w.a)*(own ? .6 : 1.);
            float matt = float(uForm[who].x == 3. && face == 20); // the rim of a lens is ground, not polished
            vec2 over;
            vec3 seen_ = room(p,back_,over);
            if (over.x < 1e4) seen_ += CREAM*.42*lit(over)*uGlass.w*(back_.y < 0. ? polish(back_.y) : 1.);
            sum += pass*(fr*seen_+CREAM*((hurt*.7+rough*.35)*(.3+2.4*lamp)+hurt*.12+matt*(.3+.9*w.b+.8*w.r)*(.13+1.3*pow(max(dot(g,vec3(-.42,.72,.55)),0.),2.))));
            pass *= (1.-fr)*(1.-min(.75,.45*hurt+.25*rough+.5*matt*(.6+.5*w.b)));
            before = d;
            d = refract(d,g,1./DENSE);
            float lean = dot(d,flat_);
            if (lean > -.03) d = normalize(d-flat_*(lean+.05));
            o = p;
            in_ = who;
            rush += uRush[who];
            faced++;
            if (uAlone > .5) mine = floor(uWork[who].w/32.);
            if (faced == 1) { dim = 1.; soft = wet ? .2 : .035; }
        } else {
            vec4 turn = uTurn[in_];
            vec3 q = unspin(turn,o-uBall[in_].xyz)+uHeart[in_].xyz, l = unspin(turn,d);
            vec2 t;
            ivec2 f;
            bool ok = crosses(in_,q,l,t,f);
            float way = ok ? max(t.y,0.) : 0.;
            // a bubble on the way
            float near = way;
            int b = -1;
            for (int i = 0; i < 10; i++) if (uBubble[i].w > 0.) {
                vec3 m = uBubble[i].xyz-o;
                float s = dot(m,d), h = uBubble[i].w*uBubble[i].w-dot(m,m)+s*s;
                if (h > 0. && s-sqrt(h) > .002 && s-sqrt(h) < near) { near = s-sqrt(h); b = i; }
            }
            far += near;
            pass *= exp(-near*uGlass.x*vec3(.035,.125,.24));
            // amber that has gathered at the bottom of the round ones
            if (uForm[in_].x == 1.) {
                vec3 m = o+d*near*.5-uBall[in_].xyz;
                float a = 1.6*near/uForm[in_].y*uPour*smoothstep(.2,-.5,m.y/uForm[in_].y)*(.2+2.6*pow(textureLod(uWear,vec2(m.x*.35-m.y*.6,m.y*.22+m.z*.2),2.).b,2.5));
                sum += pass*a/(1.+.7*a)*vec3(.75,.27,.045);
                pass *= exp(-a*vec3(.45,1.3,2.4));
            }
            if (b >= 0) {
                o += d*near;
                vec3 n = (o-uBubble[b].xyz)/uBubble[b].w, r = refract(d,n,DENSE);
                before = d;
                if (dot(r,r) < .5) { d = reflect(d,n); o += n*.001; }
                else {
                    float s = -2.*dot(o-uBubble[b].xyz,r);
                    o += r*s;
                    n = (uBubble[b].xyz-o)/uBubble[b].w;
                    vec3 z = refract(r,n,1./DENSE);
                    d = dot(z,z) < .5 ? r : z;
                    o -= n*.001;
                }
                continue;
            }
            if (!ok) { last = in_; in_ = -1; continue; }
            q += l*way;
            if (shut(in_,f.y,q)) { o += d*way; last = in_; in_ = -1; continue; }
            vec3 n = flank(in_,f.y,q), m;
            float gap = brink(in_,f.y,q,m);
            bool own = native_(in_,f.y);
            float bevel = own ? .02 : .009, rim = 1.-smoothstep(bevel*.6,bevel,gap);
            vec3 k = relief(in_,q,n,own);
            if (rim > 0.) k = normalize(mix(k,normalize(n+m),rim*.92));
            vec3 g = spin(turn,k), flat_ = spin(turn,n), r = refract(d,-g,DENSE);
            o += d*way;
            vec4 w = worn(q,n,max(0.,log2(430.*far*pixel)));
            float hurt = uGlass.y*(w.r*.5+w.g*.35);
            sum += pass*hurt*mix(CREAM,AMBER,.6)*.035;
            pass *= 1.-min(.5,.35*hurt+.3*rim);
            before = d;
            if (dot(r,r) < .5) { // it cannot leave
                d = reflect(d,g);
                float lean = dot(d,flat_);
                if (lean > -.02) d = normalize(d-flat_*(lean+.04));
            } else {
                float c = max(dot(d,g),0.);
                pass *= 1.-.043-.957*pow(1.-max(dot(r,g),.0),5.);
                d = r;
                if (uAlone < .5 && uSeam[in_] > 0.) torn = true;
                float lean = dot(d,flat_);
                if (lean < .02) d = normalize(d-flat_*(lean-.04));
                last = in_;
                in_ = -1;
                faced++;
            }
        }
    }
    pass.g = max(pass.g,.6*pass.r); // deep glass is amber, not red
    // Where it ends. The colours part by the last bend of the ray.
    vec3 bend = (d-before)*uGlass.z, s = vec3(0.), end = in_ >= 0 ? AMBER*.02 : vec3(0.);
    vec2 wall = vec2(1e5);
    if (in_ < 0) end = room(o,d,wall);
    bool seen = wall.x < 1e4;
    float unfolded = o.y+d.y*(uWall.z-o.z)/min(d.z,-.003);
    if (seen) for (int k = 0; k < 3; k++) {
        vec3 dk = d+bend*float(k-1);
        float x = o.x+dk.x*(uWall.z-o.z)/min(dk.z,-.003);
        if (uEye.z > 0. && faced > 0) x = length(vec2(x-uEye.x,uEye.z*(unfolded-uEye.y)));
        s[k] = x/uWall.y+uWall.x;
    }
    float width = max(max(length(vec2(dFdx(s.y),dFdy(s.y))),.6*abs(s.x-s.z)),.06*rush);
    if (seen) end += CREAM*(.01+bars(s,width,soft))*lit(wall)*dim*(unfolded < 0. ? (wet ? 0. : mix(polish(d.y),1.,uEye.z*.7)) : 1.)*mix(vec3(1.),vec3(1.2,.6,.2),faced > 0 ? uEye.w*exp(-pow((length(vec2(wall.x-uEye.x,unfolded-uEye.y))-2.4)/1.5,2.)) : 0.);
    outColor = vec4(sum+pass*end+(uWithin < 0 ? motes(at,pixel) : vec3(0.)),first == 0. ? 30. : first);
}
