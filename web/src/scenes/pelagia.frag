uniform sampler2D uNoise;
in vec3 vP, vN;
in vec4 vUv;
in vec3 vTint;
out vec4 outColor;

vec4 noise4(vec2 p){
    vec2 f = fract(p);
    return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.)-.5;
}

vec3 water(){
    vec2 uv = (gl_FragCoord.xy-.5*uRes)/uRes.y;
    vec2 sun = vec2(.54*uRes.x/uRes.y,.72);
    vec2 offset = uv-sun;
    float spot = gauss(length(offset*vec2(2.7,2.1)));
    if (spot < .009) return vec3(0.);
    float sum = 0.;
    // Underwater scattering through the moving folds of the surface.
    float jitter = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    for(int i=0;i<5;i++){
        float d = 1.1 + (float(i)+jitter)*.486;
        vec2 q = offset*d + vec2(.016*uClock,.031);
        float f = smoothstep(.07,1.,swell(q));
        sum += f*f*(1. + .53*gauss(9.*swell(q*2.7)));
    }
    return vec3(.29,.59,.74)*spot*(.083 + .167*sum);
}

vec4 motes(){
    vec2 q = gl_PointCoord*2.-1.;
    float r = length(q);
    if(uPart==6) return vec4(vTint*(gauss(2.4*r)+.28*gauss(1.7*r)),0.);
    float corona = .46*gauss(5.*(r-.68))+.4*gauss(1.64*r);
    float fade = mix(corona,gauss(1.92*r),sat(vUv.x));
    return vec4(vTint*fade,0.);
}

vec4 silk(){
    float t = vUv.x, width = vUv.z;
    float d = abs(vUv.y-.5)*(1.+width);
    float mask = min(width,1.)*(1.-smoothstep(.24,.5+.5*width,d));
    float fibre = .78+.22*sin(31.*t-1.32*uFlow+7.*vUv.w);
    return vec4(vTint*fibre*mask*(1.-smoothstep(.65,.99,t)),0.);
}

// Three scales of flow bend the fine refracted caustics into arcs of unequal length.
vec4 grain(vec2 p){
    vec4 n = noise4(p);
    vec4 m = noise4(2.8*p+2.1*n.xy);
    return n*.68 + .42*m + .23*noise4(7.*p+2.*m.zw);
}

float hair(float x,float w,float pixel){
    return min(1.,w/max(pixel,.00001))*gauss(x/max(pixel,w));
}


// Sixteen radial canals fork under the outer gel. The fine branches start
// at irregular nodes on either side. Stagger the luminous cells along each.
vec3 canals(float y, float warp, float focus){
    float a = vUv.x*16.;
    float root = a+.084*sin(vUv.w*.25+1.3*y)+.29*sin(4.*y+vUv.w/12.) + .056*warp;
    float id = floor(root+.5);
    float seed = hash(id+4.);
    float x = root-id;
    float d = abs(x);
    float pixel = min(.24,max(.0001,.55*fwidth(root)));
    float brightness = hair(d,.006,pixel) + .29*gauss(33.*x);
    float branches = 0.;
    for (int i = 0; i<5; ++i){
        float h = hash(id*17.+float(i));
        float s = y - .121*float(i) - .076*h;
        float fork = s*(.58+1.41*h);
        float arc = d - fork*(.62+1.4*s) - .023*sin(19.*s+id)*sat(21.*s);
        float lit = smoothstep(-.004,.029,s)*(1.-smoothstep(.17,.49,s));
        float side = abs(arc)-.7*(s-.084-.035*h);
        branches += lit*(hair(arc,.0037,pixel)+.48*hair(side,.0027,pixel));
    }
    float cell = y*49.+seed*9.;
    float n = hash(floor(cell)+id*148.);
    float radius = .008+.009*n;
    float beads = hair(x,radius,pixel)*gauss((fract(cell)-.5)/(.08+.12*n));
    float run = pulse(1.-y,.06*(seed-.5));
    float net = .38+.62*uOpen + .5*run*uOpen;
    vec3 vein = mix(pearl,blue,.44)*(.57*brightness+.46*branches)*(.46+.54*focus);
    vein += ice*beads*(.32+2.4*n*n)*net;
    return vein*(1.-smoothstep(.58,.92,y))*(.69+.68*run*uOpen);
}

vec4 tissue(vec3 normal,vec3 eye){
    float v = vUv.y;
    vec2 uv = vec2(vUv.x*87.,v*13.-.47*uFlow);
    vec4 n = grain(uv);
    vec3 N = normalize(normal+.16*n.xyz);
    float view = abs(dot(eye,N));
    float edge = sq(1.-view);
    float ripple = gauss((n.x+.099*sin(vUv.w))*14.);
    float web = .71*gauss(23.*n.y)+.35*gauss(34.*n.z);
    float folds = .47+.53*sq(cos(vUv.w*.5+n.x));
    float span = smoothstep(.02,.2,v)*(.44+.56*smoothstep(.51,.96,v));
    vec3 col = vec3(.029,.084,.121)*(.53+edge+web);
    col += pearl*folds*(.19*ripple+.14*web+.23*edge)*(.45+.7*edge);
    col += canals(1.-v,n.x,.35)*.74;
    return vec4(col*span,.28*span)*(1.-smoothstep(.91,1.,v));
}


vec4 glass(vec3 normal, vec3 eye){
    float v = vUv.y, a = vUv.x*TAU;
    float inside = uPart==2 ? 1. : 0.;
    float lip = smoothstep(.735,.91,v);
    float keel = gauss((v-.919)*83.);
    float nearLip = smoothstep(-.093,.23,vP.z);
    vec2 uv = vec2(76.*vUv.x,12.*v-.24*uFlow);
    uv.x += 1.72*sin(7.*v + 3.*a + .73*uFlow) + .52*sin(13.*a);
    vec4 n = grain(uv+vec2(.25*vUv.w,1.4*sin(11.*a+uFlow)));
    float veil = gauss(n.z*12.)+.31*gauss(n.y*22.);
    float web = gauss(22.*(n.x+.036*sin(16.*v)))+.26*gauss(49.*n.w);
    vec3 N = normalize(normal+n.xyz*(.115+.19*lip));
    float f = abs(dot(eye,N));
    float fresnel = sq(sq(1.-f));
    float side = .41+.59*sq(cos(.5*vUv.w+1.29*n.x));
    float caustic = smoothstep(.1,1.,swell(vP.xz-vec2(.86,.25)*vP.y));
    vec3 reflected = reflect(-eye,N);
    float sun = max(0.,dot(reflected,normalize(vec3(.86,1.,-.72))));
    float key = pow(sun,21.)*.54+pow(sun,150.)*.84;
    float streak = gauss((reflected.y-.69)*26.)*gauss((reflected.x+.54)*3.);
    float ridge = .44*veil+.67*web;
    float gold = smoothstep(.31,.47,n.w+.23*key);
    vec3 glint = mix(pearl,vec3(1.,.73,.48),gold);
    float tide = .54+.46*uOpen;
    float beam = pulse(.05,0.)*uOpen;
    vec3 col = vec3(.026,.069,.103)*(.69+.64*n.w+.35*caustic+1.13*lip);
    col += glint*(.036+.11*lip+.23*fresnel+.17*key)*ridge;
    col += glint*(.51*fresnel+key+.69*streak)*(.5+.57*ridge+.53*n.z);
    col += pearl*lip*side*(.079+.17*ridge+.14*fresnel);
    col += canals(.93-v,n.y,.78)*(.49+.51*tide)*(1.-.8*lip);
    col += blue*(.02+.056*veil)*lip + ice*gauss((v-.929)*14.)*.063*tide;
    col += ice*keel*(.17+.95*side+veil*.64)*(tide+.4*beam);
    col *= mix(1.,.105+.895*nearLip,lip);
    if (uPart==8) col += vec3(.26,.056,.023)*gauss(12.*length(cross(vP-vTint,eye)));
    float opacity = .17+.23*lip+.31*fresnel;
    return vec4(col*mix(1.,.53,inside),opacity)*(1.-smoothstep(.927,.999,v));
}

vec4 amber(vec3 N,vec3 eye){
    float id = vUv.z;
    vec4 n = grain(vec2(vUv.x*9.+id,vUv.y*8.-.45*uFlow));
    float ridge = sq(1.-abs(dot(N,eye)));
    float thread = gauss(18.*n.z)+.55*gauss(23.*n.x);
    vec3 c = vec3(.123,.015,.009)*(.65+n.y);
    c += vec3(.71,.131,.042)*(.65*ridge+.32*thread+.098*gauss(14.*n.w));
    c += vec3(1.,.52,.143)*thread*ridge;
    return vec4(c*(.68+.19*uOpen),.18);
}


vec4 lace(vec3 normal,vec3 eye){
    float t = vUv.x, side = vUv.y, id = vUv.z;
    vec2 uv = vec2(42.*t-.9*uFlow+8.*id,6.8*side+.46*sin(22.*t-uFlow));
    vec4 n = grain(uv);
    vec3 N = normalize(normal+.155*n.xyz);
    float f = abs(dot(N,eye));
    float edge = sq(1.-f);
    float hem = gauss(66.*min(side,1.-side));
    float fold = gauss(12.*n.y)+.26*gauss(24.*n.x);
    float filament = gauss(17.*(n.z+.06*sin(side*43.+2.*n.x)));
    float wave = pulse(t,.024*id)*uOpen;
    float shine = pow(max(0.,dot(reflect(-eye,N),normalize(vec3(.53,1.,.44)))),8.);
    float throat = 1.-smoothstep(.1,.36,t);
    float shade = .74+.45*vP.z+.14*sin(29.*t+id-uFlow)+.3*throat;
    float density = (.74+.19*uOpen+.24*wave)*shade;
    vec3 color = vec3(.119,.21,.274)*(.76+.62*fold+.76*n.y);
    color += pearl*(.083*filament+.13*fold+.37*edge+.22*shine+.48*hem)*(.74+.46*fold);
    color += vec3(.93,.66,.52)*(.4*hem+.33*shine+.19*edge)*smoothstep(.11,.38,n.w);
    color += ice*wave*(.52*hem+.2*filament+.14*edge);
    float fade = 1.-smoothstep(.7,1.,t);
    return vec4(color*density*fade,(.31+.24*edge+.15*hem)*fade);
}

void main(){
    if (uPart == 0) { outColor = vec4(water(),1.); return; }
    if (uPart == 1 || uPart == 6 || uPart == 9){ outColor = motes(); return; }
    if (uPart == 4) { outColor = silk(); return; }
    vec3 eye = normalize(vec3(0.,0.,3.636)-vP);
    vec3 normal = normalize(vN+vec3(0.,0.,.00001));
    if (uPart == 3) outColor = tissue(normal,eye);
    else if (uPart == 5) outColor = lace(normal,eye);
    else if (uPart == 7) outColor = amber(normal,eye);
    else {
        bool front = vUv.y>.855 ? vP.z>0. : dot(normal,eye)>0.;
        if ((uPart==2) == front) discard;
        outColor = glass(normal,eye);
    }
}
