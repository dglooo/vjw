// МНОГОРУКОСТЬ · what comes off the fingers: red sparks and black dust. Every hat throws some, the drop throws all of it.
precision highp float;
in vec4 position; // four dice
uniform vec4 uTip[ARMS];
uniform vec4 uBone[ARMS];
uniform vec4 uLook[ARMS];
uniform vec4 uThrow; // since the last hat, its strength, since the drop, how much dust there is at rest
out vec4 vMote;
void main() {
    int i = int(position.x*float(ARMS)), g = gl_VertexID%5;
    vec2 tip = uTip[i].xy, way = normalize(tip-uBone[i].zw);
    float a = fract(position.y+uTime*mix(.05,.11,position.z)), life = a, speed = .16+.3*position.w, much = uThrow.w, start = 0.;
    if (g == 1) { a = clamp(uThrow.x/.55,0.,1.); life = a; speed = .14+.6*position.y; much = 1.5*uThrow.y; }
    if (g > 1 && uThrow.z < 1.6) { a = uThrow.z/1.6; life = a; speed = .35+2.1*position.y*position.y; much = 2.4; }
    float t = 1.-pow(1.-a,g == 0 ? 1.4 : 3.), back = (position.w*position.w)*.34, turn = (position.z-.5)*(g > 1 ? 2.6 : 1.5);
    vec2 side = vec2(-way.y,way.x), p = tip-way*back+side*(position.z-.5)*.13;
    p += (way*cos(turn)+side*sin(turn))*speed*t;
    vec2 n = texture(uStuff,p*.23+.013*uTime+position.xy*.03).ra-.5;
    p += n*(.1+.5*t)*.6+vec2(0.,.03*t);
    gl_Position = uLook[i].x > .01 ? screen(p,.9) : vec4(9.,9.,9.,1.);
    float big = mix(.8,2.4,pow(position.x*float(ARMS)-float(i),7.))*uRes.y*uFit/720.*mix(1.,uView.z,.7)*(g > 1 && uThrow.z < 1.6 ? 1.7 : 1.);
    gl_PointSize = max(1.5,big*2.2);
    float show = smoothstep(0.,.05,life)*pow(1.-life,.8)*much*uLook[i].x;
    vMote = vec4(show*min(1.,big*1.2),position.z,position.w,g);
}
