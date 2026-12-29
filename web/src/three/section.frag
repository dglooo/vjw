precision highp float;
precision highp int;

uniform sampler2D uNoise;
uniform vec3 cameraPosition;
uniform vec4 uPlace[24], uForm[24], uLean[24];
uniform vec4 uSolid;
uniform vec4 uFire;      // line weight, light, burst, how far the solid is shut
uniform float uRings;    // how far past the star the bass lights the rings
uniform vec3 uLamps[3];  // studio lights that travel with the camera
uniform float uTime;
uniform vec3 uShutter;   // half the frame in pixels; the part of a frame the shutter stays open
uniform int uMate;       // the next slab in the light: 1 in the solid, 2 on the double stair
centroid in vec3 vLocal, vWorld;
centroid in vec3 vWas;
in vec3 cLocal, cWorld, cWas;
centroid in vec2 vLip;
flat in vec3 vNormal;
flat in ivec3 vPart;
flat in vec2 vHull;
out vec4 colour;
vec3 local, world, was; // chosen first thing in main

const float S6 = 1.0471975512, S12 = .5235987756;
const vec3 VERMILION = vec3(1.,.066,.010), IVORY = vec3(1.,.80,.58), COBALT = vec3(.014,.11,1.);

vec2 dir(float a) { return vec2(cos(a),sin(a)); }
mat2 turn(float a) { vec2 c = dir(a); return mat2(c.x,c.y,-c.y,c.x); }
vec2 hull(float s) { return 1.56*vec2(1.-.30*s,1.+.30*s); }

// Turns v by the lean of a slab about an axis in its own cut; back undoes it.
vec3 tip(vec3 v, vec2 lean, float back) {
    float a = length(lean);
    if (a < .0001) return v;
    vec3 k = vec3(lean.y,-lean.x,0.)/a;
    float c = cos(a), s = back*sin(a);
    return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);
}

// A boundary is a vec3: the gradient of (radius / reach) on the cut, and that ratio itself, 1 on the line.
vec3 prism(vec2 p, vec2 h, float spin) {
    mat2 r = turn(spin);
    vec2 q = p*r;
    vec3 even = vec3(q.x,dot(q,vec2(-.5,.8660254)),dot(q,vec2(-.5,-.8660254)));
    float a = max(even.x,max(even.y,even.z)), b = -min(even.x,min(even.y,even.z));
    bool first = a/h.x > b/h.y;
    float top = first ? a : -b;
    vec2 m = even.x == top ? vec2(1.,0.) : even.y == top ? vec2(-.5,.8660254) : vec2(-.5,-.8660254);
    m *= first ? 1./h.x : -1./h.y;
    return vec3(r*m,dot(q,m));
}

vec3 star(vec2 p, vec3 r, float spin) {
    float a = atan(p.y,p.x)-spin, i = floor(a/S12+.5), s = a < i*S12 ? -1. : 1.;
    float tip = mod(i,2.) < .5 ? r.x : r.y;
    vec2 m = vec2(1.,s*(tip-.9659258*r.z)/(.2588190*r.z))/tip;
    m = turn(i*S12+spin)*m;
    return vec3(m,dot(p,m));
}

// The nested bodies inside the solid, cut at growth index n. brk turns them against each other; every
// body turns by a multiple of its own symmetry, so at both ends of a snap the figure is locked.
struct Cut { vec2 tri; float hexa; vec3 star, spin; vec2 hull; };
Cut cut(float n, vec2 h, float brk) {
    float inner = min(h.x,h.y), lift = sin(.53*n+.4);
    float tip = .97*inner, valley = tip*(.70+.13*sin(.37*n+1.1));
    float hexa = .84*valley*(.90+.10*sin(.61*n+.8));
    float e = .40*clamp(2.4*lift,-1.,1.);
    return Cut(hexa*(.70+.10*sin(.29*n+2.))*vec2(1.-e,1.+e),hexa,vec3(tip,tip*(.89+.11*cos(.31*n+.5)),valley),
        vec3(.055*n+2.*S6*brk,-.041*n-S6*brk,.024*n+S6*brk),h);
}

// Growth level and its gradient: 0 in the core, 1 on the triangle, 2 hexagon, 3 star, 4 the edge of the slab.
vec3 growth(vec2 p, Cut c) {
    vec3 a = prism(p,c.tri,c.spin.x);
    if (a.z < 1.) return a;
    vec3 b = prism(p,vec2(c.hexa),c.spin.y);
    float k = 1.;
    if (b.z >= 1.) { a = b; b = star(p,c.star,c.spin.z); k = 2.; }
    if (k > 1.5 && b.z >= 1.) { a = b; b = prism(p,c.hull,0.); k = 3.; }
    float d = max(.0001,a.z-b.z), l = b.z*(a.z-1.)/d;
    vec2 g = (b.xy*(a.z-1.)+b.z*a.xy-l*(a.xy-b.xy))/d;
    return vec3(g,k+l);
}

float hash(float x) { return fract(sin(x*12.9898)*43758.5453); }

// A line that is never thinner than a pixel; what the pixel does not cover comes off its light.
float stroke(float d, float w, float px) {
    float wide = max(w,.55*px);
    return min(1.,w/wide)*(1.-smoothstep(wide-.6*px,wide+.6*px,d));
}
vec4 stroke(vec4 d, vec4 w, float px) {
    return vec4(stroke(d.x,w.x,px),stroke(d.y,w.y,px),stroke(d.z,w.z,px),stroke(d.w,w.w,px));
}
// Neighbours burn a little differently, slabs far apart very differently.
float heat(float n) { return .5+.5*sin(.83*n+1.35); }

// Distances to the triangle, the hexagon, the star and the line that follows the edge of the slab.
vec4 lines(vec2 p, Cut c, vec3 g) {
    vec3 e = prism(p,c.hull,0.);
    return abs(vec4((g.z-vec3(1.,2.,3.))/max(length(g.xy),.05),(1.-e.z)/length(e.xy)-.088));
}

// What a cut gives off at p. The light lies on the floor of carved channels, sink deep: seen at a slant
// the floor slides under one lip and the lit wall comes out at the other. smear is the way p has come while
// the shutter was open: a line that moves across it gets wider and dimmer, as on film.
vec3 ember(vec2 p, vec2 sink, vec2 px, vec2 py, vec2 smear, float blur, Cut c, float n, out vec2 relief) {
    vec3 g = growth(p,c);
    float slope = max(length(g.xy),.05), w = uFire.x, h = heat(n), bare = .5+.5*sin(.47*n-1.2);
    float unit = (length(vec2(dot(g.xy,px),dot(g.xy,py)))+abs(dot(g.xy,smear)))/slope+blur;
    float zone = min(floor(g.z),3.), inside = g.z-zone;

    // Rings: finer than a pixel they settle to their mean instead of beating against the grid.
    float count = zone < .5 ? 13. : zone < 1.5 ? 7. : zone < 2.5 ? 8. : 10.;
    float u = g.z*count, k = floor(u+.5), off = (u-k)/(slope*count), pitch = 1./(slope*count);
    float ring = mix(stroke(abs(off),.0021*w,unit),.0042*w/pitch,smoothstep(.28,.62,unit/pitch));
    float mood = hash(k+7.*zone+floor(n)*3.17);
    // Past the star they are dark until the bass swells: then they light one by one towards the edge.
    float climb = smoothstep(0.,.22,uRings*(.7+.7*h)+3.-k/count);
    vec3 tint = zone < .5 ? VERMILION*(.35+1.1*h) : zone < 1.5 ? IVORY*.42 : VERMILION*(zone < 2.5 ? .62 : .8*climb);
    vec3 light = tint*ring*(.2+1.2*mood*mood);
    relief = g.xy/slope*sign(off)*stroke(abs(off),.0075,unit)*(1.-smoothstep(.12,.4,unit/pitch));

    // The core smoulders just inside its outline and is black stone at the centre.
    if (zone < .5) light += VERMILION*h*(.010+.36*pow(inside,6.));

    vec4 wide = vec4(.0185,.0088,.0120,.0050)*w, d = lines(p,c,g), e = d;
    if (blur == 0.) { vec2 q = p+sink; e = lines(q,c,growth(q,c)); }
    vec4 mouth = stroke(d,wide,unit), core = mouth*(1.-smoothstep(wide-unit,wide+unit,e)), wall = mouth-core;
    vec4 hot = max(vec4(0.),1.-e/max(wide,vec4(unit)));
    hot *= hot;
    vec4 halo = exp2(-d*vec4(38.,70.,46.,60.));
    vec4 force = vec4(.45+.85*h,.45+.75*bare,1.-.5*bare,.35+.5*bare);
    light += VERMILION*dot(vec3(1.),force.xzw*(core.xzw*(vec3(2.3,1.7,1.2)+hot.xzw*vec3(3.4,2.2,1.4))
        +wall.xzw*vec3(.95,.70,.5)+halo.xzw*vec3(.12,.055,.03)));
    light += vec3(1.,.46,.24)*dot(force.xzw,core.xzw*hot.xzw*vec3(.85,.5,.35));
    light += IVORY*force.y*(core.y*(1.3+1.5*hot.y)+wall.y*.5+halo.y*.035);
    light += COBALT*stroke(abs(g.z-2.4375)/slope,.0028*w,unit)*1.5;
    return light;
}

// Light received from a facing cut at distance gap: strip lamps over a parallel plane while it is close,
// one soft lobe of the whole figure once it is far away.
vec3 wash(vec2 p, Cut c, float n, float gap) {
    vec3 g = growth(p,c);
    float h2 = gap*gap, h = heat(n), far_ = smoothstep(.25,1.1,gap);
    vec4 d = lines(p,c,g), r = d*d+h2, e = .5*h2*inversesqrt(r*r*r);
    vec3 near_ = VERMILION*(.15*(.45+.85*h)*e.x+.070*e.z+.028*e.w)+IVORY*.030*e.y;
    h2 *= .55;
    float lobe = h2/((dot(p,p)+h2)*(dot(p,p)+h2));
    return mix(near_,(VERMILION*(.30+.52*h)+IVORY*.045)*lobe*1.15,far_);
}

// Schlick's weight. Rounding can push the cosine past 1, and pow of a negative is NaN.
float graze(float cosine) { float x = max(0.,1.-cosine), x2 = x*x; return x2*x2*x; }

// Three soft lamps at finite range (GGX, Hammon's visibility), so a flat face still carries a gradient.
vec3 studio(vec3 n, vec3 v, float rough, float f0, vec3 albedo) {
    vec3 sum = vec3(0.);
    float nv = max(dot(n,v),.03), a = rough*rough, a2 = a*a;
    for (int i = 0; i < 3; i++) {
        vec3 l = uLamps[i]-world;
        float d2 = dot(l,l);
        l *= inversesqrt(d2);
        float nl = max(dot(n,l),0.);
        vec3 h = normalize(l+v);
        float nh = max(dot(n,h),0.), k = nh*nh*(a2-1.)+1.;
        float spec = a2/(3.1416*k*k)*.5/mix(2.*nl*nv,nl+nv,a);
        float f = f0+(1.-f0)*graze(dot(v,h));
        vec3 lamp = i == 0 ? vec3(.62,.80,1.)*210. : i == 1 ? vec3(.50,.70,1.)*70. : vec3(.80,.90,1.)*17.;
        sum += lamp/(d2+6.)*nl*(albedo+spec*f);
    }
    // A long overhead softbox: a ground edge mirrors it as one clean line.
    vec3 r = reflect(-v,n), up = normalize(uLamps[0]-uLamps[1]);
    float box = smoothstep(.30-.5*a,.62+.5*a,dot(r,up))*smoothstep(-.75,.35,dot(r,normalize(uLamps[0]-world)));
    sum += vec3(.60,.78,1.)*box*(f0+(1.-f0)*graze(nv))*(1.9-1.5*rough);
    return sum;
}

// The facing cut of slab nb, in its own frame: position of the world point w and the section it shows.
Cut facing(int nb, bool nearer, vec3 w, out vec2 q) {
    q = (w.xy-uPlace[nb].xy)*turn(uPlace[nb].w);
    vec4 f = uForm[nb];
    return cut(f.x,hull(f.y+(nearer ? -1. : 1.)*uSolid.w*uSolid.x),f.w);
}

void main() {
    int id = vPart.x, part = vPart.y;
    // Centroid values never leave the outline of an edge-on slab, but they jump along the inner edges of the mesh
    // and dot the light there. Wherever the centre of the pixel lies on the cut, the values there are exact.
    local = vLocal; world = vWorld; was = vWas;
    vec4 dx = vec4(dFdx(cLocal.xy),dFdx(cWorld.xy)), dy = vec4(dFdy(cLocal.xy),dFdy(cWorld.xy));
    vec4 ex = vec4(dFdx(vLocal.xy),dFdx(vWorld.xy)), ey = vec4(dFdy(vLocal.xy),dFdy(vWorld.xy));
    if ((part == 0 || part == 4) && prism(cLocal.xy,vHull,0.).z < 1.) { local = cLocal; world = cWorld; was = cWas; }
    if (!(dot(dx,dx)+dot(dy,dy) < 100.)) { dx = ex; dy = ey; }
    vec4 form = uForm[id], lean = uLean[id];
    vec3 n = normalize(vNormal), eye = cameraPosition-world;
    float dist = length(eye);
    vec3 v = eye/dist;
    vec2 p = local.xy, px = dx.xy, py = dy.xy, wx = dx.zw, wy = dy.zw;
    float pixel = max(length(px),length(py));

    // One block of stone: the grain runs on through every slab when the solid is shut.
    vec2 along = turn(float(vPart.z)*.5*S6)*vec2(0.,1.);
    float axial = local.z+form.y/uSolid.w;
    vec2 st = part == 0 || part == 4 ? p+form.x*vec2(.37,.71) : vec2(dot(p,along)+float(vPart.z)*1.7,axial);
    vec4 fine = .5*texture(uNoise,st*.115)+.5*texture(uNoise,st*.41+.19), grit = texture(uNoise,st*.031+.37), slow = texture(uNoise,st*.0052+.11);
    float stone = .55*grit.r+.45*fine.r;
    vec3 c = vec3(0.);
    float glow = form.z*uFire.y;

    if (part == 0 || part == 4) {
        float side = part == 0 ? 1. : -1.;
        vec3 edge = prism(p,vHull,0.);
        float inset = max(0.,(1.-edge.z)/length(edge.xy));
        float gap = part == 0 ? lean.z : lean.w;
        float sky = 1.-inset*inversesqrt(inset*inset+gap*gap);
        vec2 relief;
        mat2 r = turn(uPlace[id].w);
        vec3 look = tip(v,lean.xy,-1.);
        vec2 sink = -(look.xy*r)/max(abs(look.z),.30)*.017;
        vec2 path = gl_FragCoord.xy-uShutter.xy*(1.+was.xy/max(was.z,.05));
        path *= uShutter.z*min(1.,.16*uShutter.y/max(length(path),.001));
        vec3 light = ember(p,sink,px,py,px*path.x+py*path.y,0.,cut(form.x,vHull,form.w),form.x,relief)*glow;

        // Honed face: fine saw marks, engraved rings, a tight sheen.
        float saw = texture(uNoise,vec2(dot(p,vec2(.31,.95))*.21,dot(p,vec2(.95,-.31))*.004)).g-.5;
        vec2 bump = (fine.gb-.5)*.05+(grit.gb-.5)*.035+vec2(.31,.95)*saw*.06-relief*.55;
        vec3 m = tip(normalize(vec3(r*bump,side)),lean.xy,1.);
        c = studio(m,v,.38+.14*stone,.050,vec3(.012,.013,.015)*(.6+.8*stone))*sky*(1.-.66*uFire.w)*.42/(1.+5.*max(light.r,light.b));

        int nb = part == 0 ? id-uMate : id+uMate;
        if (nb >= 0 && nb < 24) {
            float reach = max(gap,1.5*pixel), other = uForm[nb].z*uFire.y;
            vec2 q;
            Cut near_ = facing(nb,part == 0,world,q);
            c += wash(q,near_,uForm[nb].x,reach)*other*(.17+.10*stone);
            // Light trapped between two close cuts: deep inside it cannot get out.
            float trap = (1.-sky*.72)*exp2(-gap*5.5);
            c += mix(VERMILION,vec3(1.,.15,.03),trap)*trap*(.25+2.6*trap*trap)*other*(.20+.12*stone)*(.55+.9*heat(form.x));
            // One analytic bounce: the polished cut mirrors the burning lines of its neighbour.
            vec3 ray = reflect(-v,normalize(mix(n,m,.2)));
            float t = gap/max(.05,abs(ray.z));
            near_ = facing(nb,part == 0,world+ray*t,q);
            float fresnel = .045+.95*graze(max(dot(m,v),0.));
            vec2 none;
            if (prism(q,near_.hull,0.).z < 1.)
                c += ember(q,vec2(0.),wx,wy,vec2(0.),.012+.05*t,near_,uForm[nb].x,none)*other*fresnel*exp2(-gap*1.2);
        }
        c += light;
    } else {
        // Hewn graphite outside. The chamfer is ground, so its highlight is narrow and bright.
        bool lip = part != 2;
        vec3 t = normalize(cross(n,vec3(0.,0.,1.))), b = cross(n,t);
        float slant = max(dot(n,v),0.);
        vec2 bump = ((fine.gb-.5)*.16+(grit.gb-.5)*.15)*smoothstep(.02,.40,slant)+(slow.gb-.5)*.16;
        vec3 m = normalize(n+(t*bump.x+b*bump.y)*(lip ? .3 : 1.));
        float rough = lip ? .30+.12*stone : .50+.22*stone+.12*(1.-smoothstep(.05,.5,slant));
        c = studio(m,v,rough,lip ? .16 : .085,vec3(.030,.032,.036)*(.45+1.1*stone));
        // The walls keep the black of the block, the ground edge takes the cold lamp.
        c = lip ? (c*2.1+vec3(.62,.80,1.)*.12*(1.-slant)*(1.-slant))*vLip.y*(1.-.72*uFire.w) : c*.55;

        // Light that escapes from the gaps on both sides grazes the wall and floods the chamfer.
        float up = uSolid.x-local.z, down = uSolid.x+local.z;
        for (int i = 0; i < 2; i++) {
            int nb = i == 0 ? id-uMate : id+uMate;
            if (nb < 0 || nb > 23) continue;
            float gap = i == 0 ? lean.z : lean.w, away = gap+(i == 0 ? up : down);
            float reach = max(away,1.2*pixel);
            vec2 q;
            Cut near_ = facing(nb,i == 0,world+n*vec3(reach),q);
            float toward = i == 0 ? n.z : -n.z;
            float open_ = smoothstep(0.,.14,gap);
            vec3 leak = wash(q,near_,uForm[nb].x,max(reach,.03))*(.25+.75*open_)+VERMILION*.62*exp2(-gap*5.5);
            if (lip) {
                if (toward < 0.) continue;
                float slit = exp2(-mix(4.2,1.3,open_)*vLip.x);
                c += leak*uForm[nb].z*uFire.y*slit*mix(1.5+2.6*slit*slit,.34,open_)*(.7+.6*stone);
                c += vec3(1.,.30,.08)*slit*slit*slit*(1.-open_)*.55*uForm[nb].z*uFire.y;
            } else c += leak*uForm[nb].z*uFire.y*(.10+.13*stone)*mix(.22,1.35,open_)*exp2(-away*mix(19.,8.5,open_));
        }
    }

    // The far slabs sink into the dark of the hall.
    c *= exp2(-pow(dist/12.5,1.9));
    c = max(c,vec3(0.));
    // Compressed for the multisample resolve, so hot edges stay smooth. The lens expands it again.
    colour = vec4(c/(1.+max(c.r,max(c.g,c.b))),1.);
}
