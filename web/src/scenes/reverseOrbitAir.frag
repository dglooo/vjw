#version 300 es
precision highp float;
uniform vec2 uRes;
uniform sampler2D uCity, uSky;
uniform float uOpen, uBank, uFlow, uClock, uHit;
uniform bool uReady;
out vec4 outColor;
float bell(float x) { return 1./(1.+x*x); }

void main() {
  vec2 uv = gl_FragCoord.xy/uRes;
  vec2 screen = (gl_FragCoord.xy-.5*uRes)/min(uRes.y,.96*uRes.x);
  vec2 p = screen-vec2(.235,.067)-vec2(.99,.43)*smoothstep(.025,.62,uOpen);
  float r = length(p);
  vec2 d = p/max(.0001,r);
  float drift = .023*sin(.39*uClock)-.023 + .026*uFlow;
  vec2 sky = mat2(cos(drift),sin(drift),-sin(drift),cos(drift))*p;
  // The original distant study is registered to the circular event horizon.
  float rim = .253;
  sky.x *= mix(.648,.551,smoothstep(.27,.86,r));
  vec2 photo = vec2(.642,.433)+vec2(sky.x,-.984*sky.y);
  // The limits of the plate disappear into the haze as the view turns
  // onto the street. Leave a dark opening above the distant rooftops.
  vec2 view = mat2(cos(uBank),sin(uBank),-sin(uBank),cos(uBank))*screen;
  float a = atan(view.x,view.y+.12);
  float rays = .5+.25*sin(32.*a+uClock)+.25*cos(73.*a-uClock);
  float fan = bell(1.9*view.x)*(.7+.3*cos(12.*a));
  vec3 night = vec3(.008,.021,.052) + vec3(.052,.159,.414)*fan*(.25+rays);
  vec2 edge = min(photo,1.-photo);
  float cover = uReady ? smoothstep(.005,.076,min(edge.x,edge.y)) : 0.;
  vec3 depth = mix(night,texture(uSky,photo).rgb,cover);
  float azimuth = .64-.47*uFlow;
  float glint = pow(max(0.,dot(d,vec2(cos(azimuth),sin(azimuth)))),9.);
  float ray = .14+.84*glint;
  vec3 blue = vec3(.009,.237,1.);
  float halo = bell((r-rim)*56.);
  depth += blue*ray*(.73*halo+.26*bell((r-rim)*13.));
  depth += vec3(.69,.87,1.)*ray*bell((r-rim)*620.)*(1.23+.54*uHit);
  depth *= smoothstep(rim-.0016,rim+.0001,r);
  depth = mix(depth,night,smoothstep(.12,.46,uOpen));

  vec4 city = texture(uCity,uv);
  vec4 soft = vec4(0.);
  vec3 haze = vec3(0.);
  for (int i=0; i<4; i++) {
    vec2 delta = (vec2(i%2,i/2)*2.-1.)/uRes;
    soft += texture(uCity,uv+.55*delta);
    vec3 scatter = texture(uCity,uv+2.7*delta).rgb;
    scatter += .53*texture(uCity,uv+7.8*delta).rgb;
    haze += max(scatter-.34,vec3(0.));
  }
  city = mix(city,.25*soft,.235);
  float nearField = smoothstep(.305,.42,r);
  nearField = mix(nearField,1.,smoothstep(.04,.27,uOpen));
  vec3 c = depth*(1.-city.a*nearField)+city.rgb*nearField;
  c += vec3(.057,.073,.114)*haze*nearField;
  c *= 1.-.24*smoothstep(.61,1.25,length(screen));
  outColor = vec4(c,1.);
}
