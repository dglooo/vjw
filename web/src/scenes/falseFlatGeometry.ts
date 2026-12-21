// Five meridians of the loft in the side camera's 1184 × 666 design plane.
// Columns run from the last triangular edge through the temple, cheek, wing of
// the nose and midline. Pairs of rows at the lid and lip leave the folds open.
const profile = [
  [274,108, 294,106, 356,124, 418,139, 469,150],
  [292,125, 314, 99, 403,106, 502,115, 574,104],
  [311,144, 357, 75, 460, 67, 557, 64, 628, 38],
  [335,169, 404, 50, 505, 43, 611, 32, 690, 10],
  [359,195, 458, 52, 564, 47, 682, 33, 774, 14],
  [380,218, 494, 82, 608, 73, 757, 51, 850, 39],
  [393,232, 515,126, 655,113, 806, 89, 905, 86],
  [403,244, 529,156, 686,136, 813,127, 939,142],
  [409,251, 552,179, 716,161, 797,166, 949,172],
  [415,258, 574,201, 742,188, 820,195, 955,192],
  [419,263, 593,219, 770,207, 872,202, 969,208],
  [419,263, 593,219, 770,207, 872,215, 969,208],
  [424,269, 613,234, 803,224, 897,229, 990,226],
  [431,277, 640,255, 839,245, 920,248,1015,243],
  [438,286, 661,277, 865,268, 941,269,1046,258],
  [446,296, 676,295, 881,288, 963,284,1059,269],
  [453,305, 684,313, 890,304, 976,301,1061,285],
  [460,314, 687,330, 892,318, 980,318,1052,302],
  [465,321, 688,342, 890,329, 988,325,1038,315],
  [470,329, 688,352, 889,338, 998,326,1034,327],
  [473,333, 687,361, 888,345,1004,337,1037,339],
  [468,339, 686,369, 888,351,1008,349,1046,348],
  [465,343, 685,375, 887,357,1009,359,1054,354],
  [461,348, 684,382, 886,364,1007,371,1058,366],
  [457,353, 682,388, 884,372,1000,384,1055,382],
  [452,359, 679,394, 882,380, 989,396,1044,390],
  [452,359, 679,394, 882,380, 989,399,1044,393],
  [448,364, 675,402, 880,389,1002,405,1056,401],
  [441,373, 670,413, 876,402,1011,410,1061,415],
  [433,383, 663,425, 871,416,1013,422,1060,430],
  [424,394, 654,437, 867,430,1009,433,1048,442],
  [415,405, 642,450, 862,444,1005,446,1048,458],
  [403,419, 624,466, 858,463,1005,466,1060,480],
  [385,441, 597,482, 845,487,1002,498,1066,508],
  [365,465, 570,501, 822,506, 984,529,1054,535],
  [343,492, 550,517, 789,519, 932,544,1019,552],
  [321,518, 543,539, 751,532, 878,551, 925,562],
  [300,544, 542,568, 718,554, 829,568, 870,580],
  [284,564, 546,605, 696,596, 790,604, 830,621],
  [274,577, 553,659, 687,660, 763,664, 806,674],
]

export const orbit = 75 * Math.PI / 180
const mix = (a: number, b: number, t: number) => a + (b - a) * t

// Lift each point onto the triangular prism. Solve for depth from the side
// view so that a turn about X followed by a quarter roll recovers the loft.
export function falseFlatWires(tile: boolean) {
  const data: number[] = []
  const samples = tile ? 2 : 5
  const steps = tile ? [7, 6, 5, 5] : [15, 13, 11, 13]
  function strand(index: number) {
    const h = 276 + 8 * index
    const point = (x: number, y: number, weight: number, base = false) => {
      const u = (y - 333) * .92
      const v = base ? -h : h - Math.sqrt(3) * Math.abs(u)
      return [u, v, (x - 592 - v * Math.cos(orbit)) / Math.sin(orbit), weight]
    }
    return (x: number, y: number, a: number, xx: number, yy: number, b: number, base = false) => {
      let p = point(x,y,a,base)
      if (!base && (y - 333) * (yy - 333) < 0) {
        // Split at the ridge. A chord across it would cut into the hollow centre.
        const t = (333-y)/(yy-y)
        const ridge = point(mix(x,xx,t),333,mix(a,b,t))
        data.push(...p, ...ridge, index)
        p = ridge
      }
      data.push(...p, ...point(xx,yy,b,base), index)
    }
  }
  for (let i = 0; i < 6; i++) {
    const index = (i-6)/6
    const segment = strand(index)
    const r = (276 + 8 * index) * 2 / Math.sqrt(3) / .92
    const left = 90 + 365 * (1 - Math.exp(-.235*i))
    const apex = 370 + 125 * (1 - Math.exp(-.32*i))
    segment(left,333-r,1,apex,333,1)
    segment(apex,333,1,left-30,333+r,1)
    segment(left-30,333+r,1,left,333-r,1,true)
  }

  for (let col=0; col<4; col++) {
    for (let j=0; j<steps[col] + (col===3 ? 1 : 0); j++) {
      const t = j/steps[col]
      const index = (col+t)/4
      const segment = strand(index)
      const knots = profile.map(row => [0,1].map(axis => {
        const i = col*2+axis
        return mix(row[i], row[i+2], t)
      }))
      // Catmull–Rom through each continuous run, stopping at the dark seams.
      for (const [lo,hi] of [[0,10],[11,25],[26,39]]) {
        const at = (i: number) => knots[Math.max(lo,Math.min(hi,i))]
        const value = (i: number, u: number, axis: number) => {
          const p = at(i)[axis], q = at(i+1)[axis]
          const a = .5*(q-at(i-1)[axis]), b = .5*(at(i+2)[axis]-p)
          return mix(p,q,u*u*(3-2*u)) + u*(1-u)*mix(a,-b,u)
        }
        const fade = (i: number) => Math.min(1,.16+i*.34,.12+(39-i)*.36)
        let [x,y] = knots[lo]
        for (let i=lo; i<hi; i++) {
          for (let k=1; k<=samples; k++) {
            const u = k/samples
            const xx=value(i,u,0), yy=value(i,u,1)
            segment(x,y,fade(i+u-1/samples),xx,yy,fade(i+u))
            x=xx
            y=yy
          }
        }
      }
    }
  }
  return new Float32Array(data)
}
