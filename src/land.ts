import type { Biome } from './safar'

const tau = Math.PI * 2
const smooth = (x: number, a: number, b: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
// Whole waves per lap, so the hills meet at the seam.
const wave = (s: number, count: number, phase: number) => Math.sin(s * count * tau / 360 + phase)
const roll = (s: number, x: number, a: number, b: number) =>
  .5 * wave(s, a, x * .21) + .32 * wave(s, b, 2.1 - x * .33) + .18 * Math.sin(x * .7 + wave(s, 5, 0) * 2)
// Rounded spurs and gullies: two sets of long waves that lean into each other as they climb.
const ridge = (s: number, x: number, count: number) => {
  const a = .5 + .5 * wave(s, count, x * .15 + .9 * wave(s, 3, x * .05)), b = .5 + .5 * wave(s, Math.round(count * 1.7), 1.3 - x * .19)
  return .68 * a * a * (3 - 2 * a) + .32 * b
}

// The shape of the land beside the road, in metres above the verge. `x` is signed. Each place leaves
// level benches where its own buildings and tracks stand, and does as it likes everywhere else.
export function land(place: Biome, s: number, x: number) {
  const d = Math.abs(x) - 5.7
  if (d <= 0 || place === 'shivalik') return 0
  const right = x > 0
  const verge = .22 * roll(s, x, 23, 41) * smooth(d, .1, 1.2)
  switch (place) {
    case 'delhi':
      // A raised footpath, heaped earth between the wrecks, and a flooded cut below the metro.
      return verge + .34 * smooth(d, 1.5, 1.9) + 1.5 * Math.max(0, roll(s, x, 13, 22)) * smooth(d, 1.8, 3.6) * (1 - smooth(d, 6, 8.5))
        - (right ? 1.5 * smooth(d, 4.4, 6.6) * (1 - smooth(d, 11.5, 14.5)) * (.6 + .4 * wave(s, 4, 1)) : 0) + 9 * smooth(d, 34, 58) * (.6 + .4 * wave(s, 6, x > 0 ? 1 : 3))
    case 'highway':
      // The road rides an embankment; the fields roll away and lift into low hills.
      return verge - 1.35 * smooth(d, .7, 3.8) + 2.3 * roll(s, x, 8, 15) * smooth(d, 5, 14) + 10 * smooth(d, 24, 54) * (.55 + .45 * wave(s, 5, right ? 0 : 2.4))
    case 'baoli':
      return verge + 13 * smooth(d, 17, 44) * (.7 + .3 * wave(s, 6, right ? 0 : 2))
    case 'chambal':
      // Ballast by the line, level ground for the sidings, then the ravines.
      return verge - .45 * smooth(d, .4, 2) + (10 * ridge(s, x, 7) - 2.8) * smooth(d, 22, 33) + 7 * smooth(d, 36, 58)
        + 1.4 * Math.max(0, roll(s, x, 11, 19)) * smooth(d, 1.6, 3) * (1 - smooth(d, 3.4, 4.4))
    case 'indore':
      return verge * .5 + .26 * smooth(d, .9, 1.2) + .85 * smooth(d, 1.6, 6) + 9 * smooth(d, 13, 42) * (.75 + .25 * wave(s, 5, right ? 1 : 0))
    case 'narmada':
      // Marble cliffs on one hand, the long drop to the river on the other.
      return right ? verge + .8 * roll(s, x, 14, 25) * smooth(d, 1, 3) - 9 * smooth(d, 4.5, 17) + 1.2 * ridge(s, x, 13) * smooth(d, 6, 12)
        : verge + 1.1 * Math.max(0, roll(s, x, 12, 20)) * smooth(d, 1.4, 3.4) + (11 * ridge(s, x, 5) + 5) * smooth(d, 15, 24)
  }
}
