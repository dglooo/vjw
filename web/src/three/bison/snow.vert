precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix,uBody;
uniform vec3 uHoof;
uniform float uClock,uFlow,uHeight,uFlutter,uBlast,uOpen,uWake,uSnare;
out vec4 vFlake;
void main(){
    float i = float(gl_VertexID);
    vec4 h = fract(i*vec4(.1031,.11369,.13787,.1099)+.142);
    h += dot(h,h.wzxy+19.19);
    h = fract((h.xyzw+h.zwxy)*h.ywzx);
    float glitter = fract(i*.01713);
    float wind = .72+.29*sin(i+1.4*uFlow);
    float strength = .094+.78*pow(glitter,5.);
    float width = 1.;
    vec3 p;
    if (mod(i,4.)<1.) {
        float f = fract(h.y+uClock*(.43+.64*h.x));
        float decay = 3.9*f*(1.-f);
        float tail = step(.75,h.z);
        float x = h.z*1131.-785.;
        float y = 343.-.00059*(x-74.)*(x-74.);
        vec3 start = (uBody*vec4(x,y+27.*h.w,126.-96.*h.z,1.)).xyz;
        p = start+vec3(-f*(129.+157.*h.w), 24.*f-(110.+220.*h.x)*f*f, 42.+f*339.);
        p.y -= 181.*max(0.,uOpen-uWake)*f;
        if (tail>.5) {
            p = uHoof+vec3((h.x-.36)*f*329., f*(41.+432.*h.w)*(1.-f),92.+f*49.);
        }
        strength *= decay*(.37+.92*uBlast+.79*uOpen);
        width = 1.49+1.78*h.x;
    } else {
        float depth = 530.+3271.*pow(h.z,.72);
        float dy = fract(h.y-uClock*(.027+.063*h.w));
        float dx = fract(h.x-uFlow*(.014+.013*h.w));
        p = vec3((dx-.5)*1.12*depth+19.*sin(.77*uFlow+i),
            (dy-.5)*depth*.56+6.*cos(.61*uFlow+3.*i),2600.-depth);
        width = (.8+3.3*h.w*h.w) * (1.+.7*step(depth,976.));
        strength *= (.44+.58*uFlutter+.16*uSnare+.13*uOpen)*smoothstep(480.,1280.,depth);
    }
    gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
    float size = .5*width*projectionMatrix[1][1]*uHeight/gl_Position.w;
    gl_PointSize = clamp(size,1.48,31.);
    vFlake = vec4(strength*min(1.,size),wind,step(size,7.),glitter);
}
