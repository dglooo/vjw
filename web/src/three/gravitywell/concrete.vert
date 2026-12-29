in vec3 position, normal, detail;
uniform mat4 projectionMatrix,modelViewMatrix;
uniform float uFall,uOpen,uStride;
out vec3 p, n, v;
void main(){
  p=position;
  if(detail.x>6.5){
    p.x+=3.42*(1.-uOpen);
    p.z+=mod(uFall,22.);
    p.x+=3.5*smoothstep(32.,39.,-p.z);
  } else if(detail.x>2.5&&detail.x<3.5){
    p.x+=2.54*uOpen;
  } else if(detail.x>4.5&&detail.x<5.5){
    p+=vec3(0.,.172,-.51)*fract(uStride);
  }
  n=normal;
  v=detail;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}
