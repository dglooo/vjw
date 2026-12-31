precision highp float;
in vec2 vUv;
in vec3 vColor;
out vec4 frag;
void main() { frag = vec4(vColor*exp(-2.2*vUv.y*vUv.y)*(1.-.45*max(0.,-vUv.x)),0.); }
