#version 300 es
// Original VeeJay Wizard finish. The cards are reflected in the changing
// bevel normals. A masked bevel stays polished across an abraded face.
precision highp float;
uniform sampler2D uNoise, uVideo;
uniform vec4 uFit;
uniform float uSpark, uCrop, uOpen;
uniform bool uLive;
in vec3 vLocal, vN, vWorld, vNormal, vRay;
flat in vec3 vFace, vRest, vHalf;
flat in int vCore;
out vec4 outColor;
const vec3 ruby = vec3(1.,.022,.038);
const vec3 nickel = vec3(.967,.981,1.);
float bell(float x) { return 1./(1.+x*x); }
vec2 grain(vec2 p) { return textureLod(uNoise,p/256.,0.).rg; }

float pane(vec2 p, vec2 size, float blur) {
  vec2 d = abs(p) - size;
  return 1.-smoothstep(-blur,blur,max(d.x,d.y));
}

vec3 room(vec3 r, float rough) {
  // Twin silver cards, black flags at their shoulders and one overhead strip.
  vec2 p = vec2(r.z + .095*vWorld.x, r.y + .162*vWorld.y);
  float side = pane(p-vec2(.03,.395), vec2(.27,.108), rough);
  float bar = pane(p-vec2(.28,.24), vec2(.023,.33), .43*rough);
  float strip = pane(r.xy-vec2(-.42,.78),vec2(.46,.055),.47*rough);
  float roof = pane(r.xz-vec2(.25,.25),vec2(.41,.06),rough);
  float edge = pane(r.xy-vec2(.08,.12),vec2(.05,.49),.37*rough);
  return nickel*(.012 + .24*side + .08*bar + .55*strip + .25*roof + .35*edge);
}

void main() {
  vec3 n = normalize(vNormal), ray = normalize(vRay), a = abs(normalize(vN));
  float bevel = smoothstep(.001,.23,1.-max(max(a.x,a.y),a.z));
  vec3 q = vRest + vLocal;
  vec2 uv = vec2(vFace.z*q.x - vFace.x*q.z,q.y);
  if (abs(vFace.y)>.5) uv = q.xz;
  float px = max(.0005,length(fwidth(uv)));
  vec2 patches = grain(uv*4.2);
  vec2 stain = grain(uv*13.+.68*patches);
  vec2 brush = grain(uv*vec2(242.,9.));
  vec2 cuts = grain(vec2(uv.x,uv.y+.029*uv.x)*vec2(18.,374.));
  vec2 grit = grain(uv*367.);
  float detail = 1.-smoothstep(.004,.021,px);
  float score = smoothstep(.74,.98,cuts.x)*stain.x + smoothstep(.78,.97,brush.x)*stain.y;
  float finish = .31*patches.y + .29*stain.x + .20*brush.y + .20*grit.x;
  float rough = mix(max(.046,.31-.175*finish-.084*score*detail),.045,bevel);
  vec3 reflected = reflect(ray, n);
  vec3 light = room(reflected,rough);
  float eye = max(0.,dot(-ray,n));
  float fresnel = pow(1.-min(1.,eye),5.);
  float steel = .108 + .105*finish + .17*detail*score;
  float f0 = mix(steel,.66,bevel);
  float glint = smoothstep(.72,.93,.6*grit.y+.4*cuts.y)*detail;
  vec3 color = sqrt(light*mix(f0,1.,fresnel)) * (.62+.65*finish+.47*score*detail);
  color += nickel * (.19*glint + bevel*(.12 + .22*finish)*(.64+.47*n.y));
  vec3 face = abs(vFace);
  vec3 delta = vHalf-abs(vLocal) + face;
  float edge = max(0.,min(delta.x,min(delta.y,delta.z)));

  if (vCore == 1) {
    // The video texture has a top-left origin. Image X follows the tangent
    // of each physical panel, including the two rear panels as they turn.
    vec2 st = uv * vec2(.5,-.5) / (vHalf.x*uCrop) + .5;
    if (uLive && face.y < .5) {
      float y = dot(textureLod(uVideo,st*uFit.xy+uFit.zw,0.).rgb,vec3(.2126,.7152,.0722));
      float lines = sin(st.y*710.) * (1.-smoothstep(.004,.009,px));
      vec3 screen = nickel * (.016 + (.92+.042*lines)*y) * (.89+.11*face.x);
      color = mix(.27*color + screen,color,smoothstep(.0,.78,bevel));
    } else {
      float reflection = pane(reflected.zy+vec2(vWorld.x*.13,-.34),vec2(.165,.07),.087);
      color = mix(.39*color + nickel*.105*reflection,color,bevel);
    }
    color += (.041 + .192*bell(edge*72.))*ruby;
    color += nickel*(.34+.11*uSpark)*bevel;
  } else {
    bool outside = dot(vRest,vFace) + dot(face,vHalf) > .998;
    float cut = abs(q.y-.066);
    float line = 1.-smoothstep(.0018,.005+.45*min(.008,px),cut);
    float band = bell(17.*cut) * (.13+.078*finish) + .49*bell(119.*cut);
    float edgeLight = bell(92.*edge)*(.44+.54*finish);
    // Red returns from the cut walls, brightest along the narrow seam.
    float cavity = outside ? .025 : .19 + .46*bell(4.*dot(n,vec3(.51,.34,.79)));
    float gain = .944+.18*uSpark;
    color += ruby * gain * ((band + line)*(.92+.23*score) + cavity*(.29+finish) + edgeLight*(.06+.71*uOpen));
    color += vec3(.38,.23,.24) * line;
    color *= .68+.32*smoothstep(.0,.018,edge) + .18*bevel;
  }
  outColor = vec4(color,1.);
}
