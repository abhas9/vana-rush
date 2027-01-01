import './film.css'

type Caption = readonly [from: number, words: string]
const films = {
  start: [
    [.4, '66 million years ago, the sky fell.'],
    [4.4, 'He ran. Something opened.'],
    [8.5, 'Dilli. Sau saal baad.'],
    [10.7, 'Delhi, a hundred years from now.'],
    [13, 'He came out a little smaller.'],
    [15.4, 'And everyone had turned into chickens.'],
  ],
  // One at the end of each chapter, in chapter order.
  dilli: [[.4, 'Nuksaan ka hisaab ho raha hai.'], [3.2, 'They are adding up what you owe.']],
  highway: [[.4, 'Yeh sirf practice hai. Ghabraiye mat.'], [3.2, 'This is only practice. Please do not be alarmed.']],
  baoli: [[.4, 'Ek anda hai. Humara nahi hai.'], [3.2, 'There is an egg. It is not one of ours.']],
  chambal: [[.7, 'Yeh Radio Raasta hai. Sab theek hai.'], [3.5, 'This is Radio Raasta. Everything is fine.']],
  indore: [[.4, 'Woh nikal aayi. Aapki awaaz sunke.'], [3.2, 'She has hatched. She heard you coming.']],
  end: [
    [.5, 'Woh use aapse bacha rahe the.'],
    [3.3, 'They were only keeping her safe. From you.'],
    [7.4, 'Hisaab phir bhi dena padega.'],
    [10.2, 'You still have to pay the bill.'],
  ],
} satisfies Record<string, readonly Caption[]>

export type Film = keyof typeof films
export const chapterFilms = ['dilli', 'highway', 'baoli', 'chambal', 'indore', 'end'] as const satisfies readonly Film[]

// Plays one short film over the game. Resolves when it ends, is skipped or cannot be played, so the
// story never waits on the network. False if a saved-data connection meant it was never tried.
export function playFilm(name: Film, muted: boolean, asked = false) {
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
    const caption = document.createElement('p')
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
      const line = films[name].filter(([from]) => from <= video.currentTime).at(-1)?.[1] ?? ''
      if (caption.textContent !== line) caption.textContent = line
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
