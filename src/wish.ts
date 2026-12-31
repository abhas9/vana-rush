import { grapes, type Run } from './run'

const fortunes = [
  'You get a second first impression.',
  'Someone saves you the last bite.',
  'A detour becomes your favourite place.',
  'You finally get credit for that idea.',
  'An old friend texts at just the right time.',
  'A rain delay turns into a first date.',
  'The group chat finally takes the trip.',
  'Something you gave up on comes back.',
  'A stranger takes your side.',
  'You outgrow the thing that scared you.',
  'A door opens before you have to knock.',
  'Someone has been wishing for you, too.',
]

export function fortune(run: Run) {
  const caught = grapes.map((_, i) => i).filter(i => run.months & (1 << i))
  if (!caught.length) return 'Your year is still unwritten.'
  const month = run.won ? 11 : caught[(run.months + run.wrecked + run.cascades) % caught.length]
  return `${grapes[month][2]} 2027: ${fortunes[month]}`
}

export async function shareWish(run: Run, game: HTMLCanvasElement) {
  const card = document.createElement('canvas')
  card.width = 1080
  card.height = 1350
  const ctx = card.getContext('2d')!
  const crop = Math.min(game.width / 1080, game.height / 730)
  ctx.drawImage(game, (game.width - 1080 * crop) / 2, (game.height - 730 * crop) / 2,
    1080 * crop, 730 * crop, 0, 0, 1080, 730)
  const fade = ctx.createLinearGradient(0, 0, 0, 730)
  fade.addColorStop(0, '#130e28ed')
  fade.addColorStop(0.4, '#130e2800')
  fade.addColorStop(0.65, '#130e2800')
  fade.addColorStop(1, '#130e28')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, card.width, card.height)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffd278'
  ctx.font = '700 45px "Barlow Condensed", sans-serif'
  ctx.fillText('DEMOLISAUR    /    NEW YEAR 2027', 540, 92)
  ctx.fillStyle = '#fff6df'
  ctx.font = 'italic 900 120px "Barlow Condensed", sans-serif'
  ctx.fillText(`${run.picked} / 12 GRAPES`, 540, 724)
  grapes.forEach(([, , name], i) => {
    const x = 140 + i % 6 * 160, y = 817 + Math.floor(i / 6) * 134
    const got = run.months & (1 << i)
    ctx.fillStyle = got ? '#c891ff' : '#403459'
    ctx.beginPath()
    ctx.arc(x, y, 23, 0, Math.PI * 2)
    ctx.fill()
    ctx.font = '700 30px "Barlow Condensed", sans-serif'
    ctx.fillStyle = got ? '#fff6df' : '#af9fbe'
    ctx.fillText(name.slice(0, 3).toUpperCase(), x, y + 63)
  })
  const prediction = fortune(run)
  ctx.fillStyle = '#f3cbff'
  ctx.font = '600 42px Barlow, sans-serif'
  const split = prediction.indexOf(':')
  if (split > 0) ctx.fillText(prediction.slice(0, split), 540, 1117)
  ctx.fillStyle = '#fff6df'
  ctx.fillText(prediction.slice(split + 1).trim(), 540, 1179, 990)
  ctx.fillStyle = '#ffca66'
  ctx.font = '700 37px "Barlow Condensed", sans-serif'
  ctx.fillText('CAN YOU MAKE THE LAST DINOSAUR\'S WISH COME TRUE?', 540, 1290)
  const blob = await new Promise<Blob | null>(resolve => card.toBlob(resolve))
  if (!blob) throw new Error('Could not create card')
  const file = new File([blob], 'Demolisaur-2027.png', { type: blob.type })
  const link = location.protocol.startsWith('http') ? `${location.origin}${location.pathname}#grapes` : ''
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: `${run.picked}/12 grapes. ${prediction} ${link}` })
      return 'Shared'
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return 'Share 2027'
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  return 'Card saved'
}
