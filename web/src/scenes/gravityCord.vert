#version 300 es
precision highp float;
// One conservative quad per filament. Probe the actual live matte once per
// corner, never read pixels back to the CPU or substitute a bounding-box edge.
const int count = __COUNT__;
uniform vec4 uLip[count], uDrop[count], uFit;
uniform vec2 uOffset;
uniform float uView, uOpen, uLive, uSpan;
uniform highp sampler2D uMask;
out vec2 vP;
flat out vec4 vLip, vDrop;
flat out float vAlpha;
flat out int vIndex;

bool inOil(float x, float y) {
  vec2 uv = (vec2(x,y)-vec2(836.,610.))*uFit.xy+uFit.zw;
  return all(greaterThanEqual(uv,vec2(0.))) && all(lessThanEqual(uv,vec2(1.)))
    && textureLod(uMask,uv,0.).r>.56;
}

float contour(float x) {
  for (int i=0; i<86; ++i) {
    float y = 688.-8.*float(i);
    if (inOil(x,y)) {
      if (inOil(x,y+4.)) y+=4.;
      if (inOil(x,y+2.)) y+=2.;
      return y;
    }
  }
  return -1.;
}

void main() {
  bool live = gl_InstanceID>=count;
  int i = gl_InstanceID%count;
  vIndex = i;
  vAlpha = live ? uLive : 1.-uLive;
  vec4 a = uLip[i], d = uDrop[i];
  if (live) {
    float x = 836.+(a.x-836.)*uSpan;
    float y = contour(x);
    // When the subject leans, the crown can clear the centre line.
    if (i==0 && y<536.) {
      for (int j=1; j<=4; ++j) {
        float p = float(j)*62.*uSpan;
        float left = contour(836.-p), right = contour(836.+p);
        if (max(left,right)>y+36.) {
          x = left>right ? 836.-p : 836.+p;
          y = max(left,right);
        }
      }
    }
    if (y<0.) vAlpha = 0.;
    d.xy += (y-a.y)*max(vec2(0.),(941.-d.xy)/(941.-a.y));
    a.xy = vec2(x,y);
  } else if (abs(a.x-836.)<90.) {
    a.xy += uOffset;
    d.x += uOffset.y;
  }
  if (i==0) d.x = uDrop[i].x + (a.y-uLip[i].y)*(1.-uOpen);
  vLip = a;
  vDrop = d;
  float halfWidth = i==0 ? 40.+abs(a.x-836.) : a.w>5.5 ? 78. : 29.;
  float side = gl_VertexID%2==0 ? -1. : 1.;
  vP = vec2(a.x+halfWidth*side,gl_VertexID<2 ? a.y-12. : 941.);
  gl_Position = vec4(2.*(vP.x-836.)/uView,1.-vP.y/470.5,0.,1.);
  if (vAlpha<=0.) gl_Position = vec4(2.,2.,0.,1.);
}
