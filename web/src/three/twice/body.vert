// The body now. RIM: the same skin a hair wider and inside out, so that only its outline is seen. GHOST: at another moment.
precision highp float;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 cameraPosition;
uniform vec2 uRes;
uniform float uRim, uSide, uFront;
in vec3 position, normal, aBones;
out vec3 vP, vN;
out float vDepth, vAge;
void main() {
    float row = uNow;
    #ifdef GHOST
    vAge = uGhosts[gl_InstanceID];
    row += uSide*vAge*uNow;
    #else
    vAge = 0.;
    #endif
    vec3 p = skin(position,aBones,row,1.), n = unit(skin(normal,aBones,row,0.));
    #ifdef GHOST
    p = thrown(p,uSide,vAge,0.);
    #endif
    vP = p;
    vN = n;
    p.y *= uMirror;
    n.y *= uMirror;
    vec4 e = viewMatrix*vec4(p,1.);
    vDepth = -e.z;
    #ifndef GHOST
    // The body wins against its own cloth: it is nearer to the lens than it looks. The rim stays a hand behind it,
    // so that it shows against what is really behind and never in the creases of the skin.
    e.xyz *= 1.-uFront/length(e.xyz);
    #ifdef RIM
    e.xyz *= 1.+.07/length(e.xyz);
    #endif
    #endif
    gl_Position = projectionMatrix*e;
    #ifdef RIM
    vec2 o = (projectionMatrix*vec4(mat3(viewMatrix)*n,0.)).xy;
    gl_Position.xy += normalize(o+1e-5)*uRim*2./uRes*gl_Position.w;
    #endif
}
