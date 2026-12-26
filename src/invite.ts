import { question, type Kuan } from './kuan'

export async function shareWell(k: Kuan, hide: number) {
  const base = location.protocol === 'file:' ? 'https://abhas9.github.io/vana-rush/' : location.origin + location.pathname
  const url = base + k.link(hide)
  const title = `Vana Rush / Well ${k.number} / ${k.outcome}`
  const payload = { title, text: question, url }
  if (navigator.share && (!navigator.canShare || navigator.canShare(payload))) {
    try {
      await navigator.share(payload)
      return
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return
    }
  }
  const invitation = `${question}\n${url}`
  try {
    await navigator.clipboard.writeText(invitation)
    return 'Link copied!'
  } catch {
    window.prompt('Copy invitation', invitation)
  }
}

export function saveWellCard(k: Kuan, game: HTMLCanvasElement) {
  const card = document.createElement('canvas')
  card.width = 1080
  card.height = 1350
  const ctx = card.getContext('2d')!
  const crop = Math.min(game.width / 1080, game.height / 855)
  ctx.drawImage(game, (game.width - 1080 * crop) / 2, (game.height - 855 * crop) / 2,
    1080 * crop, 855 * crop, 0, 0, 1080, 855)
  const fade = ctx.createLinearGradient(0, 0, 0, 855)
  fade.addColorStop(0, '#061911d9')
  fade.addColorStop(.28, '#0b241700')
  fade.addColorStop(.78, '#0b241700')
  fade.addColorStop(1, '#102a22')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 1080, 1350)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffe096'
  ctx.font = '700 48px "Barlow Condensed", sans-serif'
  ctx.fillText('VANA RUSH    /    AAGE KUAN, PEECHE KHAI', 540, 88)
  ctx.fillStyle = '#8fe4c1'
  ctx.fillText(`WELL ${String(k.number).padStart(2, '0')}    /    ${k.outcome.toUpperCase()}`, 540, 868)
  const split = k.caption.indexOf(' ', Math.floor(k.caption.length / 2) - 3)
  const lines = k.caption.length > 19 && split > 0 ? [k.caption.slice(0, split), k.caption.slice(split + 1)] : [k.caption]
  ctx.font = 'italic 900 108px "Barlow Condensed", sans-serif'
  ctx.fillStyle = '#fff6dc'
  lines.forEach((line, i) => ctx.fillText(line.toUpperCase(), 540, (lines.length === 1 ? 1090 : 1034) + 110 * i, 964))
  ctx.fillStyle = '#ffbd43'
  ctx.font = '600 43px Barlow, sans-serif'
  ctx.fillText(question, 540, 1284, 960)
  card.toBlob(blob => {
    if (!blob) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `Vana-Rush-Well-${k.number}.png`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  })
}
