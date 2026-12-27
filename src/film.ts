import './film.css'

type Caption = readonly [from: number, words: string]
const films = {
  start: [
    [.4, '66 million years ago, the sky fell.'],
    [4.4, 'He ran. Something opened.'],
    [8.5, 'Dilli. Sau saal baad.'],
    [10.7, 'Delhi, a hundred years from now.'],
  ],
  end: [
    [.5, 'It was never an echo.'],
    [5.2, 'Pahaad pe batti. Koi hai.'],
    [7.3, 'Lights on the hill. Someone is home.'],
  ],
} satisfies Record<string, readonly Caption[]>

// Plays one short film over the game. Resolves when it ends, is skipped or cannot be played, so the
// story never waits on the network.
export function playFilm(name: keyof typeof films, muted: boolean) {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  if (connection?.saveData || connection?.effectiveType?.includes('2g')) return Promise.resolve()
  return new Promise<void>(resolve => {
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
      resolve()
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
