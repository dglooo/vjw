// A drop is a bead while time hangs and a streak when it snaps.
precision highp float;
precision highp int;
uniform highp sampler2D uDrop, uRun;
uniform mat4 viewMatrix, projectionMatrix;
uniform vec2 uRes;
uniform float uMirror, uShutter;
in vec3 position;
out vec3 vP;
out vec2 vQ, vDir;
out float vLong, vDepth, vThin;

void main() {
    ivec2 c = ivec2(gl_InstanceID%DROPS.x,gl_InstanceID/DROPS.x);
    vec4 d = texelFetch(uDrop,c,0), r = texelFetch(uRun,c,0);
    vec3 tail = d.xyz-r.xyz*uShutter;
    vec4 a = viewMatrix*vec4(d.x,d.y*uMirror,d.z,1.), b = viewMatrix*vec4(tail.x,tail.y*uMirror,tail.z,1.);
    vP = d.xyz;
    vDepth = -a.z;
    vQ = vDir = vec2(0.);
    vLong = vThin = 0.;
    gl_Position = vec4(2.,2.,2.,1.);
    if (d.w<0. || vDepth<.2 || -b.z<.2) return;
    // Never thinner than a pixel, a thinner one fades instead.
    float pixel = 1.4*vDepth/(projectionMatrix[1][1]*uRes.y), wide = max(r.w,pixel);
    vThin = r.w/wide;
    vec2 way = a.xy-b.xy;
    float l = length(way);
    vDir = l>1e-4 ? way/l : vec2(0.,1.);
    vLong = .5*l/wide;
    vec2 k = 2.*position.xy;
    vQ = vec2(k.x,k.y*(vLong+1.));
    vec3 e = mix(b.xyz,a.xyz,.5+.5*k.y);
    e.xy += wide*(vDir*k.y+vec2(vDir.y,-vDir.x)*k.x);
    gl_Position = projectionMatrix*vec4(e,1.);
}
