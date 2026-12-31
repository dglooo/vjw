in vec3 vPos, vN, vT;
in vec4 vL;
float relief(vec2 p) { // folds of porcelain that run from root to root
    vec2 f = p+vec2(0.,.07*sin(TAU*p.x));
    float fold = pow(.5+.5*cos(TAU*f.y),.6)+.45*pow(.5+.5*cos(TAU*(3.*f.y+f.x)),2.);
    return fold+.55*texture(uSkin,p*vec2(.05,.13)).w+.035*texture(uSkin,p*vec2(.03,.11)).z;
}
void main() {
    vec2 p = vL.xy, e = vec2(.02,0.);
    float t = vL.z, amb = smoothstep(-.85,.42,vPos.z+1.6*uHorn.w), far = dot(vPos-uEye,uLook[2]);
    vec3 V = normalize(uEye-vPos), T = normalize(vT), N = normalize(vN), C = cross(N,T);
    float h = relief(p), dx = (relief(p+e.xy)-h)/e.x, dy = (relief(p+e.yx)-h)/e.x;
    // The two arms as directions on the wall.
    vec3 a = normalize(-.87*C+.49*T), b = normalize(.56*C+.83*T);
    float fade = 1./(1.+2.*fwidth(p.y));
    vec3 n = normalize(N-(a*dx*.16+b*dy*.3)*fade);
    float facing = max(0.,dot(n,V)), fres = .05+.95*pow(1.-facing,5.), hollow = smoothstep(.35,1.7,h);
    vec3 R = reflect(-V,n);
    float lit = arm(vL.w,t,1.)*uArm.w*smoothstep(-4.6,-2.6,t)*smoothstep(-.1,-1.5,t)+uOpen.w*arm(vL.w,t,5.);
    float gleam = pow(max(0.,dot(n,normalize(V+KEY))),70.)+.6*pow(max(0.,dot(n,normalize(V+RIM))),90.);
    vec3 color = amb*hollow*(1.7*gleam*vec3(.95,1.,.98)+(.16+.84*fres)*studio(R)*vec3(.92,.98,1.)*2.2+vec3(.0025,.0035,.003));
    color += amb*hollow*(.25+fres)*crystal(.35+.5*lit,.3)*(.06+.5*lit)*(.4+.6*smoothstep(0.,1.,dot(R,-N)+.6));
    frag = shot(color,far);
}
