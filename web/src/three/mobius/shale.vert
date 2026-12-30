precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix;
uniform float uFlow,uBass;
in vec3 position,normal;
in vec4 east,pole,origin,form;
out vec3 vPos,vN;
out vec4 vData;
void main(){
  mat3 basis=mat3(east.xyz,pole.xyz,cross(east.xyz,pole.xyz));
  vec3 q=position;
  float r=form.y-.5;
  q.x+=r*q.z*.63;
  q.z+=.39*(form.w-.5)*q.y;
  q.y+=(.26*r-.087)*q.z+.26*q.x;
  q*=.89+.27*sin(19.*form.y+dot(q,vec3(427.,82.,161.)));
  q*=vec3(east.w,pole.w,form.x);
  if(form.z>6.5) {
    q.y+=sin(uFlow+origin.w*13.)*(.225+.45*uBass);
    q.x+=.26*cos(uFlow*.73+origin.w*13.);
  }
  vPos=origin.xyz+basis*q;
  vN=basis*normal;
  vData=vec4(position.y,origin.w,form.z,form.y);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(vPos,1.);
}
