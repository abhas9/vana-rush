import type { Biome } from './safar'

export const layers = ['rain', 'fire', 'night', 'dawn', 'flowers', 'powder', 'festival', 'fireflies', 'moon'] as const
export type Layer = typeof layers[number]

// One roadside rule. Rows repeat every `every` metres unless `at` pins them to spots in the lap.
export interface Row {
  models: readonly string[]
  every?: number
  at?: readonly number[]
  x: readonly [number, number]
  side?: -1 | 1
  turn: 'road' | 'along' | 'any' | 'across'
  scale?: readonly [number, number]
  chance?: number
  sink?: number
  // Hangs over the running line, so it dissolves near the camera.
  over?: boolean
}

export interface Look {
  layers: Partial<Record<Layer, number>>
  rift: number       // How badly time is broken here, 0 to 1.
  dust: number       // How much road dust sticks to the Rex.
  plain: number      // 0 keeps the hill, 1 levels the ground beside the road for buildings.
  green: number      // Share of the forest that is left.
  clear?: readonly [number, number]  // Metres from the centre kept free of trees and boulders.
  paint: number      // 0 bare, 1 lane markings, 2 railway line.
  lamps: number      // Lit windows after dark.
  tint: number       // Colour of roadside flowers.
  field: readonly [number, number, number, number]  // Ground cover beyond the verge: linear colour and strength.
  glare?: readonly [number, number, number]  // The painted sun or moon: panorama u, v and how hard it shines.
  leaf: number       // Tint of the big-leaved plants at the roadside.
  air: number        // Haze colour.
  haze: number
  sun: number
  skins: Partial<Record<'rock' | 'arch', string>>
  rows: readonly Row[]
}

const wrecks = ['auto', 'tuk', 'ambassador', 'tuk'] as const
const kerbs: Row = { models: ['kerb'], every: 3.05, x: [5.72, 5.8], turn: 'along', chance: .66, sink: .04 }
const debris: Row = { models: ['rubble', 'slab', 'rubble'], every: 13, x: [6.6, 8], turn: 'any', chance: .62, scale: [.7, 1.25], sink: .1 }
const trees: Row = { models: ['banyan'], every: 41, x: [15, 18], turn: 'across', scale: [.8, 1.15], chance: .8, sink: .5 }

export const looks: Record<Biome, Look> = {
  shivalik: {
    layers: {}, rift: 0, dust: 0, plain: 0, green: 1, paint: 0, lamps: .5, tint: 0xffffff, air: 0, haze: 1, sun: 1, field: [0, 0, 0, 0], leaf: 0xeaffb4, skins: {}, rows: [
      { models: ['house'], at: [62, 172, 262], x: [15, 16.5], turn: 'road', side: -1, sink: 1.1 },
      { models: ['tank'], at: [44, 183, 300], x: [21, 24], turn: 'any', side: -1, sink: 5 },
      { models: ['tank'], at: [92, 214], x: [22, 25], turn: 'any', side: 1, sink: 6 },
      { models: ['ambassador', 'auto', 'tuk', 'truck'], at: [30, 116, 149, 215, 320], x: [7.7, 8.4], turn: 'any', sink: .15 },
      { models: ['pole'], every: 44, x: [7.6, 8], side: -1, turn: 'along', chance: .7, sink: .5 },
      { models: ['radio_sign'], at: [140, 240], x: [6.7, 7], side: 1, turn: 'across' },
    ],
  },
  delhi: {
    layers: { dawn: .55, flowers: .25, powder: .4 }, rift: 0.62, dust: 0.18, plain: 1, green: .36, clear: [9, 60], paint: 1, lamps: 0, tint: 0xffffff, air: 0xd9b9a3, haze: 1.25, sun: .92,
    field: [.09, .115, .05, .55], leaf: 0x93a172, glare: [.53, .62, .16], skins: { rock: 'tuk', arch: 'truss' }, rows: [
      { models: ['flats', 'flats', 'office', 'shops'], every: 17.5, x: [17.5, 19], side: -1, turn: 'road', chance: .94, sink: .5 },
      { models: ['flats', 'office', 'flats'], every: 19, x: [27, 30], side: 1, turn: 'road', chance: .9, sink: .5 },
      { models: ['metro'], every: 18, x: [14.5, 14.5], side: 1, turn: 'along', sink: .6 },
      { models: ['overpass'], at: [146, 262], x: [0, 0], side: 1, turn: 'across', over: true },
      { models: ['gantry_delhi'], at: [33, 225], x: [0, 0], side: 1, turn: 'across', over: true },
      kerbs, debris, { ...debris, every: 9, x: [9.5, 12.5], side: -1, scale: [1, 1.9] },
      { models: wrecks, every: 12.5, x: [7.2, 9], turn: 'any', chance: .72, sink: .12 },
      { models: ['truck'], every: 61, x: [9.4, 9.8], side: -1, turn: 'any', sink: .12 },
      { models: ['lamp'], every: 27, x: [6.5, 6.7], turn: 'road', chance: .85, sink: .3 },
      { models: ['caution'], at: [20, 128], x: [6.5, 6.7], side: 1, turn: 'across' }, { models: ['radio_sign'], at: [182, 300], x: [6.7, 7], turn: 'across', side: -1 },
      { ...trees, every: 43, x: [14, 15.5], scale: [.7, .9], side: -1 },
    ],
  },
  highway: {
    layers: { flowers: 1, powder: .5 }, rift: 0.5, dust: 0.6, plain: .85, green: .3, clear: [7.5, 13], paint: 1, lamps: 0, tint: 0xffe23a, air: 0xe3cf9a, haze: .8, sun: 1.12,
    field: [.62, .46, .035, .9], leaf: 0xa9b070, glare: [.56, .72, .12], skins: { rock: 'ambassador', arch: 'truss' }, rows: [
      { ...kerbs, chance: .4 }, { ...debris, every: 21, chance: .5 },
      { models: ['truck', 'ambassador', 'truck', 'auto'], every: 19, x: [8.7, 9.6], turn: 'any', chance: .8, sink: .15 },
      { models: ['pylon'], every: 58, x: [25, 25], side: -1, turn: 'along', scale: [1.1, 1.1], sink: .5 },
      { models: ['pylon'], every: 58, x: [38, 38], side: 1, turn: 'along', scale: [1.1, 1.1], sink: .5 },
      { models: ['house', 'shops'], every: 47, x: [16, 18], turn: 'road', chance: .8, sink: .3 },
      { models: ['dhaba_sign'], every: 47, x: [6.7, 7.2], turn: 'across', chance: .55 },
      { models: ['gantry_highway'], at: [33, 139, 329], x: [0, 0], side: 1, turn: 'across', over: true },
      { models: ['pole'], every: 30, x: [7.3, 7.6], side: 1, turn: 'along', sink: .3 },
      { models: ['tank'], at: [190], x: [26, 28], turn: 'any', side: 1, sink: 1 }, trees,
    ],
  },
  baoli: {
    layers: { rain: 1 }, rift: 0.6, dust: 0, plain: .7, green: .34, clear: [6.4, 23], paint: 0, lamps: 0, tint: 0xffffff, air: 0x7d9691, haze: 1.05, sun: .95, field: [.2, .19, .11, .8], leaf: 0x8fa583, skins: {}, rows: [
      { models: ['terrace'], every: 12, x: [8.9, 8.9], turn: 'road', sink: 1.6 },
      { models: ['terrace'], every: 12, x: [15.6, 15.6], turn: 'road', sink: -6.2, chance: .92 },
      { models: ['caution'], at: [60, 200], x: [6.2, 6.4], side: 1, turn: 'across' },
      { ...trees, x: [23, 26], sink: -9 },
    ],
  },
  chambal: {
    layers: { fire: 1 }, rift: 0.78, dust: 0.7, plain: .92, green: .26, clear: [6.4, 26], paint: 2, lamps: .3, tint: 0xffffff, air: 0x9d5a4a, haze: 1, sun: 1.05,
    field: [.36, .2, .085, .8], leaf: 0x9b8a5c, glare: [.365, .75, .5], skins: { rock: 'divider', arch: 'truss' }, rows: [
      { ...debris, every: 17, x: [6.7, 7.4] }, { ...debris, every: 12, x: [12.4, 14.4], scale: [1.1, 2.1], chance: .8 },
      { models: ['coach'], every: 26.5, x: [10.2, 10.2], side: -1, turn: 'along', sink: .1, chance: .86 },
      { models: ['coach'], every: 26.5, x: [16.5, 16.5], side: 1, turn: 'along', sink: .1, chance: .7 },
      { models: ['track'], every: 6, x: [10.2, 10.2], side: -1, turn: 'along' },
      { models: ['track'], every: 6, x: [9.4, 9.4], side: 1, turn: 'along' },
      { models: ['station'], every: 58, x: [25, 25], side: 1, turn: 'road', sink: .4 },
      { models: ['station'], every: 64, x: [19.5, 19.5], side: -1, turn: 'road', sink: .4 },
      { models: ['station_sign'], every: 74, x: [6.7, 6.9], turn: 'across' },
      { models: ['pole', 'lamp'], every: 24, x: [6.8, 7], side: 1, turn: 'road', sink: .3 },
      { models: ['gantry_south'], at: [33, 139, 329], x: [0, 0], side: 1, turn: 'across', over: true },
      { models: ['tank'], every: 120, x: [27, 29], side: -1, turn: 'any', sink: .5 }, { ...trees, every: 53, x: [20, 23] },
    ],
  },
  indore: {
    layers: { night: 1, festival: 1, fireflies: .35 }, rift: 0.85, dust: 0.2, plain: 1, green: .2, clear: [6.2, 60], paint: 0, lamps: 1.25, tint: 0xffffff, air: 0x2b2c4d, haze: 1, sun: 1.15,
    field: [.12, .1, .095, .8], leaf: 0x6f8577, glare: [.5, .87, .4], skins: { rock: 'paan', arch: 'truss' }, rows: [
      { models: ['bazaar', 'bazaar', 'bazaar', 'shops'], every: 10.8, x: [11.9, 12.4], turn: 'road', chance: .96, sink: .75 },
      { ...kerbs, chance: .85 }, { ...debris, every: 23, x: [6.5, 6.9], scale: [.5, .8] },
      { models: ['paan', 'tuk', 'auto', 'paan'], every: 15.5, x: [6.7, 7], turn: 'road', chance: .7, sink: .05 },
      { models: ['chaat_sign'], every: 39, x: [6.3, 6.5], turn: 'across', chance: .8 },
      { models: ['pole'], every: 28, x: [6.5, 6.6], side: -1, turn: 'along', sink: .3 },
      { models: ['tank'], every: 90, x: [27, 30], turn: 'any', sink: 1 },
      { models: ['gantry_south'], at: [139], x: [0, 0], side: 1, turn: 'across', over: true },
    ],
  },
  narmada: {
    layers: { dawn: 1, flowers: .7, powder: .5 }, rift: 1, dust: 0.1, plain: .3, green: .75, paint: 0, lamps: .6, tint: 0xfff2dc, air: 0xe7c6a0, haze: .95, sun: 1.1,
    field: [.13, .17, .06, .6], leaf: 0xb2b57c, glare: [.3, .63, .42], skins: { rock: 'boat' }, rows: [
      { ...debris, models: ['slab'], every: 29 },
      { models: ['boat'], every: 33, x: [7.7, 8.6], turn: 'any', chance: .75, sink: .1 },
      { models: ['house'], every: 52, x: [13.6, 14.6], side: -1, turn: 'road', chance: .85, sink: .5 },
      { models: ['mast'], at: [322], x: [17, 17], side: -1, turn: 'any', sink: 1 },
      { models: ['radio_sign'], at: [150, 290], x: [6.6, 6.8], side: 1, turn: 'across' }, trees,
    ],
  },
}
