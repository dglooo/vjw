precision highp float;
uniform mat4 viewMatrix;
uniform vec3 cameraPosition, uLamp;
uniform float uLampGain, uFree, uNarrow;
in vec3 vP;
in vec2 vQ, vDir;
in float vLong, vDepth, vThin;
out vec4 frag;

void main() {
    vec2 q = vec2(vQ.x,sign(vQ.y)*max(0.,abs(vQ.y)-vLong));
    float d = dot(q,q);
    if (d>1.) discard;
    vec3 n = transpose(mat3(viewMatrix))*vec3(vDir*q.y+vec2(vDir.y,-vDir.x)*q.x,sqrt(1.-d));
    vec3 v = normalize(cameraPosition-vP), l = normalize(uLamp);
    // A lens of water: the wood stands in it upside down, the lamp leaves one point on it.
    float value = fog(refract(-v,n,.75))*mix(.06,.8,uFree)+fog(reflect(-v,n))*.5*pow(1.-max(0.,dot(n,v)),3.);
    value += uGlow*uLampGain*(.2*pow(max(0.,dot(n,normalize(v+l))),40.)+.02*max(0.,dot(n,l)));
    float far = exp(-uHaze*max(0.,vDepth-uClear));
    frag = vec4(value*far*(1.-.6*uNarrow),far,1./max(vDepth,.05),min(1.,vThin*(1.3-d)/(1.+.35*vLong)));
}
