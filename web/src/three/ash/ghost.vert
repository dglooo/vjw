// What a tree leaves in the air when it lets go: its own shape in smoke. It pours out, and is drawn back in.
precision highp float;
uniform vec3 cameraPosition;
uniform float uSmoke, uBeam;
in vec3 position;
in vec2 aSeat; // tree, puff
out vec2 vCell;
out vec3 vSeed;
out float vDepth, vThick, vYoung, vLit;
void main() {
    int i = int(aSeat.x);
    vec4 T = tree(i,0), S = tree(i,1), H = tree(i,2), h = hash4(aSeat.y*3.1+T.w*611.+9.);
    float y = mix(S.x,S.y,(aSeat.y+h.x)/7.);
    float a = 6.28*h.y;
    vec3 n = vec3(cos(a),0.,sin(a)), C = spine(T,y);
    float t = blown(C,T.w), run = 1.-exp(-2.1*t), size = girth(T,y,H)*1.6+uForce*(.75*run+.3*t);
    vec3 p = C+uForce*(n*(.16+.5*h.z)+uPush*.34+vec3(0.,.12-.1*h.w,0.))*run+uPush*.05*t;
    p.y = max(p.y-.1*t,.1);
    vec4 e = viewMatrix*vec4(p,1.);
    float turn = 6.28*h.w;
    vec2 k = position.xy*2.;
    e.xy += mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*k*size*vec2(1.,1.35);
    vCell = k;
    vSeed = vec3(h.xy,T.w);
    vDepth = -e.z;
    vYoung = exp(-2.5*t);
    vLit = .07+.95*pow(max(0.,dot(unit(p-cameraPosition),uKey)),.6*uBeam); // smoke only shines around the light
    vThick = uSmoke*smoothstep(.02,.3,t)*(.35+.65*exp(-.55*t))*step(y,H.x)*smoothstep(.8,4.5,vDepth);
    gl_Position = vThick > .004 ? projectionMatrix*e : vec4(2.,2.,2.,1.);
}
