// ОПОЗДАВШИЕ ЗЕРКАЛА · heavy wet glass, silver on the back, and in it he, at another moment.
precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform vec4 uFoot[MOST], uSlab[MOST], uMood[MOST], uFace[MOST], uGlare[MOST], uMore[MOST]; // late, shown, his size, seen from above · the streak: where, how wide, how strong, mist · spread, shaft, held, turned aside
uniform mat3 uLook;
uniform vec3 uEyeAt;
uniform vec2 uRes, uTan;
uniform float uFlip, uRun, uSpark, uStorm, uOut, uFlash;
in vec3 vAt, vWorld, vNormal, vX, vY;
in vec2 vSpan;
in float vRim;
flat in vec4 vCell;
flat in ivec3 vId;
layout(location=0) out vec4 frag;
float line(float d, float w) { return smoothstep(w+.6,max(0.,w-.6),d); }
/** Drops on their way down: slope, and how wet. */
vec3 trickle(vec2 p, float n, float seed) {
    float x = p.x*n+seed, i = floor(x), a = fract(sin(i*12.99+seed)*4375.5), b = fract(a*91.7), c = fract(b*57.3);
    if (c > .55) return vec3(0.);
    float sway = .16*sin(p.y*9.+6.3*a)+.07*sin(p.y*23.+a*40.), y = fract(p.y/1.7+uRun*(.25+.75*b)+a)*1.7, r = mix(.009,.016,a);
    float dx = (fract(x)-.5-sway)/n, tail = smoothstep(.75,.0,y)*step(0.,y), w = r*mix(.25,.62,tail);
    vec2 d = vec2(dx,(y-.02)*.7)/r;
    float head = smoothstep(1.,.7,length(d)), path = smoothstep(w,w*.4,abs(dx))*tail*(.45+.55*smoothstep(.3,.7,fract(y*31.+a*7.)));
    return vec3(mix(vec2(dx/w*path,0.),d*length(d),head),max(head,path*.7));
}
void main() {
    int i = vId.x;
    vec4 slab = uSlab[i], mood = uMood[i], face = uFace[i], glare = uGlare[i], more = uMore[i];
    vec3 eye = vec3(uEyeAt.x,uEyeAt.y*uFlip,uEyeAt.z), to = eye-vWorld;
    float far = length(to), px = 1./max(fwidth(vRim),1e-5), away = mood.y, red = mood.w;
    vec3 e = to/far, n = normalize(vNormal);
    n *= dot(n,e) < 0. ? -1. : 1.;
    vec2 at = vec2(vAt.x/slab.x+.5,vAt.y/slab.y), own = vec2(vCell.w*1.6);
    vec3 c;
    vec4 rough = texture(uWave,vAt.xy*vec2(.9,.31)+vec2(vAt.z*3.,float(i)*.17));
    if (vId.y == 2) {
        // The cut: green-black, and a line of light where it is polished.
        float shine = pow(rough.r,3.)*2.2+pow(abs(dot(n,normalize(e+vec3(-.6,.5,.4)))),18.)*1.6;
        c = vec3(.012,.034,.032)*(.6+rough.b)*(1.+3.*away)+COLD*shine*(.16+.5*glare.z)*(vId.z == 1 || away > 0. ? .8 : .45);
        c *= mix(1.,.45,smoothstep(1.2,0.,vAt.y)*(1.-away));
    } else {
        vec2 grain = vAt.xy/1.5+vec2(float(i)*.37,float(i)*.61);
        vec4 wet = texture(uWet,grain,-1.);
        vec3 fall = trickle(vAt.xy,13.,float(i)*3.7)+trickle(vAt.xy,21.,float(i)*7.1+4.);
        float close = smoothstep(9.,3.,far), drop = max(wet.b,fall.z), streak = wet.a;
        vec2 bead = (wet.rg*2.-1.)*wet.b+fall.xy*fall.z, slope = bead*mix(.35,1.,close);
        // Where he stands behind this glass. A mirror that turns loses him to the side.
        vec2 m = vec2(dot(vWorld-uFoot[i].xyz,uLook[0]),vWorld.y-uFoot[i].y);
        if (face.w > .5) m = vAt.xy;
        if (vId.y == 1 && away <= 0.) m.x = -m.x;
        m.x += more.w;
        // Every piece of a cracked mirror looks at him from a little aside.
        m += mood.x*((vCell.xy-.5)*vec2(.62,.4)+(vCell.z-.5)*.5*(vAt.yx-vec2(1.3,0.)));
        m += slope*vec2(.07,.09)+(streak-.5)*vec2(.005,0.);
        m = vec2(-m.x,m.y)/face.z;
        float late = clamp(face.x+more.x*vCell.x,0.,2.);
        // In the storm every splinter shows the whole of him, now, and upright.
        float whole = smoothstep(.15,.75,away);
        vec2 mine = vec2(-vSpan.x*.8,1.44+vSpan.y*.8)+slope*.08;
        // The giant one: a moment in every large piece, and in the small ones what is left of them.
        if (more.x > 0.) m = mix(m,vec2(vSpan.x*-.66,1.44+vSpan.y*.66)+slope*.05,smoothstep(.42,.6,vCell.w));
        vec4 p = him(mix(m,mine,whole),late*(1.-whole));
        // A mirror goes empty as if the water took him along.
        float film = 1.06-1.12*face.y+.09*(rough.a-.5)+.05*streak, washed = smoothstep(film-.03,film+.03,at.y), rim = exp(-pow((at.y-film)*18.,2.))*step(.001,face.y)*step(face.y,.999);
        float there = p.g*mix(washed,1.,whole)*mix(1.,.74,streak*(1.-whole));
        // The room behind him: mist, more of it above and on the side of the light.
        float side = at.x+.9*more.w, mist = glare.w*(.03+.1*smoothstep(.1,.85,at.y)*(.3+.9*rough.g))*(.55+.7*streak);
        float lobe = exp(-pow((side-glare.x+slope.x*.25)/glare.y,2.))*smoothstep(-.1,.55,at.y+.35*rough.g)*(1.-.25*smoothstep(.8,1.05,at.y));
        float beam = exp(-pow((at.y-.74+.36*at.x*slab.x)*slab.y/.42,2.))*(.4+1.2*texture(uWave,vec2((vAt.y+.55*vAt.x)*.5,vAt.x*.04+.01*uDrift)).a)*(1.-.55*at.x);
        float light = mist+glare.z*lobe*(.1+.9*streak*streak*streak+.25*streak)+more.y*beam*.34*(.4+.8*streak);
        // The storm: silver on every splinter, brighter on the side that turns to the lamp.
        float flat_ = abs(dot(n,normalize(vec3(-.45,.35,.82)))), slant = dot(vSpan,vec2(cos(6.3*vCell.x),sin(6.3*vCell.x))), silver = .07+(.25+.95*pow(flat_,3.))*(.16+.84*smoothstep(-.75,.7,slant))+.2*streak;
        float big = mix(.5,1.08,smoothstep(.1,.42,vCell.w)); // the crumbs stay dark, the large ones carry him
        light = mix(light,silver*uStorm*(.55+.45*vCell.y)*big,whole);
        float skin = (p.b*1.5+.4*p.r+p.a*.75)*(1.+(1.35*big-1.)*whole);
        c = COLD*mix(light,skin*(.55+.45*glare.w)+light*.1,there);
        // Drops: each one a small lens with a point of light in it.
        float spark = drop*pow(max(0.,1.-.9*length(bead-vec2(-.3,.36))),4.), odd = fract(wet.r*37.+wet.g*91.);
        c += COLD*spark*(.12+4.2*lobe*glare.z+1.6*more.y*beam+.5*whole*uStorm+1.2*uSpark*step(.72,odd))*(1.-.6*whole)*(1.-.55*there);
        c += COLD*fall.z*(.04+.5*lobe*glare.z)*close;
        c += COLD*rim*(.12+.3*streak);
        c *= mix(smoothstep(-.06,uFlip < 0. ? .08 : .22,at.y),1.,max(whole,smoothstep(.4,.9,face.w)));
        // The outline. On the frame a thin bright line. A crack is black, and its lip catches the light on some of the pieces.
        float d = vRim*px, lit = .3+.9*rough.b+.7*pow(rough.r,2.);
        float frame = float(vId.z), seam = (1.-frame)*smoothstep(.0,.08,mood.x);
        float wide = max(.5,.0055*uRes.y/(uTan.y*far)), lip = smoothstep(wide+1.8,wide+.6,d)*smoothstep(wide-1.,wide+.2,d);
        c *= 1.-.94*seam*line(d,wide);
        c += COLD*lit*(frame*line(d,1.1*uOut)*(.24+.5*glare.z*smoothstep(.55,0.,abs(at.x-glare.x))+1.1*more.z+.6*uSpark*rough.b)+seam*lip*vCell.y*(.35+1.1*lobe*glare.z+.3*uFlash))*(1.-whole);
        c += COLD*whole*line(d,1.2*uOut)*(.5+.9*flat_)*uStorm*big;
    }
    if (red > .5) c = dot(c,vec3(.36,.44,.2))*vec3(1.55,.035,.03)+vec3(.012,0.,0.);
    frag = vec4(c,far);
}
