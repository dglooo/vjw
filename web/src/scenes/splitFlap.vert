#version 300 es
// ТАБЛО · VeeJay Wizard. Geometry in pixels of the seated plate.
precision highp float;
precision highp int;
uniform float uAngles[13];
uniform float uAir;
uniform vec2 uBounds[13];
uniform int uPart;
out vec2 vUV, vQ;
flat out vec4 vBox, vAxis;
flat out vec3 vPose;

const vec2 sheet = vec2(1672.,941.);

void main() {
  int i = gl_InstanceID;
  bool gold = i >= 8;
  vec2 ends = uBounds[i];
  float top = gold ? 428. : 11.;
  float bottom = gold ? 925. : 401.;
  float pivot = gold ? 664. : 203.;
  float direction = gold ? 1. : -1.;
  float angle = uAngles[i];
  float c = cos(angle), s = max(0.,sin(angle));
  float end = gold ? bottom : top;
  float back = gold ? top : bottom;
  float radius = abs(end - pivot);
  float reach = mix(abs(back-pivot),radius,.5+.5*c);
  vec2 q = vec2(gl_VertexID%2,gl_VertexID/2);
  vec2 p;
  float z = 0.;
  vBox = vec4(ends,top,bottom);
  float air = gold ? 0. : smoothstep(0.,.25,uAir);
  vAxis = vec4(pivot, direction, reach, air);
  vPose = vec3(c,s,smoothstep(0.,mix(.03,.16,air),s));
  vQ = q;
  if (uPart == 0) {
    // Butt the two rows together in the black channel between the cards.
    float left = i == 0 || i == 8 ? 0. : .5*(uBounds[i-1].y+ends.x);
    float right = i == 7 || i == 12 ? sheet.x : .5*(uBounds[i+1].x+ends.y);
    p = vec2(mix(left,right,q.x),mix(gold ? 419. : 0.,gold ? sheet.y : 419.,q.y));
    vUV = p;
  } else if (uPart == 3) {
    float halfH = gold ? 36. : 29.;
    p = vec2(mix(ends.x-9.,ends.y+9.,q.x),pivot+(q.y*2.-1.)*halfH);
    vUV = p;
  } else {
    // The thin brass edge follows the tip around the fixed pin.
    float side = uPart == 1 ? q.y : 1.;
    float thickness = uPart == 1 ? 0. : q.y * 7. * mix(1.,vPose.z,air);
    p = vec2(mix(ends.x,ends.y,q.x),pivot + direction*(c*side*reach + s*thickness));
    z = side*reach*s - c*thickness;
    // Sight along the free upper edge so parallax doesn't cancel its lift.
    // The pin stays at z = 0. The gold rack retains the full-board lens.
    p.y += air*(.5*sheet.y-top)*z/2540.;
    // At grazing incidence the eye is above the yellow rack and below the black one.
    bool reverse = c + s*abs(pivot - sheet.y*.5)/2540. < 0.;
    vUV = vec2(p.x,mix(pivot,reverse ? back : end,side));
    vPose.z = reverse ? -vPose.z : vPose.z;
    if (s < .0001) p = vec2(-1000.);
  }
  gl_Position = vec4((p/sheet-.5)*vec2(2.,-2.),0.,1.-z/2540.);
}
