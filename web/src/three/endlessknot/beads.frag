precision highp float;
uniform vec3 uEyeAt;
in vec2 vQ;
in vec3 vAt;
in vec2 vLife;
out vec4 frag;
// A bead of glass: it turns the light behind it upside down, so its lower rim burns and its middle stays deep.
void main() {
    float r = length(vQ);
    if (r > 1.) discard;
    vec3 n = vec3(vQ,sqrt(1.-r*r));
    float rim = smoothstep(.55,.95,r), low = .5-.5*n.y;
    float hot = .10+.60*pow(low,3.)+1.3*pow(rim,2.)*(.35+.65*low)+1.6*vLife.x;
    vec3 col = ember(hot);
    col += vec3(1.,.8,.55)*(2.6*smoothstep(.2,.08,length(vQ-vec2(-.32,.40)))+.9*smoothstep(.14,.03,length(vQ-vec2(.34,-.48))));
    frag = vec4(col*smoothstep(1.,.93,r),1./length(uEyeAt-vAt));
}
