// A little ball of water or a crumb: a cold edge towards the lamp, the fire from below.
precision highp float;
in vec3 vLight;
flat in vec3 vRim;
flat in float vSoft;
out vec4 frag;
void main() {
    vec2 d = gl_PointCoord*2.-1.;
    float k = dot(d,d);
    if (k>1.) discard;
    vec3 n = vec3(d.x,-d.y,-sqrt(1.-k)), back = reflect(vec3(0.,0.,1.),n);
    float edge = pow(1.+n.z,2.);
    vec2 c = vLight.xy*vec2(.25+.9*edge*max(0.,d.y+.4),.1+2.5*pow(max(0.,dot(back,vRim)),24.)+edge*max(0.,dot(n,vRim)));
    float disc = smoothstep(1.,.8,k)*(.5+.5*k);
    frag = vec4(mix(c,vLight.xy*disc,vSoft),1.-vSoft,vLight.z); // how much it hides
}
