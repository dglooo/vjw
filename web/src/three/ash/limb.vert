// Dead limbs, broken into pieces that know their place.
precision highp float;
in vec3 position; // 0…1 along the piece, 0…1 across the bough
in vec2 aSeat; // tree, piece
out vec3 vP, vN;
out vec2 vUv;
out vec3 vSeed;
out float vDepth, vAir;
void main() {
    int i = int(aSeat.x);
    vec4 T = tree(i,0), H = tree(i,2);
    float bough = floor(aSeat.y/5.), part = aSeat.y-5.*bough, count = H.z;
    vec4 h = hash4(bough*3.7+T.w*431.+5.), g = hash4(aSeat.y*2.3+T.w*77.+40.);
    // Stumps low on the trunk, a thin crown above.
    float f = mix(.06,.985,pow((bough+h.x)/count,.72)), y = f*H.x, a = bough*2.39996+h.z*.9+T.w*6.;
    bool stump = f < .42;
    float reach = stump ? .35+1.9*h.y*h.y : (1.08-f)*H.x*.2*(.55+.7*h.y)+.35, u = (part+position.x)/5.;
    vec3 out_ = vec3(cos(a),0.,sin(a)), side = vec3(-out_.z,0.,out_.x);
    float tilt = stump ? 2.4*h.x : .3+1.1*h.x;
    vec3 across = side*cos(tilt)+vec3(0.,sin(tilt),0.);
    vec3 root = spine(T,y)+out_*girth(T,y,H)*.7;
    #define ALONG(q) (root+out_*reach*(q)+vec3(0.,reach*((h.w-.45)*.5*(q)-.42*(q)*(q)),0.))
    vec3 C = ALONG((part+.5)/5.), X = ALONG(u)+across*(position.y-.5)*reach*(stump ? .34 : .46)-C;
    float t = aloft(C,g,T.w);
    mat3 M = tumble(g,t);
    float alive = whole(g)*step(y,H.x*(1.-.2*H.y));
    vP = fly(C,unit(out_+.4*(g.xyz-.5)),g,t)+out_*knock(g)*.7+M*X*alive;
    vN = M*unit(cross(out_,across));
    vUv = vec2(u,((stump || g.w < .7 ? 3. : 1.)+.02+.96*position.y)/4.);
    vSeed = vec3(g.x,g.y,T.w);
    vAir = t;
    vec4 e = viewMatrix*vec4(vP,1.);
    vDepth = -e.z;
    gl_Position = alive > .02 ? projectionMatrix*e : vec4(2.,2.,2.,1.);
}
