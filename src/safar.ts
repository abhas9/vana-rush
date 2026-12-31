import { finishDistance, lapsPerLevel, levelLength, levels, levelsPerChapter, segmentAt } from './levels.ts'
import { isLine, style, type Line as TailLine } from './tailLines.ts'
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

function radio(chapter: number, ...lines: [string, string][]): Line[] {
  return lines.map(([words, meaning], index) => [chapter * chapterLength + index * levelLength + 16, words, meaning])
}

export const chapters: readonly Chapter[] = [
  {
    id: 'delhi', name: 'Dilli', where: 'Ring Road, Delhi',
    lines: radio(0,
      ['Yeh Radio Raasta hai. Koi sun raha hai?', 'This is Radio Raasta. Is anyone listening?'],
      ['Dilli khaali hai. Sab pahaadon pe chale gaye.', 'Delhi is empty. Everyone went up to the hills.'],
      ['Zameen ka paani humne pee liya. Phir zameen baith gayi.', 'We drank the ground dry. Then the ground gave way.'],
      ['Chhaton se ab bhi shehar dikhta hai.', 'You can still see the city from the rooftops.'],
      ['Aakhri pul ke baad, Agra ki sadak hai.', 'Past the last bridge is the road to Agra.']),
    tape: { title: 'Side A: Dilli', text: 'Borewells went to 300 metres, then 500. One day the taps coughed dust. The road outside my flat sank the same week.' },
  },
  {
    id: 'highway', name: 'Purani Highway', where: 'Agra road',
    lines: radio(1,
      ['Dakshin ko chalo. Signal wahan saaf hai.', 'Head south. The signal is clearer there.'],
      ['Gaadiyaan chhoot gayin. Raasta nahi.', 'We left our vehicles behind. Not the road.'],
      ['Dhaba band hai. Chai abhi bhi yaad aati hai.', 'The dhaba is shut. I still miss the chai.'],
      ['Us raat aasmaan do jagah se phata tha.', 'That night the sky tore in two places.'],
      ['Aage baarish hai. Radio band mat karna.', 'Rain ahead. Keep the radio on.']),
    tape: { title: 'Side B: Highway', text: 'We walked beside the trucks because the trucks had no diesel. A driver shared his last parathas with forty people. Nobody went hungry.' },
  },
  {
    id: 'baoli', name: 'Baoli', where: 'An old stepwell, Rajasthan',
    lines: radio(2,
      ['Phir baarish aayi. Teen saal ruki nahi.', 'Then came the rain. It did not stop for three years.'],
      ['Seedhiyaan ginte ginte raat ho gayi.', 'Night fell while we were still counting steps.'],
      ['Purani baoli ne sabka paani sambhala.', 'The old stepwell held water for all of us.'],
      ['Ek daraar Dilli mein. Doosri Narmada pe.', 'One tear opened in Delhi. The other by the Narmada.'],
      ['Paani ke paar patriyaan hain.', 'Beyond the water are the railway tracks.']),
    tape: { title: 'Side A: Baoli', text: 'A thousand years old, and it worked better than anything we had built. My grandmother laughed for a whole evening.' },
  },
  {
    id: 'chambal', name: 'Aakhri Train', where: 'Rail yard, Chambal',
    lines: radio(3,
      ['Aakhri train yahin ruki. Sab paidal nikal gaye.', 'The last train stopped here. Everyone walked on.'],
      ['Khaali dibbe ab bhi ludhak rahe hain.', 'The empty coaches are still rolling.'],
      ['Kisi ko peeche nahi chhoda. Kutte bhi saath aaye.', 'We left no one behind. Even the dogs came along.'],
      ['Patriyon ke neeche se awaaz aayi.', 'A sound came from beneath the tracks.'],
      ['Suno. Yeh echo nahi hai.', 'Listen. That is not an echo.']),
    tape: { title: 'Side B: Yard', text: 'The guard waved his green flag at an empty line, folded it, and put it in his pocket. Then he carried somebody\u2019s child for nine kilometres.' },
  },
  {
    id: 'indore', name: 'Raat ka Bazaar', where: 'Night food market, Indore',
    lines: radio(4,
      ['Batti solar hai. Ab tak jal rahi hai.', 'The lights are solar. They still come on.'],
      ['Pul par kisi ke nishaan hain.', 'There are tracks across the bridge.'],
      ['Jo bhi sun raha hai, kuch kha ke jaana.', 'Whoever is listening, eat something before you go.'],
      ['Woh awaaz chhoti hai. Aur akeli.', 'That voice is small. And alone.'],
      ['Nadi tak yehi raasta hai.', 'This road goes all the way to the river.']),
    tape: { title: 'Side A: Bazaar', text: 'We fixed the bulbs before we left. Somebody asked who they were for. Somebody else said: whoever comes next.' },
  },
  {
    id: 'narmada', name: 'Narmada', where: 'Bagh, in the Narmada valley',
    lines: radio(5,
      ['Is patthar mein tumhare jaise sote hain.', 'Ones like you are asleep in this rock.'],
      ['Paani ka shor bhi use daba nahi paaya.', 'Even the river could not drown it out.'],
      ['Saade chhe crore saal. Phir bhi awaaz pahunchi.', 'Sixty-five million years. The voice still got through.'],
      ['Do pairon ke nishaan. Ek bada, ek chhota.', 'Two sets of tracks. One big, one small.'],
      ['Pahaad pe batti dikhe toh darna mat. Hum hain.', 'If you see lights on the hill, don\u2019t be scared. It\u2019s us.']),
    tape: { title: 'Side B: Narmada', text: 'They dug up eggs here once, a whole nursery turned to stone. Tonight there is a light where the dig used to be. Something is calling from it.' },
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
  scores: number[]
  best: number[]
  lines: (TailLine | null)[]
  udaanSplits: number[][]
}
const key = 'vana.safar.3'

export function totalStars(journey: Journey) {
  return journey.stars.reduce((n, mask) => n + (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1), 0)
}

export function completeLevel(journey: Journey, index: number, seconds: number, skillMet: boolean, score: number,
  line?: TailLine, splits?: number[]) {
  const mask = 1 | (seconds <= levels[index].par ? 2 : 0) | (skillMet ? 4 : 0)
  journey.stars[index] |= mask
  journey.best[index] = Math.min(journey.best[index] || Infinity, seconds)
  journey.scores[index] = Math.max(journey.scores[index], score)
  const previous = journey.udaanSplits[index].at(-1)
  if (splits?.length === lapsPerLevel - 1 && (!previous || seconds < previous)) {
    journey.udaanSplits[index] = [...splits, seconds]
  }
  if (line && style(line) > style(journey.lines[index])) journey.lines[index] = line
  journey.unlocked = Math.max(journey.unlocked, Math.min(index + 1, levels.length - 1))
  journey.reached = Math.floor(journey.unlocked / levelsPerChapter)
  if (index === levels.length - 1) journey.home = true
  return mask
}

export function loadJourney(): Journey {
  const journey: Journey = { reached: 0, tapes: 0, home: false, unlocked: 0,
    stars: levels.map(() => 0), best: levels.map(() => 0), scores: levels.map(() => 0), lines: levels.map(() => null),
    udaanSplits: levels.map(() => []) }
  try {
    const current = localStorage.getItem(key)
    const save = JSON.parse(current ?? localStorage.getItem('vana.safar.2') ?? localStorage.getItem('vana.safar.1') ?? 'null')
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
        // The previous routes and their records remain archived under the old keys.
        if (!current) continue
        const seconds = save.best?.[i], score = save.scores?.[i]
        if (Number.isFinite(seconds) && seconds > 0) journey.best[i] = seconds
        if (Number.isSafeInteger(score) && score > 0) journey.scores[i] = score
        if (journey.best[i] && isLine(save.lines?.[i])) journey.lines[i] = save.lines[i]
        const splits = save.udaanSplits?.[i]
        if (journey.best[i] && Array.isArray(splits) && splits.length === lapsPerLevel &&
          splits.every((s, j) => Number.isFinite(s) && s > (splits[j - 1] ?? 0))) journey.udaanSplits[i] = splits
      }
    }
  } catch { /* A missing or damaged save starts the journey again. */ }
  return journey
}

export function storeJourney(journey: Journey) {
  try { localStorage.setItem(key, JSON.stringify(journey)) } catch { /* Session only. */ }
}
