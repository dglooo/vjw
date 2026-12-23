layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in float aMetal;
out vec3 vPos, vNormal, vLocal;
flat out int vMetal;

void main() {
  vMetal = int(aMetal+.5);
  vLocal = aPos;
  vec3 p = aPos, n = aNormal;
  if (vMetal < 3) hang(p,n);
  // The hall keeps to the edges of any stage.
  else p.x += sign(p.x)*max(-1.7,1.05*(halfWidth()-6.4));
  vPos = p;
  vNormal = n;
  gl_Position = project(p);
}
