import { finishDistance, lapsPerLevel, levelLength, levels, levelsPerChapter, segmentAt } from './levels.ts'
import { bulletin } from './murge.ts'
export { finishDistance, levelLength, levels, levelsPerChapter, type Level } from './levels.ts'

export const lapsPerChapter = levelsPerChapter * lapsPerLevel
export const chapterLength = levelsPerChapter * levelLength
// Decorative only. Give the effect room to fade before a fork, well or tunnel.
export function timeGate(lap: number) {
  const index = lap % lapsPerLevel
  const level = Math.floor(lap / lapsPerLevel)
  if (level === 0 && index === 0) return 141
  if (level === 23 || level === 29 || level === 16) return Infinity
  return index === 1 + level % 3 ? 351 : Infinity
}

export type Place = 'delhi' | 'highway' | 'baoli' | 'chambal' | 'indore' | 'narmada'
export type Biome = Place | 'shivalik'
type Line = readonly [at: number, words: string, meaning: string]
export interface Chapter {
  id: Place
  name: string
  where: string
  lines: readonly Line[]
  tape: { title: string; text: string }
}

function radio(chapter: number): Line[] {
  return Array.from({ length: levelsPerChapter }, (_, i) => [chapter * chapterLength + i * levelLength + 16, ...bulletin[chapter * levelsPerChapter + i]])
}

export const chapters: readonly Chapter[] = [
  {
    id: 'delhi', name: 'Dilli', where: 'Ring Road, Delhi',
    lines: radio(0),
    tape: { title: 'Side A: Dilli', text: 'It came through the same crack he did. By evening everybody at the bus stop was shorter. My husband said it was the heat. Then he laid an egg.' },
  },
  {
    id: 'highway', name: 'Purani Highway', where: 'Agra road',
    lines: radio(1),
    tape: { title: 'Side B: Highway', text: 'We walked beside the trucks because none of us could reach the pedals. A driver shared his last packet of seeds with forty people. Nobody went hungry.' },
  },
  {
    id: 'baoli', name: 'Baoli', where: 'An old stepwell, Rajasthan',
    lines: radio(2),
    tape: { title: 'Side A: Baoli', text: 'At the bottom of the stepwell there was one egg that wasn\u2019t ours. Too big, and warm. Nobody asked whose it was. We took turns.' },
  },
  {
    id: 'chambal', name: 'Aakhri Train', where: 'Rail yard, Chambal',
    lines: radio(3),
    tape: { title: 'Side B: Yard', text: 'The guard waved his green flag at an empty line, folded it, and tucked it under his wing. Then he carried the warm egg for nine kilometres.' },
  },
  {
    id: 'indore', name: 'Raat ka Bazaar', where: 'Night food market, Indore',
    lines: radio(4),
    tape: { title: 'Side A: Bazaar', text: 'We fixed the bulbs before we left. Somebody asked who they were for. Somebody else said: she doesn\u2019t like the dark.' },
  },
  {
    id: 'narmada', name: 'Narmada', where: 'Bagh, in the Narmada valley',
    lines: radio(5),
    tape: { title: 'Side B: Narmada', text: 'His time was trying to make everyone like him. Teeth, tails, all of it. With us it got as far as chicken and gave up. With the egg, it went all the way.' },
  },
]

export const journeyLaps = chapters.length * lapsPerChapter
export const journeyEnd = (levels.length - 1) * levelLength + finishDistance

export function chapterAt(distance: number) {
  return Math.max(0, Math.min(chapters.length - 1, Math.floor(distance / chapterLength)))
}

export function profileFor(lap: number) {
  return segmentAt(lap)?.profile ?? 0
}

export interface Journey {
  reached: number
  unlocked: number
  tapes: number
  home: boolean
  stars: number[]
  best: number[]
  bills: number[]
}
const key = 'vana.safar.4'
// Older saves stay where they are. Their stars, tapes and unlocks carry over;
// times and points came from a game where smashing didn't count.
const earlier = ['vana.safar.3', 'vana.safar.2', 'vana.safar.1']

export function totalStars(journey: Journey) {
  return journey.stars.reduce((n, mask) => n + (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1), 0)
}

export function completeLevel(journey: Journey, index: number, seconds: number, skillMet: boolean, bill: number) {
  const mask = 1 | (seconds <= levels[index].par ? 2 : 0) | (skillMet ? 4 : 0)
  journey.stars[index] |= mask
  journey.best[index] = Math.min(journey.best[index] || Infinity, seconds)
  journey.bills[index] = Math.max(journey.bills[index], bill)
  journey.unlocked = Math.max(journey.unlocked, Math.min(index + 1, levels.length - 1))
  journey.reached = Math.floor(journey.unlocked / levelsPerChapter)
  if (index === levels.length - 1) journey.home = true
  return mask
}

export function loadJourney(): Journey {
  const journey: Journey = { reached: 0, tapes: 0, home: false, unlocked: 0,
    stars: levels.map(() => 0), best: levels.map(() => 0), bills: levels.map(() => 0) }
  try {
    const current = localStorage.getItem(key)
    const save = JSON.parse(current ?? earlier.map(old => localStorage.getItem(old)).find(Boolean) ?? 'null')
    if (Number.isInteger(save?.reached) && save.reached >= 0 && save.reached < chapters.length &&
      Number.isInteger(save.tapes) && save.tapes >= 0 && save.tapes < 1 << chapters.length) {
      journey.tapes = save.tapes
      journey.home = save.home === true
      // Old saves unlocked chapters, not stars. Keep that head start without inventing records.
      const first = save.reached * levelsPerChapter
      journey.unlocked = journey.home ? levels.length - 1 :
        Number.isInteger(save.unlocked) && save.unlocked >= first && save.unlocked < levels.length ? save.unlocked : first
      journey.reached = Math.floor(journey.unlocked / levelsPerChapter)
      for (let i = 0; i <= journey.unlocked; i++) {
        const mask = save.stars?.[i]
        if (Number.isInteger(mask) && mask >= 1 && mask <= 7 && (mask & 1)) journey.stars[i] = mask
        if (!current) continue
        const seconds = save.best?.[i], bill = save.bills?.[i]
        if (Number.isFinite(seconds) && seconds > 0) journey.best[i] = seconds
        if (Number.isSafeInteger(bill) && bill > 0) journey.bills[i] = bill
      }
    }
  } catch { /* A missing or damaged save starts the journey again. */ }
  return journey
}

export function storeJourney(journey: Journey) {
  try { localStorage.setItem(key, JSON.stringify(journey)) } catch { /* Session only. */ }
}
