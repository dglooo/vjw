precision highp float;
uniform mat4 uBody,uHead,uUpper,uLower,viewMatrix,projectionMatrix;
uniform float uClock,uFlow,uOpen,uBlast,uFlutter;
in vec3 position,normal,aPart;
in vec2 uv;
out vec3 vP,vN,vRig;
out vec2 vUv;
void main() {
    mat4 joint = uBody;
    vec3 p = position;
    if (aPart.x==5.) {
        float gust = sin(2.2*uFlow+uv.x*.023)+.35*sin(.083*uv.x+4.6*uClock);
        p.x += aPart.y * ((2.4+3.6*uBlast)*gust-4.*uBlast);
        p.z += aPart.y*2.7*sin(1.43*uClock+uv.x);
    } else {
        if (aPart.x==1. || aPart.x==2.) joint = uHead;
        if (aPart.x==3.) {
            // The rear feet support the climb as the near leg swings forward.
            float brace = smoothstep(476.,714.,uv.y);
            p.x -= brace * (39.*uOpen+7.*sin(1.24*uClock+.17*uFlow));
            p.y += 31.*brace*uOpen;
        } else if (aPart.x==4.) {
            float elbow = smoothstep(433.,555.,uv.y);
            float knee = smoothstep(526.,654.,uv.y+(uv.x-1032.)*.72);
            joint = (1.-elbow)*uBody + elbow*((1.-knee)*uUpper + knee*uLower);
        }
        if (aPart.z>0.) {
            float drag = sin(.121*uv.x+3.76*uClock+.15*aPart.z*uFlutter);
            p.x += aPart.z*(-2.7*uBlast+drag*(1.1+2.9*uBlast));
            p.z += aPart.z*drag*2.;
        }
    }
    vP = (joint*vec4(p,1.)).xyz;
    vN = mat3(joint)*normal;
    vUv = uv;
    vRig = aPart;
    gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.);
}
