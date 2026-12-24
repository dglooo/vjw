precision highp float;
precision highp int;
uniform sampler2D uNoise;
uniform float uClock, uFlow, uOpen, uWake, uTide, uPressure, uFocus, uScale;
uniform vec4 uStrokes;
uniform vec2 uRes;
uniform int uPart;
in vec3 vP, vN, vLocal, vGrain;
out vec4 pixel;

const vec3 amber = vec3(1.,.447,.103);
const vec3 steel = vec3(.91,.96,1.);
float sq(float x) { return x*x; }
float lobe(float x) { return exp2(-x*x); }
vec4 grain(vec2 p) { return textureLod(uNoise, p/256., 0.); }
vec4 cloud(vec2 p) {
    vec2 f = fract(p);
    return grain(floor(p)+f*f*(3.-2.*f)+.5);
}

float spur(vec2 p, vec2 start, vec2 tip, float width) {
    vec2 d = tip-start;
    float t = clamp(dot(p-start,d)/dot(d,d),0.,1.);
    return length(p-start-t*d)-width*(1.-t*t);
}

// A broken, undercut edge. Each side has its own depth and catches a different strip of light.
vec3 splitMetal(vec3 base, vec2 p, vec3 pit, float heat) {
    vec2 q = p + .058*(cloud(p*15.).xy-.5) + .026*(grain(p*42.).yz-.5)
        + .011*(grain(p*123.).zw-.5) + .007*(pit.xy-.5);
    float y = q.y;
    float seam = .073 + .102*clamp(y*2.7,0.,1.) + .052*lobe((y-.49)*13.)
        - .063*smoothstep(.5,.8,y) + .169*smoothstep(.91,1.22,y)
        - .064*smoothstep(1.27,1.66,y) - .239*smoothstep(1.67,2.05,y);
    float width = (.008+.025*lobe(y*1.52))*(.87+.41*pit.z);
    float dx = q.x-seam;
    float d = abs(dx)-width;
    float branch = spur(q, vec2(.136,.258),vec2(-.058,.127),.016);
    branch = min(branch, spur(q,vec2(-.055,.129),vec2(-.157,.004),.007));
    branch = min(branch, spur(q,vec2(.214,.494),vec2(.492,.383),.009));
    branch = min(branch, spur(q,vec2(.139,1.00),vec2(-.285,.848),.012));
    branch = min(branch, spur(q,vec2(-.026,.944),vec2(-.218,1.073),.006));
    branch = min(branch, spur(q,vec2(.249,1.128),vec2(.508,1.002),.008));
    branch = min(branch, spur(q,vec2(.279,1.372),vec2(.516,1.251),.006));
    float edge = min(d,branch);
    float rim = lobe((edge-.005)*277.)*(.26+.62*pit.z);
    float shadow = smoothstep(.001,.016,edge);
    vec3 c = mix(vec3(.041,.023,.013)*(.2+pit.x),base,shadow);
    c += rim*mix(vec3(.11,.081,.065),vec3(.88,.674,.441),smoothstep(.41,.79,pit.y));
    float gap = dx+.014*(grain(p*27.).y-.49)+.006*sin(47.*y);
    float core = 1.-smoothstep(-.003,.002,abs(gap)-width*(.91-.54*smoothstep(.17,.84,y)));
    float hot = heat*(.27+1.38*lobe(y*1.86)+.4*lobe((y-.73)*6.));
    c += hot*amber*(core*(1.7+.67*pit.x)+.31*lobe(d*47.)+.21*lobe(dx*14.));
    c += sq(heat)*vec3(.92,.69,.259)*core*lobe(y*4.);
    c += amber*heat*(.04+.27*pow(pit.x,4.))*lobe(branch*279.);
    return c;
}

vec3 bronze() {
    vec3 n = normalize(vN), v = normalize(-vP);
    float y = vLocal.y;
    vec2 p = vec2(atan(vLocal.x,vLocal.z)*1.27, y-.37*length(vLocal.xz));
    bool inner = dot(vLocal.xz,n.xz)<-.2;
    if (inner || uPart == 1) p = vLocal.xy + vLocal.z*vec2(.39,.43);
    vec4 oxide = cloud(p*9.7);
    vec4 folds = grain(p*35.+.86*oxide.rg);
    vec4 scales = grain(p*86.+.64*folds.gb);
    vec3 pit = grain(p*228.).rgb;
    vec2 streaks = grain(p*vec2(209.,22.)+oxide.xy).xy;
    vec2 etched = .48*folds.rg + .43*scales.rb + .9*pit.xy + .32*streaks-.5*2.13;
    float mottle = .28*oxide.g + .25*folds.b + .21*scales.g + .26*pit.z;
    float flake = smoothstep(.59,.735,mottle);
    float cut = smoothstep(.75,.89,scales.w)*smoothstep(.50,.88,folds.x);
    float heat = .24 + .83*uOpen;
    if (uPart == 0 && (inner || y < .009)) {
        vec2 q = vLocal.xy;
        float x = q.x-.016-.19*y-.055*(folds.x-.5)-.024*(scales.x-.5);
        float line = lobe(x*31.);
        float fire = (line+.91*lobe(x*10.)+.57*lobe(x*3.3))*exp(-2.96*y);
        float bevel = .47*lobe(y*67.);
        float reflected = lobe(q.x*1.7)*(.46+.96*mottle)+.084;
        vec3 c = vec3(.044,.03,.023)*(.14+1.03*mottle);
        c += heat*amber*(.096+fire*.87+bevel*reflected)*(.15+mottle+2.*flake);
        c += heat*vec3(1.,.72,.26)*(line*1.31+bevel*1.49)*reflected;
        return c;
    }

    // Narrow overhead reflection, broad grazing returns and scattered chips of exposed brass.
    vec3 dent = normalize(n+vec3(etched*.205,.014*(pit.z-.5)));
    vec3 r = reflect(-v,dent);
    float facing = max(0.,dot(n,v));
    float scatter = .31 + 1.18*mottle + .54*(pit.r-.5);
    float stripe = (.23*lobe((n.x-.026)*5.)+.58*lobe((r.x-.067)*8.8))*smoothstep(-.35,.79,r.y);
    float sheen = lobe((r.y-.89)*10.) + .66*lobe((r.y-.18)*22.);
    float edge = pow(1.-facing,4.);
    float brow = smoothstep(.46,.98,n.y);
    float diffuse = (.077+.114*mottle+.063*oxide.z)*(.56+.55*n.y+.24*n.x);
    float key = .68*stripe + .121*sheen + .6*edge + .108*brow;
    if (uPart == 1) {
        key = (.09*stripe+.52*sheen+.41*edge+.21*brow)*smoothstep(-.52,.82,n.y);
        diffuse *= .59;
    }
    float exposed = flake*(.34+.78*scatter) + .47*cut;
    vec3 c = mix(vec3(.79,.82,.85),vec3(.92,.675,.45),oxide.b)*diffuse*scatter;
    c += steel*key*max(0.,scatter+.47*(streaks.x-.5))*(.69+.48*scales.z);
    c += vec3(.28,.173,.096)*(exposed+.23*brow*scatter);
    c *= smoothstep(-.85,.19,n.y)*(.64+.45*folds.a+.13*pit.x);
    if (uPart == 0) {
        float soot = .45 + .4*oxide.x + .18*folds.b;
        c *= mix(soot,1.,clamp(.97*edge+.73*brow+.74*stripe,0.,1.));
    }
    if (uPart == 0 && vLocal.z>0. && abs(vLocal.x)<.65)
        c = splitMetal(c,vLocal.xy,pit,heat);
    return c;
}

vec3 nave(vec2 p) {
    float h = p.y;
    float x = p.x*(1.+.188*h);
    float a = abs(x);
    float column = a>.704 ? .843 : a>.507 ? .557 : a>.394 ? .438 : .369;
    float w = column>.7 ? .097 : column>.5 ? .044 : column>.4 ? .024 : .016;
    float d = (a-column)/w;
    vec2 uv = vec2(d*1.9, h/w);
    vec4 stain = cloud(vec2(3.,1.33)*uv);
    vec4 chips = grain(uv*vec2(13.,7.));
    vec4 seams = grain(uv*vec2(37.,26.));
    vec4 mist = cloud(vec2(x*5.,h*2.7)-vec2(.039*uFlow,0.));
    float air = .017+.057*mist.b + .097*lobe(a*1.87);
    float shaft = lobe(p.x/(.225+.27*(.8-h)))*lobe((h-.81)*2.23);
    air += shaft*(.666+.16*mist.a+.054*stain.x);
    air *= 1.-.53*smoothstep(.48,.97,a);
    if (abs(d)<1.) {
        float mortar = fract((h/w+abs(d+.21)*.15)/2.12);
        float ramp = mix(.26,1.,1.-smoothstep(-.19,-.176,d+.045*(seams.g-.5)));
        float block = (.115+.16*stain.x+.18*chips.y+.26*(seams.r-.5)-.03*stain.a);
        float light = .48 + .52*lobe((h-.515)*4.7);
        float wet = sq(stain.y)*sq(chips.a)*seams.g;
        float pier = ((block+.62*wet)*ramp + .055*lobe((d+.184)*115.))*light;
        pier *= .34+.66*smoothstep(.003,.013,mortar);
        pier += .069*lobe((mortar-.994)*160.)*ramp;
        air = mix(air,pier,smoothstep(.25,.89,column));
    }
    air += (.05+.102*mist.x)*exp(-h*10.);
    return steel*air;
}

// Reflected procession. Work in hood widths from crown to hem and cut out the void inside the cowl.
float phantom(vec2 p, float centre, float bottom, float size, float seed) {
    vec2 q = (p-vec2(centre,bottom))*vec2(1.,-1.)/size;
    if (abs(q.x)>1.24 || q.y<-.06 || q.y>5.1) return 0.;
    float y = q.y;
    vec2 rip = cloud(vec2(q.x*7.+seed,y*3.-uClock*.31)).xy-.5;
    float x = q.x+.037*sin(2.1*y+seed+uClock*.53)+.047*rip.x;
    float flare = smoothstep(.63,1.73,y);
    float w = (.311+.388*flare+.054*y)*sqrt(max(0.,1.-sq(max(0.,1.-y/.49))));
    float cloth = w-abs(x)+.076*rip.y;
    float u = x/(w+.12);
    float a = u*15.+1.2*sin(2.*y+seed+u)+2.*rip.y;
    float pleat = .5+.5*cos(a);
    float thread = .5+.5*cos(2.9*a+.53*y);
    float face = length(vec2((x+.03)/(.167+.074*smoothstep(.25,1.14,y)),(y-.683)*2.18));
    float shade = (.21+.37*pleat+.24*sq(thread)+.24*lobe((abs(u)-.65)*11.));
    shade += .43*lobe((face-1.05)*10.)+.42*lobe(cloth*19.);
    shade *= smoothstep(.86,1.,face)*smoothstep(-.02,.03,cloth);
    float hem = 4.5+1.1*(thread-.5)+.58*(pleat-.5);
    return shade*(1.-smoothstep(2.,hem,y));
}

float glint(float phase, float aa) {
    float x = fract(phase+.5)-.5;
    return (lobe((x+.089)/(.05+aa))*.184+lobe(x/(.018+aa)))*min(1.,.097/aa);
}

vec3 flood(vec2 p) {
    float t = uClock;
    float z = .08/max(.003,p.y);
    vec2 ground = vec2(z*p.x/1.2,4.2-z);
    float r = length(ground);
    float slope = max(.008,.68*fwidth(r));
    float calm = glint(r*2.71-.42*t,2.71*slope);
    float rings = .5*calm;
    float crest = 0.;
    for (int i = 0; i < 4; ++i) {
        float age = uStrokes[i];
        float front = r-4.98*age;
        float packet = lobe((front+.38)*1.42);
        rings += uTide*packet*glint(front*2.1,2.1*slope);
        crest += uTide*lobe(front*5.);
    }
    // Fade the crests before the clamped horizon gives them a false zero depth derivative.
    float zone = (1.-smoothstep(.39,1.,slope))*smoothstep(.003,.009,p.y);
    rings *= zone;
    vec4 wave = cloud(p*vec2(11.,193.)+vec2(.33*t,-2.05*t));
    vec4 fleck = grain(p*vec2(117.,422.)+vec2(.64*t,-6.7*t));
    vec4 reed = grain(p*vec2(33.,605.)+vec2(1.3*t,-1.2*t));
    vec2 q = p + ((wave.xy-.5)+.48*(fleck.yw-.5))*(.0029+.0061*calm+.032*crest*zone);
    vec3 c = nave(vec2(q.x,max(0.,q.y)))*(.36+.25*wave.x);
    c *= .29+.71*smoothstep(.285,.76,abs(p.x));
    if (uOpen > .035) {
        float seed = sign(q.x)*11.3;
        vec2 uv = vec2(abs(q.x),q.y);
        float choir = phantom(uv,.776,.217,.042,seed)
            + phantom(uv,.628,.151,.026,seed+1.)
            + phantom(uv,.445,.209,.032,seed+2.)
            + phantom(uv,.325,.177,.021,seed+3.);
        c += vec3(1.,.949,.86)*choir*smoothstep(.11,.91,uOpen)*(.94-.44*min(1.,crest*zone));
    }
    float hot = .217+.861*uOpen;
    float lip = .162 + .47*lobe((p.y-.023)*36.);
    float x = p.x-uFocus-.083*(wave.g-.5)-.022*(reed.g-.5);
    float strip = lobe(x/(.054+.044*fleck.z));
    float wake = .24*lobe(x/.253)+.42*lobe(x/.128)+strip;
    float broken = smoothstep(.485,.799,.46*wave.r+.37*reed.w+.17*fleck.r);
    float path = (3.84*broken+.38*wave.b*sq(reed.x)+.076)*wake;
    float center = exp(-18.*p.y)*lobe(p.x*2.2);
    float fire = (path+lip*(.92+wake)*center)*hot;
    fire *= smoothstep(0.,.014,p.y);
    c += amber*fire + vec3(.92,.82,.48)*sq(max(0.,fire-.87));
    float side = smoothstep(.14,1.06,abs(x));
    vec3 tint = mix(amber*hot,steel*.29,side);
    c += rings*tint*(.59+1.44*fleck.x+2.33*strip);
    c += .108*zone*crest*tint;
    c += steel*(.026*sq(fleck.b)+.015*sq(wave.w));
    return c;
}

vec4 speck() {
    vec2 p = gl_PointCoord*2.-1.;
    if (vGrain.x > .5) {
        p.x *= 1.31;
        float d = length(p);
        float edge = lobe((d-.82)*8.);
        float pin = lobe(length(p-vec2(.44,-.55))*4.);
        float caustic = lobe(length(p-vec2(-.36,.69))*3.);
        vec3 c = steel*(edge*.43+pin*1.93);
        c += amber*(caustic*2.56+edge*.53)*(.411+.87*uOpen);
        return vec4(c,vGrain.z*(1.-smoothstep(.78,1.,d)));
    }
    float r = dot(p,p);
    return vec4(mix(steel*.76,amber*(.58+uOpen),vGrain.y), vGrain.z*lobe(r*3.));
}

void main() {
    if (uPart == 3) {
        pixel = speck();
        return;
    }
    vec2 p = (gl_FragCoord.xy-.5*uRes)/(uRes.y*uScale);
    vec3 c;
    if (uPart == 2) {
        p.y += .25;
        c = p.y >= 0. ? nave(p) : flood(vec2(p.x,-p.y));
        if (abs(p.y)<.072) {
            vec2 haze = cloud(p*vec2(7.,46.)-vec2(.078*uFlow,.023*uClock)).xy;
            float fog = lobe((p.y-.012*haze.y)*47.)*(.32+.39*haze.x);
            c = mix(c,steel*(.134+.092*haze.x),fog*(1.-smoothstep(.24,.64,c.r)));
        }
        c *= 1.-.62*smoothstep(.69,1.07,length(p*vec2(1.,.55)));
    } else {
        c = bronze();
    }
    pixel = vec4(max(c,vec3(0.)),1.);
}
