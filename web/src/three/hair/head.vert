precision highp float;
in vec3 position, normal;
out vec3 vP, vN;
out float vEar;
void main() {
    vP = position;
    vN = normal;
    vEar = smoothstep(12.2,13.4,abs(position.x));
    if (uFlip > .5) {
        vP.y = -vP.y;
        vN.y = -vN.y;
        vec3 e = vP-cameraPosition;
        vP.xz += vP.y*1.6*ripple(cameraPosition.xz+e.xz*cameraPosition.y/max(.01,cameraPosition.y-vP.y));
    }
    gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.);
}
