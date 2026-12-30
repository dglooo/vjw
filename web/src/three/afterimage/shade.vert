in vec2 uv;
out vec2 vMask,vP;
flat out float vAge;
void main() {
  int i=gl_InstanceID;
  vAge=float(i%6+1)/6.*(i<6?-1.:1.);
  vec2 cell=vec2(i%4,i/4);
  vMask=(cell+uv)/vec2(4.,3.);
  vec2 p=expose(vec2(301.,-22.)+uv*vec2(1070.,796.),vAge);
  vP=p;
  gl_Position=vec4((p-vec2(836.,470.5))*vec2(2.,-2.)/uSize,.42,1.);
}
