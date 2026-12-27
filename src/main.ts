import './style.css'
import './safar.css'
import { Sound } from './audio'
import { loadCheckpoint, storeCheckpoint } from './checkpoint'
import { MobileControls, type Scheme } from './mobile'
import { Run, action, apex, apexSize, approachLead, axle, bridge, grapes, length, lip, maxLead, openingGate, powers, rampWidth,
  step, threshold, titanSize, titanTime, torches, type Power, type Secret, type Thing } from './run'
import { createWorld } from './world'
import { celestial, hides, Trials } from './trials'
import { fortune, shareWish } from './wish'
import { indiaDay, parseInvite, parseRaasta, question, raasta, raastaEnd, safeWidth, wellAt, type Invite, type Raasta } from './kuan'
import { saveWellCard, shareMove, shareWell } from './invite'
import { collections, Passport } from './passport'
import { chapterAt, chapterLength, chapters, loadJourney, storeJourney } from './safar'
import { makers } from './makers'
import { playFilm } from './film'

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
const paths = ['safar', 'kuan', 'midnight'] as const
const journey = loadJourney()
let pick = journey.home ? 0 : journey.reached
let spoken = 0
let radioUntil = 0
let cardUntil = 0
let goalShown = false
type Path = typeof paths[number]
let teachWell = true
let record = false
try {
  muted = localStorage.getItem('rush2.mute') === '1'
  best = Number(localStorage.getItem('rush2.best')) || 0
  firstRun = !best && !localStorage.getItem('vana.started')
  if (localStorage.getItem('vana.moon')) secrets.add('moon')
  if (localStorage.getItem('vana.crown')) secrets.add('crown')
} catch { /* The game also works without persistent storage. */ }
const trials = new Trials(best)
const passport = new Passport()
let today = ''
let skippable = false

function refreshDaily() {
  today = indiaDay()
  text('todayName', passport.today ? 'Stamped' : raasta(today).title)
}

function previewHide(i: number) {
  const restore = run.won ? celestial : mode === 'ready' ? run.kuan?.invite?.reply?.hide ?? trials.selected : trials.selected
  scene.portrait(el('portrait') as HTMLCanvasElement, i, restore)
  paint()
}

function showPage(page: string) {
  for (const section of journal.querySelectorAll('section')) section.hidden = section.id !== page
  for (const tab of el('pages').querySelectorAll('button')) {
    tab.setAttribute('aria-pressed', String(tab.dataset.page === page))
  }
  text('trialTitle', page === 'skins' ? 'Rex hides' : page === 'passport' ? 'Shivalik Passport'
    : page === 'guide' ? 'Field guide' : page === 'tapes' ? 'Radio Raasta' : page === 'credits' ? 'Credits' : 'Forest Trials')
  if (page === 'skins') previewHide(trials.selected)
  journal.scrollTop = 0
}

for (const tab of el('pages').querySelectorAll('button')) tab.onclick = () => showPage(tab.dataset.page!)
function syncSensitivity() {
  for (const b of el('sensitivity').querySelectorAll('button')) {
    b.setAttribute('aria-pressed', String(mobile?.sensitivity === b.textContent))
    b.onclick = () => {
      mobile?.setSensitivity(b.textContent!)
      syncSensitivity()
    }
  }
}
el('phoneSettings').hidden = !mobile
el('replay').onclick = () => {
  mobile?.replay()
  teachWell = true
  text('replay', 'Lessons reset for your next run')
}

function showJournal() {
  const k = run.kuan
  const practise = mode === 'lost' && run.ranked && k?.fate && passport.canPractise(k.number)
  el('practice').hidden = !practise
  if (practise) text('practice', `Practise well ${k!.number}`)
  text('dailyCount', `Aaj Ka Raasta / ${passport.dailyCount} day${passport.dailyCount === 1 ? '' : 's'} stamped${passport.today ? ' / Today complete' : ''}`)
  el('sets').replaceChildren(...collections.map((set, i) => {
    const block = document.createElement('div')
    const heading = document.createElement('h3')
    heading.textContent = set.name
    block.append(heading)
    set.stamps.forEach((name, j) => {
      const row = document.createElement('p')
      row.classList.toggle('stamped', passport.has(i * 3 + j))
      row.textContent = name
      block.append(row)
    })
    const reward = document.createElement('b')
    reward.textContent = `${passport.unlocked(i) ? 'Equipped' : 'Unlock'}: ${set.reward}`
    block.append(reward)
    return block
  }))
  text('replay', 'Replay lessons')
  syncSensitivity()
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
    const locked = !trials.unlocked(i)
    button.classList.toggle('locked', locked)
    button.setAttribute('aria-pressed', String(trials.selected === i))
    button.textContent = name
    const status = document.createElement('span')
    status.textContent = locked ? need === 'grapes' ? '12 grapes' : need === 'safar' ? 'Finish Safar' : `${need} trial${need === 1 ? '' : 's'}`
      : trials.selected === i ? 'Equipped' : 'Equip'
    button.append(status)
    button.onclick = () => {
      if (locked) {
        previewHide(i)
        return
      }
      trials.equip(i)
      for (const other of el('hides').querySelectorAll('button:not(.locked)')) {
        other.setAttribute('aria-pressed', String(other === button))
        other.querySelector('span')!.textContent = other === button ? 'Equipped' : 'Equip'
      }
      equipPlayer(run.won ? celestial : trials.selected)
      previewHide(i)
    }
    return button
  }))
  showTapes()
  if (!journal.open) journal.showModal()
  showPage(mode === 'pause' ? 'guide' : run.safar ? 'tapes' : 'trialsPage')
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

function showTapes() {
  const found = chapters.filter((_, i) => journey.tapes & (1 << i)).length
  text('tapeCount', `${found} of ${chapters.length} tapes found`)
  el('tapeList').replaceChildren(...chapters.map(({ tape, name }, i) => {
    const row = document.createElement('p')
    const title = document.createElement('b')
    const have = !!(journey.tapes & (1 << i))
    title.textContent = have ? tape.title : `Chapter ${i + 1}: ${i <= journey.reached ? name : '...'}`
    row.classList.toggle('missing', !have)
    row.append(title, have ? tape.text : 'Only static so far.')
    return row
  }))
}

el('makers').replaceChildren(...makers.flatMap(({ title, author, url }) => {
  const link = document.createElement('a')
  link.href = url
  link.target = '_blank'
  link.rel = 'noopener'
  link.textContent = `${title} by ${author}`
  return [link, document.createElement('br')]
}))

function showChapters() {
  el('chapters').hidden = !run.safar || mode === 'pause'
  if (!run.safar) return
  el('chapters').replaceChildren(...chapters.map(({ name }, i) => {
    const button = document.createElement('button')
    const locked = i > journey.reached && !journey.home
    button.disabled = locked
    button.setAttribute('aria-pressed', String(i === pick))
    button.setAttribute('aria-label', locked ? `Chapter ${i + 1}, locked` : `Chapter ${i + 1}, ${name}`)
    button.textContent = String(i + 1)
    button.classList.toggle('taped', !!(journey.tapes & (1 << i)))
    button.onclick = () => {
      if (preparing || i === pick && mode === 'ready') return
      pick = i
      choosePath('safar')
    }
    return button
  }))
}

function say(words: string, meaning: string) {
  const radio = el('radio')
  radio.querySelector('b')!.textContent = words
  radio.querySelector('span')!.textContent = meaning
  radio.hidden = false
  radioUntil = run.time + 4.6
  sound?.tune()
}

function chapterCard(i: number) {
  const card = el('card')
  const [count, name, where] = card.children
  count.textContent = `Chapter ${i + 1} of ${chapters.length}`
  name.textContent = chapters[i].name
  where.textContent = chapters[i].where
  card.hidden = false
  cardUntil = run.time + 2.6
}

function hush() {
  el('radio').hidden = el('card').hidden = true
  radioUntil = cardUntil = 0
}

function narrate() {
  if (radioUntil && run.time > radioUntil) { el('radio').hidden = true; radioUntil = 0 }
  if (cardUntil && run.time > cardUntil) { el('card').hidden = true; cardUntil = 0 }
  for (const [at, words, meaning] of chapters[run.chapter].lines) {
    if (run.distance >= at && spoken < at) {
      spoken = at
      if (run.distance < at + 40) say(words, meaning)
    }
  }
}

function finishJourney() {
  const first = !journey.home
  journey.home = true
  journey.reached = chapters.length - 1
  journey.tapes |= run.tapes
  storeJourney(journey)
  trials.grantJourney()
  hush()
  change('ending')
  text('answer', '')
  sound?.roar()
  const finished = run
  void playFilm('end', muted).then(() => {
    if (run !== finished || mode !== 'ending') return
    sound?.reply()
    pick = 0
    change('lost')
    text('eyebrow', first ? 'Safar complete  /  Samay Rex unlocked' : 'Safar complete')
    text('title', 'Akela nahi.')
    const found = chapters.filter((_, i) => journey.tapes & (1 << i)).length
    text('tagline', 'Not the last one after all.')
    text('result', found === chapters.length ? 'All six tapes found. The whole story is in Tapes.'
      : `${found} of ${chapters.length} tapes found. The rest are still out there.`)
    text('action', 'Run it again')
  })
}

function choosePath(path: Path, invite?: Invite, route?: Raasta) {
  if (preparing || !scene || journal.open) return
  const newYear = path === 'midnight', safar = path === 'safar'
  run = newYear ? Run.midnight() : safar ? Run.journey(pick) : route ? Run.today(route) : Run.wells(invite)
  const k = safar ? undefined : run.kuan
  hush()
  ending = sinceHit = 0
  document.body.classList.toggle('midnight', newYear)
  document.body.classList.toggle('endless', run.endless)
  document.body.classList.toggle('safar', safar)
  document.body.classList.toggle('raasta', !!route)
  document.body.classList.remove('reunited')
  for (const id of paths) el(id).setAttribute('aria-pressed', String(path === id))
  text('title', '')
  if (k) {
    run.distance = k.well.s - 7
    const reply = invite?.reply
    if (reply) {
      k.fate = reply.fate
      ending = 3
    }
    text('eyebrow', invite ? `Well ${String(k.number).padStart(2, '0')}  /  ${reply ? 'Friend reply' : k.rescue ? 'Friend rescue' : 'Friend dare'}`
      : `Vana Rush  /  Endless  /  Best ${best} m`)
    text('topLine', reply ? 'Bhej' : invite ? k.rescue ? 'Dost ko' : 'Dare' : 'Aage Kuan,')
    text('bottomLine', reply ? 'Wapas' : invite ? k.rescue ? 'Bachao!' : 'accepted?' : 'Peeche Khai')
    text('tagline', reply ? k.caption : invite ? k.rescue ? 'Your friend is in this well.' : 'One well. One chance to show them.'
      : 'Dodge the wells. Outrun the collapsing trail.')
    text('result', reply ? `${k.outcome}  /  Your turn at well ${k.number}` : k.rescue ? 'Clear the rim to pull them out.'
      : 'Follow the mangoes or jump. Stay off the broken edges.')
    text('action', invite ? 'Play this well' : 'Start run')
    if (route) {
      text('eyebrow', `Aaj Ka Raasta  /  ${route.day}`)
      text('topLine', 'Aaj Ka')
      text('bottomLine', 'Raasta')
      text('tagline', `${route.title}: ${route.instruction}.`)
      text('result', route.day !== indiaDay() ? 'Replay only. No daily stamp.' : passport.today ? 'Already stamped today. Play again!'
        : 'Reach the finish with the goal done. New route at midnight IST.')
      text('action', 'Take the dare')
    } else if (!invite) {
      refreshDaily()
      text('result', passport.pending ? 'Jugaad ready: one automatic well save.' : passport.next ?
        `Next stamp: ${passport.next}` : 'Follow the mangoes or jump. Avoid the broken edges.')
    } else if (k.drill) {
      const archive = invite.day && invite.day !== indiaDay()
      text('eyebrow', k.route ? `Aaj Ka Raasta  /  ${invite.day}` : `Well ${k.number}  /  ${invite.practice ? 'Practice' : 'Beat my move'}`)
      text('topLine', k.route ? 'Aaj Ka' : invite.practice ? 'Practise' : 'Beat my')
      text('bottomLine', k.route ? 'Raasta' : invite.practice ? `Well ${k.number}` : 'Move')
      text('tagline', k.instruction ?? 'Steer around the opening or jump across.')
      text('result', k.route ? archive ? 'Replay only. No daily stamp.' : passport.today ? 'Already stamped today. Play again!' :
        'Earn today\u2019s stamp. Unlimited tries until midnight IST.' : invite.practice ?
        'Slow approach. No scores, stamps or saves.' : 'Match the move in one crossing. No power-ups.')
      text('action', invite.practice ? 'Practise' : 'Take the dare')
    }
  } else if (safar) {
    const { name, where } = chapters[pick]
    // A clean stretch of the chapter for the portrait. Play starts a fresh run.
    run.distance += 9
    run.things = run.next = []
    run.size = 1.12
    run.ranks.guard = 0
    text('eyebrow', `Vana Rush  /  Safar  /  Chapter ${pick + 1}`)
    text('topLine', pick ? name.split(' ').slice(0, -1).join(' ') || 'Safar' : 'Samay Ke')
    text('bottomLine', pick ? name.split(' ').at(-1)! : 'Us Paar')
    text('tagline', pick ? where : 'He fell out of his time and into ours.')
    text('result', journey.home ? 'Safar complete. Any chapter, any time.'
      : pick ? 'The radio is still playing. Keep south.' : 'Delhi is empty. A radio is still playing. Follow it.')
    text('action', pick || journey.reached ? `Play chapter ${pick + 1}` : 'Begin')
    const current = run
    scene.prepare(pick).then(() => { if (run === current && mode === 'ready') paint() })
  } else {
    text('eyebrow', 'Vana Rush  /  New Year 2027')
    text('topLine', 'One more')
    text('bottomLine', 'Roar')
    text('tagline', 'For 66 million years, only his echo answered.')
    text('result', 'Catch 12 purple grapes. His only wish? A roar back.')
    text('action', 'Make a wish')
  }
  trials.newHide = ''
  trials.earned = 0
  equipPlayer(invite?.reply?.hide ?? trials.selected)
  scene.reset(reduced.matches, safar ? run.size : 1)
  change('ready')
  paint()
  cancelAnimationFrame(animation)
  animation = requestAnimationFrame(frame)
}

function equipPlayer(hide: number) {
  scene.equip(hide)
  const k = run.kuan
  if (k?.invite) k.friendHide = k.invite.hide === hide ? (hide === 2 ? 0 : 2) : k.invite.hide
}

function openPath() {
  const hash = location.hash
  const route = hash === '#raasta' ? raasta() : parseRaasta(hash)
  if (route) choosePath('kuan', undefined, route)
  else if (hash === '#grapes') choosePath('midnight')
  else if (!hash || hash === '#safar') choosePath('safar')
  else choosePath('kuan', parseInvite(hash, hides.length))
}
window.addEventListener('hashchange', openPath)

for (const id of paths) {
  el(id).onclick = () => {
    if (preparing) return
    history.replaceState(history.state, '', id === 'midnight' ? '#grapes' : `#${id}`)
    choosePath(id)
    el('go').focus({ preventScroll: true })
  }
}

el('today').onclick = () => {
  if (preparing) return
  history.replaceState(history.state, '', '#raasta')
  choosePath('kuan', undefined, raasta())
}
el('practice').onclick = () => {
  const k = run.kuan
  if (!k || preparing) return
  journal.close()
  choosePath('kuan', { ...wellAt(k.number), hide: 0, fate: 'clear', practice: true })
}

el('share').onclick = async () => {
  const current = run
  paint()
  try {
    const message = current.kuan && (current.kuan.fate || current.raasta) ? await shareWell(current.kuan, trials.selected)
      : current.lastMove ? await shareMove(current.lastMove) : await shareWish(current, canvas)
    if (run === current && message) text('share', message)
  } catch { text('share', 'Try sharing again') }
}
el('saveCard').onclick = () => {
  if (!run.kuan?.fate) return
  paint()
  saveWellCard(run.kuan, canvas, passport.unlocked(0))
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
  } else if (mode === 'lost') text('action', run.newYear ? 'Try again' : 'Retry')
  else if (run.safar) text('action', pick || journey.reached ? `Play chapter ${pick + 1}` : 'Begin')
  else if (!checkpoint || !run.ranked) {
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
  document.body.classList.toggle('kuan', !!run.kuan?.invite || !!run.kuan?.fate)
  el('fastRetry').hidden = true
  el('today').hidden = mode !== 'ready' || !run.ranked
  showChapters()
  resetControls()
  last = performance.now()
  accumulator = 0
  text('best', `${best} M`)
  if (mode !== 'play') {
    mobile?.reset()
    run.teachingTurn = false
    el('continue').hidden = el('checkpointNote').hidden = !checkpoint || mode === 'pause' || !run.ranked
    const k = run.kuan
    el('saveCard').hidden = run.safar || !k?.fate || mode !== 'lost' || !!k.invite?.practice
    el('share').hidden = run.safar || mode !== 'lost' || !!k?.invite?.practice || (!k?.fate && !run.raasta && !run.lastMove && (!run.newYear || !run.picked))
    if (checkpoint && mode !== 'pause' && run.ranked) {
      text('continueLabel', `Continue ${checkpoint.distance} m`)
      text('action', mode === 'lost' ? 'Retry' : 'Fresh run')
    }
    trials.save()
    const more = k?.fate && run.ranked && passport.canPractise(k.number) ? 'Practice +' : 'More'
    text('trials', mode === 'pause' ? 'Guide' : run.safar ? 'Tapes & more' : mode === 'lost' && k ? more : `Forest Trials ${trials.completed}/${trials.total}`)
    text('earned', run.ranked && mode !== 'ready' ? trials.newHide ? `Unlocked: ${trials.newHide}` : passport.earned ||
      (trials.earned ? 'Trial complete!' : '') : '')
    if (mode !== 'pause') phoneMenu()
  }
  document.body.classList.toggle('lantern', mode === 'play' && run.lantern)
  document.body.classList.remove('closing', 'pursued')
  const clue = !secrets.has('moon') ? 'Find the blue lotus at the falls' : 'Leap for the hanging bell'
  text('secrets', run.safar ? '' : `Forest secrets ${secrets.size}/2` + (secrets.size === 2 ? '  /  Lotus & crown' : next === 'ready' ? '' : '  /  ' + clue))
  if (mode !== 'play') sound?.stop()
  if (mode === 'lost' || mode === 'ready') hush()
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
  if (mode === 'loading' || mode === 'play' || (mode === 'ending' && el('fastRetry').hidden) || journal.open || preparing) return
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
    const invite = run.kuan?.invite, route = run.raasta
    goalShown = false
    if (run.safar) {
      const before = run
      if (mode === 'lost' && !run.arrived) pick = run.chapter
      preparing = true
      if (!pick && !journey.reached && !journey.tapes && mode === 'ready') {
        audio()
        await playFilm('start', muted)
      }
      await scene.prepare(pick)
      preparing = false
      if (run !== before || document.hidden) return
    }
    const story = run.safar
    run = story ? Run.journey(pick) : route ? Run.today(route) : invite ? Run.wells(invite.reply ? { index: invite.index, lap: invite.lap, ...invite.reply } : invite)
      : run.newYear ? Run.midnight() : resumeCheckpoint && checkpoint ? Run.resume(checkpoint) : new Run(undefined, firstRun)
    passport.start(run)
    if (story) run.tapes = journey.tapes
    spoken = run.distance - 1
    if (!run.continuedFrom && run.ranked) run.lastLanding = footprint
    if (firstRun && run.ranked) {
      firstRun = false
      try { localStorage.setItem('vana.started', '1') } catch { /* Session only. */ }
    }
    equipPlayer(trials.selected)
    scene.reset(!!run.kuan || skipIntro || !!run.continuedFrom, run.size)
    document.body.classList.remove('reunited')
    ending = 0
    lastBell = -1
    el('continued').hidden = !run.continuedFrom || run.safar
    skipIntro = true
    notice.textContent = ''
    holdNoticeUntil = 0
    sinceHit = 0
  }
  change('play')
  if (run.safar && run.distance < pick * chapterLength + 5) chapterCard(run.chapter)
  cancelAnimationFrame(animation)
  animation = requestAnimationFrame(frame)
  audio()
  hud()
  if (fallback) announce('Tilt unavailable \u00b7 Drag to steer')
  else if (run.jugaad === 'ready') announce('Jugaad ready \u00b7 One well save')
}

function pause() {
  if (mode !== 'play') return
  change('pause')
  text('eyebrow', run.safar ? `Safar  /  ${chapters[run.chapter].name}` : run.continuedFrom ? `Continued from ${run.continuedFrom} m` : 'Vana Rush')
  text('title', 'Paused')
  text('action', 'Resume')
  text('result', run.newYear ? 'Catch all twelve purple grapes in one run.' : run.chasing
    ? 'Dodge red and release Duck after each arch.' : run.y ? 'Tap down to stomp' : 'Sprint for bonus speed and torches.')
  phoneMenu()
  stats()
  if (run.newYear) text('tagline', `${run.picked}/12 grapes  \u00b7  ${grapes[run.bells]?.[2] ?? 'Midnight'}`)
  if (run.raasta) {
    text('eyebrow', `Aaj Ka Raasta  /  ${run.raasta.day}`)
    text('tagline', `${run.raasta.instruction}  \u00b7  ${goalText()}`)
  } else if (run.kuan?.invite) {
    text('tagline', run.kuan.instruction ?? `Aage Kuan, Peeche Khai  /  Well ${run.kuan.number}`)
    if (!mobile) text('result', run.kuan.goal ? 'Resume to continue your attempt.' : 'Steer around the well or jump over it.')
  }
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

function saveDistance() {
  const distance = Math.floor(run.distance)
  record = !run.continuedFrom && distance > best
  if (record) {
    best = distance
    try { localStorage.setItem('rush2.best', String(best)) } catch { /* Session only. */ }
  }
  return distance
}

function loseChapter(reason: string) {
  change('lost')
  const { name } = chapters[run.chapter]
  text('eyebrow', `Chapter ${run.chapter + 1}  /  ${name}  /  ${Math.floor(run.distance - run.chapter * chapterLength)} of ${chapterLength} m`)
  text('title', run.kuan?.fate ? run.kuan.caption : 'Ruko mat.')
  text('tagline', reason)
  text('result', run.kuan?.fate ? '' : 'You keep every tape you pick up.')
  text('action', 'Try again')
}

function goalText() {
  const { target, unit } = run.raasta!
  return run.goalMet ? 'Goal done' : `${Math.min(run.goalCount, target)} of ${target} ${unit}`
}

function loseRaasta() {
  const route = run.raasta!
  change('lost')
  text('eyebrow', `Aaj Ka Raasta  /  ${Math.floor(run.distance)} of ${raastaEnd} m`)
  text('title', 'So close!')
  text('tagline', `${message(run.hit!)} ${run.hit!.kind === 'rock' ? 'at the red X' : ''}`.trim())
  text('result', `${route.title}: ${goalText()}`)
  text('share', 'Share route')
  text('action', 'Retry')
}

function lose() {
  if (run.raasta) return loseRaasta()
  if (run.newYear) return wishResult()
  if (run.safar) return loseChapter(`${message(run.hit!)} ${run.hit!.kind === 'rock' ? 'at the red X' : ''}`.trim())
  const distance = saveDistance()
  change('lost')
  text('share', 'Beat my move')
  text('title', record ? 'New best!' : 'Run over')
  text('eyebrow', run.continuedFrom ? `Continued from ${run.continuedFrom} m`
    : record ? 'Personal record' : distance === best ? 'Personal best matched' : `${best - distance} m from your best`)
  text('result', `${message(run.hit!)} ${run.hit!.kind === 'rock' ? 'at the red X' : ''}`.trim())
  text('action', 'Retry')
  stats()
  if (!el('earned').textContent && passport.next) text('earned', `Next stamp: ${passport.next}`)
}

function wellHud() {
  const k = run.kuan!
  const gap = k.well.s - run.at
  const edge = Math.abs(run.x) > Math.min(safeWidth(run.at, run.x), safeWidth(run.at + 10, run.x)) - .08
  const direction = k.index === 1 || (k.goal === 'right' && !run.raasta) ? 'right' : 'left'
  const steering = mobile?.gestures ? mobile.steering : 'Steer'
  const jump = mobile?.gestures ? 'Swipe up' : 'Jump'
  run.teachingTurn = teachWell && !!mobile && (!k.lap || !!k.invite)
  if (run.at - k.start >= 30) teachWell = false
  lesson.hidden = true
  el('wellHud').hidden = false
  const fruitTarget = k.goal === 'fruit' || k.goal === 'feast' ? run.raasta?.target ?? (k.goal === 'fruit' ? 6 : 8) : 0
  const name = k.route?.title ?? (k.invite?.practice ? 'Practice' : k.rescue ? 'Rescue' : 'Dare')
  if (run.raasta) text('wellHud', `${name}  /  ${goalText()}`)
  else text('wellHud', fruitTarget ? `${name}  /  ${run.fruit} of ${fruitTarget}` :
    `Well ${String(k.number).padStart(2, '0')}` + (k.invite ? `  /  ${name}` : ''))
  if (k.invite) {
    choice.hidden = fork.hidden = chase.hidden = true
    text('duckLabel', run.y ? 'Stomp' : 'Duck')
    el('duck').classList.toggle('air', !!run.y)
    el('streaks').style.opacity = '0'
  }
  let label = ''
  let move = ''
  if (k.goal === 'combo' && gap < -4 && run.at < axle) {
    if (run.at < lip) label = 'Aim for the gold ramp'
    else if (run.launched && !run.diving && !run.cart.used) {
      label = run.onTarget ? (mobile?.gestures ? 'Swipe down!' : 'Stomp now!') : 'Aim for the cart'
    }
  } else if (edge && !run.y) {
    label = 'Broken edge!'
    move = run.x > 0 ? 'left' : 'right'
  } else if (!run.y && gap > 1 && gap < 49) {
    if (k.goal === 'jump') {
      label = gap < run.speed * .72 ? `${jump} now!` : 'Jump over the well'
      move = 'jump'
    } else if (k.goal === 'bridge' && k.index === 2 && !k.built) {
      label = gap > 27 ? 'Smash the wagon' : 'Missed the wagon'
      if (gap > 27 && run.x > -1.5) move = 'left'
    } else if (k.built && k.goal !== 'right') {
      label = 'Cross the logs'
      move = run.x < -1 ? 'right' : run.x > 1 ? 'left' : ''
    } else if ((k.goal === 'right' && (!run.raasta || k.index === 1)) || k.goal === 'tilt' || fruitTarget) {
      label = fruitTarget ? 'Follow the mangoes' : `${steering} ${direction}`
      move = direction
    } else if (gap < run.speed * .72 && Math.abs(run.x - k.well.x) < k.well.radius + .18) {
      label = `${jump} now!`
      move = 'jump'
    } else if (gap >= run.speed * .72 && Math.abs(run.x - k.well.x) < k.well.radius + .38) {
      label = `${steering} ${direction} or ${mobile?.gestures ? 'swipe up' : 'jump'}`
      move = direction
    }
  }
  hint.dataset.move = move
  hint.dataset.action = edge ? 'danger' : k.built ? 'smash' : ''
  text('hint', label)
}

function wellEnding(before: number) {
  const k = run.kuan!
  if (skippable && ending >= .45) el('fastRetry').hidden = false
  if (before < .37 && ending >= .37) {
    if (k.fate === 'well') {
      sound?.cue(run, { cue: 'splash' })
      sound?.rope()
    } else if (k.fate === 'khai') sound?.cue(run, { cue: 'crash' })
    else if (k.rescue) sound?.rope()
    else if (!k.missed) sound?.checkpoint()
  }
  if (before < 1.65 && ending >= 1.65) {
    if (k.fate === 'well') sound?.bucket()
    else if (k.fate === 'clear' && !k.missed) sound?.roar()
    text('answer', k.caption)
  }
  if (ending < 2.85) return
  if (!k.drill && k.fate === 'well') passport.sawEnding()
  if (run.safar) return loseChapter(k.fate === 'well' ? 'Follow the mangoes around the well, or jump it.' : 'Stay inside the cracks or jump across.')
  change('lost')
  const score = k.invite ? '' : `${record ? 'New best ' : run.continuedFrom ? 'Continued ' : ''}${Math.floor(run.distance)} m  /  `
  text('eyebrow', `${score}Well ${k.number}  /  ${k.outcome}`)
  text('title', k.caption)
  let tip = k.invite || k.fate === 'well' ? question : 'Stay inside the cracks or jump across.'
  if (run.ranked) {
    if (passport.pending) tip = 'Guard blocks hits. Jugaad saves one well on your next fresh run.'
    else if (run.jugaad === 'spent' && k.fate === 'well') tip = 'Jugaad already saved you once. Follow the mangoes.'
    else if (k.fate === 'well' && run.ranks.guard) tip = 'Guard blocks hits, not wells. Stomp the cart axle to earn Jugaad.'
    else if (passport.next && k.fate === 'well') tip = `Next stamp: ${passport.next}`
    if (!passport.pending) tip = el('earned').textContent || tip
  } else if (k.drill) {
    tip = k.instruction ?? (k.fate === 'clear' ? 'Ready for Endless. Choose Kuan above.' : 'Follow the fruit or jump over the opening.')
    if (k.route) {
      const success = k.fate === 'clear' && !k.missed
      text('eyebrow', `Aaj Ka Raasta / ${k.day}`)
      if (k.today && !success) tip = `${k.today.instruction}  /  ${goalText()}`
      if (success) tip = k.day === indiaDay()
        ? `Stamped! ${k.route.title} / ${passport.dailyCount} day${passport.dailyCount === 1 ? '' : 's'} collected`
        : 'Replay complete. Only today\u2019s route earns a stamp.'
    }
  }
  text('tagline', tip)
  text('result', '')
  text('action', 'Retry')
  text('share', k.route ? 'Share route' : k.invite?.move ? 'Share dare' : k.invite ? 'Bhej wapas' : k.fate === 'well' ? 'Dost ko bulao' : 'Dare a friend')
}

function hud() {
  if (run.kuan?.invite) return wellHud()
  el('wellHud').hidden = !run.raasta
  if (run.raasta) {
    text('wellHud', `${run.raasta.title}  /  ${goalText()}`)
    if (run.goalMet && !goalShown) {
      goalShown = true
      flash('Goal done! Reach the finish', true)
      sound?.checkpoint()
    }
  }
  el('tapeHud').hidden = !run.safar
  if (run.safar) {
    narrate()
    text('tapeHud', `${chapters[run.chapter].name}  /  Tapes ${chapters.filter((_, i) => run.tapes & (1 << i)).length} of ${chapters.length}`)
  }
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
  el('starter').hidden = !run.starter || run.endless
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
  text('stage', run.titan ? run.safar ? 'Titan' : `Titan ${titanSize}\u00d7` : run.apex ? `Apex / Titan ${remaining}s`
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
  el('shield').hidden = !run.ranks.guard
  el('pail').hidden = run.jugaad !== 'ready'
  if (run.swing) {
    hint.dataset.action = 'smash'
    hint.dataset.move = ''
    text('hint', 'Jugaad! Well save')
    lesson.hidden = choice.hidden = fork.hidden = true
    return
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
  if (!next && !run.newYear && !run.raasta && !run.chasing && !run.y && !run.lantern && !run.sprinting &&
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
  if (run.kuan && run.nearWell && run.at <= run.kuan.well.s + 5 && (!move || move === 'smash')) {
    el('streaks').style.opacity = '0'
    return wellHud()
  }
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
  if (mode === 'ready' && !preparing && !journal.open) {
    if (run.ranked && today !== indiaDay()) refreshDaily()
    if (location.hash === '#raasta' && run.raasta?.day !== indiaDay()) {
      openPath()
      return
    }
  }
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
      if (!run.continuedFrom && run.ranked) {
        trials.update(run)
        passport.update(run)
      }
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
        if (event.cue === 'span') flash('Timber bridge!', true)
        if (event.cue === 'pass' && run.kuan && run.endless && !run.goalMet) flash(run.safar || run.raasta ? 'Bach gaya!' : `Well ${run.kuan.number} clear!`)
        if (event.cue === 'chapter') {
          const i = run.chapter
          pick = i
          journey.reached = Math.max(journey.reached, i)
          storeJourney(journey)
          chapterCard(i)
          void scene.prepare(i)
        }
        if (event.cue === 'slip') {
          sound?.slip()
          flash(['Samay phisla!', 'Kal? Ya aaj?', 'Ek pal, do zamaane!'][Math.floor(run.distance / 203) % 3], true)
        }
        if (event.cue === 'tape') {
          const i = chapterAt(event.item!.s + run.lap * length)
          const fresh = !(journey.tapes & (1 << i))
          journey.tapes |= 1 << i
          storeJourney(journey)
          announce(fresh ? `Tape found \u00b7 ${chapters[i].tape.title}` : 'You already have this tape')
        }
        if (event.cue === 'milestone') flash('Bell!  /  Rush refilled', true)
        if (event.cue === 'jugaad') announce('Jugaad ready \u00b7 One well save')
        if (event.cue === 'swing') {
          mobile?.releaseDrag()
          flash('Arre, bach gaya!', true)
        }
        if (event.cue === 'pail') mobile?.releaseDrag()
        if (event.cue === 'market') flash('Market smash!', true)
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
        if (event.cue === 'grow') flash(run.apex ? run.safar ? 'Apex!' : `Apex ${apexSize}\u00d7` : 'Hunter!')
        if (event.cue === 'smash' && !run.lantern && !(event.item?.s === openingGate && !run.lap && run.hunter)) {
          flash(run.chain > 1 ? `${run.chain} smashed!` : 'Smashed!')
        }
        if (event.cue === 'blessing' && event.power) flash(`${powers[event.power].name} / ${powers[event.power].effect}`)
        if (event.cue === 'shield') announce('Guard \u00b7 Obstacle hits only')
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
      if (run.finished) {
        if (run.arrived) finishJourney()
        else if (run.kuan) {
          if (run.ranked) saveDistance()
          skippable = passport.seen || run.kuan.drill || reduced.matches
          passport.finish(run)
          change('ending')
          text('answer', '')
        } else finishWish()
        break
      }
    }
    if (!run.hit && !run.finished) { sound?.update(run); hud() }
  }
  if (mode === 'ending') {
    const before = ending
    ending += dt
    if (run.arrived) { /* The film is playing; finishJourney takes it from here. */ }
    else if (run.kuan) wellEnding(before)
    else if (before < 2.65 && ending >= 2.65) {
      sound?.reply()
      text('answer', 'Something answered.')
    }
    if (!run.kuan && !run.arrived && ending >= 4.4) wishResult()
  }
  if (mode === 'lost') sinceHit += dt
  if (mode !== 'lost' || sinceHit < 0.8) paint(dt)
  animation = requestAnimationFrame(frame)
}

el('go').onclick = () => play()
el('fastRetry').onclick = () => play()
el('continue').onclick = () => play(true)
el('pause').onclick = pause
el('angle').onclick = () => {
  if (!scene) return
  const center = scene.changeCamera()
  el('angle').setAttribute('aria-pressed', String(center))
  el('angle').title = center ? 'Centered camera (C)' : 'Shoulder camera (C)'
  if (mode === 'play') flash(center ? 'Center' : 'Shoulder')
  else if (mode === 'ready' && run.endless) text('eyebrow', center ? 'Camera  /  Centered' : 'Camera  /  Shoulder')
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
  if (mode !== 'play' && e.target instanceof HTMLButtonElement && e.target !== el('go') &&
    (k === 'Space' || k === 'Enter')) return
  if (k === 'Enter' && e.target instanceof HTMLButtonElement) return
  if (k.startsWith('Arrow') || k === 'Space') e.preventDefault()
  if (e.repeat) return
  if (mode === 'play' && (k === 'KeyS' || k === 'ArrowDown')) run.stomp()
  keys.add(k)
  if (k === 'KeyR' && run.ranked && checkpoint && (mode === 'ready' || mode === 'lost')) play(true)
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
  scene.onSound(kind => sound?.fall(kind === 'land'))
  openPath()
}).catch(error => {
  console.error(error)
  text('status', 'Trail unavailable. Check WebGL 2 and reload the page.')
  progress.hidden = true
})
