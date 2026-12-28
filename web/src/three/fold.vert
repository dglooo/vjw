precision highp float;
uniform mat4 modelViewMatrix, projectionMatrix;
in vec2 uv;
in vec4 corner0, corner1, corner2, corner3;
out vec2 vUv, vSteel;
out vec3 vEye;
flat out vec3 vNormal;
flat out vec4 vFace;

void main() {
    vec3 a = corner0.xyz, b = corner1.xyz, c = corner2.xyz, d = corner3.xyz;
    vec3 p = mix(mix(a,b,uv.x),mix(c,d,uv.x),uv.y);
    vec3 u = .5*((b-a)+(d-c)), v = .5*((c-a)+(d-b));
    vec3 n = cross(v,u);
    vNormal = n * inversesqrt(max(dot(n,n),1.e-16));
    vEye = -p;
    vFace = vec4(corner0.w,corner1.w,corner2.w,corner3.w);
    vUv = uv;
    vSteel = uv * vec2(length(u),length(v)) + fract(float(gl_InstanceID)*vec2(.618034,.45273))*16.;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
}
