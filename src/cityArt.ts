import type { Art } from './routeArt'
import type { Run } from './run'

const sides = [-1, 1] as const
const quarter = Math.PI / 2
const indigo = 0x30384b, enamel = 0x266a67, ochre = 0xffbc46, ivory = 0xffedce
const laundry = [0xff7655, 0x61cec9, 0xffdb75, 0xfff4ec, 0xba6591]

// The 18 m chord cuts a metre off the sharpest bend. Split the near edges
// in two, leaving the outer buildings and raised decks on the longer chord.
function verge(a: Art, d: number, side: number, top: number, width: number, colour: number) {
  for (const half of sides) {
    const x = side * (6.8 + width / 2), at = d + half * 4.5
    a.box('concrete', x, top - 2.1, at, width, 4, 9, colour)
    a.box('marble', x, top - .09, at, width + .08, .2, 9, ivory)
  }
}

function pier(a: Art, x: number, d: number, top: number) {
  a.box('concrete', x, top / 2 - 3, d, 2.15, top + 4, 2.6, 0xe1ded2)
  a.box('concrete', x, top - .52, d, 6.6, 1.06, 3.05)
  for (const s of sides) {
    a.beam('concrete', x + s * .56, top - 3.6, d, x + s * 2.65, top - .85, d, 1.22)
    a.box('iron', x + s * 1.88, top + .18, d, 1.06, .38, 1.76, indigo)
  }
  a.box('plaster', x, 2.2, d, 2.21, .5, 2.65, 0x7fabb6)
  a.box('stone', x, -.28, d, 3.36, 2.3, 3.67, 0xaea793)
  if (Math.sin(d + x) < .5) a.ivy(x, top, d - 1.58, 6.6, 2.5 + Math.cos(d + x))
}

function flyover(a: Art, d: number) {
  for (const s of sides) pier(a, s * 10.4, d, 13.4)
  a.box('concrete', 0, 15, d, 52, 1.9, 7.7)
  for (const s of sides) {
    a.box('iron', 0, 13.88, d + 2.9 * s, 52, .57, .7, 0x797b7f)
    a.box('concrete', 0, 16.3, d + 3.6 * s, 52, .88, .44)
  }
}

function metro(a: Art, d: number, side: number, x: number) {
  const p = x * side
  pier(a, p, d, 9.25)
  a.box('iron', p, 10, d, 5.1, 1.05, 18, 0x939799)
  a.box('concrete', p, 10.85, d, 7.45, .9, 18)
  a.box('plaster', p - side * 3.74, 11.36, d, .23, .77, 18)
  a.box('dark', p - side * 3.87, 11.28, d, .05, .24, 18, 0xc64737)
  a.box('iron', p, 11.54, d, .19, .46, 18, indigo)
  a.box('iron', p - side * 1.64, 11.54, d, .19, .46, 18, indigo)
  a.box('iron', p + side * 1.4, 13.3, d, .16, 4.15, .16, indigo)
  a.box('iron', p, 15.19, d, 3.1, .14, .14, indigo)
  a.box('dark', p - side, 15.15, d, .065, .065, 18, indigo)
  a.ivy(p - side * 3.9, 11.76, d, 12.6, 3.6 + Math.sin(d), -side * quarter)
}

function rank(a: Art, d: number, side: number, flooded: boolean) {
  if (flooded) {
    a.box('water', side * 11.7, .56, d, 8, .29, 18, 0x769f9d)
    a.box('concrete', side * 7.56, -.28, d, .44, 2.08, 17.7)
  } else verge(a, d, side, .6, 8, 0xebcb9b)
  for (let j = -1; j <= 1; j++) {
    const at = d + j * 4.55
    a.model(j === side || (j === 0 && side > 0) ? 'tuk' : 'auto', side * (9.52 + .47 * j), flooded ? -.28 : .54, at,
      1.07, -side * (1.04 + j * .16), flooded ? side * (.12 + .1 * j) : 0)
  }
}

function mandi(a: Art, d: number, s: number) {
  a.box('cloth', 11.8 * s, 4.65, d, 7, .32, 8.61, 0xe97852, .19 * s)
  for (const t of sides) {
    a.box('wood', s * 9.2, 1.38, d + t * 3.79, .18, 5.61, .18)
    a.box('wood', s * 10.9, .04, d + t * 1.72, 3.5, 2.74, 3.28)
    for (let j = 0; j < 5; j++) {
      for (let k = -1; k <= 1; k++) {
        a.rock('cloth', s * (9.54 + j * .67), 1.51, d + t * 1.72 + k * .74, .87, .98, .89, t < 0 ? 0xff9e32 : 0xa6c94f)
      }
    }
  }
}

function ringRoad(a: Art, d: number, i: number, section: number, bay: number) {
  const side = i % 2 ? -1 : 1
  if (section === 0 || section === 1) {
    if (bay < 6) rank(a, d, section ? side : -1, !section || bay < 2)
    if (section && bay % 3 !== 0) mandi(a, d, -side)
    if (!section && bay % 3 === 1) a.model('lamp', 10, -.25, d, 1.15, -quarter, bay === 1 ? .15 : 0)
  } else if (section === 2) {
    if (bay === 2 || bay === 14) flyover(a, d)
    if (bay < 8 || bay > 11) a.model('lamp', side * 9.2, -.5, d, .92, -side * quarter)
  } else if (section === 3) metro(a, d, 1, 12)
  else {
    if (bay < 7) metro(a, d, -1, 14)
    if (bay === 16) flyover(a, d)
    if (bay >= 18) for (const s of sides) metro(a, d, s, 11.6)
  }
  if (i > 5 && i % 4 === 2) a.model(i % 8 === 2 ? 'flats' : 'office', -36, -3, d, .86, quarter)
}

function underMetro(a: Art, d: number, i: number, section: number, bay: number) {
  if (i >= 97) {
    for (const s of sides) rank(a, d, s, false)
    return
  }
  for (const s of sides) {
    if (section === 3 || (section === 1 && s === -1)) {
      verge(a, d, s, 1.4, 6.6, 0xb2bec7)
      if (bay % 2) a.model('lamp', s * 9.8, 1.35, d, .85, -s * quarter)
      if (section === 3) {
        a.box('iron', s * 11.7, 4.3, d, .26, 9.6, .27, indigo)
        a.box('iron', s * 11.7, 8.64, d, 3.66, .18, .2, indigo)
        for (const t of sides) {
          const x = s * 11.7 + t * 1.43
          a.cylinder('marble', x, 8.88, d, .19, .39, ivory)
          a.beam('dark', x, 9, d, x, 7.54, d + 9, .087, indigo)
          a.beam('dark', x, 9, d, x, 7.54, d - 9, .087, indigo)
        }
      }
    } else {
      metro(a, d, s, 11.6)
      if (section === 2) a.box('concrete', s * 14, 2.25, d, 2.6, 15, 18, 0xa0a8ab)
    }
  }
  if (section !== 1 && section !== 3 && (bay === 2 || bay === 8 || bay === 15)) {
    a.box('concrete', 0, 14.15, d, 25.6, 1.05, 1.52)
    for (const s of sides) a.beam('iron', s * 10.15, 11.5, d, s * 7.1, 14, d, .52, 0xa6a8b4)
  }
}

function booth(a: Art, d: number, side: number) {
  const x = side * 9.5
  a.box('plaster', x, .05, d, 3.76, 4.2, 3.25, 0x70b9a0)
  a.box('dark', x, 2.96, d, 3.5, 1.7, 3.1, 0x293944)
  a.box('wood', x, 2.13, d, 4.47, .17, 3.72)
  for (const s of sides) {
    a.box('plaster', x + s * 1.72, 2.94, d, .18, 1.78, 3.28, ivory)
    a.box('brass', x + s * .67, 2.94, d - 1.57, .11, 1.78, .13, ochre)
  }
  a.box('plaster', x, 3.92, d, 4.38, .3, 3.93, ivory)
  a.box('brass', x, 4.18, d, 4.55, .28, 4.05, ochre)
}

function autoAlley(a: Art, d: number, i: number, section: number, bay: number) {
  if (i > 96) {
    rooftop(a, d, 1, i, .8 + (99 - i) * .74)
    a.model('lamp', -9.6, -.5, d, 1, quarter)
    return
  }
  for (const s of sides) {
    const queue = section === 0 || section > 2 || (section === 2 ? s === 1 : s === -1)
    if (!queue) {
      if (i % 2) a.model(section === 1 ? 'shops' : 'truck', s * 13.7, -.54, d, 1, -s * quarter)
      continue
    }
    if (bay === (s > 0 ? 2 : 12)) booth(a, d, s)
    else rank(a, d, s, false)
    if (section !== 1 && (section !== 2 || bay > 9) && (section !== 3 || s < 0)) {
      // Striped canvas, with a low valance so the colour reads from below.
      const high = (i + (s > 0 ? 1 : 0)) % 2, y = 5.4 + high * .7
      for (let j = 0; j < 4; j++) {
        const at = d + (j - 1.5) * 4.35, colour = (j + high) % 2 ? 0xffcc3b : 0x3dad77
        a.box('cloth', s * 11.9, y, at, 8.7, .17, 4.46, colour, s * .22)
        a.box('cloth', s * 7.68, y - 1.21, at, .15, .68, 4.34, colour)
      }
      for (const t of sides) {
        const at = d + t * 7.65
        a.box('iron', s * 15, y / 2, at, .32, y + 1.55, .32, enamel)
        a.beam('iron', s * 15, y + .52, at, s * 7.69, y - 1.08, at, .21, enamel)
        a.beam('iron', s * 15, y - 1.74, at, s * 11.5, y - .25, at, .17, enamel)
      }
    }
    if (section === 4 && bay % 3 === 1) a.model('ambassador', s * 12.9, .54, d, .98, 0)
  }
}

function washing(a: Art, x: number, y: number, d: number, i: number) {
  for (const s of sides) {
    a.box('iron', x + s * 4, y + 1.53, d, .12, 3.3, .12, indigo)
    a.beam('dark', x + s * 4, y + 3, d, x, y + 2.46, d, .055, indigo)
  }
  for (let j = -2; j <= 2; j++) {
    const at = x + j * 1.37, h = 1.36 + ((j + i + 5) % 3) * .27
    const top = y + 2.49 + Math.abs(j) * .18
    a.box('cloth', at, top - h / 2, d, 1.14, h, .09, laundry[(i + j + 5) % 5], .09 * j)
    a.box('cloth', at + .08 * j, top - h + .16, d - .05, 1.14, .09, .056, ivory, .09 * j)
  }
}

function rooftop(a: Art, d: number, s: number, i: number, top: number) {
  const x = s * 13
  a.box('plaster', x, top - 7.58, d, 11, 15, 13, i % 3 ? 0xe2b99b : 0x99bcb9)
  a.box('concrete', x, top - .23, d, 11.6, .5, 13.6)
  a.box('brick', x, top + .24, d + 6.36, 11.2, .54, .36)
  a.box('plaster', x - s * 5.44, top + .18, d, .32, .4, 13.1, ivory)
  a.ivy(x, top + .03, d - 6.87, 10.8, 3.2 + .8 * Math.sin(i))
  for (const dx of [-3.6, 0, 3.6]) {
    a.box('dark', x + dx, top - 2.32, d - 6.66, 1.64, 2.18, .24, indigo)
    a.box('concrete', x + dx, top - 1.14, d - 6.95, 2.34, .21, 1.02)
  }
  if ((i % 2 ? 1 : -1) === s) washing(a, x, top, d, i)
  else {
    const at = s * 10.4
    a.tank(at, top + 1.48, d)
    for (let j = 0; j < 4; j++) a.cylinder('iron', at, top + .42 + j * .75, d, 1.59, .16, 0x545567)
    a.cylinder('dark', at, top + 3.06, d, .92, .33, indigo)
    a.box('iron', at + s * 1.79, top + 1.29, d, .18, 3.44, .18, ivory)
    a.box('iron', at + s * 1.53, top + 2.95, d, .7, .17, .18, ivory)
    a.box('plaster', s * 16, top + 1.25, d, 3.72, 2.52, 4.5, 0xffcca1)
    a.box('iron', s * 16, top + 3.78, d, .09, 2.95, .09, indigo)
    for (const dy of sides) a.box('iron', s * 16, top + 4.88 + dy * .24, d, 1.82, .09, .11, indigo)
  }
}

function skywalk(a: Art, d: number) {
  for (const s of sides) a.model('flats', s * 16.7, -1.6, d, 1.18, -s * quarter)
  a.box('concrete', 0, 13.73, d, 24, .62, 3.82)
  a.box('iron', 0, 17.3, d, 24, .34, 4.21, enamel)
  for (let j = -5; j < 5; j++) {
    a.beam('iron', j * 2, 14, d - 1.8, j * 2 + 2, 17.31, d - 1.8, .21, enamel)
    a.box('iron', j * 2, 15.5, d + 1.8, .18, 3.41, .18, enamel)
  }
}

function highSociety(a: Art, d: number, i: number, section: number, bay: number) {
  if (i === 94) return skywalk(a, d)
  if (i > 95) return works(a, d, i, i === 97)
  if (bay === 3 || bay === 15) {
    for (const s of sides) {
      a.box('iron', s * 7.33, 5, d, .14, 13, .14, indigo)
      a.beam('dark', s * 7.33, 11.4, d, 0, 10, d, .058, indigo)
      for (let j = 0; j < 3; j++) {
        const x = 6.5 - j * 1.69
        a.box('cloth', s * x, 9.02 + x * .19, d, 1.42, 2.1, .07, laundry[(i + j + s) % 5], .12 * s)
      }
    }
  }
  for (const s of sides) {
    if (bay >= 8 && bay <= 11) {
      if (bay === 10) a.model('flats', s * 29, -16, d, 1.07, -s * quarter)
      continue
    }
    if (section === 3 && s > 0) pier(a, 14, d, 3)
    else if (section !== 2 || s === (i % 2 ? 1 : -1)) rooftop(a, d, s, i, .53 + (section === 1 ? (i % 3) * .98 : .28))
    if (i % 3 === 1) a.model('flats', s * 27, -13 + s * 2, d, .98, -s * quarter)
  }
}

function works(a: Art, d: number, i: number, gap: boolean) {
  for (const s of sides) {
    const x = s * 13.1, h = s > 0 ? 8 : 5.6
    a.box('water', s * 17, .47, d, 18.5, .33, 18, 0x75a7ac)
    if (gap) {
      a.box('concrete', x, -.3, d, 2.2, 6, 2.6)
      for (let j = -2; j <= 2; j++) a.box('rust', x + j * .43, 3.25, d, .12, 1.96, .13)
    } else {
      pier(a, x, d, h)
      a.box('concrete', x, h + 1.1, d, 8.8, 1.52, 16.6)
      a.box('concrete', x + s * 3.88, h + 2.11, d, .48, .97, 16.5)
      for (let j = -3; j <= 3; j++) a.box('rust', x + j * 1.17, h + 1.18, d - 8.83, .16, .17, 1.65)
    }
  }
  if (gap && i % 2 === 0) {
    // The crane stops short of the running line, its suspended slab over the open span.
    for (const s of sides) a.box('brass', 22 + s * 1.22, 7, d, .42, 21, .42, ochre)
    for (let j = 0; j < 6; j++) {
      const x = j % 2 ? 1.22 : -1.22
      a.beam('brass', 22 + x, j * 2.8, d, 22 - x, j * 2.8 + 2.8, d, .26, ochre)
    }
    a.box('brass', 19, 15.88, d, 22, 1, 1.28, ochre)
    a.box('concrete', 28, 15, d, 3.26, 2.7, 2.29)
    a.beam('iron', 8, 16, d, 22, 19.27, d, .12, indigo)
    a.beam('iron', 22, 19.27, d, 29, 16, d, .12, indigo)
    a.box('brass', 22, 17.9, d, .33, 3.07, .33, ochre)
    for (const s of sides) a.beam('dark', 12, 15.86, d, 12 + s * 2.67, 10.5, d, .1, indigo)
    a.box('concrete', 12, 10.46, d, 7.34, .88, 3.7, ivory, -.09)
  }
}

function lastExit(a: Art, d: number, i: number, section: number, bay: number) {
  if (i === 3) {
    for (const s of sides) {
      const x = s * 10.5
      pier(a, x, d, 13.3)
      a.box('concrete', x, 14.5, d, 14.5, 1.8, 6.3)
      a.box('plaster', x, 15.7, d - 2.9, 14.5, .75, .46, ivory)
      for (let k = -2; k <= 2; k++) a.box('rust', s * 2.6, 14.8, d + k * 1.2, 2.2, .16, .16)
    }
  }
  if (i >= 93) {
    if (i === 93) flyover(a, d)
    for (const s of sides) {
      for (let j = 0; j < 4; j++) {
        const at = d + j * 4.5 - 6.75, x = s * (16.4 + Math.sin(i + j))
        a.rock('earth', x, -.4, at, 15, 2.3, 6.75, 0xb9b36a)
      }
      if (i === 97) a.model(s > 0 ? 'house' : 'pylon', s * 30, -1, d, .88, -s * quarter)
    }
  } else if (section === 1) {
    metro(a, d, 1, 15)
    pier(a, -12, d, 6 + bay % 3)
  } else if (section === 2) {
    if (bay < 8 || bay > 11) rooftop(a, d, -1, i, .6)
    a.box('water', 19, .5, d, 20, .42, 18, 0x92b6b4)
    if (bay % 3 === 1) a.model('flats', 33, -5, d, 1.05, -quarter)
  } else {
    works(a, d, i, section === 0 ? bay === 2 || bay === 13 : section === 3 && bay === 16)
    if (section === 0 && bay % 3 === 1) a.model('office', -31, -7, d, .82, quarter)
  }
}

// The clock hangs out over the train, not the bench. Build the face in the
// transverse plane so it can actually be read from the start of the platform.
function stoppedClock(a: Art, d: number) {
  const x = -8.6, y = 6.76
  a.box('iron', -12.3, 8.9, d, 8.14, .31, .32, enamel)
  a.beam('iron', -15.65, 6, d, -11.65, 8.9, d, .2, enamel)
  a.box('iron', x, 8.35, d, .34, 1.13, .32, enamel)
  a.cylinder('dark', x, y, d, 1.74, .62, indigo, 0, 0, quarter)
  a.cylinder('brass', x, y, d - .31, 1.61, .13, ochre, 0, 0, quarter)
  a.cylinder('light', x, y, d - .4, 1.45, .07, 0xffe5af, 0, 0, quarter)
  for (let k = 0; k < 12; k++) {
    const theta = k * Math.PI / 6
    a.box('dark', x - Math.sin(theta) * 1.23, y + Math.cos(theta) * 1.23, d - .45,
      .097, k % 3 ? .2 : .36, .052, indigo, theta)
  }
  a.beam('dark', x, y, d - .5, x - .74, y + .48, d - .5, .17, indigo)
  a.beam('dark', x, y, d - .5, x + .89, y + .62, d - .5, .12, indigo)
  a.cylinder('dark', x, y, d - .54, .15, .13, 0xbd4a2a, 0, 0, quarter)
}

function platform(a: Art, d: number, s: number, roof: boolean, luggage: boolean) {
  const x = s * 16
  a.box('brick', x, -.64, d, 7, 3.45, 18, 0xedab8e)
  a.box('marble', x, 1.15, d, 7.45, .28, 18, ivory)
  a.box('brass', s * 12.82, 1.31, d, .38, .06, 18, ochre)
  if (roof) {
    a.box('iron', x, 4.24, d, .43, 9.6, .49, enamel)
    for (const t of sides) {
      a.beam('iron', x, 4.5, d, x + t * 3.51, 6.51, d, .27, enamel)
      a.box('iron', x + t * 2.12, 6.91, d, 4.53, .27, 17.8, 0x628697)
      a.box('plaster', x + t * 4.31, 6.69, d, .22, .62, 17.8, ivory)
    }
    a.box('rust', x, 7.29, d, 1.2, .7, 17.82)
    a.box('light', s * 13.38, 6.58, d, .24, .22, 2.94, 0xffd58a)
    a.ivy(s * 11.56, 6.85, d, 9.4, 2.16, -s * quarter)
  }
  const seat = s * 14.28
  a.box('wood', seat, 2, d, .89, .19, 4.5)
  a.box('wood', seat + s * .43, 2.52, d, .18, .83, 4.5, ivory)
  for (const t of sides) a.box('iron', seat, 1.55, d + 1.68 * t, .72, .9, .24, enamel)
  if (luggage) {
    a.box('rust', seat, 2.5, d, .79, .83, 1.36, 0xffb588)
    for (const t of sides) a.box('brass', seat, 2.5, d + t * .44, .83, .86, .1, ochre)
    a.box('dark', seat, 2.98, d, .12, .18, .37, indigo)
  }
}

function station(a: Art, d: number, i: number, section: number, bay: number) {
  if (i === 99) {
    // Just the mouth: both sidings still carry trains up to the platform exit.
    for (const s of sides) {
      a.box('brick', s * 16.16, 5.1, d, 6, 18, 7)
      a.beam('stone', s * 14.22, 6.8, d, s * 7.51, 13.82, d, 1.62, 0xbd9987)
    }
    a.box('brick', 0, 14.57, d, 38.5, 2.12, 7)
    return
  }
  const main = section === 0 || section === 3 ? -1 : 1
  if (section !== 2 || bay < 5 || bay > 14) {
    platform(a, d, main, section !== 2 && bay % 10 < 7, i % 3 !== 0)
    if (bay % 5 === 1) a.model('station', main * 27, -1, d, 1.1, -main * quarter)
  }
  if (section === 0 || section === 4 || bay % 6 < 3) platform(a, d, -main, section === 4, i % 2 === 1)
  if (i === 3) stoppedClock(a, d)
  if (section === 2 && bay === 10) {
    for (const s of sides) a.box('brick', 21 * s, 6, d, 5.8, 18, 6)
    a.box('plaster', 0, 15.2, d, 42.1, 3.6, 4.4, 0xf3b287)
    a.box('iron', 0, 17.24, d, 43, .5, 5.5, enamel)
    for (let j = -7; j <= 7; j++) a.box('dark', j * 2.52, 15.41, d - 2.25, 1.76, 1.65, .23, indigo)
  }
}

function cutting(a: Art, d: number, bay: number, covered: boolean) {
  for (const s of sides) {
    a.box('brick', 11.2 * s, 4.32, d, 4.64, 19.5, 18, 0xd1b2b2)
    a.box('stone', 9.4 * s, -.6, d, 2.6, 5.5, 18, 0x92989e)
    a.box('iron', 8.67 * s, 3.92, d, .27, .18, 18, indigo)
    a.box('concrete', 8.62 * s, 4.67, d, 1.46, 15.8, 1.46, 0xbebac0)
    a.beam('concrete', s * 8.58, 9.72, d, s * 7.1, 13, d, 1.36, 0xbebac0)
    a.box('brick', 9.6 * s, 13.17, d, 4.4, 2.55, 18, 0xab8a80)
    a.box('iron', 7.72 * s, 5.3, d, .46, 1.22, .8, indigo)
    a.box('light', 7.52 * s, 5.33, d - .34, .36, .74, .27, 0xffcd8b)
    a.glow(7.28 * s, 5.33, d - .61, 3, 3.6, 0xffaf62)
    if ((bay + s) % 3 === 0) a.ivy(s * 7.66, 12.7, d, 7.2, 4.46, -s * quarter)
    a.box('iron', 7.48 * s, 5.82, d - .33, .65, .16, .59, indigo)
  }
  // Keep the launch and landing open. Rectangular light wells are real gaps
  // between the lintels, not a sequence of bright emissive roof panels.
  if (bay >= 3 && bay <= 6) return
  a.box('stone', 0, 14.45, d, 19.4, 2.05, covered ? 18 : 3.24, 0x918589)
  a.box('iron', 0, 13.45, d, 16.4, .54, 1.79, indigo)
}

function shed(a: Art, d: number, s: number) {
  a.box('brick', s * 19.7, 1.66, d, 9.6, 10.2, 13.2, 0xffd8ae)
  a.box('dark', s * 16.45, 3.13, d - 6.7, 2.65, 6.28, .39, indigo)
  a.box('plaster', s * 19.7, 6.35, d, 9.8, .67, 13.42, ivory)
  for (const t of sides) {
    a.box('iron', s * 19.7 + t * 2.95, 7.3, d, 6.6, .38, 14.6, 0x7c9f9a, -t * .24)
    a.box('iron', s * 13.56, 3, d + t * 5.8, .24, 7.6, .24, enamel)
  }
}

function signalRed(a: Art, d: number, i: number, section: number, bay: number) {
  if (i > 97) return shed(a, d, 1)
  if (section === 3 && bay > 4 && bay < 14) {
    for (const s of sides) a.box('stone', s * 10, .5, d, 3.5, 6, 18, 0xb5a093)
    if (bay === 7 || bay === 9) shed(a, d, bay === 7 ? -1 : 1)
    return
  }
  const solid = section === 2 ? bay % 4 !== 0 : section === 4 ? bay < 13 : (bay + section) % 3 !== 1
  cutting(a, d, bay, solid)
}

function timber(a: Art, x: number, y: number, d: number, rows: number) {
  const end = x - Math.sign(x) * 3.21
  for (let r = 0; r < rows; r++) {
    for (let j = 0; j < rows - r; j++) {
      const at = d + (j - (rows - r - 1) / 2) * .95, h = y + r * .8
      a.cylinder('wood', x, h, at, .49, 6.44, r % 2 ? 0xdda477 : 0xb07f6c, quarter)
      a.cylinder('marble', end, h, at, .4, .07, 0xdb9c63, quarter)
    }
  }
}

function crane(a: Art, d: number, side: number) {
  for (const s of sides) {
    const x = s * 16
    a.box('concrete', x, -.15, d, 3.14, 4.18, 7.5)
    for (const t of sides) {
      a.beam('brass', x, 1.74, d + t * 3.03, x, 14.88, d + t * .32, .9, ochre)
      a.beam('iron', x, 8.1, d, x, 4.62, d + t * 2.44, .39, 0xd99962)
    }
    a.beam('brass', x, 10.6, d, x - s * 4, 14.32, d, .54, ochre)
  }
  a.box('brass', 0, 14.38, d, 36, 1.08, 1.76, ochre)
  a.box('brass', 0, 17.7, d, 36, .5, 1.2, ochre)
  for (let j = -6; j < 6; j++) {
    const left = j % 2 ? 17.7 : 14.4
    a.beam('brass', j * 3, left, d, (j + 1) * 3, 32.1 - left, d, .32, ochre)
  }
  const x = side * 11.6
  a.box('dark', x, 13.98, d, 4.27, 1.86, 2.45, indigo)
  a.box('brass', x, 13.34, d, 4.44, .52, 2.54, ochre)
  for (const t of sides) {
    a.box('dark', x + t * .32, 11.2, d, .11, 4.13, .11, indigo)
    a.beam('dark', x, 9.27, d, x + t * 2.39, 6.91, d, .12, indigo)
    a.box('brass', x + t * 2.39, 6.36, d, .22, 1.69, 2, ochre)
  }
  timber(a, x, 6, d, 2)
}

function siding(a: Art, d: number, x: number, split: number) {
  a.box('stone', x, -1.17, d, 4.2 + Math.abs(split), 2.2, 18, 0x918079)
  for (let j = 0; j < 8; j++) a.box('wood', x + (j - 3.5) * split / 8, .09, d + (j - 3.5) * 2.25, 3.5, .24, .34, 0x916c5d)
  for (const s of sides) {
    const rail = x + .88 * s
    for (const end of sides) a.beam('dark', rail, .24, d, rail + split * end / 2, .24, d + end * 9, .19, 0xa39993)
  }
}

function parcelYard(a: Art, d: number, i: number, section: number, bay: number) {
  if (i >= 96) {
    for (const s of sides) siding(a, d, s * (14 + (i - 96) * 3), s * 3)
    return
  }
  if (i === 3 || i === 74 || i === 94) {
    crane(a, d, i === 3 ? -1 : 1)
    a.panel('yard', 0, 14.9, d - 1.25, 9.2, 3.43)
    return
  }
  for (const s of sides) {
    const x = s * 12.5
    if ((section === 2 && s < 0) || (section === 1 && s > 0)) {
      if (bay % 4 < 3) shed(a, d, s)
      else a.model('truck', x, -.7, d, 1, i % 3 ? Math.PI : 0)
    } else if (section === 1 || (section === 4 && s < 0)) {
      verge(a, d, s, 1.06, 8, 0xd3a184)
      for (let j = 0; j < 3; j++) {
        const at = d - 3.87 + j * 3.87, h = 1.87 + ((i + j) % 3)
        a.box('wood', x, 1.06 + h / 2, at, 3.76, h, 3.66, 0xffcd92)
        for (const t of sides) a.box('iron', x + t * 1.23, 1.06 + h / 2, at, .17, h + .1, 3.71, 0x84695a)
      }
    } else {
      const rows = 3 + ((i + s + 2) % 3)
      a.box('concrete', x, -.86, d, 7.55, 2.82, 6.34)
      timber(a, x, 1, d, rows)
      if (section === 2 || section === 3 || i % 2) {
        for (let j = 0; j < 6; j++) a.box('wood', x, .37 + j * .37, d + 5.5, 6.17, .34, 2.87, 0xcba489)
      }
      if (bay % 5 === 1) shed(a, d, s)
    }
  }
}

function signalBridge(a: Art, d: number) {
  for (const s of sides) {
    const x = s * 13.03
    a.box('iron', x, 5.6, d, .53, 17, .58, 0x617378)
    a.beam('iron', x, 10.1, d, s * 9.8, 13.98, d, .24, 0x617378)
    a.box('iron', s * 11.42, 6.73, d, 4.71, .33, .71, 0x617378)
    a.box('dark', s * 9.88, 8.74, d, 1.46, 4.03, .74, 0x282831)
    for (let j = 0; j < 3; j++) {
      a.cylinder(j === 1 ? 'light' : 'dark', s * 9.88, 7.55 + 1.16 * j, d - .43, .38, .15,
        j === 1 ? 0xffb453 : 0x574343, 0, 0, quarter)
      a.box('iron', s * 9.88, 7.98 + 1.16 * j, d - .6, 1.08, .12, .62, indigo)
    }
  }
  a.box('iron', 0, 14.04, d, 27.8, .49, .87, 0x6f807a)
  a.box('iron', 0, 15.8, d, 27.8, .21, .6, 0x6f807a)
  for (let k = -6; k < 6; k++) a.beam('iron', k * 2.24, 14, d, k * 2.24 + 2, 15.8, d, .13, 0x6f807a)
}

function switchyard(a: Art, d: number, i: number, section: number, bay: number) {
  if (i >= 94) return viaduct(a, d, i % 2 === 0)
  for (const s of sides) {
    const fork = (bay + (s === 1 ? 0 : 5)) % 10
    siding(a, d, s * 15.1, 0)
    if (section !== 2 && fork < 8) {
      const diagonal = fork === 0 ? 1 : fork === 7 ? -1 : 0
      siding(a, d, s * (diagonal ? 17.72 : 20.34), diagonal * s * 5.24)
    }
    if (section === 2 || bay % 3 === 2) {
      a.rock('stone', s * 28, 1.6, d, 12, 13 + 7 * Math.sin(i * 1.35 + s), 19, 0xe0aa86, .11 * s)
    }
    if (bay % 3 === 1) {
      a.box('iron', s * 12.89, 4.07, d, .23, 12.3, .25, 0x696e73)
      a.box('iron', s * 10.75, 9.42, d, 5.54, .17, .17, 0x696e73)
    }
    a.box('dark', s * 9.7, 9.37, d, .078, .078, 18, indigo)
  }
  if (bay === 2 || bay === 14 || (section === 4 && bay === 9)) signalBridge(a, d)
}

function viaduct(a: Art, d: number, portal: boolean) {
  for (const s of sides) {
    const x = 13.48 * s
    a.box('stone', x, -6.9, d, 3.83, 15.5, 5.06, 0xbf9474)
    a.box('rust', x, .93, d, 1.2, 1.44, 18, 0xe09d80)
    a.box('rust', x, 7, d, .69, 14.6, .82, 0xe09d80)
    for (const t of sides) {
      a.beam('rust', x, 13.88, d, x, 8.48, d + t * 9, .63, 0xffb896)
      a.beam('rust', x, 1.24, d, x, 8.48, d + t * 9, .53, 0xe89772)
      a.box('iron', x, 4.6, d + t * 8.92, .28, 7.84, .28, 0x795659)
    }
    a.box('iron', x, 8.47, d, .4, .43, 18, 0x71494a)
    if (portal) a.beam('rust', x, 10.7, d, s * 9.27, 13.92, d, .57, 0xf3a883)
  }
  if (portal) {
    a.box('rust', 0, 14, d, 27.9, 1.14, 1.43, 0xeead89)
    a.box('iron', 0, 13.49, d, 28.1, .23, 1.61, 0x6b4b48)
  }
}

function marketLights(a: Art, d: number, s: number, i: number) {
  const x = s * 17
  for (const t of sides) {
    a.box('wood', x + t * 6, 2.35, d, .18, 9, .18)
    a.beam('dark', x + t * 6, 6.61, d, x, 5.27, d, .077, indigo)
  }
  for (let j = -5; j <= 5; j++) {
    const y = 5.08 + Math.abs(j) * .22
    a.cylinder('light', x + j, y, d, .16, .42, (j + i) % 3 ? 0xffc578 : 0xff8969)
  }
  if (i % 2) a.model('bazaar', s * 23, -1.24, d, .76, -s * quarter)
}

function lastTrain(a: Art, d: number, i: number, section: number, bay: number) {
  if (i >= 94) {
    marketLights(a, d, -1, i)
    if (i > 96) marketLights(a, d, 1, i)
    return
  }
  const bridge = section === 0 || section === 4 || (section === 2 && bay > 8)
  if (bridge) viaduct(a, d, bay % 4 === 2 && bay !== 6)
  for (const s of sides) {
    if (s < 0 && (section === 3 || (section === 4 && bay < 8))) siding(a, d, -16.7, 0)
    if (bridge) {
      a.box('water', s * 26, -.62, d, 22, .36, 18, 0x6a7a86)
      if (bay % 4 === 0) a.rock('stone', s * 33, -.6, d, 14, 20, 18, 0xbc866e)
    } else {
      a.rock('stone', s * (section === 3 ? 27 : 23), -.14, d, 13.5, 22 + 8 * Math.sin(i * .74 + s), 22, 0xd3966c, -.12 * s)
      if (s > 0 && (bay < 4 || (section === 1 && bay > 8 && bay < 12))) {
        for (let j = -1; j <= 1; j++) a.box('stone', 7.1, .5, d + j * 6, .9, 10.2, 6, 0xbc866e)
      }
    }
  }
}

export function cityArt(a: Art, run: Run, d: number, i: number) {
  const section = Math.floor(i / 20), bay = i % 20
  switch (run.level) {
    case 0: return ringRoad(a, d, i, section, bay)
    case 1: return underMetro(a, d, i, section, bay)
    case 2: return autoAlley(a, d, i, section, bay)
    case 3: return highSociety(a, d, i, section, bay)
    case 4: return lastExit(a, d, i, section, bay)
    case 15: return station(a, d, i, section, bay)
    case 16: return signalRed(a, d, i, section, bay)
    case 17: return parcelYard(a, d, i, section, bay)
    case 18: return switchyard(a, d, i, section, bay)
    case 19: return lastTrain(a, d, i, section, bay)
  }
}
