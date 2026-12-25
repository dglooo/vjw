precision highp float;
uniform mat4 uBody,uHead,uUpper,uLower,viewMatrix,projectionMatrix;
uniform float uClock,uFlow,uRise,uBlast,uFlutter;
in vec3 position,normal,aPart;
in vec2 uv;
out vec3 vP,vN,vRig;
out vec2 vUv;
void main() {
    mat4 joint = uBody;
    vec3 p = position;
    if (aPart.x>=5.) {
        float gust = sin(2.2*uFlow+uv.x*.023)+.35*sin(.083*uv.x+4.6*uClock);
        p.x += aPart.y * ((2.4+3.6*uBlast)*gust-4.*uBlast);
        p.z += aPart.y*2.7*sin(1.43*uClock+uv.x);
        if(aPart.x==6.) joint = mat4(1.);
        else p.x -= 11.*(1.-uRise)*sqrt(aPart.y);
    } else {
        if (aPart.x==1. || aPart.x==2.) joint = uHead;
        if (aPart.x==4.) {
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
    if (aPart.x==3.) {
        // Fold the two far joints in opposite directions around fixed ground contacts.
        float brace = smoothstep(484.,708.,uv.y);
        vP = mix(vP,p+vec3(4.,0.,12.),brace);
        vP.x += (uv.x<716. ? -82. : 71.)*sin(brace*3.14159)*(1.-uRise);
    }
    vN = mat3(joint)*normal;
    vUv = uv;
    vRig = aPart;
    gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.);
}
