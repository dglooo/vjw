precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix;
uniform float uClock,uFlow,uFlutter,uGust,uSnare;
in vec3 position;
in vec2 uv,aStrip;
out vec2 vUv,vStrip;
out vec3 vWorld;

void main() {
    vec3 p=position;
#ifdef SILK
    float i=floor(aStrip.y), v=fract(aStrip.y)*1.25;
    float wind=uFlow*3.75-5.1*v+i;
    float force=1.38*uGust*v*v;
    p.x+=force*(12.+12.*sin(wind)+4.*uFlutter*sin(9.*v-uClock*8.));
    p.y+=force*(3.+1.8*cos(1.8*wind)+2.*uSnare);
    p.z+=force*(11.*sin(2.*uFlow-6.*v)+7.*(aStrip.x-.5));
#endif
    vWorld=p;
    vUv=uv;
    vStrip=aStrip;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}
