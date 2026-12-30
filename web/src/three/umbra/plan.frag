precision mediump float;
in vec3 vAt;
out vec4 frag;
void main() { float x = 1.-vAt.x*vAt.x; frag = vec4(x*x*(1.-vAt.y)*(1.-vAt.y)*min(1.,vAt.y*30.)*.95,0.,0.,1.); }
