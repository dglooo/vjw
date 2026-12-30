// Drops and chips that lie on the bark until a blow from inside throws them, and dust in the air. Inside the tree all of it is adrift.
precision highp float;
precision highp int;
uniform sampler2D uNoise, uField;
uniform vec4 uWave[4], uRim;
uniform vec3 uEyeAt, uFocus;
uniform mat3 uLook;
uniform vec2 uTan, uBend, uRes;
uniform float uSim, uSink, uGlow, uThrow;
out vec3 vLight; // red, cold, nearness
flat out vec3 vRim;
flat out float vSoft; // 0 = sharp … 1 = a disc of light
void main() {
    ivec2 i = ivec2(gl_VertexID&255,90+(gl_VertexID>>8));
    vec4 a = texelFetch(uNoise,i,0), b = texelFetch(uNoise,i+ivec2(0,20),0), c = texelFetch(uNoise,i+ivec2(0,40),0);
    a = fract(a+b.wxyz/255.);
    bool adrift = uSink > 0. || gl_VertexID%4 == 0;
    float size = mix(.004,.034,c.x*c.x*c.x*c.x), red = 0., cold = uRim.w;
    vec3 p;
    if (adrift) {
        const float L = 5.;
        p = uEyeAt+(fract(a.xyz+vec3(.021,.013,.017)*(b.xyz-.3)*uSim-uEyeAt/L)-.5)*L;
        size *= .55;
        red = uSink > 0. ? uGlow*.55 : 0.;
        cold *= .25;
    } else {
        vec2 q = toBark(a.xy);
        vec4 f = textureLod(uField,a.xy,0.);
        float fly = 0.;
        for (int k=0; k<4; k++) {
            vec2 to = q-uWave[k].xy;
            float r = length(to), t = max(0.,uWave[k].z-r/8.), h = max(0.,t*(uWave[k].w*uThrow*exp(-r*.16)*(.7+2.2*c.y*c.y)-1.7*t));
            fly += h;
            q += to/max(r,.3)*h*.3*c.z;
        }
        float deep = smoothstep(.2,.8,f.w-f.x);
        red = uGlow*.8*deep*smoothstep(.02,.2,fly); // what flies out of a crack still has its light on it
        cold *= 1.-deep;
        p = vec3(q.x,f.x+f.y+size*.7+fly,q.y);
        vec2 d = p.xz-uEyeAt.xz;
        p.y -= dot(uBend,d*d);
    }
    vec3 e = (p-uEyeAt)*uLook;
    float px = min(size/(e.z*uTan.y)*uRes.y*.5,uRes.y*.007), soft = min(abs(uFocus.y*(uFocus.x/e.z-1.)),uFocus.z*.4), seen = max(px+soft,.8), dim = px/seen;
    gl_Position = e.z < .12 ? vec4(2.,2.,2.,1.) : vec4(e.xy/uTan,0.,e.z);
    gl_PointSize = 2.*seen;
    vRim = uRim.xyz*uLook;
    vSoft = smoothstep(.3,1.5,soft/px);
    vLight = vec3(vec2(red,cold)*pow(dim,mix(2.,1.7,vSoft)),1./e.z); // a little brighter than it should be: wet things glint
}
