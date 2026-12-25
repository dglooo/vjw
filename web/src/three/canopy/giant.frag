precision highp float;
uniform sampler2D uArt,uMask,uCamera,uNoise;
uniform vec4 uFit;
uniform vec3 cameraPosition;
uniform float uClock,uOpen,uPortrait;
in vec3 vWorld,vNormal,vRig;
in vec2 vUv;
out vec4 frag;

const vec3 silver=vec3(.68,.91,1.);
float grey(vec2 uv) {
    return dot(textureLod(uCamera,uv,0.).rgb,vec3(.232,.658,.11));
}

vec3 face(vec3 c,vec3 n) {
    if (uPortrait<=0. || vRig.y<=0.) return c;
    // x and y are in the sculpt's local space. Follow the same eased,
    // mirrored crown as ЗА КРОМКОЙ, even before the giant bends down.
    vec2 uv=(vUv*.001035+vec2(0.,.211))*uFit.xy+uFit.zw;
    vec2 border=min(uv,1.-uv);
    if (min(border.x,border.y)<=0.) return c;
    float mask=smoothstep(.37,.78,textureLod(uMask,uv,0.).r);
    float edge=smoothstep(.0,.026,min(border.x,border.y))*smoothstep(.12,.55,vRig.y);
    float wrap=1.-smoothstep(.63,1.,length((vUv-vec2(0.,23.))/vec2(144.,181.)));
    vec2 d=uFit.xy*.004;
    float g=grey(uv);
    float local=.25*(grey(uv-d)+grey(uv+d)+grey(uv+vec2(-d.x,d.y))+grey(uv+vec2(d.x,-d.y)));
    float print=clamp(smoothstep(.035,.89,g)+1.48*(g-local),0.,1.);
    float sculpt=.55+.22*n.y-.108*n.x+.24*n.z;
    vec3 cold=mix(vec3(.12,.35,.41),vec3(.81,.95,.98),print);
    return c+uPortrait*edge*wrap*mask*sculpt*cold*(.58*print+.12*g);
}

void main() {
    vec3 eye=normalize(cameraPosition-vWorld);
    vec3 n=normalize(vNormal+vec3(.0001));
    if (dot(n,eye)<0.) n=-n;
    float grazing=1.-max(0.,dot(n,eye));
    float rim=grazing*grazing;
    float part=vRig.x;
    vec2 uv=vUv/vec2(1672.,941.);
    vec3 c;
    float alpha=1.;
    if (part>3.5) {
        c=min(texture(uArt,uv).rgb,vec3(.17,.24,.27));
        vec3 key=normalize(vec3(.53,.78,-.34));
        float side=max(0.,dot(key,n));
        float wet=pow(max(0.,dot(n,normalize(key+eye))),28.);
        float lower=smoothstep(279.,376.,vUv.y);
        c*=1.01+.25*side-.27*lower;
        c+=silver*(.068*rim*side+.061*wet)*(.21+2.7*c.g);
    } else if (part>2.5) {
        float strand=sin(41.*vRig.z)*.5+.5;
        float frost=smoothstep(139.,183.,length(vUv*vec2(1.,.78)));
        c=vec3(.017,.045,.052)+silver*(.012*strand+frost*(.046+.106*pow(strand,4.)));
        alpha=mix(.92,.42,frost)*(1.-smoothstep(.65,1.,vRig.y));
    } else if (part>1.5) {
        float occlusion=1.-smoothstep(-27.,114.,vUv.y);
        vec3 grain=texture(uNoise,vUv*.0009).rgb;
        float key=max(0.,dot(n,normalize(vec3(-.92,.52,-.13))));
        float bounce=max(0.,dot(n,normalize(vec3(.66,.71,-.24))));
        float shade=.76+.24*grain.x;
        c=vec3(.017,.044,.05)+silver*(.006*grain.x+.012*(1.-occlusion));
        c+=silver*(.052*key+.021*bounce)*shade;
        c+=silver*(.084*key+.063*bounce+.019)*grazing*(.69+.46*grain.y);
        c=face(c,n);
        float mist=smoothstep(66.,192.,vUv.y);
        c=mix(c,vec3(.071,.147,.166),(.38+.36*uOpen)*mist);
    } else {
        float nape=part>.5 ? 1. : 0.;
        float low=smoothstep(-142.,276.,vWorld.y);
        vec2 q=vWorld.xy*.0007;
        vec3 grain=texture(uNoise,q).rgb;
        float rough=texture(uNoise,q*4.1).g;
        float key=max(0.,dot(n,normalize(vec3(-.36,.81,-.33))));
        float seam=smoothstep(.84,1.,-vRig.y)*(1.-nape);
        float light=max(seam,rim*.52)*key;
        c=mix(vec3(.059,.145,.159),vec3(.035,.092,.107),low);
        c+=silver*(.013*grain.y-.008+.21*light)*(.43+.31*grain.x+.61*rough);
        if (part<.5) {
            // A streak of wet cloth follows the top edge of the right shoulder.
            float edge=smoothstep(1085.,1189.,vUv.x)*(1.-smoothstep(1315.,1443.,vUv.x));
            c+=min(texture(uArt,uv).rgb,vec3(.28,.42,.48))*edge*seam*.67;
        }
        c*=1.-.16*uOpen-.32*nape*smoothstep(.18,.89,vRig.y);
    }
    frag=vec4(c,alpha);
}
