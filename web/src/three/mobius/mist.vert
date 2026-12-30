precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix;
uniform float uFlow,uBass;
in vec3 position;
in vec4 plume,zone;
out vec2 vUv;
flat out vec4 vZone;
void main(){
  vUv=position.xy;
  vec4 p=modelViewMatrix*vec4(plume.xyz,1.);
  vZone=vec4(zone.xyz,-p.z);
  p.xy+=plume.w*position.xy*(1.+.13*sin(uFlow+zone.y)+.21*uBass);
  gl_Position=projectionMatrix*p;
}
