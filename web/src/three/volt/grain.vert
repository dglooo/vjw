// АТЛЕТИКА ЗВУКА · DJ Разряд · iron dust. Near the letters and the person it stands up along the field like hair on an arm; the rest floats.
precision highp float;
precision highp int;
uniform highp sampler2D uDeep, uProbe, uNoise;
uniform vec4 uSway[13], uCard, uStand;
uniform float uStiff, uDrift, uTremble, uHere; // how hard the field pulls, where the dust drifts, how it trembles
in vec3 position; // metres in the print
in vec4 aWay; // the way off the edge; which letter: -1 on the person, -2 loose
in float aSeed;
flat out vec4 vTint;
flat out vec4 vBody;
flat out vec2 vSoft;
void main() {
    vec4 r = fract(aSeed*vec4(1.,157.31,269.17,397.71)+vec4(.13,.71,.37,.19)), h = fract(r.wxyz*vec4(91.7,53.1,37.9,71.3));
    float letter = aWay.w, len = .0009+.0024*r.y*r.y*r.y, reach = r.z*r.z*r.z;
    vec3 p, along;
    float show = 1.;
    if (letter > -.5) {
        int k = int(letter+.5), row = k > 7 ? 2 : k > 3 ? 1 : 0;
        vec4 R = uRow[row], s = uSway[k];
        vec3 off = spun(normalize(aWay.xyz+.35*(r.wxy-.5)),R.w);
        p = R.xyz+spun(position+vec3(0.,s.z,s.w),R.w)+off*(.002+(.018+.15*uStiff)*reach);
        along = off;
    } else if (letter > -1.5) {
        // On the outline of the person, from the crown down to the elbows.
        vec4 e = texelFetch(uProbe,ivec2(int(r.x*64.),0),0);
        vec2 ab = vec2(e.r+e.g/255.,e.b+e.a/255.);
        float v = (floor(r.x*64.)+.5)/64., left = r.w < .5 ? 1. : 0., u = mix(ab.y,ab.x,left), side = (left > .5 ? -1. : 1.)*sign(uCard.x);
        show = uHere*step(.02,ab.y-ab.x)*step(.03,min(u,1.-u))*step(v,.97)*.8*smoothstep(.1,.7,uStiff-.5*h.w);
        len *= .55;
        along = normalize(vec3(side,.55*(h.y-.2),.7*(h.z-.4)));
        p = vec3(uStand.x,0.,uStand.y)+spun(vec3(vec2(u,v)*uCard.xy+uCard.zw,0.),uStand.z)+along*(.004+(.02+.12*uStiff)*reach);
    } else {
        vec3 w = (r.wxy*2.-1.)*vec3(2.6,1.35,1.5)+vec3(.1*sin(uDrift*.5+r.z*40.),-uDrift*(.02+.03*h.x),0.);
        p = vec3(w.x,mod(w.y,2.7),w.z+.3);
        along = normalize(h.xyz-.5);
        len = .0012+.0028*h.w*h.w;
    }
    p += .004*uTremble*sin(vec3(97.,113.,131.)*(uDrift+r.x)+r.yzw*50.);
    vec3 v = seen(p*vec3(1.,uFlip,1.)), t = along*vec3(1.,uFlip,1.)*uLook;
    float px = uRes.y*.5/(uTan.y*max(v.z,.03)), coc = min(blur(v.z),.016*uRes.y), lengthy = letter > -1.5 ? 1.+3.2*uStiff : 1.;
    vec2 half_ = vec2(max(len*lengthy*px*max(.25,length(t.xy)),.5),max(.0006*px,.34)), size = half_+coc;
    vec3 c = uKey.w*vec3(.5,.6,.75)*(letter > -1.5 ? .22 : .1);
    for (int i=0; i<8; i++) {
        vec3 L = nearest(p,i)-p;
        float d2 = dot(L,L)+.02;
        c += uHue[i]*uLamp[2*i].w*(letter > -1.5 ? .3 : .3)*(.25+pow(abs(dot(normalize(L),normalize(cross(along,vec3(.3,.2,.9))))),4.))/(d2+.05);
    }
#ifdef ROOM
    show *= smoothstep(-.03,.0,textureLod(uDeep,onto(v)*.5+.5,0.).a-length(v)+.01);
#endif
    show *= step(fract(h.z*7.3),(.3+.8*uStiff)*(letter > -.5 ? mix(.3,1.,smoothstep(.2,.8,aWay.y)) : 1.));
    show *= smoothstep(.1,.45,v.z)*(half_.x*half_.y)/(size.x*size.y);
    float R = max(size.x,size.y)+1.5;
    vTint = vec4(min(c,vec3(5.))*(.5+r.y)*show,0.);
    vBody = vec4(normalize(t.xy+1e-5),size);
    vSoft = vec2(R,.5+.5*coc);
    gl_PointSize = 2.*R;
    gl_Position = show < .003 || v.z < .05 ? vec4(2.,2.,2.,1.) : vec4(onto(v),0.,1.);
}
