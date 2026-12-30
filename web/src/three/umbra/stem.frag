// Bark, wet and black. Nothing lights it from the front: what is seen of it is the red mist behind it, mirrored at a flat angle.
precision highp float;
uniform sampler2D uBark;
uniform float uMirror;
in vec3 vP, vN;
in vec2 vAt;
flat in vec4 vTree;
out vec4 frag;
void main() {
    vec3 p = vP, d = normalize(p-uEyeAt), n = normalize(vN), up = vec3(0.,1.,0.), side = cross(up,n);
    vec4 b = texture(uBark,vAt); // height, slope around and up
    n = normalize(n-side*b.y*2.2-up*b.z);
    vec3 r = reflect(d,n);
    float f = pow(1.-clamp(-dot(d,n),0.,1.),2.4), wet = smoothstep(.35,.9,b.x);
    p.y = abs(p.y);
    r.y = abs(r.y);
    float back = smoothstep(-.25,.5,dot(r,uGlow.xyz));
    float light = (.004+2.6*f*wet*wet)*glow(r)*back*(.3+.7*smoothstep(-.4,.5,dot(normalize(vN),uGlow.xyz)+.5))+.003*b.x;
    frag = kept(light*(.12+.88*lit(p+.4*n,.6))*uRed,step(0.,vP.y)*step(0.,uMirror),vP);
}
