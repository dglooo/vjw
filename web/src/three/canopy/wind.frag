uniform float uClock,uWind;
in vec4 vSeed;
in vec3 vPos;
in vec2 vLeaf;
out vec4 frag;

void main() {
    vec3 c;
    float alpha=vSeed.w;
#ifdef LEAF
    vec3 n=normalize(cross(dFdx(vPos),dFdy(vPos)));
    float blue=abs(dot(n,normalize(vec3(.25,.81,.53))));
    float silver=pow(blue,8.);
    float edge=smoothstep(.72,1.,abs(vLeaf.x));
    float vein=1.-smoothstep(.0,.11,abs(vLeaf.x));
    float mottled=frost(vec2(vLeaf.x*1.6,vLeaf.y*8.)+vSeed.xy*90.).r;
    c=mix(vec3(.027,.061,.054),vec3(.19,.166,.06),vSeed.x*vSeed.x);
    c*=.16+.94*blue+.29*mottled+.16*vein;
    c+=vec3(.49,.74,.84)*silver*(.18+.72*edge);
#elif defined(FOG)
    vec2 q=gl_PointCoord-.5;
    vec2 distorted=vec2(q.x,q.y*1.41+.15*sin(4.*q.x+vSeed.z*6.28));
    float edge=max(0.,1.-4.*dot(distorted,distorted));
    if (edge<.05) discard;
    float mist=cloud(q*vec2(3.,7.)+vSeed.xy*91.-vec2(.25,.046)*uClock);
    alpha*=1.46*edge*edge*smoothstep(.168,.793,mist);
    c=vec3(.309,.56,.639);
#else
    vec2 d=gl_PointCoord-.5;
    d.x=(d.x-.119*uWind*d.y)*6.75;
    alpha*=exp2(-12.*dot(d,d));
    c=vec3(.52,.758,.857);
#endif
    frag=vec4(c,alpha);
}
