in vec3 vPos, vN, vT;
in vec4 vL;
float relief(vec2 p) { // folds of porcelain that run from root to root
    vec2 f = p+vec2(0.,.07*sin(TAU*p.x));
    float fold = .5+.5*cos(TAU*f.y)+.3*pow(.5+.5*cos(TAU*(3.*f.y+f.x)),2.);
    float slow = texture(uSkin,p*vec2(.037,.06)).w;
    return fold+.3*slow+.045*cos(TAU*(7.*f.y+1.3*slow))*(1.-.6*fold);
}
void main() {
    vec2 p = vL.xy, e = vec2(.02,0.);
    float t = vL.z, amb = lamp(vPos.z), far = dot(vPos-uEye,uLook[2]);
    vec3 V = normalize(uEye-vPos), T = normalize(vT), N = normalize(vN), C = cross(N,T);
    float h = relief(p), dx = (relief(p+e.xy)-h)/e.x, dy = (relief(p+e.yx)-h)/e.x;
    // The two arms as directions on the wall.
    vec3 a = normalize(-.87*C+.49*T), b = normalize(.56*C+.83*T);
    float fade = 1./(1.+2.*fwidth(p.y));
    vec3 n = normalize(N-(a*dx*.16+b*dy*.3)*fade);
    float facing = max(0.,dot(n,V)), fres = .05+.95*pow(1.-facing,5.), hollow = smoothstep(.35,1.7,h);
    vec3 R = reflect(-V,n);
    float lit = arm(vL.w,t,1.)*uArm.w*smoothstep(-4.6,-2.6,t)*smoothstep(-.1,-1.5,t)+uOpen.w*pow(arm(vL.w,t,5.),7.);
    rough = length(fwidth(n));
    float gleam = gloss(dot(n,normalize(V+KEY)),150.)+.7*gloss(dot(n,normalize(V+RIM)),190.);
    vec3 color = amb*hollow*(4.2*gleam*vec3(.95,1.,.98)+(.16+.84*fres)*studio(R)*vec3(.92,.98,1.)*1.2+vec3(.0025,.0035,.003));
    color += amb*hollow*(.25+fres)*crystal(.35+.5*lit,.3)*(.06+.5*lit)*(.4+.6*smoothstep(0.,1.,dot(R,-N)+.6));
    frag = shot(color,far);
}
