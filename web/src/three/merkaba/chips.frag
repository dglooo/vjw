in vec3 vWorld, vN, vBary;
in float vBurn, vSize;
out vec4 frag;
void main() {
    if ((vWorld.y-uWater)*uSide < 0. && uSide < 0.) discard;
    vec3 V = normalize(uEye-vWorld), N = normalize(vN);
    if (dot(N,V) < 0.) N = -N;
    float nv = max(dot(N,V),0.), f = .05+.95*pow(1.-nv,4.);
    vec3 r = refract(-V,N,.7), h = normalize(uKey+V), e = fwidth(vBary)*1.1+.012, q = smoothstep(vec3(0.),e,vBary);
    float line = 1.-min(q.x,min(q.y,q.z)), small = smoothstep(.05,.012,vSize);
    float w = texture(uVein,vWorld.xy*1.7+r.xy*.4).x;
    vec3 c = studio(reflect(-V,N))*(f+.1)+studio(r.yxz*vec3(1.,-1.,1.))*.16+COBALT*(.1+.45*w)+ICE*.16*w*w;
    c += ICE*pow(max(dot(N,h),0.),40.)*2.4;
    c += mix(COBALT,ICE,.62)*line*(.95-.4*small);
    c += (COBALT*.5+ICE*.3)*small*(.3+pow(max(dot(N,uKey),0.),3.)*1.8);
    frag = vec4(c*vBurn,1.);
}
