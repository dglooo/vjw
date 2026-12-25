precision highp float;
uniform mat4 uBody,uHead,viewMatrix,projectionMatrix;
uniform float uGrip,uClock,uFlow,uGust,uFlutter;
in vec3 position,normal,aRig;
in vec2 uv;
out vec3 vWorld,vNormal,vRig;
out vec2 vUv;

mat2 bend(float angle) {
    return mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
}

void main() {
    vec3 p=position;
    vec3 n=normal;
    if (aRig.x<.5) {
        p=(uBody*vec4(p,1.)).xyz;
        n=mat3(uBody)*n;
    } else if (aRig.x<1.5) {
        float w=aRig.y;
        vec3 neck=vec3(uv.x*104.,-63.-uv.x*18.,-24.+uv.y*94.);
        p=mix((uBody*vec4(p,1.)).xyz,(uHead*vec4(neck,1.)).xyz,w);
        n=normalize(vec3(uv.x,.08,uv.y));
    } else if (aRig.x<3.5) {
        if (aRig.x>2.5) {
            float q=aRig.y, a=aRig.z;
            p.x+=q*q*uGust*(13.+10.*sin(2.28*uFlow+a)+3.*uFlutter*sin(8.*uClock+a));
            p.z+=q*q*12.*sin(2.09*uFlow+a);
        }
        p=(uHead*vec4(p,1.)).xyz;
        n=mat3(uHead)*n;
    } else {
        // Flex the two distal joints in succession, with a lag down the hand.
        float j=aRig.x-4.;
        float grip=uGrip+.22*sin(1.72*uFlow-1.16*j);
        float w=smoothstep(256.-19.*j,353.-15.*j,uv.x);
        float tip=smoothstep(352.-14.*j,437.-12.*j,uv.x);
        vec2 pivot=vec2(-248.+11.*j,1338.);
        mat2 fold=bend(-.067*grip*w-.155*grip*tip);
        p.xz=fold*(p.xz-pivot)+pivot;
        n.xz=fold*n.xz;
        p.y+=w*grip*(j*4.2-4.)+tip*2.75*sin(uFlow*1.4-j);
        p.x+=w*(2.5*sin(.89*uClock+j)+.85*grip);
    }
    vWorld=p;
    vNormal=n;
    vRig=aRig;
    vUv=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
