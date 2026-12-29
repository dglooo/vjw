precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform vec3 uKnuckle[5],uEnd[5];
uniform float uRise,uClock,uFlow,uBass,uWind,uSlip;

mat2 turn(float a) {
    return mat2(cos(a),sin(a),-sin(a),cos(a));
}

float bend(float finger,float rest) {
    return .18*rest-.019*uBass+.018*sin(1.19*uClock+.7*finger)+.015*uSlip;
}
float tilt(float rest) {
    return .078*rest+.004*sin(uClock*.6);
}

vec3 liftAt(vec3 p,vec3 skin,float rise) {
    float rest=1.-rise;
    if(skin.x>.5) {
        int i=int(skin.x)-1;
        vec3 proximal=uKnuckle[i],distal=uEnd[i];
        float curl=bend(skin.x,rest);
        p.xy=distal.xy+turn(.71*curl*skin.z)*(p.xy-distal.xy);
        p.xy=proximal.xy+turn(curl*skin.y)*(p.xy-proximal.xy);
    }
    vec2 wrist=vec2(388.,-160.);
    p.xy=wrist+turn(tilt(rest))*(p.xy-wrist);
    p.y+=5.*sin(uClock*.79)-189.*rest+5.*uBass-2.7*uSlip;
    p.z+=6.*sin(uClock*.54)-52.*rest;
    return p;
}
vec3 lift(vec3 p,vec3 skin) {
    return liftAt(p,skin,uRise);
}
