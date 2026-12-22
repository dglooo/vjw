#version 300 es
precision highp float;
in vec2 vUv;
flat in float vWidth;
uniform bool uDew;
uniform float uPixel;
out vec4 pixel;

void main() {
  if (uDew) {
    float d = length(vUv);
    float edge = .64*uPixel/vWidth;
    float cover = 1.-smoothstep(1.-edge,1.+edge,d);
    float glass = smoothstep(.63,.9,d-.12*vUv.x);
    float dark = .97*smoothstep(.16,.82,-vUv.y-d*.15);
    vec3 col = mix(vec3(.851,.976,.009),vec3(.036,.019,.012),max(glass,dark));
    float key = 1.-smoothstep(.06,.25,length(vUv+vec2(.31,.59)));
    float bounce = smoothstep(.52,.94,vUv.y*1.2-.7*d*d+.56);
    col += vec3(key) + vec3(.29,.22,.96)*bounce*(1.-glass);
    pixel = vec4(col,cover);
  } else {
    float alpha = clamp((vWidth-abs(vUv.x))/uPixel+.5,0.,1.);
    float streak = (1.-smoothstep(.12,.43,abs(vUv.x/vWidth+.39)))*.45;
    pixel = vec4(vec3(.033,.019,.007)+streak,alpha);
  }
}
