import type { Art } from './routeArt'
import type { Run } from './run'

const gold = 0xffb84b, ivory = 0xffecb6, copper = 0xc88452
const colours = [0xff83bc, 0x75e4ff, 0xbafa80]

function festoon(a: Art, d: number, high: number, sag: number, colour: number, lit: number) {
  const cable = (x: number) => high - sag * (1 - (x / 7) ** 2)
  for (let k = 0; k < 6; k++) {
    const x = (k - 3) * 7 / 3, end = (k - 2) * 7 / 3
    a.beam('dark', x, cable(x), d, end, cable(end), d, .046, 0x2d2526)
    if (k >= lit) continue
    const bulb = k % 3 ? colour : ivory
    a.cylinder('light', x, cable(x) - .15, d, .14, .33, bulb)
    a.glow(x, cable(x) - .15, d, 1.85, 1.85, bulb)
  }
}

function shutter(a: Art, d: number, side: number, lit: boolean, silver: boolean) {
  const yaw = -side * Math.PI / 2
  const bay = Math.abs(Math.floor(d / 9) + 2 * side)
  const ink = silver ? [0xa8b1ab, 0x9a8882, 0x7ca7a9, 0xbeb3a5][bay % 4] : 0xa8896b
  a.box(bay % 3 ? 'brick' : 'plaster', side * 10.65, 2, d, 5.6, 10, 9.15, bay % 3 ? 0xffffff : 0xe1b794)
  a.box('iron', side * 7.71, 2.25, d, .34, 5.1, 8.9, 0x463948)
  a.panel('shutter', side * 7.47, 2.1, d, 7.85, 4.5, yaw, ink)
  a.box('wood', side * 7.5, 2, d - 4.18, .49, 5.58, .49)
  a.box('stone', side * 7.05, -.25, d, 1.24, 1.1, 8.98, 0xb6a692)
  if (silver && bay % 4 === 1) {
    a.box('brick', side * 11, 9.7, d, 6.7, 5.6, 8.7)
    a.box('stone', side * 10.3, 12.53, d, 7, .53, 9)
    for (const dz of [-2.55, 0, 2.55]) {
      a.box('dark', side * 7.52, 9.4, d + dz, .28, 2.63, 1.83, 0x1b1820)
      if (lit) a.box('light', side * 7.36, 9.4, d + dz, .08, 2.08, 1.46, 0xec8e46)
    }
  }
  if (bay % 3) {
    const sign = silver ? (side > 0 ? 'lane' : 'silver') : (side > 0 ? 'jalebi' : 'chai')
    a.panel(sign, side * 7.21, 5.57, d, 6.42, 2.07, yaw, lit ? 0xffedc0 : 0xbcd7df)
  } else {
    a.ivy(side * 7.3, 7.06, d, 8.72, 3.12, yaw)
  }
  a.box('iron', side * 7.18, 4.38, d, 1.82, .15, 8.6, 0x68605b, side * .21)
  a.panel('awning', side * 6.5, lit ? 4.01 : 3.76, d, 8.44, lit ? .91 : 1.42, yaw, lit ? 0xffebce : 0x978b96, lit ? -.17 : -.03)
  for (const offset of [-2.7, 0, 2.7]) {
    a.cylinder('iron', side * 6.45, 3.26, d + offset, .078, .72, 0x665253)
    if (lit) a.lantern(side * 6.45, 2.91, d + offset, ivory, .54)
  }
  if (lit) a.glow(side * 6.51, .57, d, 3.38, 1.5, gold)
  if (bay % 3 === 2) a.pot(side * 6.91, .28, d - 2.63, 1.06)
}

function kiln(a: Art, d: number, x: number, height: number) {
  const side = Math.sign(x)
  a.cylinder('brick', x, .8, d, 3.65, 7.2, 0xf0ac83)
  a.cylinder('brick', x, 4.92, d, 2.98, 1.2)
  a.cylinder('stone', x, 5.9, d, 2.43, .86, copper)
  a.cylinder('brick', x, 6.1 + height / 2, d, 1.09, height)
  for (const h of [6.7, 6 + height]) a.cylinder('iron', x, h, d, 1.24, .48, copper)
  for (const h of [1.1, 3.54, 4.4]) a.cylinder('iron', x, h, d, 3.69, .12, 0x734530)
  for (const dx of [-1, 0, 1]) {
    a.box('dark', x + dx * 1.84, 1.4, d - (dx ? 3.18 : 3.65), 1.25, 2.15, .27, 0x270f11)
    const at = d - (dx ? 3.33 : 3.81)
    a.box('light', x + dx * 1.84, 1, at, .9, 1.12, .05, 0xff7621)
    for (const bar of [-.22, .22]) a.box('iron', x + dx * 1.84 + bar, 1.13, at - .08, .09, 1.7, .13, 0x41281c)
    a.glow(x + dx * 1.84, 1, at - .16, 3.8, 4.1, 0xff7621)
  }
  a.panel('clay', x - side * .4, 3.02, d - 3.78, 3.65, 1.23, -side * .25)
}

function canal(a: Art, d: number, i: number) {
  for (const side of [-1, 1]) {
    for (const dz of [-6, 0, 6]) {
      a.box('water', side * 14, -.41, d + dz, 16.2, .24, 6.12, 0x176676)
      a.box('wood', side * 5.96, -.53, d + dz, .42, 1.2, 6.13)
    }
    for (let j = -6; j < 9; j += 6) {
      a.cylinder('wood', side * 6.43, -.4, d + j, .22, 3.4)
      a.cylinder('brass', side * 6.43, .83, d + j, .25, .27)
    }
    a.cylinder('wood', side * 7, 3, d, .125, 10)
    a.lantern(side * 7, 8, d, side === 1 ? ivory : 0xff993d, 1.12)
    if ((i + side) % 4 === 0) {
      a.box('stone', side * 24.8, -2.44, d, 9.1, 6.2, 14.3)
      a.model('shops', side * 23, .51, d, .87, -side * Math.PI / 2)
    }
    if (i % 6 === 2) {
      for (let j = 0; j < 3; j++) a.cylinder('wood', side * (9.4 + j), .23, d, .34, 6, 0xf0d08b, 0, 0, Math.PI / 2)
    }
  }
}

function lamps(a: Art, d: number, i: number, run: Run) {
  const rank = [run.ranks.lotus, run.ranks.wind, run.ranks.guard]
  for (let j = 0; j < 3; j++) {
    const colour = colours[j], on = rank[j] > 0
    if (i % 3 === 0) festoon(a, d + j * 3, 15.9 - j * .5, 2.6 - .5 * j, colour, on ? 6 : 0)
    for (const side of [-1, 1]) {
      const x = side * (9 + j * .75), at = d + 2.8 * (j - 1)
      a.cylinder('iron', x, 5, at, .22, 19, 0x8a766a)
      const y = 7.6 + j, h = run.powerTime ? 7.6 : 2.1
      a.cylinder(on ? 'light' : 'cloth', x, y, at, .46, h, on ? colour : 0x7f676a)
      for (const sign of [-1, 1]) a.cylinder('brass', x, y + sign * h * .49, at, .54, .17, gold)
      a.cylinder('brass', x, y, at, .49, .09, copper)
      if (on) a.glow(x, y, at, run.powerTime ? 7 : 3, run.powerTime ? 12 : 5, colour)
      a.cylinder('stone', x, -.77, at, .84, 4.5, 0xd1a282)
      a.cylinder('brass', x, 1.48, at, .92, .26, copper)
      if (on) a.cylinder('light', x, 1.68, at, .72, .12, colour)
    }
    if (i % 6 === 3) {
      const r = 1.55 + j * 1.33, y = 10.9 + j
      for (const side of [-1, 1]) a.beam('dark', side * r, y, d, 10 * side, 14.35, d, .065, 0x282237)
      for (let k = 0; k < 16; k++) {
        const t = k * Math.PI / 8, next = t + Math.PI / 8
        const x = r * Math.cos(t), z = d + r * Math.sin(t)
        a.beam('brass', x, y, z, r * Math.cos(next), y, d + r * Math.sin(next), .11, copper)
        a.cylinder('light', x, y - .26, z, .16, .51, on ? colour : 0x685474)
        if (on) a.glow(x, y - .26, z, 1.6, 2.3, colour)
      }
    }
  }
  if (run.powerTime && i % 3 !== 0) {
    for (let j = 0; j < 12; j++) {
      a.cylinder('light', Math.sin(j * 7) * 6, 13.2 + Math.sin(j * 2.7), d + j, .14, .32, colours[j % 3])
    }
  }
}

export function marketArt(a: Art, run: Run, d: number, i: number) {
  const at = i * 18, closing = run.level === 24, end = at > 1650
  if ((run.level === 21 && !end && (at < 720 || at >= 1080)) || (run.level === 20 && end)) {
    canal(a, d, i)
    if (i % 20 === 3 || i % 20 === 14) {
      for (const side of [-1, 1]) {
        const x = side * 7.65
        a.box('wood', x, 5, d, .67, 14, .78)
        a.beam('wood', x, 7.6, d, side * 4.6, 11.2, d, .42)
        a.box('brass', x, 9.32, d, .88, .79, .88)
        for (let j = 0; j < 3; j++) a.cylinder('wood', x + side * .55 * j, 5.1, d - 2, .22, 12.6)
      }
      a.box('wood', 0, 11.17, d, 16.2, .53, .6)
      festoon(a, d - 1, 11, 1.42, 0x83e2ee, 6)
    }
    if (i % 3 === 1) festoon(a, d, 11.7, 1.8, gold, 6)
    return
  }
  if (run.level === 22 || (run.level === 21 && end)) {
    if (i % 20 === 3) {
      kiln(a, d, 10.8, 17)
      for (const s of [-1, 1]) {
        a.cylinder('brick', s * 7.67, 4.9, d - 5, .83, 13.2)
        a.cylinder('brass', s * 7.67, 10.92, d - 5, .97, .27)
      }
      festoon(a, d - 5, 10.84, 2.48, 0xff834c, 6)
      return
    }
    for (const side of [-1, 1]) {
      const bulge = Math.sin(i * .63) * 2.3
      const x = side * (14 + bulge)
      if (i % 3 === (side > 0 ? 1 : 2)) kiln(a, d, x, i % 4 === 1 ? 13 : 5)
      else {
        for (let j = 0; j < 6; j++) {
          // Step the drying shelves with the hill so the pots stay seated.
          const z = d - 6 + j * 2.4, edge = x - side * 1.93
          a.box('brick', x, .27, z, 5.6, 6.2, 2.43, 0xc98264)
          a.box('stone', x, 3.35, z, 5.84, .22, 2.44, copper)
          a.pot(edge, 3.43, z, 1.48 + .31 * Math.sin(z))
          if (j === 1 || j === 4) a.ivy(edge - side * 1.09, 3.5, z, 3.7, 2.4, -side * Math.PI / 2)
        }
      }
      if (end) {
        // Coloured tube lights, tied to bamboo the way every mela does it.
        a.cylinder('wood', side * 7.62, 2.1, d, .15, 5.6, 0xb08a5e)
        a.cylinder('light', side * 7.38, 2.9, d, .07, 2.7, colours[i % 3])
        for (const y of [1.5, 4.3]) a.box('iron', side * 7.46, y, d, .34, .16, .22, 0x57504a)
        a.glow(side * 7.36, 2.9, d - .12, 1.5, 4, colours[i % 3])
      }
    }
    return
  }
  if (run.level === 23 && !end) {
    lamps(a, d, i, run)
    for (const side of [-1, 1]) {
      a.box('brick', side * 14.8, -1.7, d, 6.4, 6.9, 18.1, 0xd2aba0)
      a.box('stone', side * 14.8, 1.78, d, 6.64, .29, 18.1)
      if ((i + side) % 3) a.model('bazaar', side * 16.4, 1.53, d, .84, -side * Math.PI / 2)
    }
    return
  }
  if (closing && end) {
    if (i === 97) {
      a.model('mast', 9, -1, d, .74)
      a.cylinder('light', 9, 13, d, .45, .8, ivory)
    }
    return
  }
  const shutters = run.level === 20
  const glowing = closing ? d > run.levelDistance - 3 : !shutters || d < run.litTo || i === 0
  if (shutters && i % 20 === 3) {
    a.box('iron', 0, 10.83, d, 16.1, .35, .45)
    a.panel('silver', 0, 10.94, d - .31, 9.48, 3.52)
    for (const s of [-1, 1]) a.box('iron', s * 7.75, 6.5, d, .24, 12.5, .36)
  }
  for (const side of [-1, 1]) {
    if (shutters) {
      shutter(a, d - 4.5, side, glowing, true)
      shutter(a, d + 4.5, side, glowing && d + 5 < run.litTo, true)
    } else if (run.level === 21) {
      a.box('wood', side * 7, 4, d, .68, 12, .68)
      a.box('rust', side * 10, 6, d, 4, 16, 17, 0xb59570)
      a.beam('wood', side * 7, 9, d, side * 12, 1, d + 11, .43)
    } else if (i % 2 === (side > 0 ? 1 : 0)) {
      shutter(a, d, side, glowing, false)
      a.model('chaat_sign', side * 8.25, -.5, d - 5.5, .85, -side * .49)
    } else {
      a.cylinder('wood', side * 7.4, 4.6, d, .14, 12.4)
      a.panel('awning', side * 7.4, 5.7, d, 2.4, 5, -.32 * side)
    }
  }
  if (i % 2 === 1 || closing) {
    const h = d % 360 > 45 && d % 360 < 132 ? 15 : 11.3
    const lit = a.reduced ? (glowing ? 6 : 0) : Math.round(Math.min(6, Math.max(0,
      (closing ? d - run.levelDistance + 8 : run.litTo - d + 6) / 2)))
    festoon(a, d, h, 1.7, closing && i % 2 ? 0xff8568 : gold, lit)
  }
}
