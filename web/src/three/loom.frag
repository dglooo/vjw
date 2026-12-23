precision highp float;
precision highp int;
uniform int uPart;
uniform float uFlow, uFlutter, uSnare, uOpen;
in vec3 vP, vN, vLocal;
in vec4 vSilk;
in float vSeed;
out vec4 pixel;

float sq(float x) { return x*x; }
float lobe(float x) { return exp2(-sq(x)); }
float hash(vec2 q) {
    vec3 p = fract(q.xyx*vec3(.1031,.11369,.13787));
    p += dot(p,p.yzx+19.19);
    return fract((p.x+p.y)*p.z);
}

vec3 steel(vec3 V) {
    vec3 N = normalize(vN);
    float y = vLocal.y;
    float bevel = 1.-abs(N.z);
    float h = vLocal.x + .0015*sin(6.*y+vSeed);
    vec2 scrub = vec2(h*670.,y*9.);
    if (uPart==3) scrub = vLocal.yz*vec2(490.,6.);
    float grind = (hash(floor(scrub))-.5)*(1.-smoothstep(.65,1.95,fwidth(scrub.x)));
    vec3 crowned = uPart==0 ? vec3(6.25*h,.11*sin(y*7.),0.) : vec3(0.);
    vec3 R = reflect(-V,normalize(N+crowned+vec3(.058*grind,0.,0.)));
    // Cold vertical strip lights in the black room, a narrow return from the warp.
    float card = lobe((R.x+.38)*11.) + .69*lobe((R.x-.72)*15.);
    float rim = .82*lobe(13.*(R.y-.69))+.92*lobe(14.*(R.y+.81));
    float key, red;
    if (uPart==0) {
        float top = smoothstep(.12,.61,y);
        float curve = .15+.21*sin(y*7.+.2*vSeed);
        float reflection = .76*card+.29*lobe(4.*R.y)+.46*lobe((y-.58)*7.);
        key = .039+(.13+.71*top)*reflection*(.72+.21*sin(37.*h+curve));
        key += (.46+rim+.66*card)*smoothstep(.028,.32,bevel);
        red = (.109*lobe((y+.47)*4.)+.066*lobe((y-.45)*9.))*(.87+bevel+card);
    } else {
        float block = step(.95,abs(N.y));
        key = .041 + (1.-.89*block)*(.16+.44*card+rim);
        float stripe = uPart==3 ? .105 : (uPart==8 ? .035 : .085);
        float seam = abs(y)-stripe;
        float returnLight = lobe(480.*seam);
        if (uPart==1) {
            float side = step(.93,abs(N.x));
            returnLight += (1.-side)*lobe(560.*(abs(vLocal.x)-.085));
            key *= .36+.28*(1.-side)+.14*lobe((y+.046)*33.);
            key += side*(.064+grind*.15+.36*lobe(470.*(abs(vLocal.z)-.115)));
        }
        key += returnLight*.92*(1.-block) + .21*lobe(56.*(seam+.022));
        if (uPart==3) key += .41*lobe((y+.031)*22.) + .13*cos(y*47.);
        if (uPart==2) key += .82*lobe(16.*(R.y-.28));
        red = .022+.071*block+.038*card;
    }
    return (vec3(.92,.94,.96)*max(.01,key)*(.9+.34*grind) + vec3(red,.007,.0))
        *(.43+.57*smoothstep(-17.,-3.,vP.z));
}

vec3 satin(vec3 V) {
    float s = vSilk.x, v = vSilk.y;
    vec3 N = normalize(cross(dFdx(vP),dFdy(vP)));
    vec3 T = normalize(vN);
    if (uPart==4) T = normalize(dFdx(vP)*dFdy(v)-dFdy(vP)*dFdx(v));
    // Fixed satin coordinates. The long warp floats over four of five weft picks.
    vec2 cell = vec2(s*315.,v*364.);
    vec2 id = floor(cell);
    vec2 keep = 1.-smoothstep(vec2(.27),vec2(.89),fwidth(cell));
    float weft = step(4.,mod(id.x*2.+id.y,5.));
    float thread = .5-.5*cos(6.283*cell.y)*keep.y;
    float nub = .5-.5*cos(6.283*cell.x)*keep.x;
    float yarn = hash(vec2(id.y,17.));
    float top = mix(thread,nub,.37*weft*keep.x*keep.y);
    float grain = hash(id);
    float detail = (.77+.41*top)*(.77+.45*yarn)*(.92+.16*grain);
    float sheen = 1.-abs(dot(N,V));
    float crest = lobe((v-.09)*7.)*smoothstep(.26,.84,s);
    float fold = 31.*v-3.*s+.67*sin(8.*s-4.*v-1.64*uFlow)+.48*sin(1.42*uFlow+v*9.);
    float crown = .5+.5*sin(fold);
    float key = .32+.38*max(0.,dot(N,normalize(vec3(-.3,.85,.66))))+.26*crown;
    float gloss = lobe(7.*dot(T,normalize(V+vec3(-.14,.85,.44))));
    float fill = lobe(5.*dot(T,normalize(V+vec3(.66,.69,-.37))));
    // Raking strips travel in and out of reflection as the folds roll.
    float strip = lobe(2.9*cos(fold+.26));
    float arc = s-.12*sin(2.*v+uFlow*.82);
    float pool = lobe(6.*(arc-.26))*lobe(4.*(v-.31));
    float bevel = lobe(25.*(v-.126-.05*sin(4.*s+.4*uFlow)));
    float rim = crest*(.7*strip+bevel+.48*lobe(8.*(arc-.75)));
    float glint = .2*gloss+.27*fill+.3*sq(sheen)+rim+pool*(.45+.6*strip);
    float body = (.24+.83*key+.46*crest+.37*glint)*(.48+.52*crown);
    float sparkle = uFlutter*.36*step(.91,yarn)*lobe(8.*cos(24.*s+uFlow*3.))
        + .17*uSnare*lobe((v-.38)*23.);
    if (uPart==4) {
        body *= .16+.62*sq(crown);
        glint = .19*strip*crown*fill;
    }
    float shine = (.054+1.18*sq(top)*(.27+.73*yarn)*(.4+1.4*sq(grain)))*glint;
    return vec3(1.,.009,.022)*detail*body + vec3(1.,.79,.66)*(shine+sparkle*top);
}

vec4 filament(vec3 V) {
    float edge = vSilk.w;
    float t = vSilk.x;
    float px = fwidth(edge);
    float alpha = 1.-smoothstep(max(.0,1.-1.3*px),1.,abs(edge));
    float glint = lobe(7.*dot(vN,normalize(V+vec3(.56,.91,-.3))));
    float hat = uFlutter*step(.71,vSeed)*lobe(6.*sin(8.*t+3.*uFlow+20.*vSeed));
    float stripe = lobe((edge-.24)*3.1);
    float value = (.45+.63*vSeed+.29*glint+.21*sin(12.*t+8.*vSeed))*(.59+.54*stripe);
    if (uPart==6 && t<.167) value *= .47;
    vec3 c = vec3(1.,.006,.012)*value+vec3(1.,.8,.65)*stripe*(.052+.37*glint+.62*hat);
    if (uPart==6) alpha *= (1.-smoothstep(.845,.997,t));
    else {
        float reflection = lobe(10.*dot(vN,normalize(V+vec3(-.66,.91,.27))));
        float glancing = lobe(9.*dot(vN,normalize(V+vec3(.49,.32,-.44))));
        float band = lobe(6.*sin(10.*t-.85*uFlow+vSeed*.86));
        float light = .23*glint+.48*reflection+.53*glancing+.46*band;
        float spin = cos(796.*t+17.*vSeed)*(1.-smoothstep(.001,.008,fwidth(t)));
        float glisten = (.31+.79*stripe)*(.65+.9*vSeed)*(.9+.24*spin);
        c *= 1.+.13*spin;
        c += vec3(1.,.77,.66)*glisten*light;
    }
    if (uPart==7) alpha *= (1.-smoothstep(.49+.31*vSeed,1.,t))*smoothstep(.12,.74,-vP.z);
    return vec4(c,alpha);
}

void main() {
    vec3 V = normalize(-vP);
    if (uPart<4 || uPart==8) pixel = vec4(steel(V),1.);
    else if (uPart==4) {
        float edge = smoothstep(.178,.257,vSilk.y)*smoothstep(1.,1.093,vSilk.x);
        pixel = vec4(satin(V),mix(1.,edge,smoothstep(.16,.8,uOpen)));
    }
    else if (uPart==5) {
        vec4 fibre = filament(V);
        float join = smoothstep(-.018,.217,vSilk.x + .107*(vSeed-.5));
        float lip = 1.-smoothstep(.16,.29,vSilk.y);
        float cut = .815+.164*vSeed;
        float fray = lip*smoothstep(cut-.092,cut+.056,vSilk.x);
        float alpha = max(fray,vSilk.z);
        pixel = vec4(mix(satin(V),fibre.rgb,alpha),
            mix(1.,fibre.a,alpha)*join*(1.-fray)*(1.-vSilk.z*smoothstep(.82+.17*vSeed,1.,vSilk.x)));
    } else pixel = filament(V);
}
