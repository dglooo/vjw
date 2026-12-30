// The head itself: a dark mass. Only its rim takes light, and the thin ears let some through.
precision highp float;
uniform float uFlip;
uniform mat4 viewMatrix;
uniform vec3 cameraPosition, uCold;
uniform vec4 uLight;
in vec3 vP, vN;
in float vEar;
out vec4 frag;
void main() {
    if (vP.y*(1.-2.*uFlip) < 0.) discard;
    vec3 V = normalize(cameraPosition-vP), N = normalize(vN);
    N *= sign(dot(N,V)+1e-5);
    float z = -(viewMatrix*vec4(vP,1.)).z, edge = pow(1.-max(0.,dot(N,V)),4.), side = max(0.,.3+dot(N,uKey));
    float red = .22*edge*side+.34*vEar*(.35+.65*sqrt(edge)), cold = uLight.z*(.05*max(0.,dot(N,uCold))+.12*pow(max(0.,dot(N,normalize(uCold+V))),30.));
    frag = vec4(vec2(red,cold)*through(z),1./z,1.);
}
