// The heart of a trunk, under its bark.
precision highp float;
uniform mat4 viewMatrix, projectionMatrix;
in vec3 position;
out vec3 vP, vN;
out vec2 vBark;
flat out vec4 vTree, vNet;
out float vDepth, vTurn;
void main() {
    vec4 T = tree(gl_InstanceID,0), H = tree(gl_InstanceID,2);
    float y = H.x*pow(position.y,1.5), a = position.x*6.28318, R = girth(T,y,H)*.9;
    vN = vec3(cos(a),0.,sin(a));
    vP = spine(T,y)+R*vN;
    vBark = vec2(a*T.z,y);
    vTurn = a;
    vNet = tree(gl_InstanceID,1);
    vTree = vec4(float(gl_InstanceID),T.w,H.x,H.y);
    vec4 e = viewMatrix*vec4(vP,1.);
    vDepth = -e.z;
    gl_Position = T.z > 0. ? projectionMatrix*e : vec4(2.,2.,2.,1.);
}
