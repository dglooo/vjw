uniform sampler2D uArt;
uniform vec3 cameraPosition;
in vec2 vUv;
in vec3 vPos,vN;
out vec4 color;

void main() {
    if(vUv.x<0.) {
        color=vec4(vec3(.021,.061,.123)+vec3(.58,.72,.92)*vUv.y,1.);
        return;
    }
    // Continue the wrist through overscan without reflecting its columns.
    vec2 px=min(vUv,vec2(1532.,819.));
    vec2 span=vec2(138.,120.);
    px+=span*(1.-exp(-(vUv-px)/span));
    px.y-=.49*(vUv.x-px.x);
    vec3 coat=texture(uArt,px/vec2(1672.,941.)).rgb;
    vec3 ice=vec3(.67,.82,1.);
    // Continue the rock beneath the waterfall and around the far edge of a finger.
    float sky=smoothstep(.13,.29,coat.b-coat.g)*(1.-smoothstep(.18,.39,coat.r));
    vec2 chip=vUv*.047;
    float frostLine=frost(chip).r;
    vec3 n=normalize(vN+vec3(0.,0.,1.e-6));
    vec3 eye=normalize(cameraPosition-vPos);
    if(dot(n,eye)<0.) n=-n;
    float key=max(0.,dot(n,normalize(vec3(-.59,.81,-.17))));
    float rim=1.-abs(dot(n,eye));
    float lip=1.-smoothstep(165.,344.,vUv.y);
    vec3 edge=ice*(.076+.18*key+.51*lip*key)*(.71+.66*frostLine);
    coat=mix(coat,edge,sky);
    coat*=.88+.19*key+.11*frostLine;
    float damp=smoothstep(445.,592.,vUv.y)*(1.-smoothstep(14.,49.,abs(vUv.x-622.)));
    coat*=1.-.37*damp;
    coat+=vec3(.82,.93,1.)*key*rim*rim*(.11+.63*key)*(.75+.55*frostLine);
    coat+=ice*.12*lip*key*rim;
    float haze=1.-smoothstep(-460.,8.,vPos.y);
    color=vec4(coat+vec3(.017,.045,.079)*haze,1.);
}
