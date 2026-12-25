import './style.css'
import { Sound } from './audio'
import { loadCheckpoint, storeCheckpoint } from './checkpoint'
import { MobileControls, type Scheme } from './mobile'
import { Run, action, apex, apexSize, approachLead, axle, bridge, grapes, length, lip, maxLead, openingGate, powers, rampWidth,
  step, threshold, titanSize, titanTime, torches, type Power, type Secret, type Thing } from './run'
import { createWorld } from './world'
import { celestial, hides, Trials } from './trials'
import { fortune, shareWish } from './wish'

const el = (id: string) => document.getElementById(id)!
const canvas = document.querySelector('canvas')!
const progress = document.querySelector('progress')!
const meter = document.querySelector<HTMLElement>('#meter i')!
const energy = document.querySelector<HTMLElement>('#charge i')!
const choice = el('choice')
const powerNames = Object.keys(powers) as Power[]
const secrets = new Set<Secret>()
const hint = el('hint')
const notice = el('notice')
const journal = el('journal') as HTMLDialogElement
const fork = el('fork')
const chase = el('chase')
const shade = el('shade')
const leadBar = chase.querySelector('i')!
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
type Mode = 'loading' | 'ready' | 'play' | 'pause' | 'lost' | 'ending'
let mode: Mode = 'loading'
let run = new Run()
let checkpoint = loadCheckpoint()
let scene: Awaited<ReturnType<typeof createWorld>>
let sound: Sound | undefined
let muted = false, best = 0, last = 0, accumulator = 0, sinceHit = 0, skipIntro = false
let stick: number | null = null, origin = 0, steer = 0, duck = false, sprint = false
const keys = new Set<string>()
const flames = document.querySelectorAll<SVGElement>('#challenge svg')
const touch = matchMedia('(pointer: coarse)')
const mobile = touch.matches ? new MobileControls() : undefined
const lesson = el('lesson')
let preparing = false
let animation = 0
let firstRun = true
let holdNoticeUntil = 0
let ending = 0
let lastBell = -1
const months = grapes.map(() => el('months').appendChild(document.createElement('i')))
let featured = location.hash !== '#endless'
try {
  if (location.hash !== '#grapes' && location.hash !== '#endless') featured = localStorage.getItem('vana.path') !== 'endless'
  muted = localStorage.getItem('rush2.mute') === '1'
  best = Number(localStorage.getItem('rush2.best')) || 0
  firstRun = !best && !localStorage.getItem('vana.started')
  if (localStorage.getItem('vana.moon')) secrets.add('moon')
  if (localStorage.getItem('vana.crown')) secrets.add('crown')
} catch { /* The game also works without persistent storage. */ }
const trials = new Trials(best)

function showJournal() {
  text('standing', trials.completed === trials.total ? 'Every trial complete' :
    `${trials.completed}/${trials.total} complete \u00b7 Personal progress`)
  el('goals').replaceChildren(...trials.active.map(goal => {
    const row = document.createElement('div')
    const label = document.createElement('span')
    label.textContent = goal.name
    const value = document.createElement('b')
    value.textContent = `${goal.value}/${goal.target}`
    const bar = document.createElement('progress')
    bar.max = goal.target
    bar.value = goal.value
    row.append(label, value, bar)
    return row
  }))
  el('hides').replaceChildren(...hides.map(({ name, need, base, accent }, i) => {
    const button = document.createElement('button')
    button.style.setProperty('--baseColor', `#${base.toString(16).padStart(6, '0')}`)
    button.style.setProperty('--accent', `#${accent.toString(16).padStart(6, '0')}`)
    button.disabled = !trials.unlocked(i)
    button.setAttribute('aria-pressed', String(trials.selected === i))
    button.textContent = name
    const status = document.createElement('span')
    status.textContent = button.disabled ? need === 'grapes' ? '12 grapes' : `${need} trial${need === 1 ? '' : 's'}`
      : trials.selected === i ? 'Equipped' : 'Equip'
    button.append(status)
    button.onclick = () => {
      trials.equip(i)
      scene.equip(i)
      paint()
      showJournal()
      el('hides').querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
    }
    return button
  }))
  if (!journal.open) journal.showModal()
}
el('trials').onclick = showJournal
el('closeJournal').onclick = () => journal.close()
journal.onclose = () => el('go').focus({ preventScroll: true })
window.addEventListener('pagehide', () => trials.save())

function text(id: string, value: string) {
  const node = el(id)
  if (node.textContent !== value) node.textContent = value
}

function paint(dt = 0) {
  scene.draw(run, mode === 'ready', dt, false, ending)
}

function choosePath(newYear: boolean) {
  if (preparing || !scene || journal.open) return
  run = newYear ? Run.midnight() : new Run()
  ending = sinceHit = 0
  document.body.classList.toggle('midnight', newYear)
  document.body.classList.remove('reunited')
  el('midnight').setAttribute('aria-pressed', String(newYear))
  el('endless').setAttribute('aria-pressed', String(!newYear))
  text('eyebrow', newYear ? 'Vana Rush  /  New Year 2027'
    : innerWidth <= 960 ? `Endless  /  Best ${best} m` : 'Diwali  /  Forest of Shivalik')
  text('topLine', newYear ? 'One more' : 'Vana')
  text('bottomLine', newYear ? 'Roar' : 'Rush')
  text('tagline', newYear ? 'For 66 million years, only his echo answered.' : 'Ride the hills. Smash gold to earn Guard.')
  text('result', newYear ? 'Catch 12 purple grapes. His only wish? A roar back.' : '')
  text('action', newYear ? 'Make a wish' : 'Start run')
  text('title', '')
  trials.newHide = ''
  trials.earned = 0
  scene.equip(trials.selected)
  scene.reset(reduced.matches)
  change('ready')
  paint()
  cancelAnimationFrame(animation)
  animation = requestAnimationFrame(frame)
}

for (const id of ['midnight', 'endless']) {
  el(id).onclick = () => {
    if (preparing) return
    try { localStorage.setItem('vana.path', id) } catch { /* Session only. */ }
    if ((id === 'endless' && location.hash === '#grapes') || (id === 'midnight' && location.hash === '#endless')) {
      history.replaceState(history.state, '', location.href.split('#')[0])
    }
    choosePath(id === 'midnight')
    el('go').focus({ preventScroll: true })
  }
}

el('share').onclick = async () => {
  const current = run
  paint()
  try {
    const message = await shareWish(current, canvas)
    if (run === current) text('share', message)
  } catch { text('share', 'Try sharing again') }
}

function resetControls() {
  keys.clear()
  stick = null
  steer = 0
  duck = false
  sprint = false
  el('nub').style.transform = ''
}

function phoneMenu() {
  if (!mobile) return
  const tilt = mobile.scheme === 'tilt'
  document.body.dataset.controls = mobile.scheme
  for (const button of el('touchHelp').querySelectorAll('button')) {
    button.disabled = preparing || (button.id === 'tilt' && !mobile.canTilt)
    button.setAttribute('aria-pressed', String(button.id === (mobile.scheme === 'touch' ? 'drag' : mobile.scheme)))
  }
  if (preparing) text('action', 'Hold steady...')
  else if (mode === 'pause') {
    text('action', tilt ? 'Recenter & resume' : 'Resume')
    text('result', tilt ? 'Hold your phone comfortably to set center.' : mobile.gestures
      ? 'Drag to steer. Swipe up to jump, down to duck or stomp.' : 'Drag left or right. Tap Jump or hold Duck.')
  } else if (run.newYear && mode === 'lost') text('action', 'Try again')
  else if (!checkpoint || run.newYear) {
    text('action', tilt ? 'Play with tilt' : mobile.gestures ? 'Play with touch' : 'Play with buttons')
  } else text('action', 'Fresh run')
}

function selectControls(scheme: Scheme) {
  if (!mobile || preparing) return
  mobile.select(scheme)
  phoneMenu()
}
el('tilt').onclick = () => selectControls('tilt')
el('drag').onclick = () => selectControls('touch')
el('buttons').onclick = () => selectControls('buttons')

function change(next: Mode) {
  mode = next
  document.body.dataset.mode = mode
  resetControls()
  last = performance.now()
  accumulator = 0
  text('best', `${best} M`)
  if (mode !== 'play') {
    mobile?.reset()
    run.teachingTurn = false
    el('continue').hidden = el('checkpointNote').hidden = !checkpoint || mode === 'pause' || run.newYear
    el('share').hidden = !run.newYear || mode !== 'lost' || !run.picked
    if (checkpoint && mode !== 'pause' && !run.newYear) {
      text('continueLabel', `Continue ${checkpoint.distance} m`)
      text('action', 'Fresh run')
    }
    trials.save()
    text('trials', `Forest Trials ${trials.completed}/${trials.total}`)
    text('earned', trials.newHide ? `Unlocked: ${trials.newHide}` : trials.earned ? 'Trial complete!' : '')
    if (mode !== 'pause') phoneMenu()
  }
  document.body.classList.toggle('lantern', mode === 'play' && run.lantern)
  document.body.classList.remove('closing', 'pursued')
  const clue = !secrets.has('moon') ? 'Find the blue lotus at the falls' : 'Leap for the hanging bell'
  text('secrets', `Forest secrets ${secrets.size}/2` + (secrets.size === 2 ? '  /  Lotus & crown' : next === 'ready' ? '' : '  /  ' + clue))
  if (mode !== 'play') sound?.stop()
}

function prepareAudio() {
  if (!muted && !sound) {
    try { sound = new Sound() } catch { el('mute').hidden = true }
  }
}

function audio() {
  prepareAudio()
  sound?.enable(!muted)
  el('mute').querySelector('use')!.setAttribute('href', muted ? '#quiet' : '#audio')
  el('mute').title = muted ? 'Enable sound (M)' : 'Mute (M)'
  el('mute').setAttribute('aria-label', el('mute').title)
}

function flash(message: string, milestone: boolean | 'titan' = false) {
  if (!run.newYear && milestone !== 'titan' && run.titan && run.time < titanTime + 1.25) return
  if (!milestone && run.time < holdNoticeUntil) return
  if (milestone) holdNoticeUntil = run.time + 1.25
  notice.textContent = message
  for (const a of notice.getAnimations()) a.cancel()
  notice.animate([{ opacity: 0 }, { opacity: 1, offset: 0.09 }, { opacity: 1, offset: 0.74 }, { opacity: 0 }],
    { duration: milestone ? 1450 : 990, fill: 'forwards' })
}

async function play(resumeCheckpoint = false) {
  if (mode === 'loading' || mode === 'play' || mode === 'ending' || journal.open || preparing) return
  let fallback = false
  if (mobile?.scheme === 'tilt') {
    preparing = true
    phoneMenu()
    audio()
    const enabled = await mobile.enableTilt()
    preparing = false
    if (document.hidden || journal.open || !enabled) mobile.reset()
    if (!enabled) {
      mobile.select('touch')
      fallback = true
    }
    phoneMenu()
    if (document.hidden || journal.open) return
  }
  if (mode !== 'pause') {
    trials.earned = 0
    trials.newHide = ''
    for (const a of el('trialUpdate').getAnimations()) a.cancel()
    const footprint = run.landing ?? run.lastLanding
    run = run.newYear ? Run.midnight() : resumeCheckpoint && checkpoint ? Run.resume(checkpoint) : new Run(undefined, firstRun)
    if (!run.continuedFrom && !run.newYear) run.lastLanding = footprint
    if (firstRun && !run.newYear) {
      firstRun = false
      try { localStorage.setItem('vana.started', '1') } catch { /* Session only. */ }
    }
    scene.equip(trials.selected)
    scene.reset(skipIntro || !!run.continuedFrom, run.size)
    document.body.classList.remove('reunited')
    ending = 0
    lastBell = -1
    el('continued').hidden = !run.continuedFrom
    skipIntro = true
    notice.textContent = ''
    holdNoticeUntil = 0
    sinceHit = 0
  }
  change('play')
  cancelAnimationFrame(animation)
  animation = requestAnimationFrame(frame)
  audio()
  hud()
  if (fallback) announce('Tilt unavailable \u00b7 Drag to steer')
}

function pause() {
  if (mode !== 'play') return
  change('pause')
  text('eyebrow', run.continuedFrom ? `Continued from ${run.continuedFrom} m` : 'Vana Rush')
  text('title', 'Paused')
  text('action', 'Resume')
  text('result', run.newYear ? 'Catch all twelve purple grapes in one run.' : run.chasing
    ? 'Dodge red and release Duck after each arch.' : run.y ? 'Tap down to stomp' : 'Sprint for bonus speed and torches.')
  phoneMenu()
  stats()
  if (run.newYear) text('tagline', `${run.picked}/12 grapes  \u00b7  ${grapes[run.bells]?.[2] ?? 'Midnight'}`)
}

function stats() {
  const chain = run.bestChain > 1 ? `  \u00b7  ${run.bestChain} gate chain` : ''
  const wheels = run.cascades ? `  \u00b7  ${run.cascades} wheel combo${run.cascades === 1 ? '' : 's'}` : ''
  text('tagline', `${Math.floor(run.distance)} m  \u00b7  ${run.fruit} fruit  \u00b7  ${run.wrecked + run.crushed} smashed${chain}${wheels}`)
}

function chaseHint() {
  if (!run.lead) return `Release Duck! \u00b7 ${run.recoveryLeft.toFixed(1)}s`
  if (run.dragging) return 'Release Duck!'
  return run.guarded ? 'Guard saved you' : 'Pulling ahead'
}

function message(item: Thing) {
  switch (action(item)) {
    case 'left': return `${mobile?.steering ?? 'Steer'} left`
    case 'right': return `${mobile?.steering ?? 'Steer'} right`
    case 'jump': return mobile?.gestures ? 'Swipe up to jump the spikes' : 'Jump the spikes'
    case 'duck': return mobile?.gestures ? 'Swipe down to duck' : 'Hold to duck'
    case 'smash': return 'Smash through'
    case 'choose': return 'Pick a bridge before the split'
    case 'leap': return mobile?.gestures ? 'Swipe up to jump the gap' : 'Jump the break in the bridge'
    case 'escape': return 'The trail caught up. Release Duck after each arch.'
    default: return ''
  }
}

function wishResult() {
  change('lost')
  text('action', 'Try again')
  text('share', touch.matches && typeof navigator.share === 'function' ? 'Share 2027' : 'Save 2027 card')
  text('eyebrow', run.won ? '12/12  /  Celestial Rex unlocked' : 'One More Roar  /  2027')
  text('title', run.won ? 'Not an echo.' : `${run.picked} / 12 grapes`)
  const missed = grapes.findIndex((_, i) => i < run.bells && !(run.months & (1 << i)))
  text('tagline', run.won ? 'Somewhere, a little one had made the same wish.'
    : run.hit ? message(run.hit) : `Only an echo. You missed ${grapes[missed][2]}.`)
  text('result', run.picked ? fortune(run) : 'Steer through the purple grapes to collect your months.')
}

function finishWish() {
  if (!run.won) return wishResult()
  trials.grantWish()
  change('ending')
  document.body.classList.add('reunited')
  scene.reset(true)
  scene.equip(celestial)
  sound?.roar()
  text('answer', 'He called out one last time.')
}

function lose() {
  if (run.newYear) return wishResult()
  const distance = Math.floor(run.distance)
  const record = !run.continuedFrom && distance > best
  if (record) {
    best = distance
    try { localStorage.setItem('rush2.best', String(best)) } catch { /* Session only. */ }
  }
  change('lost')
  text('title', record ? 'New best!' : 'Run over')
  text('eyebrow', run.continuedFrom ? `Continued from ${run.continuedFrom} m`
    : record ? 'Personal record' : distance === best ? 'Personal best matched' : `${best - distance} m from your best`)
  text('result', `${message(run.hit!)} ${run.hit!.kind === 'rock' ? 'at the red X' : ''}`.trim())
  if (!checkpoint && !mobile) text('action', 'Run again')
  stats()
}

function hud() {
  if (run.newYear) {
    if (lastBell !== run.bells) {
      lastBell = run.bells
      text('picked', `${run.picked}/12`)
      months.forEach((node, i) => {
        node.className = run.months & (1 << i) ? 'picked' : i < run.bells ? 'missed' : i === run.bells ? 'next' : ''
      })
    }
    const next = grapes[run.bells]
    const dx = next ? next[1] - run.x : 0
    const guide = next && next[0] - run.distance < 36 && Math.abs(dx) > 1.8
    text('month', next ? `${guide && dx < 0 ? '\u2190 ' : ''}${next[2]}${guide && dx > 0 ? ' \u2192' : ''}` : 'Midnight')
  }
  text('meters', String(Math.floor(run.distance)))
  el('starter').hidden = !run.starter
  chase.hidden = !run.chasing || run.lead === maxLead
  document.body.classList.toggle('closing', run.nearCollapse)
  document.body.classList.toggle('pursued', run.inDanger)
  if (!chase.hidden) {
    chase.classList.toggle('urgent', run.inDanger || run.dragging)
    text('lead', chaseHint())
    leadBar.style.width = `${100 * run.lead / maxLead}%`
    if (run.nearCollapse) shade.style.setProperty('--pressure', (1 - run.lead / approachLead).toFixed(2))
  }
  flames.forEach((flame, i) => flame.classList.toggle('lit', i < run.lights || run.lantern))
  document.body.classList.toggle('lantern', run.lantern)
  text('mission', run.lantern ? 'Lantern Rush' : `Bonus: ${touch.matches ? 'Rush' : 'Shift'} at torches ${run.lights}/3`)
  text('duckLabel', run.y ? 'Stomp' : 'Duck')
  el('duck').classList.toggle('air', !!run.y)
  text('count', String(run.fruit))
  const remaining = Math.ceil(titanTime - run.time)
  text('stage', run.titan ? `Titan ${titanSize}\u00d7` : run.apex ? `Apex / Titan ${remaining}s`
    : run.hunter ? `Hunter / ${apex}` : `Young / ${threshold}`)
  text('speed', String(Math.round(run.speed * 3.6)))
  const progress = run.apex ? run.time / titanTime : run.fruit / (run.hunter ? apex : threshold)
  meter.style.width = `${Math.min(1, progress) * 100}%`
  el('level').classList.toggle('titan', run.titan)
  const charge = run.sprinting ? 'active' : run.exhausted ? 'spent' : 'ready'
  if (el('charge').dataset.mode !== charge) el('charge').dataset.mode = charge
  text('chargeLabel', run.monsoon ? 'Monsoon' : run.sprinting ? 'Rush' : run.exhausted ?
    (run.energy < 0.15 ? 'Refill' : 'Release') : 'Sprint')
  energy.style.width = `${Math.round(run.energy * 100)}%`
  for (const key of powerNames) {
    const rank = run.ranks[key]
    text(key, rank ? `${powers[key].name} ${rank}` : '')
  }
  const next = run.things.find(o => !o.used && o.s - run.at > (o.kind === 'arch' ? -1.6 : 0) && o.s - run.at <
    (o.kind === 'blessing' ? 21 : run.speed * 1.82 + 2.5 * run.size) &&
    (o.kind === 'blessing' || action(o) && (o.kind !== 'gate' || !run.wrecked))) ??
    run.next.find(o => o.s + length - run.at < run.speed * 1.5 && (o.kind === 'low' || o.kind === 'arch'))
  choice.hidden = next?.kind !== 'blessing'
  if (next?.kind === 'blessing') {
    for (const side of ['left', 'right']) {
      const key = run.choice(next.s, side === 'left')
      const node = el(side)
      node.style.setProperty('--tint', powers[key].color)
      node.classList.toggle('active', (side === 'left') === (run.x < 0))
      text(side, run.ranks[key] === 3 ? `${powers[key].name} max` : powers[key].effect)
    }
  }
  const move = next && action(next)
  const gap = next ? next.s - run.at + (next.s < run.at - 2 ? length : 0) : Infinity
  // Cue ducking before the head reaches the lintel, rather than timing it to the feet.
  const proximity = gap / run.speed
  const duckNow = !run.newYear && move === 'duck'
    ? (gap - 2.49 * run.size - 0.83) / run.speed <= 0.65 : proximity <= 0.8
  let label = next ? message(next) : ''
  if (move === 'duck') {
    if (!duckNow) label = 'Low arch ahead'
    else if (mobile?.gestures) label = run.autoDuck ? '' : 'Duck now'
  }
  if (move === 'jump' || move === 'leap') {
    label = proximity < 0.71 ? 'Jump now' : move === 'leap' ? 'Bridge gap' : 'Spikes ahead'
    if (run.y) label = ''
  }
  const split = run.fork
  fork.hidden = !split || split.used || run.at < bridge.entry - 30 || !choice.hidden
  if (!fork.hidden && split) {
    const right = split.x > 0
    for (let i = 0; i < 2; i++) {
      const node = fork.children[i]
      const fast = (i === 1) === right
      const name = fast ? 'Shortcut \u00b7 Jump' : 'Safe bridge'
      if (node.textContent !== name) node.textContent = name
      node.classList.toggle('fast', fast)
      const onSide = (i ? run.x : -run.x) >= bridge.split
      node.classList.toggle('active', onSide || (!split.half && !fast && Math.abs(run.x) < bridge.split))
    }
    label = ''
  }
  if (!next && !run.newYear && !run.chasing && !run.y && !run.lantern && !run.sprinting &&
    torches.some(s => s > run.at && s - run.at < run.speed * 1.28)) {
    label = touch.matches ? 'Hold Rush to light' : 'Hold Shift to light'
  }
  let type = move === 'smash' ? 'smash' : move ? 'danger' : ''
  if (move === 'choose' && run.at < bridge.entry - 30) label = ''
  let arrow = move
  const target = run.newYear && grapes[run.bells]
  if (target && target[0] - run.distance < 36 && fork.hidden &&
    (!move || move === 'smash' || proximity > 1.05)) {
    const gap = target[1] - run.x
    arrow = Math.abs(gap) > 1.8 ? gap > 0 ? 'right' : 'left' : undefined
    type = 'grape'
    label = arrow ? `${target[2]} grape` : run.bells === 0 ? 'Catch the purple grapes' : ''
  }
  if (run.finisher && !run.diving) {
    const dx = (run.log?.x ?? 0) - run.x
    label = run.onTarget ? (mobile?.gestures ? 'Swipe down!' : touch.matches ? 'Tap Stomp!' : 'Stomp now!  S / Down')
      : (run.log || run.terrain === 'steps') && Math.abs(dx) >= (run.log ? 2.4 : 3.6) ? (dx > 0 ? 'Aim right' : 'Aim left') : ''
    type = run.onTarget ? 'smash' : ''
    arrow = undefined
  } else if (run.at >= torches[0] && run.at < lip && !run.y) {
    label = Math.abs(run.x) > rampWidth ? 'Steer onto the gold ramp'
      : mobile?.gestures ? 'Ramp / Aim for the cart' : touch.matches ? 'Ramp / Tap Stomp in air' : 'Ramp / S to stomp in air'
  } else if (run.launched && !run.diving && !run.cart.used && run.at < axle) {
    const dx = run.cart.x - run.x
    label = Math.abs(dx) > 2 ? (dx > 0 ? 'Aim right' : 'Aim left')
      : run.onTarget ? (mobile?.gestures ? 'Stomp now!' : touch.matches ? 'Tap Stomp!' : 'Stomp now!  S / Down') : 'Aim for the gold cart'
    type = run.onTarget ? 'smash' : ''
  }
  const cue = mobile?.gestures ? mobile.lesson(run, move, proximity, duckNow) : undefined
  run.teachingTurn = !!cue?.endsWith('-left')
  lesson.hidden = !cue
  if (cue) {
    label = ''
    if (lesson.dataset.cue !== cue) {
      lesson.dataset.cue = cue
      text('instruction', cue === 'jump' ? 'Swipe up to jump' : cue === 'duck' ? 'Swipe down to duck'
        : cue === 'stomp' ? 'Swipe down to stomp' : cue.endsWith('-left') ? `${mobile!.steering} left`
        : cue.endsWith('-fork') ? `${mobile!.steering} to choose` : `${mobile!.steering} to steer`)
    }
  }
  if (hint.dataset.action !== type) hint.dataset.action = type
  if (hint.dataset.move !== (arrow ?? '')) hint.dataset.move = arrow ?? ''
  text('hint', label)
  el('streaks').style.opacity = String(Math.min(1, run.rush * 0.76 + (run.sprinting ? 0.85 : 0)))
}

function announce(message: string) {
  const update = el('trialUpdate')
  update.textContent = message
  for (const a of update.getAnimations()) a.cancel()
  update.animate([{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], 1750)
}

function frame(now: number) {
  if (document.hidden || mode === 'pause' || (mode === 'lost' && sinceHit >= 0.8)) return
  if (mode === 'ready' && now - last < 40) {
    animation = requestAnimationFrame(frame)
    return
  }
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000))
  last = now
  if (mode === 'play') {
    accumulator += dt
    while (accumulator + 1e-9 >= step / run.timeScale) {
      accumulator -= step / run.timeScale
      const left = keys.has('KeyA') || keys.has('ArrowLeft')
      const right = keys.has('KeyD') || keys.has('ArrowRight')
      const direction = stick == null ? Number(right) - Number(left) || mobile?.direction(run) || 0 : steer
      const gate = run.step(direction, duck || keys.has('KeyS') || keys.has('ArrowDown'),
        sprint || keys.has('ShiftLeft') || keys.has('ShiftRight'))
      const previousTrials = trials.earned
      if (!run.continuedFrom && !run.newYear) trials.update(run)
      let update = ''
      if (previousTrials !== trials.earned) {
        update = `Trial complete \u00b7 ${trials.completed}/${trials.total}`
      }
      if (gate) {
        const saved = loadCheckpoint()
        if (saved && (!checkpoint || saved.distance > checkpoint.distance)) checkpoint = saved
        if (!checkpoint || gate.distance >= checkpoint.distance) {
          checkpoint = gate
          const stored = storeCheckpoint(gate)
          trials.save()
          if (update) update += ' / '
          update += `Checkpoint \u00b7 ${gate.distance} m${stored ? '' : ' (this tab)'}`
          if (!run.inDanger) sound?.checkpoint()
        }
      }
      if (update) announce(update)
      for (const event of run.events) {
        scene.cue(run, event)
        sound?.cue(run, event)
        if (event.cue === 'wish' || event.cue === 'miss') {
          const i = event.item!.month!
          const [, , name, gift] = grapes[i]
          const reward = `${name} \u00b7 ${event.cue === 'wish' ? gift : 'Missed'}`
          const line = i === 5 ? 'Tiny footprints.' : i === 6 ? 'Too small to be his.'
            : event.cue === 'miss' ? '' : i === 0 ? 'Only an echo.' : i === 10 ? 'Anyone there?' : ''
          if (line) announce(reward)
          flash(line || reward, true)
          if (run.picked === grapes.length) scene.equip(celestial)
        }
        if (event.cue === 'grow') flash(run.apex ? `Apex ${apexSize}\u00d7` : 'Hunter!')
        if (event.cue === 'smash' && !run.lantern && !(event.item?.s === openingGate && !run.lap && run.hunter)) {
          flash(run.chain > 1 ? `${run.chain} smashed!` : 'Smashed!')
        }
        if (event.cue === 'blessing' && event.power) flash(`${powers[event.power].name} ${run.ranks[event.power]}`)
        if (event.cue === 'shield') announce('Guard ready')
        if (event.cue === 'blocked' && !run.chasing) {
          if (run.newYear) flash('Guard saved you')
          else announce('Guard saved you')
        }
        if (event.cue === 'bound' && run.terrain === 'steps' && run.at < 200) flash('Monsoon Steps', true)
        if (event.cue === 'timber') flash('Timber Chute!', true)
        if (event.cue === 'shatter') flash(run.terrain === 'steps' ? 'Tidal stomp!' : 'Log jam!', true)
        if (event.cue === 'rumble') flash('Dodge to stay ahead!', true)
        if (event.cue === 'shortcut') flash('Shortcut!', true)
        if (event.cue === 'torch' && run.at > lip) flash(`Torch ${run.lights}/3`)
        if (event.cue === 'axle') flash('Axle hit!')
        if (event.cue === 'cascade') flash('Wheel combo!', true)
        if (event.cue === 'glide') flash('Long jump!')
        if (event.cue === 'stomp' && !run.events.some(e => e.cue === 'axle')) flash('Stomp!')
        if (event.cue === 'lantern') flash('Lantern Rush!', true)
        if (event.cue === 'finish') flash(run.chain ? `${run.chain} gate chain!` : 'Rush complete!')
        if (event.cue === 'minute') flash('Titan rampage!', 'titan')
        if (event.cue === 'sprint' && run.monsoon) flash('Monsoon!')
        if (event.cue === 'moon' || event.cue === 'crown') {
          flash(event.cue === 'moon' ? 'Lotus shimmer' : 'Sun crown')
          secrets.add(event.cue)
          try { localStorage.setItem(`vana.${event.cue}`, '1') } catch { /* Session only. */ }
        }
      }
      if (run.hit) { lose(); break }
      if (run.finished) { finishWish(); break }
    }
    if (!run.hit && !run.finished) { sound?.update(run); hud() }
  }
  if (mode === 'ending') {
    const before = ending
    ending += dt
    if (before < 2.65 && ending >= 2.65) {
      sound?.reply()
      text('answer', 'Something answered.')
    }
    if (ending >= 4.4) wishResult()
  }
  if (mode === 'lost') sinceHit += dt
  if (mode !== 'lost' || sinceHit < 0.8) paint(dt)
  animation = requestAnimationFrame(frame)
}

el('go').onclick = () => play()
el('continue').onclick = () => play(true)
el('pause').onclick = pause
el('angle').onclick = () => {
  if (!scene) return
  const center = scene.changeCamera()
  el('angle').setAttribute('aria-pressed', String(center))
  el('angle').title = center ? 'Centered camera (C)' : 'Shoulder camera (C)'
  if (mode === 'play') flash(center ? 'Center' : 'Shoulder')
  else if (mode === 'ready' && !run.newYear) text('eyebrow', center ? 'Camera  /  Centered' : 'Camera  /  Shoulder')
  else paint()
}
el('mute').onclick = () => {
  muted = !muted
  audio()
  try { localStorage.setItem('rush2.mute', muted ? '1' : '0') } catch { /* Session only. */ }
}
el('full').hidden = !document.fullscreenEnabled
el('full').onclick = () => {
  if (document.fullscreenElement) void document.exitFullscreen()
  else void document.documentElement.requestFullscreen()
}
el('jump').onpointerdown = () => run.jump()
el('sprint').onpointerdown = e => {
  el('sprint').setPointerCapture(e.pointerId)
  sprint = true
}
el('sprint').onlostpointercapture = () => { sprint = false }
el('duck').onpointerdown = e => {
  el('duck').setPointerCapture(e.pointerId)
  run.stomp()
  duck = true
}
el('duck').onlostpointercapture = () => { duck = false }
canvas.onpointerdown = e => {
  if (mode === 'ready' || (mode === 'lost' && sinceHit > 0.32)) {
    if (mobile?.scheme !== 'tilt') void play()
  } else if (mode === 'play') {
    if (mobile?.gestures && e.pointerType !== 'mouse') {
      canvas.setPointerCapture(e.pointerId)
      mobile.begin(e, run)
    } else if (e.pointerType === 'mouse' || e.clientX > innerWidth * 0.6) run.jump()
    else if (stick == null) {
      stick = e.pointerId
      origin = e.clientX
      canvas.setPointerCapture(stick)
    }
  }
}
canvas.onpointermove = e => {
  if (mobile?.gestures) mobile.move(e, run)
  if (stick !== e.pointerId) return
  steer = Math.min(1, Math.max(-1, (e.clientX - origin) / 39))
  el('nub').style.transform = `translateX(${steer * 33}px)`
}
canvas.onpointerup = e => {
  mobile?.move(e, run)
  mobile?.end(e.pointerId)
}
canvas.onpointercancel = e => mobile?.end(e.pointerId, true)
canvas.onlostpointercapture = e => {
  mobile?.end(e.pointerId)
  if (stick === e.pointerId) {
    stick = null
    steer = 0
    el('nub').style.transform = ''
  }
}
window.addEventListener('keydown', e => {
  const k = e.code
  if (e.metaKey || e.ctrlKey || e.altKey || mode === 'loading' || journal.open) return
  if (e.target instanceof HTMLButtonElement && (e.target === el('trials') || e.target === el('continue') ||
    e.target === el('share') || el('paths').contains(e.target) || el('touchHelp').contains(e.target)) &&
    (k === 'Space' || k === 'Enter')) return
  if (k === 'Enter' && e.target instanceof HTMLButtonElement) return
  if (k.startsWith('Arrow') || k === 'Space') e.preventDefault()
  if (e.repeat) return
  if (mode === 'play' && (k === 'KeyS' || k === 'ArrowDown')) run.stomp()
  keys.add(k)
  if (k === 'KeyR' && !run.newYear && checkpoint && (mode === 'ready' || mode === 'lost')) play(true)
  else if (k === 'Space' || k === 'ArrowUp' || k === 'Enter') {
    if (mode === 'play') run.jump()
    else if (mode !== 'lost' || sinceHit > 0.24) play()
  } else if (k === 'KeyP' || k === 'Escape') {
    if (mode === 'pause') play()
    else pause()
  } else if (k === 'KeyM') el('mute').click()
  else if (k === 'KeyC') el('angle').click()
  else if (k === 'KeyF' && document.fullscreenEnabled) el('full').click()
})
window.addEventListener('keyup', e => keys.delete(e.code))
window.addEventListener('blur', pause)
function rotated() {
  if (mobile?.scheme === 'tilt') pause()
}
screen.orientation?.addEventListener('change', rotated)
window.addEventListener('orientationchange', rotated)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
  else if (mode === 'ready' || mode === 'lost' || mode === 'ending') {
    cancelAnimationFrame(animation)
    last = performance.now()
    animation = requestAnimationFrame(frame)
  }
})
canvas.addEventListener('webglcontextlost', pause)
function repaint() {
  if (mode === 'lost' || mode === 'pause') requestAnimationFrame(() => paint())
}
window.addEventListener('resize', repaint)
for (const key of powerNames) el(key).style.color = powers[key].color
canvas.addEventListener('webglcontextrestored', repaint)
if (muted) audio()
else prepareAudio()
createWorld(canvas, run, ratio => {
  progress.value = 5 + ratio * 87
  if (ratio === 1) text('status', 'Preparing the trail...')
}).then(world => {
  scene = world
  choosePath(featured)
}).catch(error => {
  console.error(error)
  text('status', 'Trail unavailable. Check WebGL 2 and reload the page.')
  progress.hidden = true
})
