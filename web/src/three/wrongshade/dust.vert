// What a stone kicks up where it stops: a low ring of dust that only the sun makes visible. And motes that hang in the beam.
in vec3 position;
in vec4 aLot;
uniform vec4 uBlows[4], uField;
uniform vec2 uTick;
uniform float uDust, uTime;
out vec3 vAt;
out vec2 vPut;
flat out float vThick, vSeed;
void main() {
    int i = gl_InstanceID;
    float size;
    vec3 at;
    if (i < 4*PUFF) {
        vec4 b = uBlows[i/PUFF];
        float a = 6.283*(float(i%PUFF)+aLot.x)/float(PUFF), out_ = 1.-exp(-3.2*b.z), far = (.7+2.6*aLot.y)*b.w;
        at = vec3(b.x+cos(a)*(.6+far*out_),(.1+1.5*aLot.z*aLot.z)*(.25+out_),b.y+sin(a)*(.6+far*out_));
        size = (.3+1.1*out_)*(.5+.7*aLot.w)*b.w;
        vThick = .34*exp(-2.1*b.z)*smoothstep(0.,.05,b.z)*min(1.,b.w);
    } else {
        at = vec3(uField.x+1.3*uField.z*(aLot.x-.5),.3+7.*aLot.y,uField.y+1.2*uField.w*(aLot.z-.5));
        float jump = exp(-uTick.y*9.);
        at += .25*vec3(sin(uTime*.31+40.*aLot.w),.6*sin(uTime*.23+60.*aLot.x),cos(uTime*.27+50.*aLot.y))+jump*.05*vec3(sin(90.*aLot.w+uTick.x),cos(70.*aLot.x+uTick.x*1.7),0.);
        size = .01+.022*aLot.w*aLot.w;
        vThick = .5;
    }
    vSeed = aLot.x+aLot.w;
    vPut = position.xy;
    vAt = at+(uLook[0]*position.x+uLook[1]*position.y)*size;
    gl_Position = vThick*uDust > .002 && dot(at-uEyeAt,uLook[2]) > .6 ? clip(vAt) : vec4(0.,0.,2.,1.);
}
