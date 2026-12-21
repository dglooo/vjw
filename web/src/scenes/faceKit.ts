import type { FaceShapes, PointsState } from '../camera/points'
import { smooth } from './flight'

export function trackedFace(face: Pick<PointsState['face'], 'last' | 'on'>, now: number) {
  return face.on > 0 && now - face.last < .5
}

// The model reports physical blendshapes independent of the head transform.
// Reject small resting offsets before amplifying the subtler corner and brow movements.
export function faceMuscles(s: FaceShapes, on: number, amount: number, bass: number) {
  const muscle = (x: number, floor: number, gain: number) =>
    x > floor ? Math.min(1, (x - floor) * gain * amount) : 0
  const smile = muscle(s.smile, .055, 1.35), pucker = muscle(s.pucker, .09, 1.4)
  // A little lip tension belongs to the grimace. Identify a distinct kiss or
  // smile before the amount slider can amplify that tension into another pose.
  const priority = Math.max(smooth((s.pucker - .31) / .38), smooth((s.smile - .07) / .46))
  const press = (1 - priority) * Math.max(muscle(s.frown, .025, 2.6), .56 * muscle(s.browDown, .09, 1.75))
  const bassFace = press * (.83 + .17 * bass)
  return [on * muscle(s.mouth, .025, 1.55), on * smile, on * bassFace, on * pucker * (1 - press)]
}

export const ARTICULATE = `
// Both scenes bind tissue to the neutral half of the ICT FaceKit mesh.
void articulate(inout vec3 p, inout vec3 n, vec3 q, float mirror,
                float restNormalY, vec4 muscles, inout float cavity, inout float lip){
  if(q.y>.31) return;
  float smile=muscles.y, press=muscles.z, purse=muscles.w;
  float skew=-mirror*smoothstep(0.,.224,q.x);
  float front=smoothstep(.39,.73,q.z);
  float seam=q.y+.805+.31*q.x*q.x;
  if(q.y<-.39){
    // The lips have separate inner rims. Use their opposing normals at the fold.
    float lower=1.-smoothstep(-.006,.006,seam-.012*restNormalY);
    float jaw=mix(1.-smoothstep(-1.03,-.57,q.y),lower,(1.-smoothstep(.124,.249,q.x))*front);
    mat2 hinge=rot(.26*muscles.x*jaw*smoothstep(-.36,.32,q.z));
    vec2 joint=vec2(-.28,-.065);
    p.yz=joint+hinge*(p.yz-joint);
    n.yz=hinge*n.yz;
    float lips=front*(1.-smoothstep(.06,.30,abs(seam)))*(1.-smoothstep(.223,.47,q.x));
    float side=smoothstep(.015,.218,q.x);
    float lift=lips*smile;
    p.x+=q.x*lips*(.425*smile-.39*purse);
    p.y+=lift*(.012+.137*side)+.16*seam*lips*purse;
    p.z+=lips*(.105*purse-.068*side*smile);
    n.xy=rot(.63*lift*smoothstep(0.,.12,q.x))*n.xy;
    // Roll the broad lower lip over the upper lip, then carry the chin with it.
    float squeeze=press*(1.-.86*smoothstep(.09,.88,muscles.x));
    float clampLip=squeeze*lips;
    // Carry the low corner across the jaw so the skin stays continuous.
    float cant=squeeze*front*(1.-smoothstep(.215,.516,q.x))*(1.-smoothstep(.035,.475,abs(seam)));
    float chin=squeeze*front*(1.-smoothstep(.073,.32,q.x))*(1.-smoothstep(-.318,-.105,seam));
    p.x+=clampLip*(.19*q.x+.041*mirror);
    p.y+=clampLip*(.085-.13*seam)+cant*(.136*skew-.107*side)+.11*chin;
    p.z+=clampLip*(.19*(1.-smoothstep(-.10,.024,seam))-.012)+.122*chin;
    n.xy=rot(clampLip*(-.35-.56*mirror)*smoothstep(0.,.108,q.x))*n.xy;
    n.yz=rot(-.24*clampLip*lower)*n.yz;
    // Occlude the inside of the actual mouth and polish just the outer lip.
    float arch=q.z+1.85*q.x*q.x;
    float rim=1.-smoothstep(.173,.246,q.x);
    cavity*=1.-rim*(1.-smoothstep(.856,.902,arch))*smoothstep(-.98,-.87,q.y)*smoothstep(.03,.35,q.z);
    lip=rim*(1.-smoothstep(.045,.125,abs(seam)))*smoothstep(.883,.921,arch);
  }
  if(front>0.){
    vec2 cheek=(q.xy-vec2(.377,-.465))/vec2(.215,.236);
    float rise=front*smile*exp(-dot(cheek,cheek));
    p.yz+=vec2(.084,.072)*rise;
    n.xy+=.56*cheek*rise;
    // The folded cheek lifts the adjacent nostril more than the opposite one.
    vec2 fold=(q.xy-vec2(.238,-.486))/vec2(.184,.174);
    float curl=front*press*(.72+.55*skew)*exp(-dot(fold,fold));
    float bridge=front*press*(1.-smoothstep(.035,.222,q.x))*(1.-smoothstep(.01,.185,abs(q.y+.462)));
    p.yz+=vec2(.127,.089)*curl+vec2(.063,-.019)*bridge;
    n.xy+=.91*vec2(fold.x*smoothstep(0.,.104,q.x),fold.y)*curl;
    vec2 brow=(q.xy-vec2(.176,.073))/vec2(.205,.112);
    float knit=front*press*(.115+.178*skew)*exp(-dot(brow,brow))*smoothstep(-.092,.024,q.y);
    p.x-=.047*knit*smoothstep(0.,.142,q.x);
    p.yz+=vec2(-.106,.066)*knit;
    n.xy+=knit*vec2(.62*brow.x*smoothstep(0.,.1,q.x),1.1*brow.y);
  }
}
`
