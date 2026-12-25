precision highp float;
uniform vec3 cameraPosition;
uniform sampler2D uArt;
uniform float uClock,uFlow,uOpen,uFlutter,uBlast,uRise,uAlert;
in vec3 vP,vN,vRig;
in vec2 vUv;
out vec4 frag;

vec3 coat(vec2 pixel) {
    return texture(uArt,pixel/vec2(1672.,941.)).rgb;
}

void main() {
    vec3 eye = normalize(cameraPosition-vP);
    vec3 n = normalize(vN+vec3(0.,0.,.0001));
    if(dot(n,eye)<0.) n = -n;
    float x = vUv.x, y = vUv.y;
    float part = vRig.x;
    vec3 ice = vec3(.71,.84,1.);
    vec3 sun = vec3(1.,.74,.54);
    if (part>4.5) {
        float dew = vRig.z;
        float shine = max(0.,dot(n,normalize(vec3(.52,.76,.33))));
        float snow = smoothstep(.38,.94,dew)*(.33+.67*shine);
        float glint = sin(vP.x*.168+uFlow)*uFlutter;
        if (part>5.5) {
            vec3 pine = ice*(.048+.039*dew+snow*(.19+.06*glint));
            float haze = .16+.22*uRise+.26*smoothstep(560.,721.,y);
            frag = vec4(mix(pine,vec3(.237,.286,.332),haze),1.);
            return;
        }
        vec3 needle = ice*(.054+.052*dew+snow*(.48+.16*glint));
        needle += .14*sun*snow*smoothstep(716.,910.,x);
        needle = mix(needle,min(coat(vUv),vec3(.39)),.22+.26*(1.-vRig.y));
        needle += .047*ice*(1.-smoothstep(101.,657.,x));
        frag = vec4(needle,1.);
        return;
    }
    vec2 q = vec2(abs(x),y);
    vec3 c = coat(q);
    if (part<.5) {
        // Continue the dark chest under the swinging shoulder.
        float fur = smoothstep(801.,874.,x)*smoothstep(430.,508.,y);
        vec2 shoulder = vec2(778.+.49*(x-803.),y-.22*(x-855.)-71.);
        c = mix(c,coat(shoulder)*.83,fur);
        float farSlope = (1.-smoothstep(-57.,127.,x))*smoothstep(404.,538.,y);
        c = mix(c,coat(vec2(336.+.54*x,y-87.+.079*x))*.76,farSlope);
        c *= 1.-.4*smoothstep(1.,170.,-x);
        float veil = smoothstep(.76,1.,vRig.y)*(1.-smoothstep(744.,900.,x));
        c = mix(c,vec3(.179,.212,.238),.76*veil);
    } else if (part<1.5) {
        float cheek = smoothstep(443.,485.,y);
        if (cheek>.5 && c.r>.31 && c.r>1.14*c.b && y>493.) discard;
        vec2 eyelid = (q-vec2(1200.,320.))/vec2(11.,7.);
        float lid = max(1.-uAlert,smoothstep(.989,1.,cos(1.11*uClock+sin(.64*uClock))));
        float aperture = 1.-smoothstep(.5,1.13,length(eyelid));
        c *= 1.-.82*aperture*lid;
        vec2 fleck = eyelid*vec2(7.,5.)-vec2(.45,-.86);
        c += ice*exp(-dot(fleck,fleck))*(1.-lid)*(.3+.096*uOpen);
        if (y>431. && x>1256. && y<453.) c *= .67;
    } else if (part>3.5 && y>643.) {
        // The lifted fetlock emerges from the mist. Continue dry fibres down to the toe.
        vec2 fetlock = vec2(x-.51*(y-643.),643.+.29*(y-643.));
        vec3 fibres = coat(fetlock);
        float toe = smoothstep(702.,724.,y-.13*(x-1102.));
        vec3 hoof = vec3(.069,.082,.087)+.054*max(0.,n.x)*ice;
        hoof *= .6+.4*smoothstep(.07,.27,abs(vRig.y-.3));
        c = mix(c,mix(fibres*.85,hoof,toe),smoothstep(643.,707.,y));
    }
    if(vRig.z>0.) {
        c = min(c,vec3(.16));
        vec3 light = part<2. ? vec3(.235,.178,.143) : vec3(.162,.181,.214);
        c = mix(c,light,.68*vRig.z);
    }
    if (part>3.5) {
        float snow = smoothstep(.75,.99,vRig.y)*smoothstep(470.,575.,y);
        c = mix(c,min(c,vec3(.32,.361,.41)),snow*(1.-.66*uRise));
    }
    float edge = 1.-clamp(dot(n,eye),0.,1.);
    vec3 light = normalize(vec3(.66,.66,-.37));
    float rim = max(0.,dot(n,light));
    float sheen = pow(max(0.,dot(n,normalize(eye+light))),18.);
    float horn = float(part>1.5 && part<2.5);
    float coarse = smoothstep(.046,.41,c.g);
    vec3 key = mix(ice,sun,smoothstep(809.,1290.,x));
    c *= .94+.11*clamp(n.y+.35,0.,1.) + .074*uOpen*coarse;
    c += key*(.015+.062*coarse+.023*uBlast)*rim*edge*edge;
    c += key*sheen*(.018*coarse+.081*horn);
    float low = smoothstep(573.,736.,y)*.42;
    c = mix(c,vec3(.294,.346,.387),.39*low);
    // The fur thins out against the mist and the narrow afterglow under the throat.
    float veil = 0.;
    if (part<.5) {
        // Keep the two far legs joined to the trunk where it meets the fog.
        float gap = min(abs(x-615.+22.*uOpen),abs(x-819.+19.*uOpen));
        float join = (1.-smoothstep(54.,92.,gap))*smoothstep(.81,.97,vRig.y);
        c = mix(c,coat(q),join*.82);
        float throat = smoothstep(902.,984.,x);
        veil = smoothstep(.828+.107*throat,1.,vRig.y)*(1.-join);
        // Wind-scoured snow merges the silver lip into the moving cloud bank.
        float wisp = .48+.17*sin(.139*x+1.6*uFlow)+.11*sin(.34*x-.87*uFlow);
        veil += wisp*smoothstep(.964,.999,-vRig.y);
    }
    if (part>3.5 && x<993.) veil = smoothstep(.69,.99,-vRig.y)*smoothstep(515.,604.,y);
    if (vRig.z>0.) veil = vRig.z*.46+(part<.5 ? .32 : 0.);
    if (veil>.99) discard;
    if (part>.5 && part<2.5) {
        float level = 470.5-vP.y/(1.-vP.z/2600.);
        float haze = (1.-uAlert)*smoothstep(376.,590.,level);
        c = mix(c,vec3(.104,.135,.158),.8*haze);
    }
    frag = vec4(c,1.-veil);
}
