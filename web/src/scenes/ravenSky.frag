uniform sampler2D uBird, uNoise;
uniform float uSmoke;
out vec4 pixel;

vec2 field(vec2 p) {
  vec2 f=fract(p);
  return textureLod(uNoise,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.).rg;
}

vec3 sky(vec2 p) {
  p.y+=36.;
  float r=length(p), radius=372.+57.*uOpen+7.*uSub;
  float d=r-radius;
  vec2 a=p*.005;
  vec2 wind=vec2(.23,-.36)*uWind;
  vec2 fold=field(a*.64-wind*.52)-.5;
  a+=1.8*fold;
  a+=.47*(field(a*2.1-wind*.21)-.5);
  a-=wind;
  mat2 m=mat2(1.7,1.32,-1.32,1.7);
  vec2 mist=.41*field(a);
  a=m*a; mist+=.26*field(a);
  a=m*a; mist+=.15*field(a);
  a=m*a; mist+=.10*field(a);
  a=m*a; mist+=.055*field(a);
  a=m*a; mist+=.025*field(a);
  float flare=exp(-abs(d)*.0078);
  float ribbon=exp(-.000021*pow(abs(p.y-197.+p.x*.1+173.*fold.y),2.));
  float vapor=clamp((mist.x-.28)*1.58,0.,1.);
  float smoke=vapor*vapor*(.11+.57*flare+.39*ribbon)*uSmoke;
  vec3 skyColor=vec3(.008,.004,.008)+vec3(.15,.004,.001)*flare;
  skyColor+=vec3(1.18,.091,.065)*smoke;
  float curl=.45*fold.x+mist.y;
  float stain=smoothstep(.63,.96,curl);
  vec2 cells=p*.029+fold*2.7-wind;
  float grain=.41*field(cells).r+.29*field(m*cells).g+.19*field(m*m*cells).r+.11*field(cells*11.).g;
  float clouds=.46*(mist.y-.5)+.35*(grain-.5);
  vec3 sun=vec3(.963,.022,.006)*(.96+clouds);
  sun+=vec3(.051,.062,.014)*clamp(.25-d*.0011+clouds*2.4,0.,1.);
  sun*=1.-(.23+.46*smoothstep(-130.,3.,d))*stain;
  float aa=max(.78,.75/scale());
  return mix(sun,skyColor,smoothstep(-aa,aa,d));
}

void main() {
  vec2 uv=gl_FragCoord.xy/uRes, p=(uv-.5)*vec2(1.,-1.)*uRes/scale();
  vec3 back=sky(p);
  vec4 c=texture(uBird,uv);
  vec2 o=vec2(max(1.08,1.72*scale()))/uRes;
  vec4 nearDepth=vec4(texture(uBird,uv+o.xy).a,texture(uBird,uv-o.xy).a,
                      texture(uBird,uv+vec2(-o.x,o.y)).a,texture(uBird,uv+vec2(o.x,-o.y)).a);
  vec4 air=1.-smoothstep(vec4(.006),vec4(.13),nearDepth);
  vec4 shadow=smoothstep(vec4(.009),vec4(.076),nearDepth-c.a);
  float edge=dot(air,vec4(.36,.18,.32,.14));
  float hair=clamp(c.a*80.,0.,1.);
  float glow=dot(1.-air,vec4(.25));
  vec2 k=3.25*o;
  vec4 halo=vec4(texture(uBird,uv+vec2(k.x,0.)).a,texture(uBird,uv-vec2(k.x,0.)).a,
                 texture(uBird,uv+vec2(0.,k.y)).a,texture(uBird,uv-vec2(0.,k.y)).a);
  float haloEdge=dot(smoothstep(vec4(.008),vec4(.18),halo),vec4(.25));
  float rim=.86+.14*sin(.014*p.x+.022*p.y+uTime);
  vec3 feathers=c.rgb*(1.-.164*dot(shadow,vec4(1.)));
  feathers+=vec3(1.,.124,.055)*rim*(edge*1.82+.26*(1.-haloEdge));
  vec3 haze=back+vec3(.67,.017,.008)*(glow+.28*haloEdge);
  vec3 color=mix(haze,feathers,clamp(hair*.83+glow*.17,0.,1.));
  color+=(textureLod(uNoise,gl_FragCoord.xy/256.,0.).r-.5)*.017;
  pixel=vec4(color,1.);
}
