// Codex camera operator, agents/creative-director/score_wildform_direction.md §2.
// Rows: scheduled early/late, then drop early/late. Columns: .14, .40, .60, .86.
export const version = '8f2dc4a6fadefb50e7d015bf430c9397fe4e45b30a1bfaafd456d8c329d1ae0e'
export const cast = ['wolf', 'eagle', 'panther', 'stag', 'shark', 'jellyfish'] as const
export const score = {
  wolf:      ['MMPA', 'MPAA', 'MPAA', 'MAAA'],
  eagle:     ['MMPA', 'MPPA', 'MMAA', 'MPAA'],
  panther:   ['MMAA', 'MPAA', 'MAAA', 'MAAA'],
  stag:      ['MMPA', 'MPPA', 'MMPA', 'MPAA'],
  shark:     ['MMAA', 'MPAA', 'MPAA', 'MAAA'],
  jellyfish: ['MMMA', 'MMPA', 'MPPA', 'MPAA'],
} as const

// Yaw, pitch (degrees), fit at 16:9, aim XY in world units, fit at 4:3.
// Each row holds mirror, poise, start and end of the named pass.
type Key = [number, number, number, number, number, number]
export const shots: Key[][] = [
  [ // Howl
    [3, 7, .79, .04, .01, .76], [-24, 4, .96, -.09, .10, .90],
    [-4, 3, 1.02, -.16, .14, .97], [7, -7, 1.59, -.45, .36, 1.59],
  ],
  [ // Ascent
    [0, 8, .87, 0, .02, .79], [16, 3, 1.02, .04, .10, .87],
    [29, -9, 1.03, .12, .11, .83], [0, 3, 1.32, 0, .17, 1.06],
  ],
  [ // Pursuit
    [-4, 6, .87, .02, -.03, .66], [18, 1, .97, .15, .02, .76],
    [-3, -7, 1.005, .02, .01, .748], [36, -8, 1.16, .39, .02, .92],
  ],
  [ // Crown
    [10, 7, .82, 0, .03, .82], [-17, 3, 1, 0, .09, .99],
    [-26, 5, 1.01, 0, .11, .99], [0, 0, 1.235, 0, .19, 1.235],
  ],
  [ // Intercept
    [-4, 13, .83, 0, .04, .66], [17, 7, .94, .11, .07, .77],
    [-3, 11, .96, .03, .08, .75], [34, 4, 1.085, .19, .12, .89],
  ],
  [ // Descent
    [16, 5, .84, 0, .02, .84], [-23, 12, .99, 0, .10, .99],
    [-28, 30, .97, 0, .12, .97], [5, 4, 1.155, 0, .145, 1.155],
  ],
]
