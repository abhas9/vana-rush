import './film.css'

// Both languages together, so nobody waits for theirs. `look` is where the eye should
// be, from 0 on the left to 100: a phone held upright only sees part of the frame.
interface Reel {
  lines: readonly (readonly [from: number, words: string, meaning: string])[]
  look?: readonly (readonly [from: number, across: number])[]
}
// The opening's arrival, for anyone who already knows how he left.
export const arrival = 8.4
const films = {
  start: {
    lines: [
      [.4, 'Karodon saal pehle, aasmaan toot pada.', '66 million years ago, the sky fell.'],
      [4.4, 'Woh bhaaga. Kuch khul gaya.', 'He ran. Something opened.'],
      [8.4, 'Dilli. Aaj se sau saal baad.', 'Delhi, a hundred years from now.'],
      [10.6, 'Uska zamaana bhi saath aa gaya.', 'His own time came through with him.'],
      [13, 'Woh zara chhota hokar nikla.', 'He came out a little smaller.'],
      [15.3, 'Aur uske zamaane ne sabko murga bana diya.', 'And his time turned everyone into chickens.'],
    ],
    look: [[0, 40], [4.4, 62], [8.4, 52], [12.9, 0], [15, 100]],
  },
  // One at the end of each chapter, in chapter order.
  dilli: { lines: [[.4, 'Nuksaan ka hisaab ho raha hai.', 'They are adding up what you owe.']], look: [[0, 18]] },
  highway: { lines: [[.4, 'Yeh sirf practice hai. Ghabraiye mat.', 'This is only practice. Please do not be alarmed.']], look: [[0, 84]] },
  baoli: {
    lines: [[.4, 'Ek anda hai. Humara nahi hai.', 'There is an egg. It is not one of ours.'], [3.4, 'Phir bhi use akela nahi chhod sakte.', 'We cannot leave it alone, though.']],
  },
  chambal: { lines: [[.7, 'Yeh Radio Raasta hai. Anda theek hai.', 'This is Radio Raasta. The egg is fine.']], look: [[0, 66]] },
  indore: {
    lines: [[.4, 'Anda phoot gaya. Yeh rahi woh.', 'The egg has hatched. Here she is.'], [3.4, 'Aapki awaaz paas se suni, toh nikal aayi.', 'She heard you close by, and came out.']],
  },
  end: {
    lines: [[.5, 'Woh use bacha rahe the. Aapse.', 'They were keeping her safe. From you.'], [7.4, 'Bill toh phir bhi bharna padega.', 'You still have to pay the bill.']],
    look: [[0, 46], [6.8, 50]],
  },
} satisfies Record<string, Reel>

export type Film = keyof typeof films
export const chapterFilms = ['dilli', 'highway', 'baoli', 'chambal', 'indore', 'end'] as const satisfies readonly Film[]

// Plays one short film over the game. Resolves when it ends, is skipped or cannot be played, so the
// story never waits on the network. False if a saved-data connection meant it was never tried.
export function playFilm(name: Film, muted: boolean, asked = false, from = 0) {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  if (!asked && (connection?.saveData || connection?.effectiveType?.includes('2g'))) return Promise.resolve(false)
  return new Promise<boolean>(resolve => {
    const stage = document.createElement('div')
    stage.id = 'film'
    const video = document.createElement('video')
    video.src = new URL(`film/${name}.mp4`, document.baseURI).href
    video.playsInline = true
    video.muted = muted
    video.preload = 'auto'
    if (from) video.addEventListener('loadedmetadata', () => { video.currentTime = from }, { once: true })
    const { lines, look = [[0, 50]] }: Reel = films[name]
    const caption = document.createElement('p'), words = document.createElement('b'), meaning = document.createElement('span')
    caption.append(words, meaning)
    caption.setAttribute('aria-live', 'polite')
    const skip = document.createElement('button')
    skip.textContent = 'Skip'
    stage.append(video, caption, skip)
    let over = false
    function finish() {
      if (over) return
      over = true
      window.clearTimeout(patience)
      window.removeEventListener('keydown', key, true)
      video.pause()
      video.removeAttribute('src')
      video.load()
      stage.classList.add('leaving')
      window.setTimeout(() => stage.remove(), 420)
      resolve(true)
    }
    function key(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || event.code === 'Tab') return
      event.preventDefault()
      event.stopPropagation()
      if (['Space', 'Enter', 'Escape'].includes(event.code) && !event.repeat) finish()
    }
    // A slow connection gets the game, not a black screen.
    const patience = window.setTimeout(finish, 4500)
    video.onplaying = () => window.clearTimeout(patience)
    video.ontimeupdate = () => {
      const now = video.currentTime, line = lines.filter(([at]) => at <= now).at(-1)
      if (words.textContent !== (line?.[1] ?? '')) {
        words.textContent = line?.[1] ?? ''
        meaning.textContent = line?.[2] ?? ''
      }
      video.style.objectPosition = `${look.filter(([at]) => at <= now).at(-1)?.[1] ?? 50}% 50%`
    }
    video.onended = video.onerror = skip.onclick = finish
    window.addEventListener('keydown', key, true)
    document.querySelector('main')!.append(stage)
    skip.focus({ preventScroll: true })
    video.play().catch(() => {
      // Sound can be refused; the picture still tells the story.
      video.muted = true
      video.play().catch(finish)
    })
  })
}
