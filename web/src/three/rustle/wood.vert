precision highp float;
uniform mat4 viewMatrix, projectionMatrix;
uniform float uMirror, uFlow, uSway;
in vec3 position;
in vec4 tree;
out vec3 vP, vN;
out vec2 vUv;
out float vDepth, vHeight;

vec4 seed(float i) { return hash4(i*7.31+tree.x*3.17+tree.y*1.93+11.); }
vec3 spine(float y, vec4 s) {
    float t = y/tree.w;
    vec2 lean = (s.xy-.5)*.075*y+vec2(sin(y*.31+s.z*9.),cos(y*.27+s.w*9.))*.11*tree.z*3.;
    lean += vec2(sin(.8*uFlow+s.x*6.),cos(.63*uFlow+s.y*6.))*t*t*(.16+.5*uSway);
    return vec3(tree.x+lean.x,y,tree.y+lean.y);
}

void main() {
    vec4 s = seed(0.);
    #ifdef TRUNK
        float a = position.x*6.28318, t = position.y*position.y*(.62+.38*position.y), y = t*tree.w;
        float flare = exp(-y/(tree.z*1.5))*step(.2,tree.z);
        float r = tree.z*(1.-.8*pow(t,1.25));
        r *= 1.+flare*(.75+.55*sin(a*3.+s.x*6.)*sin(a*2.+s.y*9.))+.035*sin(a*7.+y*.7+s.z*5.);
        vec3 n = vec3(cos(a),.0,sin(a));
        vec3 p = spine(y,s)+n*r;
        vUv = vec2(position.x*6.28318*tree.z,y);
        vHeight = y;
    #else
        float k = position.z;
        vec4 h = seed(k+1.);
        bool sapling = tree.z<.2;
        float f = sapling ? .08+.9*k/46. : mix(.09,.985,pow((k+h.x)/47.,.78));
        // Dead limbs low on the trunk, the living crown above them.
        bool dead = !sapling && f<.34;
        float reach = sapling ? (1.02-f)*tree.w*.36 : dead ? (1.3+3.1*h.y*h.y) : (1.06-f)*tree.w*.235*(.65+.6*h.y)+.5;
        float a = k*2.39996+h.z*.9+s.x*6., u = position.x;
        vec3 out_ = vec3(cos(a),0.,sin(a)), side = vec3(-sin(a),0.,cos(a));
        float y = f*tree.w, tip = .7+.5*h.w;
        vec3 p = spine(y,s)+out_*(tree.z*(1.-.8*f)*.6+reach*u);
        p.y += reach*(dead ? (h.w-.62)*.75*u : .16*u-tip*.52*u*u);
        float gust = sin(uFlow*1.7+k+tree.x)*(.012+.05*uSway)*reach*u*u;
        p += side*gust+vec3(0.,gust*.6,0.);
        float tilt = dead ? 2.4*h.x : .25+1.05*h.x;
        vec3 wide = side*cos(tilt)+vec3(0.,1.,0.)*sin(tilt);
        p += wide*(position.y-.5)*reach*(dead ? .3 : .34);
        vec3 n = normalize(cross(out_,wide));
        float row = dead ? 3. : floor(h.y*2.999);
        vUv = vec2(u,(row+.02+.96*position.y)/4.);
        vHeight = y;
    #endif
    vP = p;
    vN = n;
    vec4 e = viewMatrix*vec4(p.x,p.y*uMirror,p.z,1.);
    vDepth = -e.z;
    gl_Position = projectionMatrix*e;
}
