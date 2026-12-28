// A static tree in stage heights. Each segment carries its two signed channel
// weights (left/right leader) and the hinge shared by a growing twig.
export const stride = 12
type Point = [number, number, number]

export function dischargeTree() {
  const data: number[] = [], fringe: number[] = []
  let striking = false
  let seed = 92423
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const signed = () => 2 * rand() - 1

  function branch(knots: Point[], charge: number, tier = 0) {
    const root = knots[0], points = [root]
    const leader = Math.abs(charge) > .85
    function fracture(a: Point, b: Point, steps: number, rough: number) {
      if (steps <= 1) {
        points.push(b)
        return
      }
      const t = .5 + .109 * signed()
      const mid: Point = [
        a[0] + t * (b[0] - a[0]) + rough * signed(),
        a[1] + t * (b[1] - a[1]) + rough * signed(),
        a[2] + t * (b[2] - a[2]) + rough * signed(),
      ]
      fracture(a, mid, steps / 2, rough * .575)
      fracture(mid, b, steps / 2, rough * .575)
    }
    for (let i = 1; i < knots.length; i++) {
      const a = knots[i - 1], b = knots[i]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      const n = 2 ** Math.round(Math.log2(1 + len * (striking ? 218 : 508)))
      fracture(a, b, n, len * (leader ? .103 : tier ? .186 : .138))
    }

    const n = points.length - 1
    const bud = tier === (striking ? 2 : 3) ? 1 + 6 * rand() : 0
    const target = tier === 3 ? fringe : data
    let weight = charge
    for (let i = 1; i <= n; i++) {
      const next = charge * (1 - (leader ? .055 : tier ? .84 : .62) * i / n) * (1 + .055 * signed())
      target.push(...points[i - 1], weight, ...points[i], next, ...root, bud)
      weight = next
    }
    if (bud) return

    // Short return paths split and rejoin the hot wire. The free ends
    // diverge from the local heading, with fewer long forks than short ones.
    for (let j = 3; j < n - 2; j += 5 + Math.floor(rand() * (leader ? 7 : 12))) {
      const a = points[j]
      const d = Math.hypot(a[0], a[1])
      if (d < .038) continue
      if (tier === 0 && rand() < (leader ? .56 : .16)) {
        const b = points[Math.min(n, j + 17 + Math.floor(63 * rand()))]
        branch([a, b], charge * (.21 + .31 * rand()), 1)
      }
      const b = points[Math.min(n, j + 13)], p = points[Math.max(0, j - 6)]
      const angle = Math.atan2(b[1] - p[1], b[0] - p[0]) + (rand() < .5 ? -1 : 1) * (.38 + 1.05 * rand())
      const len = Math.min(.74 * d, (.025 + .185 * rand() ** 2.35) * .51 ** tier)
      const tip: Point = [a[0] + len * Math.cos(angle), a[1] + len * Math.sin(angle), a[2] + .81 * len * signed()]
      const load = charge * (leader ? .23 + .21 * rand() : .45 + .33 * rand())
      branch([a, tip], load, tier + 1)
    }
  }

  // The two leaders turn back on themselves at the contact. Pick the
  // long-lived channels by hand to leave two large pockets of black.
  const contact: Point = [0, 0, 0]
  const left: Point[] = [
    contact, [.017,.033,0], [.005,.068,.004], [-.042,.104,-.008], [-.095,.16,-.032],
    [-.187,.198,.039], [-.304,.211,.027], [-.419,.281,-.054], [-.538,.332,-.019],
    [-.697,.35,.044], [-.773,.421,.029], [-.963,.567,-.028],
  ]
  const right: Point[] = [
    contact, [.012,-.019,0], [.076,-.05,-.017], [.141,-.11,.036], [.27,-.156,.009],
    [.348,-.237,-.012], [.524,-.247,-.055], [.611,-.267,.016], [.708,-.353,.029], [.991,-.317,-.013],
  ]
  branch(left, -1)
  branch(right, .964)
  branch([left[10], [-.844,.416,-.045], [-.989,.393,-.014]], -.90)
  const crown: Point = [-.306,.396,.031], elbow: Point = [-.46,.125,.075]
  branch([left[1], [-.052,.211,.076], [-.008,.379,.052], [.02,.584,-.051]], -.56)
  branch([left[2], [-.128,.096,.048], [-.274,.083,-.064], elbow, [-.599,.139,.097],
    [-.658,.186,.043], [-.802,.088,-.06], [-.983,-.004,.039]], -.644)
  branch([elbow, [-.534,.014,.02], [-.694,-.038,-.04], [-.863,-.129,-.12]], -.442)
  branch([left[3], [-.19,.253,-.066], crown, [-.405,.531,.079], [-.496,.591,.1]], -.517)
  branch([left[7], [-.38,.344,.008], crown, [-.186,.44,-.103], [-.036,.493,-.064]], -.592)
  branch([left[7], [-.546,.404,-.08], [-.708,.458,-.077], [-.842,.568,.045]], -.52)
  branch([left[9], [-.729,.211,-.068], [-.868,.162,.035], [-.958,.22,.089]], -.463)
  branch([right[2], [.168,-.188,-.06], [.242,-.26,-.116], [.398,-.339,-.017],
    [.631,-.439,.056], [.796,-.524,.085]], .583)
  branch([right[4], [.277,-.059,.027], [.373,-.004,.08], [.417,.07,.135]], .408)
  branch([right[8], [.726,-.236,.09], [.682,-.168,.1], [.768,-.098,-.008], [.958,.014,-.078]], .529)
  branch([right[7], [.526,-.37,.056], [.371,-.41,.061], [.241,-.542,.036]], .445)

  // At full power trade the finest filaments for a second, much deeper
  // tree. The two forward channels pass in front of the long side strikes.
  const leaders = data.length / stride
  striking = true
  const east: Point = [.236,.084,.095], rise: Point = [.485,.243,.164]
  const west: Point = [-.211,-.048,-.112], dive: Point = [-.498,-.202,-.051]
  branch([contact, [.067,.052,.01], [.157,.038,.04], east, [.338,.197,.086], rise,
    [.591,.222,.14], [.698,.348,.126], [.918,.343,.069], [1.154,.51,.087]], 1.03)
  branch([east, [.255,.21,-.106], [.372,.276,-.181], [.319,.431,-.127], [.475,.703,-.196]], .897)
  branch([rise, [.524,.1,.089], [.673,.117,.07], [.806,-.032,-.044], [1.188,.008,.128]], .878)
  branch([east, [.377,-.007,.204], [.486,.031,.253], [.678,-.144,.381]], .747)
  branch([contact, [-.099,-.087,-.037], west, [-.339,-.18,-.138], dive,
    [-.653,-.316,-.123], [-.834,-.285,.023], [-1.238,-.392,.073]], -1.018)
  branch([west, [-.224,-.227,.084], [-.38,-.283,.119], [-.438,-.411,.254], [-.689,-.692,.17]], -.917)
  branch([dive, [-.561,-.068,.08], [-.698,-.047,.18], [-.767,.077,.177], [-1.174,.051,.048]], -.872)
  branch([dive, [-.566,-.34,-.191], [-.837,-.464,-.177], [-.905,-.684,-.143]], -.769)
  branch([contact, [-.044,.079,.104], [-.024,.172,.261], [.039,.193,.41],
    [.107,.321,.55], [.081,.553,.609]], -.945)
  branch([contact, [.047,-.108,.156], [-.056,-.172,.302], [-.031,-.248,.461],
    [.119,-.308,.532], [.201,-.615,.581]], .914)
  const storm = data.length / stride
  const tree = new Float32Array(data.length + fringe.length)
  tree.set(data)
  tree.set(fringe, data.length)
  return { tree, leaders, storm }
}
