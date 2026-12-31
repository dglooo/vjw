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
    float rim = smoothstep(.60,.93,r)*(1.-.35*smoothstep(.93,1.,r)), low = .5-.5*n.y, sun = exp(-7.*dot(vQ-vec2(.22,-.42),vQ-vec2(.22,-.42)));
    vec3 col = ember(.05+rim*(.30+.95*low)+.75*sun+1.3*vLife.x*(.4+rim));
    col += vec3(1.,.8,.55)*2.6*smoothstep(.21,.08,length(vQ-vec2(-.34,.40)));
    frag = vec4(col*smoothstep(1.,.93,r),1./length(uEyeAt-vAt));
}
