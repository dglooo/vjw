in vec3 position,details;
out vec3 vPos;
out float vTone;
flat out int vBank;
void main() {
    vTone=details.y;
    vBank=int(details.x);
    vec3 p=position;
    float gust=sin(.019*p.x+uFlow)*.56+.47*sin(.033*p.z-1.3*uClock);
    p.x+=details.z*gust*(.38+.51*uWind);
    vPos=vBank==0 ? lift(p,vec3(0.)) : p;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(vPos,1.);
}
