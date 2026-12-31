import { rupees, type BillLine } from './bill'
import { send } from './invite'

const link = (level: number, total: number) => `#bill/1/${level + 1}/${Math.round(total)}`

export interface BillInfo { level: number; number: string; name: string; place: string; lines: BillLine[]; total: number }

// The receipt is what gets shared, so it is drawn rather than screenshotted.
function draw(info: BillInfo, game: HTMLCanvasElement) {
  const card = document.createElement('canvas')
  card.width = 1080
  card.height = 1350
  const ctx = card.getContext('2d')!
  const crop = Math.min(game.width / 1080, game.height / 1350)
  ctx.drawImage(game, (game.width - 1080 * crop) / 2, (game.height - 1350 * crop) / 2, 1080 * crop, 1350 * crop, 0, 0, 1080, 1350)
  ctx.fillStyle = '#04151599'
  ctx.fillRect(0, 0, 1080, 1350)
  const left = 150, right = 930, top = 176, row = 66, height = 402 + row * info.lines.length
  ctx.save()
  ctx.translate(540, top + height / 2)
  ctx.rotate(-.018)
  ctx.translate(-540, -(top + height / 2))
  ctx.shadowColor = '#000a'
  ctx.shadowBlur = 44
  ctx.shadowOffsetY = 14
  ctx.fillStyle = '#f8f3e6'
  ctx.beginPath()
  ctx.moveTo(left - 50, top)
  for (let i = 0; i <= 40; i++) ctx.lineTo(left - 50 + i * 22, top + (i % 2 ? 14 : 0))
  for (let i = 40; i >= 0; i--) ctx.lineTo(left - 50 + i * 22, top + height + (i % 2 ? 14 : 0))
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = '#26211b'
  ctx.textBaseline = 'alphabetic'
  ctx.font = 'italic 900 92px "Barlow Condensed", sans-serif'
  ctx.fillText('Nuksaan ka bill', left, top + 118)
  ctx.font = '600 36px Barlow, sans-serif'
  ctx.fillStyle = '#6d6354'
  ctx.fillText(`${info.place}  ·  ${info.number} ${info.name}`, left, top + 172, right - left)
  const rule = (y: number) => {
    ctx.setLineDash([12, 9])
    ctx.strokeStyle = '#a4988a'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(left, y)
    ctx.lineTo(right, y)
    ctx.stroke()
  }
  rule(top + 206)
  ctx.font = '600 40px Barlow, sans-serif'
  info.lines.forEach(({ label, count, cost, part }, i) => {
    const y = top + 264 + i * row
    ctx.fillStyle = part ? '#a82f0d' : '#26211b'
    ctx.textAlign = 'right'
    ctx.fillText(String(count), left + 92, y)
    ctx.fillText(rupees(cost), right, y)
    ctx.textAlign = 'left'
    ctx.fillText(label + (part && part < 1 ? ` (${Math.round(part * 100)}%)` : ''), left + 124, y, 430)
  })
  const foot = top + 240 + row * info.lines.length
  rule(foot)
  ctx.fillStyle = '#26211b'
  ctx.font = '700 48px "Barlow Condensed", sans-serif'
  ctx.fillText('TOTAL', left, foot + 92)
  ctx.textAlign = 'right'
  ctx.fillStyle = '#b8330f'
  ctx.font = 'italic 900 92px "Barlow Condensed", sans-serif'
  ctx.fillText(rupees(info.total), right, foot + 102, 590)
  ctx.restore()
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffd37a'
  ctx.font = 'italic 900 58px "Barlow Condensed", sans-serif'
  ctx.fillText('DEMOLISAUR', 540, 100)
  ctx.fillStyle = '#fff4da'
  ctx.font = '700 44px "Barlow Condensed", sans-serif'
  ctx.fillText('CAN YOU BREAK MORE?', 540, 1300)
  return card
}

export async function shareBill(info: BillInfo, game: HTMLCanvasElement) {
  const card = draw(info, game)
  const blob = await new Promise<Blob | null>(resolve => card.toBlob(resolve, 'image/png'))
  const file = blob && new File([blob], `Demolisaur-${info.number.replace('\u2013', '-')}.png`, { type: 'image/png' })
  const text = `${rupees(info.total)} of damage on ${info.name}. Can you break more?`
  return send(link(info.level, info.total), 'Nuksaan ka bill', text, file ?? undefined)
}
