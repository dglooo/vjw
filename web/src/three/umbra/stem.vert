precision highp float;
precision highp int;
uniform sampler2D uBark;
in vec3 position;
out vec3 vP, vN;
out vec2 vAt;
flat out vec4 vTree;
void main() {
    int id = gl_InstanceID+FIRST;
    vec4 T = tree(id,0), H = tree(id,1);
    float y = (T.w+.6)*pow(position.y,1.5)-.4, a = position.x*6.28318, r = girth(T,y);
    vAt = vec2(position.x*floor(1.5+T.z*7.)*.25+H.z*7.,y*.16);
    vN = vec3(cos(a),0.,sin(a));
    // Plates of bark stand out of the outline; roots run into the water.
    r *= 1.+(textureLod(uBark,vAt,1.).r-.45)*.13*H.w+.3*exp(-max(0.,y)/(.9*T.z))*pow(abs(cos(a*2.5+H.z*30.)),3.);
    vP = stem(T,H,y)+r*vN;
    vP.y *= uMirror;
    vTree = vec4(T.z,H.z,H.w,0.);
    vec3 e = (vP-uEyeAt)*uLook;
    gl_Position = T.z > 0. ? vec4(e.xy/uTan,e.z*1.0004-.04,e.z) : vec4(2.,2.,2.,1.);
}
