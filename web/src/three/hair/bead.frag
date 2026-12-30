// It holds the whole wood upside down: the light in it sits at the bottom, on the far side from where it comes.
precision highp float;
uniform mat4 viewMatrix;
in vec2 vCell;
in float vZ, vGo;
out vec4 frag;
void main() {
    vec2 c = vCell*vec2(1.+.35*max(0.,vCell.y),1.); // a point at the top
    float r = dot(c,c);
    if (r > 1.) discard;
    float up = sqrt(1.-r);
    vec3 n = vec3(c,up), k = mat3(viewMatrix)*uKey, d = refract(vec3(0.,0.,-1.),n,.75);
    float inside = pow(max(0.,dot(normalize(vec3(-1.6*c.x,-1.6*c.y,-up)),k)),6.), glint = smoothstep(.93,.99,dot(n,normalize(vec3(-.35,.6,.7))));
    float T = through(vZ);
#ifdef THROWN
    inside = .4; // too fast to see a picture in it
#endif
    frag = vec4((1.5*inside*(1.-r*r)+.03)*T,(.9*glint+.05*pow(1.-up,3.))*T,1./vZ,smoothstep(1.,.8,r));
}
