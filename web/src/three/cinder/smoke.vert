// Smoke that runs with the storm, out of the torn side.
precision highp float;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec3 uWind;
uniform float uSmoke, uSpread, uRoot;
in vec3 position;
in vec2 aSeat;
out vec2 vCell;
out vec4 vSeed;
out float vDepth, vThick;
void main() {
    vec4 h = hash4(aSeat.y*3.1+9.), g = hash4(aSeat.y*1.7+40.);
    float life = fract(h.x+(.1+.07*h.y)*uAge), far = life*(2.6+2.*g.x);
    vec3 way = unit(uWind+.001), root = vec3(uTorn.x*.12*g.w,-.5+1.05*h.z,.12*(g.y-.5)-.08);
    vec3 p = root+way*far*(.5+.5*uSpread)+vec3(0.,.25*far*(g.z-.4),(g.y-.62)*far*.9)+uSpread*(vec3(h.w,g.x,g.w)-vec3(.5,.5,1.))*vec3(5.,2.4,3.);
    bool skirt = uFoot > .5 && g.w < .45;
    if (skirt) p = vec3((h.w-.5)*(.7-.45*life),mix(.1-uRoot/uStand.z,-.2,life),.3*(g.x-.5)-.05);
    p = vec3(uStand.x,uRoot,uStand.y)+uStand.z*p;
    p.y = max(p.y,.15);
    float size = .16+.5*sqrt(life)*(.6+.8*h.w)*(1.+.8*uSpread), turn = 6.28*h.w+.5*life*(g.x-.5);
    vec4 e = viewMatrix*vec4(p,1.);
    vCell = position.xy*2.;
    e.xy += mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*vCell*size*uStand.z*vec2(1.5,.95);
    vSeed = vec4(h.xy,g.xy);
    vDepth = -e.z;
    vThick = (skirt ? 2.4 : 1.)*uSmoke*smoothstep(0.,.12,life)*smoothstep(1.,.45,life)*smoothstep(.35,1.3,vDepth);
    gl_Position = vThick > .004 ? projectionMatrix*e : vec4(2.,2.,2.,1.);
}
