import type { Art } from './routeArt'
import type { Run } from './run'

const sides = [-1, 1] as const
const sandstone = 0xffce9f, coping = 0xffe8bf, wetStone = 0x77949d
const foam = 0xbfe3de, amber = 0xffbf69

// A lip, a curtain and broken white water at its foot. The chute is on the
// outside of the channel; even the splash stays off the landing line.
function spill(a: Art, side: number, x: number, d: number, top: number, width: number) {
  a.rock('earth', side * (x + 1.41), top - .51, d, 3.1, 1.18, width * 1.34, wetStone)
  a.falls(side * (x - .26), top, d, width)
  for (const edge of sides) {
    const z = d + edge * width * .32
    a.glow(side * (x - .56), .32, z, 2.3 + .5 * width, 2.4, foam)
  }
}

function basin(a: Art, side: number, d: number, y: number, tint: number) {
  const x = side * 13
  a.cylinder('stone', x, y - 4, d, 4.95, 8, sandstone)
  a.cylinder('plaster', x, y, d, 5.18, .26, coping)
  a.cylinder('water', x, y + .14, d, 4.72, .13, tint)
}

function firstRain(a: Art, d: number, i: number, section: number) {
  const bank = section % 2 ? 1 : -1
  const end = i >= 96
  for (const side of sides) {
    const near = side === bank
    const x = near ? 10 : 17
    const lip = near ? 1.15 + .32 * section : .46
    // The broken outer parapet never breaks the continuous inner coping.
    for (const half of sides) {
      const z = d + half * 4.5
      a.box('stone', side * 7.25, -1.34, z, 1.15, 3.12, 9.05, sandstone)
      a.box('plaster', side * 7.25, .26, z, 1.31, .19, 9.05, coping)
      a.box('stone', side * x, lip - 4, z, 2.8, 8, 9.05, sandstone)
      a.box('water', side * x, lip, z, 1.8, .13, 9.05, section < 2 ? 0x618b88 : 0x489aa8)
      a.box('plaster', side * (x - 1.24), lip + .08, z, .65, .31, 9.05, coping)
      if (near && (i + half) % 3 === 0) a.ivy(side * (x - 1.64), lip + .26, z, 5.76, 2, -side * Math.PI / 2)
      if ((i + side + half) % 4) a.box('brick', side * (x + 1.35), lip + .58, z, .92, 1.3, 7.8, 0xffd8b9)
    }
    if (near) {
      if (i % 3 === 2 || end) spill(a, side, 8.6, d, lip + .18, end ? 6 + (i - 96) * 2 : .38 + .34 * section)
      if (!(i % 3)) {
        a.box('stone', side * 12, lip - 1.4, d, 5, 9, 3.2, sandstone)
        a.box('plaster', side * 12, lip + 3.1, d, 5.7, .45, 4, coping)
      }
    } else if (end && i < 99) {
      basin(a, side, d, 1.1 - .56 * (i - 96), 0x56a6b2)
    } else {
      a.box('stone', side * 12, -4.8, d, 9.2, 7.4, 18.1, section < 2 ? 0xffe1b2 : wetStone)
      if (section > 1) a.box('water', side * 12, -.8 + section * .18, d, 8.7, .64, 18.1, 0x477f8b)
      if (i % 4 === 1) a.model('terrace', side * 19.8, -3.4, d, 1.36, -side * Math.PI / 2)
    }
  }
}

function threeRipples(a: Art, d: number, i: number, section: number) {
  const side = section === 1 || section === 3 ? 1 : -1
  const j = i % 20
  if (j === 3 || j === 16) {
    // Three stepped spill bowls lead the eye down towards the landing pools.
    for (let k = 0; k < 3; k++) {
      const x = -side * (11.8 - 1.98 * k), z = d + k * 4.2, y = 11.9 - k * 3.45
      a.cylinder('stone', x, y / 2 - 2, z, 1.34, y + 4, sandstone)
      a.cylinder('brick', x, y - .52, z, 2.29, 1.2, coping)
      a.cylinder('plaster', x, y, z, 2.49, .42, coping)
      a.cylinder('water', x, y + .24, z, 2.31, .1, 0x65b4be)
      if (k < 2) spill(a, -side, Math.abs(x) - 2.2, z, y + .24, 1.37)
    }
  }
  if (i >= 96) {
    for (const s of sides) {
      a.box('water', s * 18, -.62, d, 19, 1.6, 18.1, 0x508d99)
      if (i < 98) basin(a, s, d, .14, 0x81bdbf)
      if (i === 98) {
        a.box('stone', s * 12, 2, d, 6.5, 15, 2, sandstone)
        a.box('wood', s * 11, 5.65, d - 1.3, 5.3, 7, .55, 0xffc98c)
        a.box('plaster', s * 12, 9.5, d, 7.5, .6, 4, coping)
        spill(a, s, 8.5, d, 2.1, 3)
      }
    }
    return
  }
  // The second flight meets the *valley* of the first. A solid tread, not
  // a diagonal plank, keeps the sawtooth legible in profile on the drops.
  const count = a.reduced ? 5 : 7
  for (let tier = 0; tier < 2; tier++) {
    for (let k = 0; k < count; k++) {
      const y = 4.8 * (tier + (tier ? k + 1 : count - k) / count)
      for (const half of sides) {
        const z = d + half * (k + .5) * 9 / count
        a.box(tier ? 'brick' : 'stone', side * (9.8 + tier * 3.65), y / 2 - 2.5, z, 3.7, y + 5, 9 / count + .04, tier ? 0xffe1c2 : sandstone)
      }
    }
  }
  a.box('plaster', side * 11.74, 4.55, d, 1.12, .52, 18.1, coping)
  a.box('stone', side * 18, 1, d, 6.2, 17, 18.1, sandstone)
  a.ivy(side * 14.68, 9.55, d + 3.1, 9.6, 3.65, -side * Math.PI / 2)
  if (section >= 2 || i % 4 < 2) a.model('terrace', side * 16.7, 7.1, d, 1.48, -side * Math.PI / 2)
  if (j % 5 >= 1 && j % 5 <= 3) {
    const step = j % 5 - 1
    basin(a, -side, d, 1.05 - .46 * step, [0x387a88, 0x459eb1, 0x83ccce][step])
    if (step === 2) {
      a.box('brick', -side * 20, -1.5, d, 5.2, 10, 9, 0xffe8c5)
      spill(a, -side, 17.2, d, 3.6, 2.7)
    }
  }
}

function serviceBridge(a: Art, d: number) {
  for (const side of sides) {
    a.box('stone', side * 9.6, 4.1, d, 2.6, 19, 3.7, sandstone)
    a.box('wood', 0, 15.3, d + side * 1.3, 22, .19, .23, coping)
    for (let n = -4; n <= 4; n++) a.box('iron', n * 2.5, 14.64, d + side * 1.3, .13, 1.5, .13, wetStone)
  }
  a.box('wood', 0, 13.8, d, 22.5, .54, 3, coping)
}

function spillway(a: Art, d: number, i: number, section: number) {
  if (i === 31 || i === 87) serviceBridge(a, d)
  for (const side of sides) {
    if (i > 97) {
      a.box('water', side * 19, -.6, d, 21, 1.64, 18.1, 0x55adbb)
      continue
    }
    const active = section === 0 || section === 4 || side === (section % 2 ? -1 : 1)
    const top = active ? 5.1 + section * .47 : 2.65
    a.box('brick', side * 13, top / 2 - 3.5, d, 6.5, top + 7, 18.1, 0xffe7cd)
    a.box('stone', side * 13, top, d, 7.25, .55, 18.1, coping)
    a.ivy(side * 9.19, top + .36, d + 4, 6, 2.9, -side * Math.PI / 2)
    for (const half of sides) {
      const z = d + half * 4.5
      a.box('water', side * 8.2, -.57, z, 2.9, 1.58, 9.1, 0x368599)
      a.box('stone', side * 6.74, -.74, z, .61, 2.35, 9.1, wetStone)
      a.box('plaster', side * 6.74, .43, z, .78, .19, 9.1, coping)
      a.box('wood', side * 8.8, top * .5, z - 3.6, 1.15, top + 3, 1.2, 0xffcb89)
      a.box('iron', side * 8.8, top - .24, z - 3.6, 1.28, .52, 1.33, wetStone)
      a.beam('wood', side * 8.85, .3, z - 3.55, side * 9.95, top, z - .86, .45, 0xffcd94)
      if (active || half === side) {
        a.box('dark', side * 9.66, top * .48, z + 1, .3, top * .79, 4.4, 0x302624)
        spill(a, side, 8.95, z + 1, top * .7, 2.1 + section * .35)
      }
    }
    if (i === 97) {
      for (let k = 0; k < 5; k++) a.beam('water', side * 8.3, 1, d - 8, side * (10 + k * 1.4), 2 + k * .56, d - 6 + k, .21, foam)
    }
  }
}

function blueCurrent(a: Art, d: number, i: number, section: number) {
  if (i % 20 === 3 || i % 20 === 15) {
    a.box('stone', 0, 12, d, 24, 1, 3.1, wetStone)
    a.box('water', 0, 13, d, 23.9, 1.1, 3, 0x3b9ec9)
    a.box('plaster', 0, 13.67, d, 24.4, .24, 3.35, coping)
    for (const side of sides) {
      a.box('stone', side * 9.7, 4.8, d, 1.94, 14, 2.7, wetStone)
      a.beam('stone', side * 9.7, 7, d, side * 5.2, 12, d, 1.2, wetStone)
      spill(a, side, 8.48, d, 13.32, 2.85)
    }
  }
  for (const side of sides) {
    const height = side === (section % 2 ? -1 : 1) ? 1.6 + .55 * section : .74
    for (const half of sides) {
      const z = d + half * 4.5
      a.box('water', side * 17, -.53, z, 19.5, 1.7, 9.1, 0x247fac)
      a.box('stone', side * 7.26, -.65, z, .61, 2.18, 9.1, wetStone)
      if (i < 94) {
        a.box('stone', side * 17.6, height - .58, z, 8.5, .94, 9.1, 0x8ba5ad)
        a.box('water', side * 17.6, height, z, 8.45, .38, 9.1, 0x379bbb)
        a.box('plaster', side * 13.35, height, z, .48, .69, 9.1, coping)
      }
      a.box('light', side * 9, .39, z, .13, .13, 9.1, 0x92e2ed)
      if (i < 94) a.box('light', side * 12.4, .39, z, .13, .13, 9.1, 0x92e2ed)
      else if (i < 96) {
        const x = 9 + 3.4 * (1719 - i * 18 + d - z) / 36
        a.beam('light', side * (x + .425), .39, z - 4.5, side * (x - .425), .39, z + 4.5, .13, 0x92e2ed)
      }
    }
    if (i < 94) {
      a.box('stone', side * 17.4, height - 5.8, d, 5.9, 10.8, 3.2, sandstone)
      a.beam('light', side * 13.1, height + .26, d - 9, side * 13.1, height + .26, d + 9, .12, 0xafeef4)
    }
  }
  if (i === 97) {
    a.cylinder('stone', -15, 5, d, 4.2, 20, sandstone)
    for (const y of [1, 10.5, 14.8]) a.cylinder('plaster', -15, y, d, 4.85, .66, coping)
    a.cylinder('water', -15, 15.18, d, 4.6, .24, 0x4ebad4)
    spill(a, -1, 10.25, d, 10.86, 3.6)
  }
}

function railShelf(a: Art, d: number, i: number, on: boolean) {
  a.box('stone', -14, -3.6, d, 13, 7.75, 18.1, 0xffdbaf)
  for (const x of [-11.42, -9.78]) a.box('rust', x, .57, d, .15, .26, 18.1)
  for (let k = -8; k <= 8; k += 2) a.box('wood', -10.6, .34, d + k, 3.5, .21, .45, sandstone)
  if (i !== 98) return
  a.cylinder('iron', -8.4, 2.8, d, .2, 7, wetStone)
  a.box('dark', -8.4, 6.4, d, 1.35, 3, .85, 0x1d2c32)
  a.cylinder('light', -8.4, 7, d - .5, .46, .2, on ? 0xff6a38 : 0x913a26, 0, 0, Math.PI / 2)
  a.cylinder('iron', -8.4, 5.8, d - .5, .46, .2, 0x546363, 0, 0, Math.PI / 2)
}

function cloudburst(a: Art, d: number, i: number, section: number, on: boolean) {
  if (i >= 96) {
    railShelf(a, d, i, on)
    return
  }
  const descent = i % 20 >= 10 && i % 20 <= 14
  for (const side of sides) {
    const top = 21 + section * 2.6 + (descent ? 7 : 0)
    const outlet = descent ? (15 - i % 20 + side) % 3 : (i + Math.floor(i / 3) + section) % 3
    a.box('brick', side * 21, top / 2 - 4, d, 7.5, top + 8, 18.1, 0xb8c1bc)
    a.box('stone', side * 14.5, top / 2 - 4, d + 7, 6.7, top + 8, 3.2, sandstone)
    a.box('water', side * 12, -.6, d, 8, 1.72, 18.1, 0x266775)
    for (const s of sides) a.box('stone', side * 7.81, -.57, d + s * 4.5, .76, 2.03, 9.1, wetStone)
    for (let tier = 0; tier < 3; tier++) {
      const y = 5.3 + tier * 6.7 + section * .59, x = 10.8 + tier * 1.85
      const z = d + (tier - 1) * 2.7 * side
      a.box('stone', side * (x + 3.1), y, z, 7.6, 1.2, 12.2, sandstone)
      a.box('plaster', side * x, y + .45, z, 2.1, .53, 12.65, coping)
      if (tier !== outlet) a.ivy(side * (x - 1.18), y + .85, z, 9.8, 4.3, -side * Math.PI / 2)
      for (const end of sides) {
        a.box('stone', side * x, y - 3.8, z + end * 4.55, 1.48, 7.7, 1.45, sandstone)
        a.box('plaster', side * x, y - 1.2, z + end * 4.55, 2.15, 1.3, 2.55, coping)
      }
      if (tier === outlet && (descent || (i + side) % 3 === 0)) {
        const width = descent ? 4.6 : 1.8
        a.box('stone', side * (x + 9.4) / 2, y + .52, z, x - 8.9, .47, width + .65, sandstone)
        a.box('water', side * (x + 9.4) / 2, y + .84, z, x - 9.4, .23, width, 0x68bbcc)
        spill(a, side, 9.25, z, y + .82, width)
      }
    }
    a.box('iron', side * 9.25, 1.05, d + 6.8, .72, 3.15, .76, wetStone)
    a.lantern(side * 9.25, 2.94, d + 6.8, amber)
  }
}

function reach(a: Art, side: number, d: number, y: number, tint: number) {
  for (const offset of [-6, 0, 6]) a.riverBank(side, d + offset, y, tint)
}

function marbleCliff(a: Art, side: number, d: number, x: number, height: number) {
  const tilt = .07 * Math.sin(d * .47 + side)
  a.rock('marble', side * (x + 8), height * .31 - 2, d, 13, height * 1.65 + 11, 24, 0xdce7e5, tilt, -.14)
  a.rock('earth', side * (x + 4.8), -3, d, 10, 14, 20, wetStone)
  // Quarry-like vertical fractures interrupt the long, tilted bedding planes.
  for (let k = -1; k <= 1; k++) {
    const z = d + k * 5.65, h = height * (.73 + .19 * Math.sin(z * .6))
    const face = side * (x + 1.2 + Math.sin(z * 1.4))
    a.rock('marble', face, h * .44 - 3, z, 6.4, h * 1.47 + 9, 9.6, k ? 0xe7f5f1 : 0xffedd9, tilt, .15 * k, side * .09)
    if (k === 0) a.ivy(face - 3.08 * side, h * .77, z, 6.52, 6.4, -side * Math.PI / 2)
  }
  if (a.reduced) return
  for (let k = 0; k < 2; k++) {
    const y = height * (.2 + .28 * k)
    a.rock('marble', side * (x + 2.2), y, d, 9.6, 5.8, 13.8, k ? 0xc5d9db : 0xe4c6a1, .16 * side, 0, tilt * 2.5)
  }
}

function marbleRocks(a: Art, d: number, i: number, section: number) {
  const j = i % 20
  for (const side of sides) {
    const shelf = side === (section === 0 || section === 2 ? -1 : 1)
    const split = j >= 7 && j <= 11
    const open = i >= 94 || (split && !shelf) || (section === 1 && side > 0) ||
      ((section === 2 || section === 3) && !shelf && j % 8 < 6)
    reach(a, side, d, -.73, 0x377c82)
    if (!open) {
      const x = split ? 15 : 11.9 + section * .53
      marbleCliff(a, side, d, x, (split ? 10 : 22) + 5 * Math.cos(i * 1.9 + side))
      if (split) a.rock('marble', side * 14.3, -1.9, d, 8, 7.4, 19, coping)
    } else if (i % 3 === 1) {
      a.rock('marble', side * 32, -11, d, 19, 37, 21, 0xcadfdc, .16 * side, .58)
    }
    if (i >= 94) {
      const x = 10 + (99 - i) * 1.3
      a.beam('water', side * (x + .65), -.66, d - 9, side * (x - .65), -.66, d + 9, .44, foam)
      a.rock('marble', side * x, -.46, d, 2.7, 1.3, 7, foam, .03, .13 * side)
    }
  }
}

function reeds(a: Art, side: number, d: number, x: number) {
  a.rock('earth', side * x, -.64, d, 4.2, 2.35, 5.3, 0xffda99)
  for (let k = -2; k <= 2; k++) {
    const h = 2.2 + .75 * Math.sin(d + k * 4)
    const tip = side * (x + .48 * k)
    a.beam('cloth', side * x, -.15, d + k * .4, tip, h, d + k, .09, k % 2 ? 0xb2af5b : 0x74985e)
    if (k % 2) a.cylinder('wood', tip, h, d + k, .13, .68, 0xffbe6a)
  }
}

function cataract(a: Art, side: number, d: number, height: number) {
  a.rock('earth', side * 19, -2, d, 14, height * 2 + 5, 19, 0x87978d, 0, .21)
  for (let k = -1; k <= 1; k++) {
    const z = d + 4 * k, x = 11.6 + Math.cos(d + k), top = height - .38 * Math.abs(k)
    a.rock('earth', side * (x + 3.4), top - 2.7, z, 7.9, 6.5, 7, 0x89978e)
    spill(a, side, x, z, top, 4.2)
    a.rock('earth', side * (x - 1.22), -.68, z, 3.8, 1.95 + .4 * k, 4.5, wetStone, -.16 * side)
  }
}

// The round marks are sunk into a cut face pointing back up the road.
// Unequal sizes and chipped rims keep them distinct from playable rings.
function fossilBed(a: Art, side: number, d: number) {
  a.box('earth', side * 14.8, 1.5, d + 2.6, 9.6, 15, 7.1, 0xffc28a)
  a.box('earth', side * 14.8, 5.8, d - 1, 9.4, 5.4, .94, 0xedb588)
  a.rock('earth', side * 15.8, 8.9, d, 12.1, 3.1, 7.5, sandstone)
  for (let k = 0; k < 5; k++) {
    const x = side * (11.5 + k * 1.53), y = 5.7 + Math.sin(k * 2.52) * .98
    const r = .83 + .19 * Math.cos(k * 1.68)
    a.cylinder('earth', x, y, d - 1.51, r, .38, 0x9e694b, 0, 0, Math.PI / 2)
    a.rock('marble', x, y - .06, d - 1.66, r * 1.45, r * 1.61, .68, 0xffe3b2, k * .51)
    if (!a.reduced) a.rock('earth', x + .25, y - r * .65, d - 1.69, r, .61, .49, sandstone, .32 * k)
  }
}

function whitewater(a: Art, d: number, i: number, section: number) {
  const j = i % 20
  if (i >= 96) {
    if (i === 97 || i === 99) fossilBed(a, -1, d)
    a.rock('stone', -15, -2.7, d, 11, 10, 22, sandstone)
    reeds(a, 1, d, 9.8)
    return
  }
  for (const side of sides) {
    const quiet = j >= 12 && j <= 15
    reach(a, side, d, -.08, 0x438c92)
    if (j === 13 && side === (section % 2 ? -1 : 1)) a.model('boat', side * 16, -.77, d, .94, .23)
    if (!quiet && (section === 1 || (i + side) % 3 === 0 || section === 4)) {
      cataract(a, side, d, 4.45 + section + Math.sin(i))
    } else {
      a.rock('earth', side * 14, -1.45, d, 9, 4.6 + section, 13, 0x819b90, .14 * side)
      if (!quiet) reeds(a, side, d - 3, 9.76)
    }
    if (!quiet && j % 2 && !a.reduced) reeds(a, side, d + 5, 9.35)
  }
}

function survey(a: Art, side: number, d: number, platform: boolean) {
  const y = platform ? 2.85 : 1.15
  for (let k = -1; k <= 1; k++) {
    const z = d + k * 6
    a.box('wood', side * 8.3, y / 2 - 1.7, z, .29, y + 3.8, .3, sandstone)
    if (platform) {
      a.box('wood', side * 12.5, -1.4, z, .42, 6.65, .46, sandstone)
      a.beam('wood', side * 8.3, -.65, z, side * 12.5, 1.6, z, .31, coping)
    }
    if (k < 1) {
      a.beam('wood', side * 8.3, y, z, side * 8.3, y, z + 6, .145, coping)
      a.beam('wood', side * 8.3, y - .61, z, side * 8.3, y - .61, z + 6, .12, coping)
    }
  }
  if (!platform) return
  a.box('wood', side * 10.6, 1.61, d, 5, .42, 13.2, coping)
  for (const end of sides) a.beam('wood', side * 10.65, 1.77, d + end * 1.1, side * 10, 4, d, .16, coping)
  a.beam('wood', side * 11.8, 1.77, d, side * 10, 4, d, .16, coping)
  a.box('brass', side * 10, 4.1, d, 1.44, .52, .58, 0xffbe68)
  a.box('iron', side * 9.2, 4.1, d, .28, .68, .67, 0x596a65)
}

function nest(a: Art, d: number) {
  a.cylinder('stone', -12.8, -2.8, d, 4.45, 8.7, sandstone)
  a.cylinder('plaster', -12.8, 1.57, d, 3.63, .12, 0xaa714f)
  for (let k = 0; k < 9; k++) {
    const t = k * 2 * Math.PI / 9
    a.rock('stone', -12.8 + 3.59 * Math.cos(t), 1.52, d + 3.59 * Math.sin(t), 1.89, .94, 2.69, coping, 0, t)
    if (k < 6) a.rock('marble', -12.8 + 1.6 * Math.cos(1.5 * t), 1.78, d + 1.6 * Math.sin(1.5 * t), 1.38, 1.48, 1.42, 0xffdfb3, .42 * Math.sin(t))
  }
  survey(a, -1, d, false)
}

function stoneMemory(a: Art, d: number, i: number, section: number) {
  if (i >= 96) {
    if (i === 97) nest(a, d)
    if (i === 98) {
      a.box('plaster', -8.2, -1.21, d, 3.18, 3, 4.7, 0xad7653)
      a.rock('dark', -7.95, .32, d, .49, .07, .67, 0x573728)
      for (let k = -1; k <= 1; k++) a.rock('dark', -7.95 + .31 * k, .32, d + .49, .18, .08, .65, 0x573728, 0, -k * .59)
    }
    return
  }
  const side = section === 1 || section === 3 ? 1 : -1
  const j = i % 20
  for (let tier = 0; tier < 3; tier++) {
    const top = 1.1 + tier * (2.2 + .39 * section)
    const x = side * (12.7 + tier * 4.3)
    a.box('earth', x, top - 5.5, d, 5.6, 11, 18.1, tier % 2 ? 0xf8ac7d : sandstone)
    a.box('earth', x, top, d, 6.45, .49, 18.1, tier % 2 ? sandstone : coping)
    if (!a.reduced) a.rock('earth', x, top + .1, d + tier * 3, 5.8, 2.8, 4, sandstone, .26, .54)
  }
  if (j === 3 || j === 7 || j === 15 || (section === 4 && j === 11)) fossilBed(a, side, d)
  if (j === 3 || (j === 14 && section === 3)) {
    // The survey canopy shelters the outcrop, never the running surface.
    for (const s of sides) {
      const x = s * 8.3
      a.box('wood', x, 5.6, d, .42, 14.9, .42, coping)
      a.beam('wood', x, 9.5, d, s * 12.4, 12.4, d, .29, sandstone)
      a.box('cloth', s * 13.38, 12.25, d, 12.5, .28, 9, 0xe3a451, -.18 * s)
      a.box('cloth', s * 13.38, 11.77, d - 4.4, 12.5, 1, .23, 0xcb773d, -.18 * s)
      a.beam('wood', x, 12.9, d, s * 19, 11.1, d, .36, coping)
      a.box('wood', s * 19, 4, d, .43, 14.7, .43, coping)
    }
    nest(a, d + 7)
  }
  if (j % 5 < 4) survey(a, side, d, false)
  if (j === 1 || j === 7 || j === 11) survey(a, -side, d, true)
  else if (section % 2) reach(a, -side, d, -1.4, 0x649c9a)
  else a.rock('stone', -side * 15, -3, d, 11, 9, 17, 0xffc99a)
}

function twinTracks(a: Art, d: number, i: number, section: number) {
  const j = i % 20
  const crest = 2.7 + Math.sin(i * .87) * 1.75 + section * .34
  for (const side of sides) {
    const high = side === (section % 2 ? 1 : -1)
    const y = high ? crest : crest * .26
    if (!high) reach(a, side, d, -1.75, 0x387686)
    a.rock('earth', side * 16.5, -5.2, d, 13.4, 11.8 + y * 2, 25, high ? 0xa9ae71 : 0xd9ae79, -.14 * side)
    a.rock('earth', side * 22.5, -7, d + 6, 16, 16 + y * 2.5, 21, 0xeac28b)
    if (high && j % 5 === 2 && i < 94) a.model('banyan', side * 15, y - 1.7, d, .78)
    if (i >= 96) continue
    // A second, narrower strand of pale earth leaves the bank for the crest.
    const fork = high && j > 2 && j < 16
    const offset = fork ? Math.sin((j - 2) * Math.PI / 14) : 0
    a.rock('earth', side * (11.7 + 4.7 * offset), y * offset - .84, d, 5.7, 3.5, 15, 0xf4cd99, -.19 * side)
  }
  if (i === 99) {
    a.rock('stone', -15.5, -1.5, d, 10.7, 14.8, 13, 0xc1a47b)
    a.cylinder('light', -14, 6.1, d, .49, .95, 0xffdc93)
  }
}

function answeringCall(a: Art, d: number, i: number, section: number, on: boolean) {
  const j = i % 20
  for (const side of sides) {
    reach(a, side, d, -.4, 0x518b93)
    if (i >= 95) continue
    if (section === 1 && side < 0) {
      a.rock('stone', -15.4, -4, d, 12, 11.3, 21, sandstone)
      for (let k = 0; k < 3; k++) a.beam('wood', -10 - k, 1, d - 6, -10 - k, 1, d + 6, .87, 0xf3c896)
    } else if (section === 2 && side < 0 && j < 14) {
      marbleCliff(a, side, d, 16.5, 9 + 3 * Math.sin(i))
    } else if ((i + side) % 4 === 0 && i > 5) {
      a.rock('earth', side * 16, -3.5, d, 13, 9.4, 18, 0xc8bc87)
      a.model('banyan', side * 15, -.6, d, .74)
    } else if (i % 3 && section !== 3) {
      a.rock('earth', side * 24, -8.2, d, 15.5, 18.4, 18, 0xd6c5a9)
    }
  }
  // The approach already has the distant transmitter in the painting.
  if (i === 99) {
    const x = -14.5
    a.rock('stone', x, -4, d, 11.5, 14.8, 13, sandstone)
    a.cylinder('stone', x, .73, d, 3.7, 5.25, coping)
    a.model('mast', x, 3.32, d, 1, .3)
    a.box('iron', x + 1.65, 4.46, d - 1.8, .25, 2.5, .25, wetStone)
    a.cylinder('light', x + 1.65, 5.76, d - 1.8, .47, .94, on ? 0xffde92 : 0xe98242)
  }
}

export function landscapeArt(a: Art, run: Run, d: number, i: number) {
  const section = Math.floor(i / 20)
  const on = a.reduced || run.time % 1.6 < 1.12
  switch (run.level) {
    case 10: return firstRain(a, d, i, section)
    case 11: return threeRipples(a, d, i, section)
    case 12: return spillway(a, d, i, section)
    case 13: return blueCurrent(a, d, i, section)
    case 14: return cloudburst(a, d, i, section, on)
    case 25: return marbleRocks(a, d, i, section)
    case 26: return whitewater(a, d, i, section)
    case 27: return stoneMemory(a, d, i, section)
    case 28: return twinTracks(a, d, i, section)
    case 29: return answeringCall(a, d, i, section, on)
  }
}
