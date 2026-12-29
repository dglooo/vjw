in vec2 uv;
out vec2 v;
void main() {
    float x=2.*uv.x-1.,age=1.31*(1.-uv.y);
    vec3 root=vec3(625.+26.*x,446.-1.7*x+sin(6.*x),137.-14.*x*x);
    vec3 p=pour(root,0.,age);
    p.x+=(18.*x-28.+4.*sin(15.*x+8.*(age-uClock)))*age;
    p.z+=19.*age*sin(7.*x+2.*age)+5.*cos(24.*x-6.*uClock+6.*age);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    v=vec2(x,age);
}
