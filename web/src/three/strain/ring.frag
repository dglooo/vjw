// НАТЯЖЕНИЕ · forged steel: scale, hammer marks, a little rust, one narrow highlight.
precision highp float;
precision highp int;
uniform sampler2D uGrain;
uniform int uPick;
uniform float uDark;
in vec3 vP, vN, vAt;
in float vZ;
layout(location=0) out vec4 outColor;
void main() {
    vec3 v = normalize(uEyeAt-vP), n = normalize(vN);
    vec4 a = texture(uGrain,vAt.xy*.37), b = texture(uGrain,vAt.xy*vec2(1.3,1.7)+.4), c = texture(uGrain,vAt.xy*4.1);
    // Far away the hammer marks melt together, else the highlight breaks into dashes.
    n = normalize(n+((vec3(a.r,b.r,a.a)-.5)*.34+(vec3(c.r,b.a,c.a)-.5)*.2)*min(1.,30./(vZ*vZ)));
    float rust = smoothstep(.5,.72,a.r+.3*(b.r-.5)+(uPick >= 0 ? .1 : 0.)), scale = smoothstep(.02,.22,b.b), rough = mix(.36,.66,max(rust,.6*(1.-scale)));
    vec3 h = normalize(KEY+v);
    float nl = max(dot(n,KEY),0.), nh = max(dot(n,h),0.), nv = max(dot(n,v),.02), q = rough*rough, d = nh*nh*(q*q-1.)+1.;
    float shine = q*q/(3.14*d*d)*.25/max(mix(nl*nv,1.,.12),.02);
    vec3 col = vec3(.62,.63,.65)*shine*nl*(1.-.75*rust)*(.55+.9*c.r)+mix(vec3(.05,.051,.054),vec3(.062,.029,.013),rust)*(.09+2.3*nl)*(.4+1.1*b.r);
    float top = max(dot(n,normalize(vec3(-.35,.85,.45))),0.), low = 1.8*pow(max(dot(n,normalize(vec3(-.35,.85,.45)+v)),0.),14.);
    col += vec3(.2,.205,.215)*(.45*top+low)*(.3+1.1*c.r*b.r)*(1.-.6*rust);
    // What so many white threads throw back at it.
    if (uPick < 0) col += vec3(.085,.083,.08)*nv*(.25+1.2*c.r*b.r)*(1.-.4*rust);
    // A little cold light from behind: only the edge knows it.
    col += vec3(.1,.11,.125)*pow(1.-nv,3.)*(.35+.65*max(dot(n,normalize(vec3(-.6,.5,-.6))),0.))*(1.-.5*rust);
    if (uPick >= 0) col = 1.35*col/(1.+.6*max(col.r,col.b))+vec3(.12,.05,.018)*rust*b.r*b.r*(.5+nl);
    col = col*(uPick >= 0 ? .62 : 1.9)*exp(-.5*uDark*max(vZ-6.4,0.));
    outColor = vec4(col,uPick >= 0 ? 1. : vZ);
}
