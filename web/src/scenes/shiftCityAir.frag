#version 300 es
precision highp float;
uniform vec2 uRes;
uniform sampler2D uCity;
uniform float uTravel, uEye, uFocal, uHit;
out vec4 outColor;
float bell(float x) { return 1./(1.+x*x); }

// Intersect three pairs of light sheets with the viewing ray. The camera
// moves through them. A solid in front of a sheet cuts its light off.
float shafts(vec2 ray, float depth) {
  float first = ceil((uTravel-11.7)/13.);
  float light = 0.;
  for (int i=0;i<3;i++) {
    float row = first+float(i);
    float z = 11.7+13.*row-uTravel;
    vec2 p = ray*z + vec2(uEye,0.);
    float height = abs(p.y);
    float axis = abs(p.x) + height*(.54+.08*sin(4.8*row));
    float side = 2.*smoothstep(-1.,1.,p.x)-1.;
    float channel = 6.63 + .96*sin(4.53*row-1.47*side) + .57*side;
    float x = axis-channel;
    float shape = .32*bell(x*1.12) + .52*bell(x*3.31) + .22*bell((x+.46)*8.) + .11*bell((x-.38)*14.);
    shape += .4*bell((x-2.25)*3.6);
    float visibility = smoothstep(z-1.5,z+1.,depth) * smoothstep(2.,8.,z);
    visibility *= smoothstep(.21,2.7,height) * (1.-smoothstep(26.,39.,z));
    light += shape * visibility * (.46+.54*bell((height-5.)*.32));
  }
  return light;
}

void main() {
  vec2 uv = gl_FragCoord.xy/uRes;
  vec2 p = (uv-vec2(.5,.485))*vec2(uRes.x/uRes.y,1.);
  float h = abs(p.y);
  vec4 solid = texture(uCity,uv);
  float depth = 150.*(1.-solid.a);
  float center = bell(2.4*p.x);
  float fog = 1.-exp(-.016*max(0.,depth-9.));
  fog = mix(fog,1.,smoothstep(80.,144.,depth));
  vec3 gold = vec3(1.,.51,.081);
  vec3 air = gold*(.49+.62*bell(h*10.)+.15*center);
  vec3 color = mix(solid.rgb,air,fog);
  float glow = shafts(p/uFocal,depth);
  color += gold*glow*.75;
  float rim = bell(h*61.);
  float visibility = smoothstep(5.,23.,depth);
  color += visibility*gold*(rim*.82+.115*bell(h*9.));
  float pixel = 1./uRes.y;
  float slit = 1.-smoothstep(.0038-pixel*.5,.0038+pixel*.5,h);
  color += visibility*vec3(.89,.78,.43)*bell(h*137.)*(.15+.13*center+.22*uHit);
  vec3 core = vec3(1.,.806,.345)+vec3(0.,.215,.59)*center;

  vec2 g = gl_FragCoord.xy;
  float grain = fract(52.982*fract(dot(g,vec2(.06711,.00584))))-.5;
  vec2 v = (uv-.5)*2.;
  color *= 1.-.122*dot(v,v);
  color = mix(color,core,slit*visibility);
  outColor = vec4(color+grain*(.018+.071*glow),1.);
}
