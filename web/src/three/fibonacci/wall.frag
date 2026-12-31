in vec3 vPos, vN, vT;
in vec4 vL;
float relief(vec2 p) { // folds of porcelain that run from root to root
    vec2 f = p+vec2(0.,.07*sin(TAU*p.x));
    float fold = .5+.5*cos(TAU*f.y)+.3*pow(.5+.5*cos(TAU*(3.*f.y+f.x)),2.);
    float slow = texture(uSkin,p*vec2(.037,.06)).w;
    return fold+.3*slow+.028*cos(TAU*(5.*f.y+1.3*slow));
}
void main() {
    vec2 p = vL.xy, e = vec2(.02,0.);
    float t = vL.z, amb = lamp(vPos.z), far = dot(vPos-uEye,uLook[2]);
    vec3 V = normalize(uEye-vPos), T = normalize(vT), N = normalize(vN), C = cross(N,T);
    float h = relief(p), dx = (relief(p+e.xy)-h)/e.x, dy = (relief(p+e.yx)-h)/e.x;
    // The two arms as directions on the wall.
    vec3 a = normalize(-.87*C+.49*T), b = normalize(.56*C+.83*T);
    float fade = 1./(1.+2.*fwidth(p.y));
    vec3 n = normalize(N-(a*dx*.2+b*dy*.26)*fade);
    float facing = max(0.,dot(n,V)), fres = .05+.95*pow(1.-facing,5.), hollow = smoothstep(.15,1.35,h)*mix(1.,smoothstep(-7.,-3.,t),uHorn.w);
    vec3 R = reflect(-V,n);
    float lit = arm(vL.w,t,1.)*uArm.w*smoothstep(-5.6,-3.4,t)*smoothstep(-.7,-1.9,t)+uOpen.w*pow(arm(vL.w,t,5.),7.);
    rough = length(fwidth(n));
    float gleam = gloss(dot(n,normalize(V+KEY)),120.)+.8*gloss(dot(n,normalize(V+RIM)),140.)+.5*gloss(dot(n,normalize(V+vec3(.3,-.75,.59))),150.)+.4*gloss(dot(n,normalize(V+vec3(-.8,-.3,-.5))),140.);
    float strand = smoothstep(.5,.98,texture(uSkin,vec2(p.x*.05+.3*p.y,p.y*.42)).z)+.6*smoothstep(.55,.95,texture(uSkin,vec2(p.x*.11+.7*p.y,p.y*1.7)).z);
    gleam *= .16+3.4*strand;
    vec3 color = amb*hollow*(2.6*gleam*vec3(.95,1.,.98)+(.16+.84*fres)*studio(R)*vec3(.92,.98,1.)*.7+vec3(.0025,.0035,.003));
    color += amb*hollow*(.25+fres)*crystal(.35+.5*lit,.3)*(.06+.5*lit)*(.4+.6*smoothstep(0.,1.,dot(R,-N)+.6));
    frag = shot(color,far);
}
