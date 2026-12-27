// The story route. Six chapters of two laps each, built from the same terrain and
// obstacle rules as Endless. Nothing here depends on the renderer or the browser UI.
export const lapsPerChapter = 2
const lapLength = 360
export const chapterLength = lapsPerChapter * lapLength
// Rings of broken time standing over the road, in metres along each lap. Purely visual to run through.
export const timeGates = [133, 336]

export type Place = 'delhi' | 'highway' | 'baoli' | 'chambal' | 'indore' | 'narmada'
export type Biome = Place | 'shivalik'
type Line = readonly [at: number, words: string, meaning: string]
export interface Chapter {
  id: Place
  name: string
  where: string
  // Which Endless lap profile each half borrows. The profile decides terrain and the well.
  laps: readonly [number, number]
  lines: readonly Line[]
  tape: { title: string; text: string }
}

export const chapters: readonly Chapter[] = [
  {
    id: 'delhi', name: 'Dilli', where: 'Ring Road, Delhi', laps: [0, 1],
    lines: [
      [16, 'Yeh Radio Raasta hai. Koi sun raha hai?', 'This is Radio Raasta. Is anyone listening?'],
      [205, 'Dilli khaali hai. Sab pahaadon pe chale gaye.', 'Delhi is empty. Everyone went up to the hills.'],
      [452, 'Zameen ka paani humne pee liya. Phir zameen baith gayi.', 'We drank the ground dry. Then the ground gave way.'],
    ],
    tape: { title: 'Side A: Dilli', text: 'Borewells went to 300 metres, then 500. One day the taps coughed dust. The road outside my flat sank the same week.' },
  },
  {
    id: 'highway', name: 'Purani Highway', where: 'Agra road', laps: [1, 5],
    lines: [
      [742, 'Dakshin ko chalo. Signal wahan saaf hai.', 'Head south. The signal is clearer there.'],
      [930, 'Dhaba band hai. Chai abhi bhi yaad aati hai.', 'The dhaba is shut. I still miss the chai.'],
      [1185, 'Us raat aasmaan do jagah se phata tha.', 'That night the sky tore in two places.'],
    ],
    tape: { title: 'Side B: Highway', text: 'We walked beside the trucks because the trucks had no diesel. A driver shared his last parathas with forty people. Nobody went hungry.' },
  },
  {
    id: 'baoli', name: 'Baoli', where: 'An old stepwell, Rajasthan', laps: [2, 6],
    lines: [
      [1462, 'Phir baarish aayi. Teen saal ruki nahi.', 'Then came the rain. It did not stop for three years.'],
      [1660, 'Purani baoli ne sabka paani sambhala.', 'The old stepwell held water for all of us.'],
      [1905, 'Ek daraar Dilli mein. Doosri Narmada pe.', 'One tear opened in Delhi. The other by the Narmada.'],
    ],
    tape: { title: 'Side A: Baoli', text: 'A thousand years old, and it worked better than anything we had built. My grandmother laughed for a whole evening.' },
  },
  {
    id: 'chambal', name: 'Aakhri Train', where: 'Rail yard, Chambal', laps: [3, 7],
    lines: [
      [2182, 'Aakhri train yahin ruki. Sab paidal nikal gaye.', 'The last train stopped here. Everyone walked on.'],
      [2380, 'Kisi ko peeche nahi chhoda. Kutte bhi saath aaye.', 'We left no one behind. Even the dogs came along.'],
      [2625, 'Suno. Yeh echo nahi hai.', 'Listen. That is not an echo.'],
    ],
    tape: { title: 'Side B: Yard', text: 'The guard waved his green flag at an empty line, folded it, and put it in his pocket. Then he carried somebody\u2019s child for nine kilometres.' },
  },
  {
    id: 'indore', name: 'Raat ka Bazaar', where: 'Night food market, Indore', laps: [4, 8],
    lines: [
      [2902, 'Batti solar hai. Ab tak jal rahi hai.', 'The lights are solar. They still come on.'],
      [3100, 'Jo bhi sun raha hai, kuch kha ke jaana.', 'Whoever is listening, eat something before you go.'],
      [3345, 'Woh awaaz chhoti hai. Aur akeli.', 'That voice is small. And alone.'],
    ],
    tape: { title: 'Side A: Bazaar', text: 'We fixed the bulbs before we left. Somebody asked who they were for. Somebody else said: whoever comes next.' },
  },
  {
    id: 'narmada', name: 'Narmada', where: 'Bagh, in the Narmada valley', laps: [9, 10],
    lines: [
      [3622, 'Is patthar mein tumhare jaise sote hain.', 'Ones like you are asleep in this rock.'],
      [3825, 'Saade chhe crore saal. Phir bhi awaaz pahunchi.', 'Sixty-five million years. The voice still got through.'],
      [4070, 'Pahaad pe batti dikhe toh darna mat. Hum hain.', 'If you see lights on the hill, don\u2019t be scared. It\u2019s us.'],
    ],
    tape: { title: 'Side B: Narmada', text: 'They dug up eggs here once, a whole nursery turned to stone. Tonight there is a light where the dig used to be. Something is calling from it.' },
  },
]

export const journeyLaps = chapters.length * lapsPerChapter
export const portalAt = journeyLaps * lapLength - 14
export const journeyEnd = portalAt - 4

export function chapterAt(distance: number) {
  return Math.max(0, Math.min(chapters.length - 1, Math.floor(distance / chapterLength)))
}

export function profileFor(lap: number) {
  const chapter = chapters[Math.floor(lap / lapsPerChapter)] ?? chapters[chapters.length - 1]
  return chapter.laps[lap % lapsPerChapter]
}

export interface Journey { reached: number; tapes: number; home: boolean }
const key = 'vana.safar.1'

export function loadJourney(): Journey {
  try {
    const save = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (Number.isInteger(save?.reached) && save.reached >= 0 && save.reached < chapters.length &&
      Number.isInteger(save.tapes) && save.tapes >= 0 && save.tapes < 1 << chapters.length) {
      return { reached: save.reached, tapes: save.tapes, home: save.home === true }
    }
  } catch { /* A missing or damaged save starts the journey again. */ }
  return { reached: 0, tapes: 0, home: false }
}

export function storeJourney(journey: Journey) {
  try { localStorage.setItem(key, JSON.stringify(journey)) } catch { /* Session only. */ }
}
