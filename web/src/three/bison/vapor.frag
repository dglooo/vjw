in vec4 vFog;
in vec2 vSwirl;
out vec4 frag;
void main(){
    vec2 p = gl_PointCoord*2.-1.;
    p.y *= vSwirl.x;
    float r = dot(p,p);
    if(r>=1.) discard;
    float a = vSwirl.y;
    vec2 uv = mat2(cos(a),sin(a),-sin(a),cos(a))*p;
    float n = cloud(uv*3.3+vec2(a*.61,vFog.z*27.));
    float wisp = 1.-smoothstep(.13,.87,r+.94*(.52-n));
    float body = wisp * smoothstep(.26,.68,n);
    float alpha = vFog.y * mix(.74*wisp,body,.73) * (1.-smoothstep(.71,1.,r));
#ifdef POWDER
    vec3 c = vec3(.52,.653,.751)*(.69+.36*n);
#else
    float t = vFog.x;
    float frostline = 1.-smoothstep(.44,2.12,t);
    float edge = smoothstep(.13,.85,n-.29*p.y);
    float sun = clamp(.17+.76*frostline+.21*vFog.w,0.,1.);
    vec3 c = mix(vec3(.33,.393,.465),vec3(1.08,.842,.67),sun);
    c *= (.49+.64*edge)*(.89+.13*vFog.z);
    c += max(vFog.z-.38,0.)*frostline*vec3(.17,.172,.173);
    alpha *= 1.-.25*smoothstep(1.,2.18,t);
#endif
    frag = vec4(c,alpha);
}
