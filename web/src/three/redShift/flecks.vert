precision highp float;
uniform float uScale, uDrift, uOpen;
uniform mat4 viewMatrix, projectionMatrix;
uniform sampler2D uNoise;
in vec3 position;
out vec2 vPoint;
#ifndef CHAMBER
out vec4 vSpeck;
#endif
void main(){
#ifdef CHAMBER
    gl_Position = vec4(position.xy,.9999,1.);
    vPoint = position.xy*vec2(projectionMatrix[1][1]/projectionMatrix[0][0],1.)*.5;
#else
    int id = gl_VertexID;
    vec4 seed = texelFetch(uNoise,ivec2(id%256,id/256),0);
    vec4 spice = texelFetch(uNoise,ivec2(id%256,128+id/256),0);
    float speed = .23+.87*seed.z;
    float t = uDrift*speed;
    vec2 p = (fract(seed.xy+vec2(.009,.028)*t)-.5)*vec2(8.,4.8);
    p += .066*vec2(sin(3.*p.y-.61*t),cos(2.2*p.x+.4*t));
    vec4 eye = viewMatrix*vec4(p,seed.z*5.4-2.88,1.);
    gl_Position = projectionMatrix*eye;
    float size = .35+(.0011+.0048*spice.x*spice.x)*uScale/(-eye.z);
    gl_PointSize = ceil(size*4.);
    vPoint = vec2(spice.z,gl_PointSize/size);
    float hot = 1./(1.+abs(p.y-.08)*4.);
    float red = smoothstep(.36,.91,spice.y+.31*hot+.08*uOpen);
    vec3 tint = mix(vec3(.92,.96,1.),vec3(1.,.114,.071),red);
    float turn = .62+.38*sin(t*2.4+seed.w*16.);
    float lum = (.13+.62*spice.x)*(.38+.68*seed.w)*(.55+hot)*turn;
    vSpeck = vec4(tint,lum);
#endif
}
