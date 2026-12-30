precision highp float;
precision highp int;
in vec3 position;
in vec4 aBough; // tree, how high on it, turn, length
out vec3 vP;
void main() {
    int id = int(aBough.x+.5);
    vec4 T = tree(id,0), H = tree(id,1);
    // The crown is thick and starts high; a few dry boughs hang below it.
    float y = aBough.y*T.w, c = cos(aBough.z), s = sin(aBough.z), len = aBough.w*(1.1+6.5*T.z)*min(1.,T.w/9.);
    vec3 q = position;
    float sway = uSway*(.6+.4*sin(aBough.z*7.));
    q.y += (.02*sin(uSway*1.3+aBough.z*5.)+.012*sin(uSway*2.9+aBough.z*11.+q.x*4.))*q.x*q.x-.1*q.x*q.x*step(aBough.y,.4)+.05*blast(T)*sin(uSway*21.+aBough.z*7.)*q.x;
    vP = stem(T,H,y)+vec3(c*q.x-s*q.z,q.y,s*q.x+c*q.z)*len;
    vP.y *= uMirror;
    vec3 e = (vP-uEyeAt)*uLook;
    gl_Position = T.z > 0. ? vec4(e.xy/uTan,e.z*1.0004-.04,e.z) : vec4(2.,2.,2.,1.);
}
