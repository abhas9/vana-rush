import type { Art } from './routeArt'
import type { Run } from './run'

const sides = [-1, 1], sunset = 0xffc659, enamel = 0x29797b

function windsock(a: Art, d: number, side: number, h: number) {
  const x = side * 7.7
  a.cylinder('iron', x, h / 2 - 1, d, .095, h + 2)
  a.cylinder('brass', x, h, d, .17, .3)
  a.beam('dark', x, h, d, x + side, h + .78, d, .042, 0x35241a)
  a.beam('dark', x, h, d, x + side, h - .78, d, .042, 0x35241a)
  for (let j = 0; j < 6; j++) {
    const y = h - j * j * .054
    a.cylinder('cloth', x + side * (1.25 + j * .66), y, d, .81 - j * .094, .77,
      j % 2 ? 0xffe4ae : 0xf05a25, Math.PI / 2 - side * j * .126)
  }
}

function lorry(a: Art, side: number, d: number, load: number) {
  const x = side * 9.1
  a.box('concrete', x, -1.48, d, 6.1, 3.1, 9.02)
  a.model('truck', x, .1, d, 1.04, side < 0 ? Math.PI : 0, 0, 9.02)
  if (!load) return
  const height = 3.1 + load
  a.box('cloth', x, height, d, 2.9, 1.65 * load, 5.66, side > 0 ? 0x2c7774 : 0xb15f43)
  a.panel('lorry', x, height, d - 2.88, 2.83, 1.1)
  for (const dz of [-1.97, 0, 1.97]) {
    a.box('wood', x, height + .83 * load, d + dz, 3.07, .076, .084)
    for (const s of sides) a.beam('wood', x + s * 1.5, height + .83 * load, d + dz,
      x + s * 1.33, 1.65, d + dz - .36, .078)
  }
}

function cot(a: Art, x: number, d: number) {
  a.panel('weave', x, .67, d, 1.86, 3.4, 0, 0xffdfa6, -Math.PI / 2)
  for (const s of sides) {
    a.box('wood', x + s * .93, .65, d, .14, .19, 3.5)
    a.box('wood', x, .65, d + s * 1.73, 1.94, .19, .16)
    for (const t of sides) a.cylinder('wood', x + t * .93, .27, d + s * 1.73, .106, 1.4)
  }
}

function dhaba(a: Art, d: number, side: number, tea: boolean, time = 0) {
  const x = side * 12
  a.box('plaster', x, -2.15, d, 11.08, 4.4, 14, 0xf2bf83)
  a.box('brick', x + side * 2, 1.7, d, 5.7, 6.4, 10.5)
  a.box('dark', x - side, 2.1, d, .28, 4.1, 9, 0x281a20)
  a.box('rust', x, 4.95, d, 9.3, .35, 11.2, 0xa68567, .07 * side)
  a.ivy(x + side * 2, 5.4, d - 5.69, 4.6, 2.57)
  a.box('wood', x - 1.84 * side, 1.32, d, 1.6, .26, 7.6)
  for (const dz of [-2.91, 0, 1.14]) a.pot(x - side * 1.9, 1.42, d + dz, .94)
  a.panel('awning', x - 4.43 * side, 4.22, d, 11.1, 1.07, -side * Math.PI / 2)
  a.panel(tea ? 'chai' : 'dhaba', x, 5.62, d - 5.85, 7.66, 2.82, -side * .26)
  for (const z of [-4.9, 0, 4.9]) {
    a.cylinder('wood', x - 4.3 * side, 2.2, d + z, .14, 5.26)
    a.cylinder('light', x - 3.22 * side, 3.97, d + z, .19, .51, sunset)
  }
  cot(a, x - 2.7 * side, d - 2.54)
  a.cylinder('rust', x - 2.66 * side, .84, d + 2.3, .79, 1.74)
  a.cylinder('dark', x - 2.66 * side, 1.83, d + 2.3, 1, .33, 0x302827)
  a.cylinder('brass', x - 2.66 * side, 2.04, d + 2.3, .92, .15)
  for (let j = 0; j < 4; j++) {
    const age = ((a.reduced ? 0 : time * .44) + j * .25 + d * .13) % 1
    a.glow(x - side * (2.66 + .42 * Math.sin(age * 6)), 2.38 + age * 2.3, d + 2.3,
      1.1 + age * .85, 1.4, age > .74 ? 0x726862 : 0xd2c6b2)
  }
  a.box('iron', x + 1.66 * side, 5.56, d + .33, 4, .24, 5.7, 0x456d94, side * .31)
}

function toll(a: Art, d: number, number: number, lit: boolean) {
  const height = 13.4 + (number % 3) * .65
  for (const side of sides) {
    const x = side * 8.8
    a.box('concrete', x, height / 2 - 1.5, d, 1.7, height + 3, 1.7)
    a.box('plaster', x, 1.2, d - 1, 3.65, 5.54, 5.6, 0xd8be89)
    a.box('dark', x, 2.58, d - 1, 3.75, 1.6, 5.7, 0x293e43)
    a.box('iron', x, 4, d - 1, 4.1, .38, 6.1, enamel)
    for (const dx of [-1.77, 0, 1.77]) a.box('iron', x + dx, 2.62, d - 3.94, .13, 2.35, .19, enamel)
    a.ivy(x + side * .65, 4.14, d - 4.16, 2.8, 1.74)
    a.ivy(x * 1.65, height + .63, d - 5, 9.72, 3.4)
    a.beam('iron', x, height - 5, d, side * 2.4, height, d, .51, enamel)
    a.panel('toll', side * 5.8, height - 1.29, d - 4.98, 5.5, 2.06)
    a.box('light', x, 4.43, d - 4.1, 1.8, .32, .3, lit ? 0x62f3d3 : sunset)
    for (const k of [-1, 1]) {
      a.box('concrete', x + side * 10 * k + side * 12, height / 2 - 4, d, 1.6, height + 8, 2.44)
    }
  }
  a.box('iron', 0, height, d, 64, 1.14, 9.5, enamel)
  a.box('plaster', 0, height + .68, d, 64, .25, 9.75)
  for (let j = -5; j <= 5; j++) a.box('light', j * 5.6, height - .61, d - 4.64, 4.8, .125, .28, ivory)
}

const ivory = 0xffe1a4
export function highwayArt(a: Art, run: Run, d: number, i: number) {
  const section = Math.floor(i / 20), bay = i % 20, side = i % 2 ? 1 : -1
  if (run.level === 5) {
    if (i > 95) {
      for (const s of sides) lorry(a, s, d, 1.12)
    } else {
      if ((bay + section) % 4 === 3) windsock(a, d, -side, 9.4 + section * .81)
      if (i % 6 === 2) a.model('house', -19, -2.4, d, .75, 1.29)
      for (const s of sides) {
        a.cylinder('wood', s * 6.3, .47, d, .083, 1.94)
        a.cylinder('cloth', s * 6.3, 1.35, d, .116, .42, 0xffb537)
        if (section === 2 || bay === 13) a.box('water', s * 10, .14, d, 3.1, .2, 16, 0x6aa9ac)
      }
    }
  } else if (run.level === 6) {
    if (i === 98) dhaba(a, d, -1, false)
    if (i >= 97) return
    for (const s of sides) {
      if (section === 2 && s === side) continue
      lorry(a, s, d - 3, i % 3 === 2 ? 0 : 1 + .2 * s)
      if (section !== 1 || bay < 6) lorry(a, s, d + 6, 0)
      if (i % 3 === 0) a.model('lamp', s * 12, -1, d, 1.2)
    }
  } else if (run.level === 7) {
    if (bay === 3) {
      for (const s of sides) a.box('wood', s * 7.16, 6, d, .42, 15, .42)
      a.box('wood', 0, 13.38, d, 14.8, .49, .51)
      a.panel(section === 1 ? 'chai' : 'dhaba', 0, 13.38, d - .37, 10.54, 3.93)
    }
    if (bay < 4 || bay === 8 || bay === 14 || i === 98) dhaba(a, d, side, section === 1 || bay === 2, run.time)
    if (i % 4 === 1) {
      const x = -side * 8.52
      a.model('dhaba_sign', x, -.16, d, 1.18, side * .4)
      a.box('plaster', x, -1.3, d + 4, 3.9, 2.6, 5.6)
      cot(a, x, d + 4)
    }
    if (i === 96) a.model('pylon', 19, -1.4, d)
  } else if (run.level === 8) {
    if (i >= 96) {
      if (i === 98) toll(a, d, 0, false)
      return
    }
    for (const s of sides) {
      const x = s * (section === 0 ? 12.6 : 17.7)
      if (i % 3 === 1) a.model('pylon', x, -2.3, d, 1, -.04)
      for (const h of [12.8, 15.7]) {
        const height = h + (i % 3 === 1 ? 1 : -1.1)
        a.beam('dark', x, height, d, x, h + (i % 3 === 0 ? 1 : -1.1), d + 18, .083, 0x362f2b)
      }
      a.rock('stone', s * 10, -2, d, 6.6, 5 + 2 * Math.sin(i), 12, 0x897666)
    }
  } else {
    if (bay === 3 || bay === 9 || (section === 4 && bay === 15)) toll(a, d, section + bay, run.routeOpen)
    if (i >= 96) {
      for (const s of sides) a.model('terrace', s * 16, -3, d, 1, -s * Math.PI / 2)
      return
    }
    for (const s of sides) {
      a.box('concrete', s * 6.81, -.43, d, .82, 1.96, 18.2)
      for (const k of [-6, 0, 6]) a.box('light', s * 6.8, .61, d + k, .67, .12, 2, 0xffba45)
      if (bay > 9 && bay % 3 === 2) a.model('lamp', s * 9.2, -1, d, 1.37)
    }
  }
}
