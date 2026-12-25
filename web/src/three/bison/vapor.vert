precision highp float;
uniform mat4 modelViewMatrix,projectionMatrix,uBody;
uniform vec3 uMuzzle,uHoof;
uniform float uClock,uFlow,uHeight,uBlast,uOpen,uWake;
#ifndef POWDER
in vec4 aOrigin;
in vec3 aJet;
#endif
out vec4 vFog;
out vec2 vSwirl;
void main() {
    float i = float(gl_VertexID);
    vec4 h = fract(i*vec4(.1031,.11369,.13787,.1099)+.419);
    h += dot(h,h.wzxy+19.19);
    h = fract((h.xyzw+h.zwxy)*h.ywzx);
    vec3 p;
    float diameter;
#ifdef POWDER
    float trail = mod(i,6.);
    float f = fract(h.w+(.18*uClock+.119*uFlow)*(1.+.48*h.z));
    float dx = h.x-.5, dz = h.y-.5;
    vec3 source;
    if(trail<.5) source = vec3(-518.,230.,7.);
    else if(trail<1.5) source = vec3(-356.,288.,101.);
    else if(trail<2.5) source = vec3(-241.,292.,158.);
    else if(trail<3.5) source = vec3(-33.,339.,120.);
    else if(trail<4.5) source = vec3(78.,326.,141.);
    else source = vec3(-124.,364.,67.);
    source.x += dx*53.;
    vec3 start = (uBody*vec4(source,1.)).xyz;
    float ridge = step(.59,h.y);
    float rise = mix(-93.*f-263.*f*f,42.+87.*f-169.*f*f,ridge);
    rise -= 227.*max(0.,uOpen-uWake)*f;
    p = start+vec3(-232.*f+39.*dx*sin(7.*f),rise+16.*dx,99.+298.*f+76.*dz);
    diameter = 22.+119.*f;
    float cloud = (.121+.229*uBlast)*(.65+.51*h.z);
    if(i>143.) {
        p = uHoof+vec3(402.*f*dx,111.*f*(1.-f)+f*(66.*h.z+21.),69.+129.*dz);
        diameter = 42.+161.*f;
        cloud = .043+.094*uOpen+.126*max(0.,uOpen-uWake);
    }
    vFog = vec4(f,cloud*sin(3.14159*f),h.z,0.);
    vSwirl = vec2(1.,uClock*.67+7.*h.x);
#else
    float age = max(.0,uClock-aOrigin.w);
    float d = aJet.y;
    float gust = aJet.x;
    vec3 start = mix(uMuzzle,aOrigin.xyz,smoothstep(.0,.25,age));
    float jet = (.52+.55*gust+.39*d)*291.*age/(1.+.29*age);
    float bend = max(0.,age-.94);
    float spread = age*(29.+51.*d);
    float curl = sin(3.5*aOrigin.w+2.24*age);
    p = start + vec3(5.+jet-165.*d*bend*bend,
          -5.-19.*age/(.29+age)+jet*aJet.z*.55+38.*age*age+spread*(curl*.6+h.x-.5),
          15.+age*(31.+88.*d+32.*h.y));
    diameter = 13.+age*(151.+165.*d)*(.79+.38*h.w)*(.59+.46*gust);
    float alpha = (.012+.85*gust+.21*d)*(1.-smoothstep(.52,2.62,age));
    vFog = vec4(age,alpha,gust,d);
    vSwirl = vec2(1.+.51*exp(-3.*age),.56*uClock+6.28*h.z);
#endif
    gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
    gl_PointSize = clamp(.5*diameter*projectionMatrix[1][1]*uHeight/gl_Position.w,2.,497.);
}
