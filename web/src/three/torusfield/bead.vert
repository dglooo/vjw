#version 300 es
// ТОР · every bead of the field, placed here from its strand and its number alone. Nothing is simulated.
precision highp float;
precision highp int;
uniform highp sampler2D uLoop; // the meridian by arc length: radius, height
uniform mat3 uLook, uBody;
uniform vec3 uEye, uFocus; // focus: distance, circle of confusion, its limit, in pixels
uniform vec2 uTan, uRes, uShell; // shell: size, light
uniform vec4 uFamily; // strands, beads on each, radius of a bead, light
uniform vec2 uRings[4]; // where the wave is on its way from the throat to the equator, how high
uniform vec2 uHat; // which hat, how fresh
uniform vec2 uNear; // the beads at the lens: how many of them, how far they have drifted
uniform float uFlow, uTwist, uTime, uLean, uJet, uNeedle, uThroat, uPinch, uRim, uSwell, uDark, uWide, uSpark;
uniform vec2 uMouth; // the ring that opens it: radius, height
uniform int uKind;
out vec4 vLight; // colour; the white heart
out float vEdge;
out vec2 vPut;
const float TAU = 6.2831853;
vec4 lots(vec2 c) { vec4 q = fract(vec4(c.xyxy)*vec4(.1031,.1030,.0973,.1099)); q += dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
vec2 loop(float s) {
    float x = fract(s)*512.;
    int i = int(x);
    return mix(texelFetch(uLoop,ivec2(i&511,0),0).xy,texelFetch(uLoop,ivec2((i+1)&511,0),0).xy,x-float(i));
}
const vec3 VIOLET = vec3(.74,.08,1.08), CYAN = vec3(.02,.7,.9), BLUE = vec3(.2,.32,1.), PALE = vec3(.86,.9,1.);
vec3 tint(float x) { return x < 0. ? mix(BLUE,VIOLET,smoothstep(-.03,.16,-x)) : mix(BLUE,CYAN,smoothstep(-.03,.14,x)); }

void main() {
#ifdef QUAD
    int index = gl_InstanceID;
    vPut = vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;
#else
    int index = gl_VertexID;
    vPut = vec2(0.);
#endif
    int beads = int(uFamily.y);
    float strand = float(index/beads), bead = float(index%beads);
    vec4 a = lots(vec2(strand,float(uKind)*17.+3.)), b = lots(vec2(strand+71.,float(uKind)*29.+11.)), c = lots(vec2(bead+.5,strand+float(uKind)*131.));
    float way = strand-2.*floor(strand*.5) > .5 ? 1. : -1., hat = step(.955,lots(vec2(strand,uHat.x*7.+float(uKind))).x)*uHat.y;
    float size = uFamily.z, light = uFamily.w, white = 0.;
    vec3 p, colour;
    gl_Position = vec4(0.,0.,2.,1.);
    gl_PointSize = 1.;

#ifdef QUAD
    // Right at the lens: rows that cross the lower right corner, larger and softer the nearer they are.
    float deep = a.x, along = fract((bead+b.y)/uFamily.y+uFlow*(.05+.05*deep));
    vec2 at = vec2(mix(-.02,.78,deep)+along*1.25,-1.2+along*mix(1.4,.9,deep)+.1*sin(along*3.+a.y*6.))+(c.xy-.5)*.013*(1.+2.*deep);
    at.x += uNear.y*(.3+deep);
    float r = mix(3.5,54.,pow(deep,2.1))*mix(.5,1.3,c.z)*uRes.y/1080.;
    colour = mix(CYAN,VIOLET,step(.52,fract(b.x+.33*floor(along*2.+a.z))*.7+.42*deep));
    light *= uNear.x*mix(1.1,.7,deep)*mix(.3,1.,c.w)*smoothstep(0.,.1,along)*smoothstep(1.,.85,along);
    vLight = vec4(colour*light,.35*light*(1.-deep));
    vEdge = mix(.55,.72,deep);
    gl_Position = vec4(at+vPut*r*2./uRes,0.,1.);
    if (light < .004) gl_Position = vec4(0.,0.,2.,1.);
#else

    if (uKind == 3) { // the jets: open lines out of the throat, both ways
        float q = fract((bead+a.w)/uFamily.y+uFlow*.55*(.6+.8*b.x)), up = way, h = pow(q,1.45)*2.7, spread = pow(a.y,1.35)*(up < 0. ? .42 : 1.);
        float pulse = 0.;
        for (int i=0; i<4; i++) { float d = (h-uRings[i].x*2.6)/.2; pulse += uRings[i].y*exp(-d*d); }
        float open = (.005+.022*b.z*b.z+uThroat*.7)*(1.-.6*uNeedle)*(1.+.35*pulse)+(1.-uNeedle)*spread*(.03*h+.8*pow(h,2.))*(1.+.09*pulse), phi = a.x*TAU+way*uFlow*.12+.25*h*(b.y-.5);
        p = vec3(open*cos(phi),up*h,open*sin(phi));
        light *= mix(.5,1.3,c.z*c.z)*(uJet+1.5*pulse)/(1.+11.*uThroat)*mix(1.,.5,smoothstep(.1,1.6,h))*1.2;
        size *= mix(.55,1.35,c.w)*(1.+.5*pulse)*(1.+.6*h);
        colour = mix(PALE,tint(p.x*2.),.08+.2*a.y*smoothstep(.0,.4,h));
        white = .8;
        p *= uShell.x;
    } else {
        float turn = .5+.5*b.x, s = (bead+a.w)/uFamily.y+way*uFlow*.16*turn, phi = (strand+(a.x-.5)*.7)/uFamily.x*TAU, swell = 1.;
        bool rim = uKind == 6; // these run round, not over
        if (rim) { phi = (bead+a.w)/uFamily.y*TAU+way*uFlow*.05*turn; s = uRim+(a.x-.5)*.014; }
        if (uKind == 2) { s += (c.x-.5)*.02; phi += (c.y-.5)*.05; swell += (c.z+c.w+a.y-1.5)*.035; if (b.y < .35) swell *= mix(.3,.95,b.y/.35); } // the dust has a thickness
        else {
            swell += (a.y-.5)*(uKind == 1 ? .03 : .012);
            if (uKind < 2 && b.y < .45) swell *= mix(.3,.93,b.y/.45); // the inner shells, loop within loop
        }
        if (uKind == 4) { swell = 1.05+.8*a.y*a.y; phi += (b.z-.5)*1.6*sin(s*TAU); }
        s = fract(s);
        float run = fract(s-way*(1.-uHat.y)*.9-a.x)-.5; // a hat runs along its meridian
        hat *= .35+1.3*exp(-run*run*36.);
        float d = 1.-abs(2.*s-1.), wave = 0.; // 0 in the throat, 1 on the equator
        for (int i=0; i<4; i++) { float e = (d-uRings[i].x)/.12; wave += uRings[i].y*exp(-e*e); }
        phi += way*uTwist*(.5-.5*cos(s*TAU))+(b.w > .72 ? (b.z-.5)*.55*sin(s*TAU) : 0.);
        vec2 q = loop(s), e = loop(s+.006)-loop(s-.006), n = normalize(vec2(e.y,-e.x)+1e-6);
        // It is never round and never still: slow swells run round it, and where it was hit it opens.
        float ripple = .5*sin(phi*3.+s*TAU*2.-uTime*.9)+.5*sin(phi*5.-s*TAU+uTime*.63+2.);
        q += n*smoothstep(.2,.65,d)*(.007*ripple+uSwell*wave);
        wave *= uSpark;
        float side = cos(phi), back = -sin(phi), dent = uPinch*exp(-pow(acos(clamp(back,-1.,1.))/.55,2.))*smoothstep(.1,.5,d)*step(s,.62);
        q.x *= swell*(1.-.42*dent);
        q.y = mix(q.y,-.2,1.-mix(1.,swell,uKind == 4 ? .6 : 1.))-.1*dent;
        p = vec3(q.x*side*uWide,q.y+uLean*q.x*side*smoothstep(.04,.6,q.x),q.x*sin(phi));
        // Trains of beads show the current, however fast it runs.
        float train = rim ? c.x : .5+.5*sin(TAU*(s*(2.+floor(b.y*3.))-way*uFlow*(1.2+b.z))+a.z*TAU);
        train *= train;
        light *= mix(uKind == 0 ? .75 : .5,1.35,train)*(uKind == 0 ? mix(.7,1.3,a.z) : mix(.28,1.25,a.z*a.z))*(1.+.9*wave)*(1.+3.6*hat)*(1.+1.7*exp(-(s-uRim)*(s-uRim)*816.));
        size *= mix(.8,1.2,train)*mix(.65,1.3,a.z)*(uKind == 0 ? mix(.75,1.2,c.x) : 1.)*(1.+.4*wave)*(1.+.7*hat);
        colour = tint(p.x+(b.w-.5)*.22+(uKind > 0 && b.y > .94 ? -1.4*p.x : 0.));
        colour = mix(colour,PALE,.5*smoothstep(.2,.03,q.x)+.1*min(1.,wave)+.4*min(1.,hat));
        white = .16+.4*train+hat;
        p *= uShell.x;
        // The far wall is dim. What is seen through the mouth is all but gone: only the lip of the inner wall catches light.
        vec3 o = uBody*p, e3 = uEye*uBody, ray = p-e3;
        float k = dot(o,uLook[2])/(uShell.x*1.05), above = e3.y-uLean*e3.x-uMouth.y*uShell.x, below = p.y-uLean*p.x-uMouth.y*uShell.x, through = 0.;
        if (above > 0. && below < 0.) through = uDark*smoothstep(1.03,.95,length((e3+ray*above/(above-below)).xz/(uMouth.x*uShell.x*vec2(uWide,1.))));
        light *= mix(1.,rim ? .55 : .3,smoothstep(-.45,.6,k));
        if (!rim) light *= mix(1.,s < uRim && swell > .94 ? exp(-(uRim-s)/uRim*mix(2.6,9.,smoothstep(-.25,.4,k))) : .015,through);
        light *= mix(1.,.14,smoothstep(.8,.5,d)*step(.5,s)*uDark);
        light *= uShell.y*mix(.1+.5*(1.-uDark),1.,smoothstep(.02,.4,q.x));
    }
    vec3 v = (uBody*p-uEye)*uLook;
    if (v.z < .03) return;
    float px = uRes.y*.5/uTan.y, r = size*uShell.x*px/v.z, off = (v.z-uFocus.x)/v.z;
    float soft = min(uFocus.z,uFocus.y*(off > 0. ? .4*off : -off)), full = r+soft, most = max(full,.85);
    light *= r*r/(most*most)*(1.+.9*smoothstep(1.,10.,soft))*smoothstep(.03,.2,v.z)*min(1.,9.*uRes.y/1080./r); // right at the lens a bead is large, not bright
    if (light < .003) return;
    vec2 at = v.xy/(v.z*uTan);
    if (abs(at.x) > 1.1 || abs(at.y) > 1.1) return;
    vLight = vec4(colour*light,white*light*r/most);
    vEdge = mix(.35,.62,clamp(soft/(r+.5),0.,1.))*smoothstep(.6,3.,most);
    gl_PointSize = 2.*most+1.;
    gl_Position = vec4(at,0.,1.);
#endif
}
