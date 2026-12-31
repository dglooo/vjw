in vec3 vWorld, vN, vBary;
in float vBurn, vSize;
out vec4 frag;
void main() {
    if (vWorld.y < uWater && uSide < 0.) discard;
    vec3 V = normalize(uEye-vWorld), N = normalize(vN);
    if (dot(N,V) < 0.) N = -N;
    float nv = max(dot(N,V),0.), f = .05+.95*pow(1.-nv,4.);
    vec3 r = refract(-V,N,.7), h = normalize(uKey+V), e = fwidth(vBary)*1.1+.012, q = smoothstep(vec3(0.),e,vBary);
    float line = 1.-min(q.x,min(q.y,q.z)), small = smoothstep(.05,.012,vSize);
    float w = texture(uVein,vWorld.xy*1.7+r.xy*.4).x;
    vec3 c = studio(reflect(-V,N))*(f+.05)+studio(r.yxz*vec3(1.,-1.,1.))*.16+COBALT*(.1+.45*w)+ICE*.16*w*w;
    c += ICE*pow(max(dot(N,h),0.),40.)*2.4;
    // Solid glass: every facet has its own weight of light, the edges only finish it.
    float lit = max(dot(N,uKey),0.), rim = max(dot(N,normalize(vec3(.8,.3,-.6))),0.);
    c += (COBALT*.35+ICE*.3)*lit*lit*(.4+w*2.2)+COBALT*rim*.8+ICE*.5*pow(texture(uVein,(vWorld.xy+vWorld.zz)*.9+N.xy*.3).x,1.4);
    c += mix(COBALT,ICE,.6)*line*(.62-.2*small);
    c += (COBALT*.8+ICE*.16)*small*(.3+pow(max(dot(N,uKey),0.),3.)*2.4);
    frag = vec4(sane(c*vBurn),1.);
}
