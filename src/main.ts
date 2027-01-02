import './style.css'
import './safar.css'
import { Sound } from './audio'
import { loadCheckpoint, storeCheckpoint } from './checkpoint'
import { MobileControls, type Scheme } from './mobile'
import { moves, Tutorial } from './tutorial'
import { Prologue } from './prologue'
import { Run, action, apex, apexSize, approachLead, axle, bridge, grapes, length, lip, maxLead, openingGate, powers, rampWidth,
  step, threshold, titanSize, torches, type Event, type Power, type Secret, type Thing } from './run'
import { createWorld } from './world'
import { celestial, hides, Trials } from './trials'
import { fortune, shareWish } from './wish'
import { indiaDay, parseInvite, parseRaasta, question, raasta, raastaEnd, safeWidth, wagon, wellAt, type Invite, type Raasta } from './kuan'
import { saveWellCard, shareMove, shareWell } from './invite'
import { collections, Passport } from './passport'
import { chapterAt, chapters, completeLevel, finishDistance, levelLength, levels, levelsPerChapter, loadJourney, storeJourney, story as plot, totalStars } from './safar'
import { makers } from './makers'
import { arrival, chapterFilms, playFilm, type Film } from './film'
import { advice } from './murge'
import { landmarkName, rupees, parseDare, type Dare } from './bill'
import { combos, type Blow } from './fight'
import { billLink, shareBill, type BillInfo } from './billCard'

const el = (id: string) => document.getElementById(id)!
const canvas = document.querySelector('canvas')!
const progress = document.querySelector('progress')!
const meter = document.querySelector<HTMLElement>('#meter i')!
const energy = document.querySelector<HTMLElement>('#charge i')!
const courseProgress = document.querySelector<HTMLElement>('#courseProgress i')!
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
let stick: number | null = null, origin = 0, raised = 0, steer = 0, rise = 0, duck = false, sprint = false
const keys = new Set<string>()
const flames = document.querySelectorAll<SVGElement>('#challenge svg')
const touch = matchMedia('(pointer: coarse)')
const portraitTouch = matchMedia('(pointer: coarse) and (orientation: portrait)')
const playfield = new MobileControls()
const mobile = touch.matches ? playfield : undefined
const lesson = el('lesson')
let preparing = false
let animation = 0
let impactUntil = 0
let vibrateAfter = 0
let effectsOnly = false
let slowMotion = true
let vibration = true
let firstRun = true
let taught = 0
let shown = 0, bumped = 0
let hitsShown = 0, moveShown = -1, coachAt = 0
// The move this level is teaching, if there is one he hasn't landed yet.
let coached: typeof combos[number] | undefined
let coachedFor: Run | undefined
let pleaded: Run | undefined
let dare: Dare | undefined
let prologueSeen = false
// Which films he has already been shown: one bit a chapter, then the opening.
let films = 0
const openingFilm = 1 << 6
let holdNoticeUntil = 0
let ending = 0
let lastBell = -1
const months = grapes.map(() => el('months').appendChild(document.createElement('i')))
const paths = ['safar', 'kuan', 'midnight'] as const
const journey = loadJourney()
const points = new Intl.NumberFormat('en')
let pick = journey.home ? 0 : journey.unlocked
let spoken = 0
let radioUntil = 0
let cardUntil = 0
let goalShown = false
type Path = typeof paths[number]
let teachWell = true
let record = false
try {
  muted = localStorage.getItem('rush2.mute') === '1'
  effectsOnly = localStorage.getItem('vana.effectsOnly') === '1'
  slowMotion = localStorage.getItem('vana.slowMotion') !== '0'
  vibration = localStorage.getItem('vana.vibration') !== '0'
  best = Number(localStorage.getItem('rush2.best')) || 0
  firstRun = !best && !localStorage.getItem('vana.started')
  taught = Number(localStorage.getItem('vana.taught')) || 0
  films = Number(localStorage.getItem('vana.films')) || 0
  if (localStorage.getItem('vana.moon')) secrets.add('moon')
  if (localStorage.getItem('vana.crown')) secrets.add('crown')
} catch { /* The game also works without persistent storage. */ }
const trials = new Trials(best, totalStars(journey), journey.home)
const passport = new Passport()
let today = ''
let skippable = false

function refreshDaily() {
  today = indiaDay()
  text('todayName', passport.today ? 'Stamped' : raasta(today).title)
}

function previewHide(i: number) {
  const restore = run.won ? celestial : mode === 'ready' ? run.kuan?.invite?.reply?.hide ?? trials.selected : trials.selected
  el('portrait').setAttribute('aria-label', `${hides[i].name} preview`)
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
el('effectsOnly').onclick = () => {
  effectsOnly = !effectsOnly
  el('effectsOnly').setAttribute('aria-pressed', String(effectsOnly))
  if (!muted) sound?.prepareSafar(!effectsOnly)
  try { localStorage.setItem('vana.effectsOnly', effectsOnly ? '1' : '0') } catch { /* Session only. */ }
}
el('vibration').onclick = () => {
  vibration = !vibration
  el('vibration').setAttribute('aria-pressed', String(vibration))
  try { localStorage.setItem('vana.vibration', vibration ? '1' : '0') } catch { /* Session only. */ }
}
el('slowMotion').onclick = () => {
  slowMotion = !slowMotion
  el('slowMotion').setAttribute('aria-pressed', String(slowMotion))
  try { localStorage.setItem('vana.slowMotion', slowMotion ? '1' : '0') } catch { /* Session only. */ }
}
el('resetHints').onclick = () => {
  mobile?.resetHints()
  teach(-1)
  teachWell = true
  text('resetHints', 'Hints are back')
}
el('replay').onclick = () => {
  if (preparing) return
  journal.close()
  pick = 0
  prologueSeen = false
  history.replaceState(history.state, '', '#safar')
  choosePath('safar')
  void play(false, 0, true)
}

function showJournal(page = mode === 'pause' ? 'guide' : run.safar ? 'tapes' : 'trialsPage') {
  if (preparing) return
  // Grapes, dares and the daily route keep their own simple rules.
  const smashing = run.safar || !!run.bill
  el('safarFeel').hidden = !smashing
  el('endlessNote').hidden = !smashing || run.safar
  el('cards').hidden = !smashing
  el('landmarkCard').hidden = !run.safar
  const keys = !mobile, thumbs = mobile?.gestures
  text('tapHow', keys ? 'Click, or press X. Everything he breaks or eats makes him bigger and faster.' : 'Anywhere. Everything he breaks or eats makes him bigger and faster.')
  text('rushHow', `${keys ? 'Hold Shift or the mouse. ' : thumbs ? 'Rest a thumb anywhere. ' : 'Hold the Rush button. '}He ploughs through carts. Smashing refills it.`)
  text('fieldHow', `${keys ? 'Tap an arrow to charge. Hold it to run.' : thumbs ? 'Swipe to charge any way. Hold to run.' : 'Stick to run. Stick and Smash to charge.'} They shrink him; smashing things makes him bigger. Stay out of a boss\u2019s ring.`)
  text('moves', keys ? 'A D to steer · Space to jump · S to duck, or stomp in the air' : thumbs
    ? `${mobile!.steering} to steer · Flick up to jump · Flick down to duck, or stomp in the air` : 'Stick to steer · Jump, Duck and Rush on the right')
  el('strings').hidden = el('stringsTitle').hidden = !smashing
  el('strings').replaceChildren(...combos.map(({ name, string, does }) => {
    const item = document.createElement('li'), title = document.createElement('b'), keys = document.createElement('i'), line = document.createElement('span')
    title.textContent = name
    keys.append(...string.map(blow => Object.assign(document.createElement('kbd'), { textContent: glyph(blow) })))
    line.textContent = does
    item.append(title, keys, line)
    return item
  }))
  el('vibration').hidden = !mobile || !navigator.vibrate || reduced.matches
  el('slowMotion').hidden = reduced.matches
  el('slowMotion').setAttribute('aria-pressed', String(slowMotion))
  el('vibration').setAttribute('aria-pressed', String(vibration))
  el('effectsOnly').setAttribute('aria-pressed', String(effectsOnly))
  const k = run.kuan
  const practise = mode === 'lost' && run.ranked && k?.fate && passport.canPractise(k.number)
  el('practice').hidden = !practise
  if (practise) text('practice', `Practise well ${k!.number}`)
  text('moveDare', 'Dare: beat my move')
  el('moveDare').hidden = mode !== 'lost' || !run.ranked || !!k?.fate || !run.lastMove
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
  text('replay', mode === 'pause' ? 'Exit run & replay opening' : 'Replay opening')
  text('resetHints', 'Show hints again')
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
  const nextHide = hides.find(hide => hide.need === 'stars' && hide.stars > trials.safarStars)
  text('hideProgress', `${trials.safarStars}/${levels.length * 3} Safar stars` +
    (nextHide ? `  ·  ${nextHide.name} at ${nextHide.stars}` : '  ·  All star rewards unlocked'))
  el('hides').replaceChildren(...hides.map(({ name, need, base, accent, stars }, i) => {
    const button = document.createElement('button')
    button.style.setProperty('--baseColor', `#${base.toString(16).padStart(6, '0')}`)
    button.style.setProperty('--accent', `#${accent.toString(16).padStart(6, '0')}`)
    const locked = !trials.unlocked(i)
    button.classList.toggle('locked', locked)
    button.setAttribute('aria-pressed', String(trials.selected === i))
    button.textContent = name
    const status = document.createElement('span')
    status.textContent = !locked ? trials.selected === i ? 'Equipped' : 'Equip'
      : need === 'grapes' ? '12 grapes' : need === 'safar' ? 'Finish Safar'
      : need === 'stars' ? `${stars} stars` : `${need} trial${need === 1 ? '' : 's'}`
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
  showPage(page)
}
el('trials').onclick = () => showJournal()
el('hidesLink').onclick = () => showJournal('skins')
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

// Each plays once by itself, and whenever it is asked for. Data saver can put one off, but not use it up.
async function showFilm(name: Film, bit: number, asked = false, from = 0) {
  if ((!asked && films & bit) || !await playFilm(name, muted, asked, from)) return
  films |= bit
  try { localStorage.setItem('vana.films', String(films)) } catch { /* This tab only. */ }
}

function watchButton(name: Film, bit: number) {
  const watch = document.createElement('button')
  watch.textContent = 'Watch the film'
  watch.onclick = async () => {
    journal.close()
    await showFilm(name, bit, true)
    showJournal('tapes')
  }
  return watch
}

function showTapes() {
  const found = chapters.filter((_, i) => journey.tapes & (1 << i)).length
  text('tapeCount', `${found} of ${chapters.length} tapes found`)
  const first = document.createElement('p'), heading = document.createElement('b')
  heading.textContent = 'How he got here'
  first.append(heading, 'The sky fell, something opened, and he came out in Delhi.', watchButton('start', openingFilm))
  el('tapeList').replaceChildren(first, ...chapters.map(({ tape, name }, i) => {
    const row = document.createElement('p')
    const title = document.createElement('b')
    const have = !!(journey.tapes & (1 << i))
    title.textContent = have ? tape.title : `Chapter ${i + 1}: ${i <= journey.reached ? name : '...'}`
    row.classList.toggle('missing', !have)
    row.append(title, have ? tape.text : 'Only static so far.')
    if (journey.home || i < journey.reached) row.append(watchButton(chapterFilms[i], 1 << i))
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

function clock(seconds: number, precise = false) {
  const ticks = Math.ceil(seconds * 100 - 1e-6)
  const sec = String(Math.floor(ticks / 100) % 60).padStart(2, '0')
  return `${Math.floor(ticks / 6000)}:${sec}` + (precise ? `.${String(ticks % 100).padStart(2, '0')}` : '')
}

function levelNumber(index: number) {
  return `${Math.floor(index / levelsPerChapter) + 1}–${index % levelsPerChapter + 1}`
}

function storyRun() {
  return Run.journey(Math.floor(pick / levelsPerChapter), pick % levelsPerChapter)
}

function nextLevel() {
  return mode === 'lost' && run.arrived && !run.beaten && run.level < Math.min(levels.length - 1, journey.unlocked)
}

function safarAction() {
  if (mode === 'lost') return run.beaten ? 'Fight again' : nextLevel() ? 'Next level' : 'Retry'
  return !journey.unlocked ? 'Begin' : `Play ${levelNumber(pick)}`
}

function selectLevel(index: number) {
  if (preparing || index > journey.unlocked) return
  dare = undefined
  pick = index
  choosePath('safar')
  el('go').focus({ preventScroll: true })
}

function showLevels() {
  el('chapters').replaceChildren(...chapters.map(({ name }, i) => {
    const button = document.createElement('button')
    const taped = !!(journey.tapes & (1 << i))
    const first = i * levelsPerChapter
    button.disabled = first > journey.unlocked
    button.setAttribute('aria-pressed', String(i === run.chapter))
    button.title = `Chapter ${i + 1}, ${name}` + (button.disabled ? ', locked' : taped ? ', tape collected' : '')
    button.setAttribute('aria-label', button.title)
    button.textContent = String(i + 1)
    if (button.disabled) button.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#lockIcon"/></svg>')
    else if (taped) button.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#tapeIcon"/></svg>')
    button.onclick = () => {
      if (i !== run.chapter) selectLevel(i === journey.reached ? journey.unlocked : first)
    }
    return button
  }))
  const start = run.chapter * levelsPerChapter
  el('levels').replaceChildren(...levels.slice(start, start + levelsPerChapter).map(({ name }, i) => {
    const button = document.createElement('button')
    const index = start + i
    const mask = journey.stars[index]
    const earned = [1, 2, 4].filter(bit => mask & bit).length
    button.disabled = index > journey.unlocked
    button.setAttribute('aria-pressed', String(index === pick))
    button.title = `Level ${levelNumber(index)}, ${name}, ` + (button.disabled ? 'locked' : `${earned} of 3 stars`)
    button.setAttribute('aria-label', button.title)
    button.textContent = levelNumber(index)
    if (button.disabled) button.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#lockIcon"/></svg>')
    else {
      const rating = document.createElement('span')
      for (const bit of [1, 2, 4]) {
        rating.insertAdjacentHTML('beforeend', `<svg class="${mask & bit ? 'gold' : ''}" aria-hidden="true"><use href="#starIcon"/></svg>`)
      }
      button.append(rating)
    }
    button.onclick = () => selectLevel(index)
    return button
  }))
}

function billInfo(most = 7): BillInfo {
  const { level, chapter } = run, { total } = run.bill!, lines = run.bill!.lines(level, most), distance = `${points.format(Math.floor(run.distance))} m`
  if (!run.safar) return { lines, total, title: `Endless  ·  ${distance}`, boast: `in ${distance}`, link: '#kuan', file: 'Endless' }
  const number = levelNumber(level), { name } = levels[level]
  return { lines, total, title: `${chapters[chapter].name}  ·  ${number} ${name}`, boast: `on ${name}`, link: billLink(level, total), file: number.replace('–', '-') }
}

function showBill() {
  const { title, lines, total } = billInfo(!run.safar && innerHeight < 900 ? 5 : 7)
  text('billPlace', title)
  el('billLines').replaceChildren(...lines.flatMap(({ label, count, cost, part }, i) => {
    const cells = [String(count), label + (part && part < 1 ? ` (${Math.round(part * 100)}%)` : ''), rupees(cost)]
    return cells.map((value, column) => {
      const cell = document.createElement(column === 1 ? 'dt' : 'dd')
      cell.textContent = value
      cell.style.setProperty('--row', String(i))
      cell.classList.toggle('landmark', !!part)
      return cell
    })
  }))
  el('billTotal').style.setProperty('--row', String(lines.length))
  text('billSum', rupees(total))
  sound?.bill(lines.length)
}

interface LevelClear { mask: number; record: string; rewards: number[] }

function showCampaign(clear?: LevelClear) {
  const ready = mode === 'ready'
  // A crash on the endless road still gets its bill.
  const tally = run.ranked && mode === 'lost' && !!run.hit
  document.body.classList.toggle('tally', tally)
  el('campaign').hidden = !tally && (!run.safar || !run.bill || !(ready || mode === 'lost' || mode === 'pause'))
  el('retryLevel').hidden = !nextLevel() && !run.beaten
  el('chooseLevel').hidden = !run.safar || ready || run instanceof Prologue
  el('trials').hidden = nextLevel()
  document.body.classList.remove('cleared')
  if (el('campaign').hidden) return
  if (tally) {
    el('bill').hidden = false
    return showBill()
  }
  const i = run.level
  const level = levels[i]
  const mask = ready ? journey.stars[i] : clear?.mask ?? 0
  text('chooseLevel', mode === 'pause' ? 'Exit to levels' : 'Levels')
  text('starCount', `${trials.safarStars}/${levels.length * 3}`)
  el('hidesLink').setAttribute('aria-label', `${trials.safarStars} of ${levels.length * 3} stars, view Rex hides`)
  text('chapterTitle', `Chapter ${run.chapter + 1}  /  ${chapters[run.chapter].name}`)
  if (ready) showLevels()
  const tape = i % levelsPerChapter === 2 ? journey.tapes & (1 << run.chapter) ? '  ·  Tape found' : '  ·  Hidden tape' : ''
  text('levelName', `Level ${levelNumber(i)}  /  ${level.name}${tape}`)
  text('timeGoal', `In ${clock(level.par)}`)
  text('skillGoal', level.goal + (!ready && !run.skillMet && level.skill !== 'damage' ? ` (${run.skillCount}/${level.target})` : ''))
  el('objectives').querySelectorAll<HTMLElement>(':scope > span').forEach((goal, n) => {
    const earned = !!(mask & (1 << n))
    goal.classList.toggle('gold', earned)
    goal.setAttribute('aria-label', `${goal.textContent}: ${earned ? 'star earned' : 'not earned'}`)
  })
  const cleared = !!clear
  document.body.classList.toggle('cleared', cleared)
  text('attempt', ready || cleared ? '' : `${clock(run.levelTime, true)}  ·  ${rupees(run.bill?.total ?? 0)}`)
  const firstTime = i === journey.unlocked && !journey.home && i < levels.length - 1
  const duration = firstTime ? 'About a minute  ·  Finish to unlock the next level' : 'About a minute  ·  No personal best yet'
  text('records', cleared ? clear.record : journey.best[i] ? `Best  ${clock(journey.best[i], true)}  ·  ${rupees(journey.bills[i])}` : ready ? duration : '')
  if (dare && dare.level === i) {
    const gap = (run.bill?.total ?? 0) - dare.total
    text('records', ready ? `Beat ${rupees(dare.total)}` : !cleared ? `Still to beat: ${rupees(dare.total)}`
      : gap > 0 ? `You beat it by ${rupees(gap)}` : `${rupees(-gap)} short. Go again?`)
  }
  el('bill').hidden = !cleared
  if (cleared) showBill()
  el('unlock').hidden = !clear?.rewards.length
  if (clear?.rewards.length) {
    text('unlock', `Unlocked: ${clear.rewards.map(i => hides[i].name).join(' + ')}  ›`)
    el('unlock').onclick = () => {
      if (preparing) return
      showJournal('skins')
      const index = clear.rewards.at(-1)!
      previewHide(index)
      el('hides').children[index].scrollIntoView({ block: 'nearest' })
    }
  }
}

function say(words: string, meaning: string) {
  const radio = el('radio')
  radio.querySelector('b')!.textContent = words
  radio.querySelector('span')!.textContent = meaning
  radio.hidden = false
  radioUntil = run.time + 5.4
  sound?.tune()
}

function chapterCard() {
  const card = el('card')
  const [count, name, where] = card.children
  count.textContent = `${chapters[run.chapter].name}  /  Level ${levelNumber(run.level)}`
  name.textContent = levels[run.level].name
  where.textContent = chapters[run.chapter].where
  card.hidden = false
  cardUntil = run.time + 1.9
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
      if (run.distance < at + 40) {
        say(words, meaning)
        sound?.speak(Math.floor(at / levelLength))
      }
    }
  }
}

async function finishLevel() {
  const i = run.level
  const final = i === levels.length - 1
  const first = !journey.best[i]
  const faster = run.levelTime < journey.best[i]
  const bigger = run.bill!.total > journey.bills[i]
  const record = first ? 'First clear' : faster && bigger ? 'Biggest bill, fastest time' : bigger ? 'Your biggest bill here' : faster ? 'Your fastest time here' : ''
  const locked = hides.map((_, index) => !trials.unlocked(index))
  // A dare can open a level this player hasn't reached. It counts for the dare, not the journey.
  const counts = i <= journey.unlocked
  const mask = counts ? completeLevel(journey, i, run.levelTime, run.skillMet, run.bill!.total)
    : 1 | (run.levelTime <= levels[i].par ? 2 : 0) | (run.skillMet ? 4 : 0)
  journey.tapes |= run.tapes
  storeJourney(journey)
  trials.safarStars = totalStars(journey)
  if (final && counts) trials.grantJourney()
  const rewards = locked.flatMap((wasLocked, index) => wasLocked && trials.unlocked(index) ? [index] : [])
  hush()
  if (final) {
    change('ending')
    text('answer', '')
    sound?.roar()
    const finished = run
    await playFilm('end', muted)
    if (run !== finished || mode !== 'ending') return
    sound?.reply()
  } else if ((i + 1) % levelsPerChapter === 0 && !(films & 1 << run.chapter)) {
    const finished = run
    change('ending')
    text('answer', '')
    await showFilm(chapterFilms[finished.chapter], 1 << finished.chapter)
    if (run !== finished || mode !== 'ending') return
    sound?.checkpoint()
  } else sound?.checkpoint()
  change('lost', { mask, record, rewards })
  text('action', safarAction())
  if (final) {
    text('eyebrow', `Safar complete  /  ${chapters.filter((_, i) => journey.tapes & (1 << i)).length} of ${chapters.length} tapes`)
    text('title', 'Akela nahi.')
    text('tagline', plot[i][0])
    text('result', plot[i][1])
    document.body.classList.add('told')
  } else {
    const chapterClear = (i + 1) % levelsPerChapter === 0
    text('eyebrow', `Safar  /  ${i + 1} of ${levels.length}`)
    text('title', chapterClear ? 'Chapter clear' : 'Level clear')
    text('tagline', `Next: ${levelNumber(i + 1)}  /  ${levels[i + 1].name}`)
    text('result', '')
    // What just happened, or what was on the tape he found. Nothing that gives away a level he was only dared to play.
    const { tape } = chapters[run.chapter], told = plot[i] ?? (i % levelsPerChapter === 2 && run.tapes & (1 << run.chapter) ? [tape.title, tape.text] : undefined)
    if (told && counts) { text('tagline', told[0]); text('result', told[1]); document.body.classList.toggle('told', i in plot) }
    if (!counts) text('tagline', `Back to ${levelNumber(journey.unlocked)}  /  ${levels[journey.unlocked].name}`)
  }
}

function choosePath(path: Path, invite?: Invite, route?: Raasta) {
  if (preparing || !scene || journal.open) return
  const newYear = path === 'midnight', safar = path === 'safar'
  run = newYear ? Run.midnight() : safar ? storyRun() : route ? Run.today(route) : Run.wells(invite)
  const k = safar ? undefined : run.kuan
  hush()
  ending = sinceHit = 0
  document.body.classList.toggle('midnight', newYear)
  document.body.classList.toggle('endless', run.endless && !safar)
  document.body.classList.toggle('safar', safar)
  document.body.classList.toggle('raasta', !!route)
  document.body.classList.remove('reunited')
  for (const id of paths) el(id).setAttribute('aria-pressed', String(path === id))
  text('title', '')
  if (k) {
    run.distance = k.well.s - 7
    // Full size for the portrait. Every run still starts small.
    run.size = 1
    const reply = invite?.reply
    if (reply) {
      k.fate = reply.fate
      ending = 3
    }
    text('eyebrow', invite ? `Well ${String(k.number).padStart(2, '0')}  /  ${reply ? 'Friend reply' : k.rescue ? 'Friend rescue' : 'Friend dare'}`
      : `Demolisaur  /  Endless  /  Best ${best} m`)
    text('topLine', reply ? 'Bhej' : invite ? k.rescue ? 'Dost ko' : 'Dare' : 'Aage Kuan,')
    text('bottomLine', reply ? 'Wapas' : invite ? k.rescue ? 'Bachao!' : 'accepted?' : 'Peeche Khai')
    text('tagline', reply ? k.caption : invite ? k.rescue ? 'Your friend is in this well.' : 'One well. One chance to show them.'
      : 'Smash everything. Dodge the wells. Outrun the falling road.')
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
    const { chapter } = run
    const { name, where } = chapters[chapter]
    // A clean stretch of the chapter for the portrait. Play starts a fresh run.
    run.distance += 9
    run.things = run.next = []
    run.size = 1.12
    run.ranks.guard = 0
    // Where the story had got to, for somebody coming back to it.
    const past = pick <= journey.unlocked ? Object.keys(plot).map(Number).filter(i => i < pick).at(-1) : undefined, last = plot[past ?? -1]
    text('eyebrow', last && chapter ? `Safar  /  ${where}` : chapter ? `Demolisaur  /  Safar  /  ${levels.length} levels` : `Samay ke us paar  /  ${levels.length} levels`)
    text('topLine', chapter ? name.split(' ').slice(0, -1).join(' ') || 'Safar' : 'Demoli')
    text('bottomLine', chapter ? name.split(' ').at(-1)! : 'saur')
    text('tagline', last?.[0] ?? (chapter ? where : 'He fell into the future. His time turned everyone into chickens.'))
    text('result', last?.[1] ?? (pick ? levels[pick].tip : 'They would like him to stop breaking things.'))
    const current = run
    scene.prepare(pick).then(() => { if (run === current && mode === 'ready') paint() })
  } else {
    text('eyebrow', 'Demolisaur  /  New Year 2027')
    text('topLine', 'One more')
    text('bottomLine', 'Roar')
    text('tagline', 'For 66 million years, only his echo answered.')
    text('result', 'Catch 12 purple grapes. His only wish? A roar back.')
    text('action', 'Make a wish')
  }
  trials.newHide = ''
  trials.earned = 0
  equipPlayer(invite?.reply?.hide ?? trials.selected)
  document.body.classList.toggle('named', !!safar && !run.chapter)
  scene.reset(reduced.matches, safar ? run.size : 1)
  change('ready')
  document.body.classList.toggle('told', safar)
  if (safar) text('action', safarAction())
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
  else if (hash.startsWith('#bill/')) {
    dare = parseDare(hash, levels.length)
    if (dare) pick = dare.level
    choosePath('safar')
  } else if (!hash || hash === '#safar') choosePath('safar')
  else choosePath('kuan', parseInvite(hash, hides.length))
}
window.addEventListener('hashchange', openPath)

for (const id of paths) {
  el(id).onclick = () => {
    if (preparing) return
    if (dare) pick = journey.home ? 0 : journey.unlocked
    dare = undefined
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
    const message = current.bill && !current.kuan?.fate ? await shareBill(billInfo(), canvas) : current.kuan && (current.kuan.fate || current.raasta) ? await shareWell(current.kuan, trials.selected)
      : current.lastMove ? await shareMove(current.lastMove) : await shareWish(current, canvas)
    if (run === current && message) text('share', message)
  } catch { text('share', 'Try sharing again') }
}
el('moveDare').onclick = async () => { text('moveDare', await shareMove(run.lastMove!) ?? 'Dare: beat my move') }
el('saveCard').onclick = () => {
  if (!run.kuan?.fate) return
  paint()
  saveWellCard(run.kuan, canvas, passport.unlocked(0))
}

function resetControls() {
  keys.clear()
  playfield.releaseDrag()
  el('heavy').hidden = true
  stick = null
  steer = rise = 0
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
    text('result', run.field ? mobile.gestures ? 'Swipe to charge any way. Hold to run.' : 'Stick to run. Stick and Smash to charge.'
      : tilt ? 'Hold your phone comfortably to set center.' : mobile.gestures
      ? 'Drag to steer. Swipe up to jump, down to duck or stomp.' : 'Drag left or right. Tap Jump or hold Duck.')
  } else if (run.safar) text('action', safarAction())
  else if (mode === 'lost') text('action', run.newYear ? 'Try again' : 'Retry')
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

function change(next: Mode, clear?: LevelClear) {
  mode = next
  document.body.dataset.mode = mode
  document.body.classList.toggle('training', run instanceof Tutorial || run instanceof Prologue)
  document.body.classList.toggle('prologue', run instanceof Prologue)
  document.body.classList.toggle('riding', run.safar || !!run.bill)
  document.body.classList.toggle('kuan', !!run.kuan?.invite || (!!run.kuan?.fate && (!run.safar || mode === 'ending')))
  el('fastRetry').hidden = true
  el('today').hidden = mode !== 'ready' || !run.ranked
  showCampaign(clear)
  el('ride').hidden = !run.bill
  el('runScore').hidden = !run.ranked || (mode === 'lost' ? !!run.hit : mode !== 'pause')
  if (!el('runScore').hidden) text('runScore', scoreLine())
  resetControls()
  last = performance.now()
  accumulator = 0
  impactUntil = vibrateAfter = 0
  el('combo').classList.remove('live')
  el('string').hidden = true
  text('best', `${best} M`)
  if (mode !== 'play') {
    mobile?.reset()
    run.teachingTurn = false
    el('continue').hidden = el('checkpointNote').hidden = !checkpoint || mode === 'pause' || !run.ranked
    const k = run.kuan
    el('saveCard').hidden = run.safar || !k?.fate || mode !== 'lost' || !!k.invite?.practice
    if (run.bill) text('share', 'Share bill')
    el('share').hidden = run.safar ? !clear : mode !== 'lost' || !!k?.invite?.practice || (!k?.fate && !run.raasta && !run.bill && (!run.newYear || !run.picked))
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
  document.body.classList.remove('closing', 'pursued', 'felling', 'roaming', 'told')
  el('blow').hidden = el('bout').hidden = true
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
  const loud = run.safar || !!run.bill
  sound?.enable(!muted, loud)
  if (loud && !muted) sound?.prepareSafar(!effectsOnly)
  el('mute').querySelector('use')!.setAttribute('href', muted ? '#quiet' : '#audio')
  el('mute').title = muted ? 'Enable sound (M)' : 'Mute (M)'
  el('mute').setAttribute('aria-label', el('mute').title)
}

function flash(message: string, milestone: boolean | 'titan' = false) {
  if (run.bill && (message !== 'Bach gaya!' || (!run.safar && el('trialUpdate').getAnimations().length))) return
  if (!run.newYear && milestone !== 'titan' && !run.growth && run.titan && run.time < run.titanAt + 1.25) return
  if (!milestone && run.time < holdNoticeUntil) return
  if (milestone) holdNoticeUntil = run.time + 1.25
  notice.textContent = message
  for (const a of notice.getAnimations()) a.cancel()
  notice.animate([{ opacity: 0 }, { opacity: 1, offset: 0.09 }, { opacity: 1, offset: 0.74 }, { opacity: 0 }],
    { duration: milestone ? 1450 : 990, fill: 'forwards' })
}

// One bit per idea, shown once each. -1 forgets them all.
function teach(bit: number) {
  const next = bit < 0 ? 0 : taught | bit
  if (next === taught) return
  taught = next
  try { localStorage.setItem('vana.taught', String(taught)) } catch { /* This tab only. */ }
}

async function play(resumeCheckpoint = false, chosen?: number, replay = false) {
  const safarLevel = chosen ?? (nextLevel() ? run.level + 1 : pick), again = mode === 'lost' && run.beaten && chosen === undefined
  if (mode === 'loading' || mode === 'play' || (mode === 'ending' && el('fastRetry').hidden) || journal.open || preparing) return
  if (run.safar && safarLevel > journey.unlocked && safarLevel !== dare?.level) return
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
  if (again) {
    sinceHit = 0
    run.rematch()
  } else if (mode !== 'pause') {
    trials.earned = 0
    trials.newHide = ''
    for (const a of el('trialUpdate').getAnimations()) a.cancel()
    const footprint = run.landing ?? run.lastLanding
    const invite = run.kuan?.invite, route = run.raasta
    const opening = run.safar && !safarLevel && !journey.unlocked && !journey.tapes && !dare
    goalShown = false
    hitsShown = 0
    moveShown = -1
    shown = bumped = 0
    if (run.safar) {
      const before = run
      preparing = true
      const past = (opening || replay) && !prologueSeen
      if (past) audio()
      // Anyone who finished the opening before there were chickens gets the part they missed, once.
      const missed = !past && !dare && !(films & openingFilm)
      await Promise.all([scene.prepare(past ? new Prologue().level : safarLevel), missed && showFilm('start', openingFilm, false, arrival)])
      preparing = false
      if (run !== before || document.hidden) return
      pick = safarLevel
      if (past) return startPrologue(replay)
    }
    const story = run.safar
    const guided = mobile && (replay || (opening && mobile.needsTutorial))
    run = guided ? new Tutorial() : story ? storyRun() : route ? Run.today(route) : invite ? Run.wells(invite.reply ? { index: invite.index, lap: invite.lap, ...invite.reply } : invite)
      : run.newYear ? Run.midnight() : resumeCheckpoint && checkpoint ? Run.resume(checkpoint) : Run.endless()
    if (!guided) passport.start(run)
    if (story) run.tapes = journey.tapes
    spoken = run.distance - 1
    if (!run.continuedFrom && run.ranked) run.lastLanding = footprint
    if (firstRun && run.ranked) {
      firstRun = false
      try { localStorage.setItem('vana.started', '1') } catch { /* Session only. */ }
    }
    equipPlayer(trials.selected)
    scene.reset(story || !!run.kuan || skipIntro || !!run.continuedFrom, run.size)
    document.body.classList.remove('reunited')
    ending = 0
    lastBell = -1
    el('continued').hidden = !run.continuedFrom || run.safar
    skipIntro = true
    for (const a of notice.getAnimations()) a.cancel()
    notice.textContent = ''
    holdNoticeUntil = 0
    sinceHit = 0
    if (story && !guided) chapterCard()
  }
  change('play')
  cancelAnimationFrame(animation)
  animation = requestAnimationFrame(frame)
  audio()
  hud()
  if (fallback) announce('Tilt unavailable \u00b7 Drag to steer')
  else if (run.jugaad === 'ready') announce('Jugaad ready \u00b7 One well save')
}

let replaying = false
function startPrologue(replay: boolean) {
  replaying = replay
  run = new Prologue()
  equipPlayer(trials.selected)
  scene.reset(true, run.size)
  change('play')
  cancelAnimationFrame(animation)
  animation = requestAnimationFrame(frame)
  audio()
  hud()
}

// The tear takes him, the film carries him across, and Ring Road starts small.
async function finishPrologue() {
  if (!(run instanceof Prologue) || mode !== 'play') return
  prologueSeen = true
  mobile?.releaseDrag()
  sound?.slip()
  const past = run
  change('ending')
  preparing = true
  await showFilm('start', openingFilm, replaying)
  preparing = false
  if (run !== past) return
  choosePath('safar')
  void play(false, 0, replaying)
}

function pause() {
  if (mode !== 'play') return
  change('pause')
  text('eyebrow', run.safar ? `Safar  /  Level ${levelNumber(run.level)}` : run.continuedFrom ? `Continued from ${run.continuedFrom} m` : 'Demolisaur')
  text('title', 'Paused')
  text('action', 'Resume')
  text('result', run.safar ? levels[run.level].tip : run.newYear ? 'Catch all twelve purple grapes in one run.' : run.chasing
    ? 'Dodge red and release Duck after each arch.' : run.y ? 'Tap down to stomp' : run.growth ? run.growth.sturdy ? 'Big enough to take one hit.' : 'One hit ends it. Smash to grow.' : 'Sprint for bonus speed and torches.')
  phoneMenu()
  if (run instanceof Prologue) {
    text('eyebrow', 'Demolisaur')
    text('tagline', '66 million years ago')
    text('result', '')
    return
  }
  if (run instanceof Tutorial) {
    text('eyebrow', 'Safar  /  Practice')
    text('tagline', `${run.completed} of ${moves.length} moves learnt`)
    return
  }
  if (run.safar) {
    text('tagline', run.field ? `${run.flock!.left} murge baaki` : `${Math.floor(run.levelDistance)} of ${finishDistance} m`)
    const inventory = powerNames.filter(key => run.ranks[key] && !(run.growth && key === 'guard')).map(key => `${powers[key].name} ${run.ranks[key]}`)
    if (run.jugaad === 'ready') inventory.push('Jugaad')
    text('pauseStats', [run.segment?.name, run.growth ? `${run.size.toFixed(1)}\u00d7 size` : el('stage').textContent, ...inventory, run.powerName].filter(Boolean).join(' · '))
  }
  else stats()
  if (run.newYear) text('tagline', `${run.picked}/12 grapes  \u00b7  ${grapes[run.bells]?.[2] ?? 'Midnight'}`)
  if (run.raasta) {
    text('eyebrow', `Aaj Ka Raasta  /  ${run.raasta.day}`)
    text('tagline', `${run.raasta.instruction}  \u00b7  ${goalText()}`)
  } else if (run.kuan?.invite) {
    text('tagline', run.kuan.instruction ?? `Aage Kuan, Peeche Khai  /  Well ${run.kuan.number}`)
    if (!mobile) text('result', run.kuan.goal ? 'Resume to continue your attempt.' : 'Steer around the well or jump over it.')
  }
}

function scoreLine() {
  const { total, combos } = run.bill!
  return `${rupees(total)} of damage${combos ? `  ·  ${combos} combo${combos > 1 ? 's' : ''}` : ''}`
}

function stats() {
  if (run.bill) return text('tagline', `${Math.floor(run.distance)} m  ·  ${run.size.toFixed(1)}× size${run.jugaad === 'ready' ? '  ·  Jugaad' : ''}`)
  const chain = run.bestChain > 1 ? `  \u00b7  ${run.bestChain} gate chain` : ''
  const wheels = run.cascades ? `  \u00b7  ${run.cascades} wheel combo${run.cascades === 1 ? '' : 's'}` : ''
  text('tagline', `${Math.floor(run.distance)} m  \u00b7  ${run.fruit} fruit  \u00b7  ${run.wrecked + run.crushed} smashed${chain}${wheels}`)
}

function chaseHint() {
  if (!run.lead) return `Release Duck! \u00b7 ${run.recoveryLeft.toFixed(1)}s`
  if (run.dragging) return 'Release Duck!'
  return run.guarded && !run.growth ? 'Guard saved you' : 'Pulling ahead'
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
  text('eyebrow', `Safar  /  ${Math.floor(run.levelDistance)} of ${finishDistance} m`)
  text('title', run.kuan?.fate ? run.kuan.caption : 'Ruko mat.')
  text('tagline', reason)
  text('result', levels[run.level].tip)
  text('action', 'Retry')
}

// Put down outside, more or less unharmed. Only the fight starts again.
function loseFight() {
  change('lost')
  text('eyebrow', `Safar  /  Level ${levelNumber(run.level)}`)
  text('title', 'Utha le gaye.')
  text('tagline', `They carried him out. ${run.flock!.left} of them are very pleased.`)
  text('action', safarAction())
  text('result', `Fewer of them next time. ${mobile ? mobile.gestures ? 'Swipe any way' : 'Stick and Smash' : 'Press any arrow'} to shake them off.`)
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
  text('title', record ? 'New best!' : 'Run over')
  text('eyebrow', run.continuedFrom ? `Continued from ${run.continuedFrom} m`
    : record ? 'Personal record' : distance === best ? 'Personal best matched' : `${best - distance} m from your best`)
  text('tagline', `${points.format(distance)} m`)
  text('result', `${message(run.hit!)} ${run.hit!.kind === 'rock' ? 'at the red X' : ''}`.trim() + (run.hit!.kind === 'gap' || run.hit!.kind === 'collapse' ? '' : '. Grow bigger to survive a hit.'))
  text('action', 'Retry')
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
    } else if (run.safar && k.index === 2 && !k.built && run.at < wagon.s - 1) {
      label = 'Smash the wagon'
      move = run.x > wagon.x + 1 ? 'left' : run.x < wagon.x - 1 ? 'right' : ''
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
  if (run.safar || (skippable && ending >= .45)) el('fastRetry').hidden = false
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
  if (run.safar) return loseChapter(k.fate === 'well' ? 'Follow the mangoes around the well, or jump it.' : 'Stay inside the cracks or jump across.')
  if (!k.drill && k.fate === 'well') passport.sawEnding()
  change('lost')
  const score = k.invite ? '' : `${record ? 'New best ' : run.continuedFrom ? 'Continued ' : ''}${Math.floor(run.distance)} m  /  `
  text('eyebrow', `${score}Well ${k.number}  /  ${k.outcome}`)
  text('title', k.caption)
  let tip = k.invite || k.fate === 'well' ? question : 'Stay inside the cracks or jump across.'
  if (run.ranked) {
    if (passport.pending) tip = 'Jugaad saves one well on your next fresh run.'
    else if (run.jugaad === 'spent' && k.fate === 'well') tip = 'Jugaad already saved you once. Follow the mangoes.'
    else if (k.fate === 'well' && run.growth?.sturdy && run.size > 1.5) tip = 'No size survives a well. Stomp the cart axle to earn Jugaad.'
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

function tutorialHud(practice: Tutorial) {
  const move = practice.prompt
  const button = !mobile!.gestures
  const completed = practice.completed
  const instruction = move === 'steer' ? button ? 'Drag the stick left' : `${mobile!.steering} left for fruit`
    : move === 'jump' ? button ? 'Tap Jump' : 'Swipe up to jump'
    : move === 'duck' ? button ? 'Hold Duck' : 'Swipe down to duck'
    : move === 'stomp' ? button ? 'Tap Stomp in air' : 'Swipe down to stomp'
    : move === 'rush' ? button ? 'Hold Rush' : 'Hold anywhere to Rush'
    : practice.diving ? 'Stomp!'
    : ['', 'Nice turn!', 'Good jump!', 'Nice duck!', 'Great Stomp!', 'You\u2019re ready!'][completed]
  const cue = move === 'steer' ? mobile!.scheme === 'tilt' ? 'tilt-left' : 'drag-left'
    : !move ? 'success' : button && move !== 'rush' ? 'tap' : move
  lesson.hidden = completed === moves.length && practice.distance > 187
  if (lesson.dataset.cue !== cue) lesson.dataset.cue = cue
  text('instruction', instruction)
  text('practiceCount', `${completed + Number(!!move || practice.diving)} / ${moves.length}`)
  const focus = move === 'rush' ? 'rush' : button ? move : undefined
  if (el('touch').dataset.focus !== (focus ?? '')) el('touch').dataset.focus = focus ?? ''
  text('rushLabel', practice.exhausted ? 'Release' : 'Rush')
  el('sprint').style.setProperty('--fuel', `${Math.round(practice.energy * 100)}%`)
  el('streaks').style.opacity = practice.sprinting ? '0.85' : '0'
}

function finishTutorial() {
  if (!(run instanceof Tutorial) || mode !== 'play') return
  mobile!.finishTutorial()
  mobile!.releaseDrag()
  run = run.levelOne
  passport.start(run)
  run.tapes = journey.tapes
  spoken = -1
  lesson.hidden = true
  delete lesson.dataset.cue
  scene.reset(true)
  change('play')
  chapterCard()
  hud()
}
el('skipTutorial').onclick = () => run instanceof Prologue ? void finishPrologue() : finishTutorial()

const damage = el('damage')
function rideHud() {
  const level = levels[run.level], total = run.bill!.total, { safar } = run
  // Count up rather than jump, and kick harder for bigger hits.
  shown = Math.abs(total - shown) < 60 ? total : shown + (total - shown) * .17
  text('damage', rupees(shown === total ? total : Math.round(shown / 10) * 10))
  if (total - bumped > 3000) {
    const force = Math.min(1, Math.log10((total - bumped) / 3000) / 2.4 + .12)
    bumped = total
    if (!reduced.matches) damage.animate([{ transform: `scale(${1 + .34 * force})`, color: '#ffd35c' }, { transform: 'none', color: '#fff' }],
      { duration: 210 + 190 * force, easing: 'cubic-bezier(.2,.8,.3,1)' })
  }
  el('ridePail').toggleAttribute('hidden', run.jugaad !== 'ready')
  el('aim').toggleAttribute('hidden', !safar)
  el('sturdy').toggleAttribute('hidden', safar)
  if (!safar) {
    // How far he has come, whether he could take a hit, and how close the next checkpoint is.
    const { sturdy } = run.growth!, lap = run.lap * length, marker = lap + run.marker
    text('rideClock', `${points.format(Math.floor(run.distance))} m`)
    el('rideClock').classList.remove('late')
    courseProgress.style.width = `${run.marker && run.distance < marker ? 100 * run.at / run.marker : 100 * (run.at - run.marker) / (length - run.marker)}%`
    if (el('sturdy').classList.contains('on') !== sturdy) {
      el('sturdy').classList.toggle('on', sturdy)
      el('sturdy').setAttribute('aria-label', sturdy ? 'Big enough to take a hit' : 'One hit ends the run')
      if (!reduced.matches) el('sturdy').animate([{ transform: 'scale(1.9)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1.2)' })
    }
    el('rideTape').setAttribute('hidden', '')
    return
  }
  text('rideClock', clock(run.levelTime))
  el('rideClock').classList.toggle('late', run.levelTime > level.par)
  courseProgress.style.width = `${Math.min(100, 100 * run.levelDistance / finishDistance)}%`
  text('aimValue', run.skillMet ? '' : level.skill === 'damage' ? '' : `${run.skillCount}/${level.target}`)
  el('aim').classList.toggle('gold', run.skillMet)
  el('rideTape').toggleAttribute('hidden', run.level % levelsPerChapter !== 2 || !!(run.tapes & (1 << run.chapter)))
  if (run.skillMet && !goalShown) {
    goalShown = true
    if (!reduced.matches) el('aim').animate([{ transform: 'scale(1.9) rotate(-18deg)' }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.9,.3,1.2)' })
  }
  boutHud()
}

// What he has left, how many of them there are, and the one thing worth doing about it.
function boutHud() {
  const { state, since } = run.finale!, flock = run.flock!, { boss } = flock, blow = el('blow')
  const bout = state !== 'road' && state !== 'charge', waited = run.time - since
  document.body.classList.toggle('felling', bout)
  document.body.classList.toggle('roaming', !!run.field)
  el('bout').hidden = !bout
  blow.hidden = true
  if (!bout) return
  const bar = (id: string, at: number) => el(id).style.setProperty('--at', `${Math.round(Math.max(0, Math.min(1, at)) * 200) / 2}%`)
  bar('grit', flock.grit)
  el('grit').classList.toggle('low', flock.grit < .34)
  // First the monument, with the name it has on the bill. Then everyone behind it.
  const felling = state === 'break' || state === 'fall'
  el('grit').hidden = el('baaki').hidden = felling
  // Down behind all of them there is one more.
  const left = state === 'hush' ? 1 : flock.left
  bar('baaki', left / Math.max(1, flock.total))
  text('baakiCount', String(left))
  const fighting = !!boss && boss.state !== 'down' && state === 'mob'
  el('boss').hidden = !fighting && !felling
  if (felling) { text('bossName', landmarkName(run.level)); bar('boss', 1 - run.finale!.damage) }
  else if (fighting) { text('bossName', boss.name); bar('boss', boss.hp / boss.max) }
  const gestures = mobile?.gestures, say = (kind: string, words: string, how = '') => {
    blow.hidden = false
    if (blow.dataset.kind !== kind) blow.dataset.kind = kind
    text('blowText', words)
    text('blowHow', how)
  }
  if (state === 'hush') {
    if (waited < .8) return
    // The radio says it, and so does the screen. Then only if he needs telling.
    if (pleaded !== run) { pleaded = run; sound?.speak(levels.length - 1) }
    if (waited < 3 || !run.finale!.settled) say('hush', 'Use daraiye mat.', 'Please don\u2019t frighten her. She isn\u2019t fighting.')
    else if (flock.still < .7) say('hush', 'Haath hata lijiye.', mobile ? 'Lift your finger.' : 'Stop attacking.')
    else say('hush', 'Bas.', 'That\u2019s enough.')
  }
  else if (state === 'break') { if (!(taught & 1 << 16) || waited > 1.4 && run.finale!.blows < 2) say('start', 'Bring it down!', mobile ? gestures ? 'Tap. Swipe. Anything.' : 'Smash' : 'Click. X. Anything.') }
  else if (state !== 'mob') return
  else if (flock.jumpNow) say('jump', flock.boss!.kind === 'mail' ? 'Get out of its way!' : 'Get out of the ring!', mobile ? gestures ? 'Swipe away from it' : 'Stick and Smash' : 'Press an arrow')
  else if (flock.load > .5) say('shake', gestures ? 'Swipe! Swipe!' : 'Shake them off!', gestures ? 'Shake them off' : mobile ? 'Stick and Smash' : 'Press any arrow')
  else if (flock.grit < .42 && run.field!.nearest(run, 14)) say('feed', 'Smash something!', 'It makes him bigger')
  else if (!(taught & 1 << 18)) {
    // Two things to learn, and then he is on his own.
    const { charged, ran } = run.field!
    if (charged > 1 && ran > 50) teach(1 << 18)
    else if (charged < 2) say('start', mobile ? gestures ? 'Swipe any way' : 'Stick and Smash' : 'Press an arrow', 'He charges. Hit everything')
    else if (waited < 16) say('start', mobile ? gestures ? 'Hold to run' : 'Use the stick' : 'Hold an arrow', mobile && gestures ? 'He goes where your thumb is' : 'He runs that way')
  }
}

// What each blow is called on the controls in use.
function glyph(blow: Blow) {
  const names: Record<Blow, string> = !mobile ? { bite: 'X', left: 'Q', right: 'E', up: 'Space', down: 'S', ram: 'Shift' }
    : mobile.gestures ? { bite: 'Tap', left: '\u2190', right: '\u2192', up: '\u2191', down: '\u2193', ram: 'Hold' }
    : { bite: 'Smash', left: '\u2190 Smash', right: '\u2192 Smash', up: 'Jump', down: 'Duck', ram: 'Rush' }
  return names[blow]
}

// One new move a level, until he has landed them all. In Touch a whip takes a
// second thumb, so the road never asks for one; the landmark can.
function coach() {
  coachedFor = run
  coachAt = run.time + 20
  const turn = combos.map((_, k) => (run.level + k) % combos.length)
  const i = turn.find(k => !(taught & 256 << k) && (mobile?.scheme !== 'touch' || !combos[k].string.some(b => b === 'left' || b === 'right')))
  coached = i === undefined ? undefined : combos[i]
}

// The string itself, each key lighting up as it lands.
function stringHud(lesson?: typeof combos[number]) {
  const node = el('string')
  node.hidden = !lesson
  if (!lesson) return
  const done = run.fight!.progress(lesson.string, run.time), key = `${lesson.name}${done}`
  if (node.dataset.key === key) return
  node.dataset.key = key
  const name = document.createElement('b')
  name.textContent = lesson.name
  node.replaceChildren(...lesson.string.map((blow, i) =>
    Object.assign(document.createElement('kbd'), { textContent: glyph(blow), className: i < done ? 'done' : i === done ? 'next' : '' })), name)
}

// A count that climbs while the string is alive, and the name of anything worth naming.
function comboHud() {
  const fight = run.fight!, { move, hits } = fight, box = el('combo')
  // Endless has no next level, so the next move to learn comes a while after the last.
  if (coachedFor !== run || (!run.safar && !coached && run.time > coachAt)) coach()
  box.classList.toggle('live', hits > 1 && fight.counting(run.time - .25))
  if (hits !== hitsShown) {
    hitsShown = hits
    if (hits > 1) {
      text('comboHits', String(hits))
      if (!reduced.matches) el('comboHits').animate([{ transform: `scale(${1.5 + Math.min(.5, hits * .03)})`, color: '#fff' }, { transform: 'none' }],
        { duration: 170, easing: 'cubic-bezier(.2,.9,.3,1)' })
    }
  }
  if (move && move.at !== moveShown) {
    moveShown = move.at
    text('comboName', move.name)
    for (const a of el('comboName').getAnimations()) a.cancel()
    el('comboName').animate(reduced.matches ? [{ opacity: 1 }, { opacity: 1, offset: .8 }, { opacity: 0 }]
      : [{ opacity: 0, transform: 'translateX(-.7em) skewX(-16deg) scale(1.7)' }, { opacity: 1, transform: 'skewX(-8deg)', offset: .13 },
        { opacity: 1, transform: 'skewX(-8deg)', offset: .78 }, { opacity: 0, transform: 'translateX(.3em) skewX(-8deg)' }], { duration: 1150, fill: 'forwards' })
  }
  // Nothing to dodge here, so there is always a string on the table.
  if (run.arrived) stringHud(run.finale!.state === 'mob' && el('blow').hidden ? coached ?? combos[(run.level * 2 + 1) % combos.length] : undefined)
}

function prologueHud(past: Prologue) {
  const waiting = past.taps < 5
  lesson.hidden = !waiting || past.at < 12
  if (lesson.dataset.cue !== 'tap') lesson.dataset.cue = 'tap'
  text('instruction', mobile ? 'Tap to smash' : 'Click to smash')
  el('streaks').style.opacity = past.taps ? '.8' : '0'
}

function blessingHint(key: Power) {
  if (run.bill) return { lotus: 'Fruit pull', wind: 'Longer Rush', guard: 'Grow a size' }[key]
  const { name, effect } = powers[key]
  if (run.ranks[key] === 3) return `${name} max`
  if (!run.ranked || run.ranks[key]) return effect
  const { lotus, guard, wind } = run.ranks
  const held = Number(!!lotus) + Number(!!guard) + Number(!!wind)
  if (!held) return effect
  if (held === 2) return `${name} · All three`
  const pair = key !== 'guard' && !guard ? 'Monsoon' : key !== 'lotus' && !lotus ? 'Thunder' : 'Earthquake'
  return `${name} · ${pair}`
}

function hud() {
  const cargo = run.cargo
  el('heavy').hidden = !mobile || mobile.gestures || !run.fight || run instanceof Prologue
  text('duckLabel', run.y ? 'Stomp' : 'Duck')
  el('duck').classList.toggle('air', !!run.y)
  if (run instanceof Prologue) return prologueHud(run)
  if (run instanceof Tutorial) return tutorialHud(run)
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
  if (run.safar) narrate()
  if (run.bill) {
    rideHud()
    comboHud()
    if (run.arrived) {
      text('hint', '')
      lesson.hidden = choice.hidden = fork.hidden = chase.hidden = true
      el('streaks').style.opacity = '0'
      return
    }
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
  text('meters', String(Math.floor(run.safar ? run.levelDistance : run.distance)))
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
  text('count', String(run.fruit))
  const remaining = Math.ceil(run.titanAt - run.time)
  text('stage', run.titan ? `Titan ${titanSize}\u00d7` : run.apex ? `Apex / Titan ${remaining}s`
    : run.hunter ? `Hunter / ${apex}` : `Young / ${threshold}`)
  text('speed', String(Math.round(run.speed * 3.6)))
  const progress = run.apex ? run.time / run.titanAt : run.fruit / (run.hunter ? apex : threshold)
  meter.style.width = `${Math.min(1, progress) * 100}%`
  el('level').classList.toggle('titan', run.titan)
  const charge = run.sprinting ? 'active' : run.exhausted ? 'spent' : 'ready'
  if (el('charge').dataset.mode !== charge) el('charge').dataset.mode = charge
  const active = run.powerTime ? `Pralay ${Math.ceil(run.powerTime)}s` : run.powerName
  const sprintLabel = run.monsoon ? 'Monsoon' : run.sprinting || run.growth ? 'Rush' : 'Sprint'
  text('chargeLabel', run.exhausted && !run.powerTime ? run.energy < 0.15 ? 'Refill' : 'Release' : active || sprintLabel)
  const fuel = `${Math.round(run.energy * 100)}%`
  energy.style.width = fuel
  if (mobile && run.bill && portraitTouch.matches) {
    el('sprint').style.setProperty('--fuel', fuel)
    text('rushLabel', run.powerTime ? `${Math.ceil(run.powerTime)}s` :
      run.exhausted ? 'Release' : run.sprinting && active ? active : 'Rush')
  } else if (mobile) text('rushLabel', 'Rush')
  for (const key of powerNames) {
    const rank = run.ranks[key]
    text(key, rank && !run.bill ? `${powers[key].name} ${rank}` : '')
  }
  el('shield').hidden = !run.ranks.guard || !!run.bill
  el('pail').hidden = run.jugaad !== 'ready'
  if (run.swing) {
    hint.dataset.action = 'smash'
    hint.dataset.move = ''
    text('hint', 'Jugaad! Well save')
    stringHud()
    lesson.hidden = choice.hidden = fork.hidden = true
    return
  }
  const next = run.things.find(o => !o.used && !o.gold && !(run.routeOpen && o.kind === 'gap') && o.s - run.at > (o.kind === 'arch' ? -1.6 : 0) && o.s - run.at <
    (o.kind === 'blessing' ? 21 : run.speed * 1.82 + 2.5 * run.size) &&
    (o.kind === 'blessing' || action(o) && !(o.kind === 'arch' && run.growth?.slips) && (o.kind !== 'gate' || !run.wrecked))) ??
    run.next.find(o => o.s + length - run.at < run.speed * 1.5 && (o.kind === 'low' || o.kind === 'arch') &&
      (!run.growth || (!o.gold && action(o) && !(o.kind === 'arch' && run.growth.slips))))
  choice.hidden = next?.kind !== 'blessing'
  if (next?.kind === 'blessing') {
    for (const side of ['left', 'right']) {
      const key = run.choice(next.s, side === 'left')
      const node = el(side)
      node.style.setProperty('--tint', powers[key].color)
      node.classList.toggle('active', (side === 'left') === (run.x < 0))
      text(side, blessingHint(key))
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
    if (!duckNow) label = next?.high ? 'Duck ahead' : 'Low arch ahead'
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
      const name = fast ? run.routeOpen ? 'Fast bridge' : 'Shortcut \u00b7 Jump' : 'Safe bridge'
      if (node.textContent !== name) node.textContent = name
      node.classList.toggle('fast', fast)
      const onSide = (i ? run.x : -run.x) >= bridge.split
      node.classList.toggle('active', onSide || (!split.half && !fast && Math.abs(run.x) < bridge.split))
    }
    label = ''
  }
  // Torches explain themselves after the first few levels.
  if (!next && fork.hidden && !(run.safar ? run.level > 2 : run.bill && run.lap > 1) && !run.lines?.live && !run.cargo?.waves.length && !run.smash?.contains(run.at) && !run.newYear && !run.raasta && !run.chasing && !run.y && !run.lantern && !run.sprinting &&
    torches.some(s => s > run.at && s - run.at < run.speed * 1.28)) {
    label = !touch.matches ? 'Hold Shift to light' : mobile?.gestures ? 'Hold to light' : 'Hold Rush to light'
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
  } else if ((run.segment?.ramp ?? true) && run.at >= torches[0] && run.at < lip && !run.y) {
    label = Math.abs(run.x) > rampWidth ? 'Steer onto the gold ramp'
      : mobile?.gestures ? 'Ramp / Aim for the cart' : touch.matches ? 'Ramp / Tap Stomp in air' : 'Ramp / S to stomp in air'
  } else if (run.launched && !run.diving && !run.cart.used && run.at < axle) {
    const dx = run.cart.x - run.x
    label = Math.abs(dx) > 2 ? (dx > 0 ? 'Aim right' : 'Aim left')
      : run.onTarget ? (mobile?.gestures ? 'Stomp now!' : touch.matches ? 'Tap Stomp!' : 'Stomp now!  S / Down') : 'Aim for the gold cart'
    type = run.onTarget ? 'smash' : ''
  }
  const cue = mobile?.gestures ? mobile.lesson(run, move, proximity, duckNow) : undefined
  // Endless opens with a cart and then a well. Smashing comes first, while the well is still a way off.
  const opener = !!cargo && !(taught & 1) && !run.y && run.nearWell && run.kuan!.well.s - run.at > 29 && !!cargo.ready(run)
  if (run.kuan && run.nearWell && !opener && run.at <= run.kuan.well.s + 5 && (!move || move === 'smash')) {
    el('streaks').style.opacity = '0'
    stringHud()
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
  // Whatever else is going on, a cracked thing in reach wants a thumb.
  const crack = run.crack
  if (crack && !cue && gap > crack.s - run.at + (crack.s < run.at ? length : 0)) {
    label = !mobile ? 'Smash!  Click / X' : mobile.gestures ? 'Tap! Smash it' : 'Tap Smash!'
    type = 'smash'
    arrow = undefined
  }
  if (cargo && !crack && !cue && choice.hidden && fork.hidden && !run.nearCollapse && (!run.nearWell || opener) && (!next || move === 'smash') && !run.launched && !run.diving) {
    const ready = !run.y && cargo.ready(run), tap = mobile ? 'Tap' : 'Click'
    const idea = ready && !(taught & 1) ? `${tap} to smash & grow`
      : run.y && run.tailTap && !(taught & 2) ? `${tap} in the air`
      : ready && !(taught & 4) && run.energy > .5 && run.time > 8 ? mobile?.gestures === false ? 'Hold Rush to plough through' : `Hold ${mobile ? 'anywhere ' : ''}to Rush`
      : ''
    if (idea) {
      label = idea
      type = 'tail'
      arrow = undefined
    }
  }
  // The string being taught gives way to anything he has to do to stay alive.
  const quiet = !!coached && !label && !cue && !crack && !!cargo && !!(taught & 1) && run.time > 9 && choice.hidden && fork.hidden &&
    !run.nearCollapse && !run.nearWell && (!next || move === 'smash') && !run.launched
  stringHud(quiet && (cargo!.ready(run, 40) || run.fight!.progress(coached!.string, run.time)) ? coached : undefined)
  if (hint.dataset.action !== type) hint.dataset.action = type
  if (hint.dataset.move !== (arrow ?? '')) hint.dataset.move = arrow ?? ''
  text('hint', label)
  el('streaks').style.opacity = String(Math.min(1, (run.udaan?.streak ?? 0) * .85 + run.rush * .76 + (run.sprinting ? .85 : 0) + (run.gear - 1) * .6))
}

// What only the endless road has to say, and only when it changes what to do next.
function roadCue(cue: Event['cue']) {
  switch (cue) {
    case 'rumble': if (!(taught & 1 << 15)) { teach(1 << 15); announce('The road is falling. Keep moving!') } break
    case 'power': announce('Pralay! 6 second rampage'); break
    case 'jugaad': announce('Jugaad ready · One well save'); break
    case 'milestone': announce('Bell! Rush refilled'); break
  }
}

// Smashing stays quiet: a near miss, a tape, and each new idea once.
function storyCue({ cue, item, boss }: Event) {
  if (!run.safar) roadCue(cue)
  switch (cue) {
    case 'pass': if (!run.kuan?.flewWide) flash('Bach gaya!'); break
    case 'swing': mobile?.releaseDrag(); flash('Bach gaya!', true); break
    case 'pail': mobile?.releaseDrag(); break
    case 'bump': if (!(taught & 1 << 17)) { teach(1 << 17); announce('Bigger than you, for now. Smash something first') } break
    case 'ram': if (advice[run.flock!.mob.manner] && !journey.best[run.level]) announce(advice[run.flock!.mob.manner]!); break
    case 'six': announce('Chhakka!'); break
    case 'boss':
      if (boss === 'miss') announce('Missed him! Hit it now')
      break
    case 'topple': teach(1 << 16); break
    case 'slip': sound?.slip(); break
    case 'gild':
      if (!(taught & 128) && item && item.s - run.at < 70) { teach(128); announce(`Cracking! ${mobile ? 'Tap' : 'Click'} to smash it`) }
      break
    case 'loom':
      if (!(taught & 64)) { teach(64); announce('Too tall now. Duck!') }
      break
    case 'blocked':
      if (item?.gold && !(taught & 32)) { teach(32); announce('Cracked things only break if you hit them') }
      else if (!run.safar && !(taught & 1 << 14)) { teach(1 << 14); announce('Knocked back! Small Rex, one hit. Grow!') }
      else if (!(taught & 16)) { teach(16); announce('Smaller and slower! Smash to grow back') }
      break
    case 'tape': {
      const i = chapterAt(item!.s + run.lap * length), fresh = !(journey.tapes & (1 << i))
      journey.tapes |= 1 << i
      storeJourney(journey)
      if (fresh) announce(`Tape found \u00b7 ${chapters[i].tape.title}`)
      break
    }
    case 'moon': case 'crown':
      secrets.add(cue)
      try { localStorage.setItem(`vana.${cue}`, '1') } catch { /* Session only. */ }
      break
  }
}

function announce(message: string) {
  const update = el('trialUpdate')
  if (run.bill) {
    for (const a of notice.getAnimations()) a.cancel()
    notice.textContent = ''
  }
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
  if (now < impactUntil) {
    animation = requestAnimationFrame(frame)
    return
  }
  const dt = Math.max(0, Math.min(0.1, (now - Math.max(last, impactUntil)) / 1000))
  last = now
  if (mode === 'ready' && !preparing && !journal.open) {
    if (run.ranked && today !== indiaDay()) refreshDaily()
    if (location.hash === '#raasta' && run.raasta?.day !== indiaDay()) {
      openPath()
      return
    }
  }
  if (mode === 'play') {
    if (run.fight) run.fight.slowMotion = slowMotion && !reduced.matches
    playfield.tick(run, now)
    if (run.field) {
      // Held keys and the stick walk him about. Each new press was a charge.
      let x = steer, d = rise
      for (const k of keys) if (ways[k]) { x += ways[k][0]; d += ways[k][1] }
      run.field.push = Math.hypot(x, d) > .2 ? { x, d } : undefined
      if (run.field.push) run.field.ran++
    }
    accumulator += dt
    while (accumulator + 1e-9 >= step / run.timeScale) {
      accumulator -= step / run.timeScale
      const left = keys.has('KeyA') || keys.has('ArrowLeft')
      const right = keys.has('KeyD') || keys.has('ArrowRight')
      const direction = stick == null ? Number(right) - Number(left) || mobile?.direction(run) || 0 : steer
      const completed = run instanceof Tutorial ? run.completed : 0
      const gate = run.step(direction, duck || keys.has('KeyS') || keys.has('ArrowDown'),
        sprint || playfield.rushing || keys.has('ShiftLeft') || keys.has('ShiftRight'))
      if (run instanceof Prologue) {
        for (const event of run.events) {
          scene.cue(run, event)
          sound?.cue(run, event)
          if (event.cue === 'pound' && vibration && !reduced.matches) navigator.vibrate?.(14)
        }
        if (run.finished) { void finishPrologue(); break }
        continue
      }
      if (run instanceof Tutorial) {
        for (const event of run.events) {
          scene.cue(run, event)
          sound?.cue(run, event)
        }
        if (completed !== run.completed) {
          if (run.completed === moves.length) mobile?.releaseDrag()
          sound?.checkpoint()
        }
        if (run.finished) { finishTutorial(); break }
        continue
      }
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
        if (event.sweep?.count) teach(event.sweep.landing ? 2 : run.sprinting ? 4 : 1)
        if (event.cue === 'combo') {
          teach(256 << combos.findIndex(c => c.name === event.combo))
          if (coached?.name === event.combo) { coached = undefined; coachAt = run.time + 15 }
        }
        if ((run.smash || run.cargo) && !reduced.matches) {
          const slam = event.cue === 'stomp' || event.cue === 'shatter' || event.cue === 'ram' || event.cue === 'topple' || event.cue === 'through' || event.cue === 'blocked'
          const impact = event.sweep?.count || (event.piece && !event.piece.cargo) || event.cue === 'smash' ||
            event.cue === 'cascade' || event.cue === 'pound' || ((event.item?.vehicle || event.item?.gold) && event.cue === 'break')
          if (slam && !run.inDanger) impactUntil = now + 50
          if (event.cue === 'pound') impactUntil = now + (event.combo ? 70 : event.blow === 'bite' ? 18 : 30)
          if (event.cue === 'combo' && !run.arrived) impactUntil = now + 48
          if (event.cue === 'juggle') impactUntil = now + 26
          if (event.cue === 'slam' && event.heavy) impactUntil = now + 42
          if (event.cue === 'ram') impactUntil = now + 80
          if (event.cue === 'boss' && (event.boss === 'strike' ? event.at! > 2.8 : event.boss === 'land' || event.boss === 'down')) impactUntil = now + 55
          if (event.item?.gold && event.cue === 'break') impactUntil = now + 45
          if (event.sweep?.heavy && !run.udaan?.carrying && !run.nearCollapse && !run.nearWell) impactUntil = Math.max(impactUntil, now + 32)
          // A tick for a hit, a knock for a launch, and a drum roll for a move with a name.
          if (event.cue === 'wreck' && event.heavy && event.at! > 1) impactUntil = now + (event.at === 3 ? 46 : 20)
          if (event.cue === 'fell') impactUntil = now + 52
          const beat = event.cue === 'wreck' ? event.heavy ? [0, 14, 22, 40][event.at!] : 8 : event.cue === 'fell' ? [44, 30, 24] : event.cue === 'flood' ? [10, 20, 10, 20, 10] : event.cue === 'combo' || (event.cue === 'pound' && event.combo) ? [16, 34, 16, 34, 38]
            : event.cue === 'toss' ? [20, 26, 12] : event.cue === 'juggle' ? 10 : event.cue === 'slam' ? event.heavy ? 32 : 14
            : event.cue === 'boss' ? { enter: 0, land: 40, wind: [14, 40, 14], strike: 46, miss: 12, down: [40, 30, 60] }[event.boss!] : event.cue === 'carried' ? [60, 50, 60]
            : event.cue === 'zap' ? [8, 14, 8] : event.cue === 'fowl' && !run.arrived ? 9 : event.cue === 'splat' && event.at ? 18 : undefined
          if (mobile && vibration && beat) {
            navigator.vibrate?.(beat)
            vibrateAfter = now + (Array.isArray(beat) ? 150 : 50)
          } else if (mobile && vibration && (slam || (impact && now >= vibrateAfter))) {
            navigator.vibrate?.(slam || event.sweep?.heavy ? 22 : event.piece || event.sweep?.count === 1 ? 6 : 12)
            vibrateAfter = now + (event.cue === 'pound' ? 60 : 180)
          }
        }
        if (run.bill) {
          storyCue(event)
          continue
        }
        if (event.cue === 'span') flash('Timber bridge!', true)
        if (event.cue === 'pass' && run.kuan && run.endless && !run.goalMet) flash(run.raasta ? 'Bach gaya!' : `Well ${run.kuan.number} clear!`)
        if (event.cue === 'perfect') flash('Perfect landing!', true)
        if (event.cue === 'route') flash('Fast bridge open!', true)
        if (event.cue === 'chain') flash('Chain reaction!')
        if (event.cue === 'power') {
          flash('Pralay!', true)
          announce('6s rampage · Avoid falls')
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
        if (event.cue === 'grow') flash(run.apex ? `Apex ${apexSize}\u00d7` : 'Hunter!')
        if (event.cue === 'smash' && !run.lantern && !(event.item?.s === openingGate && !run.lap && run.hunter)) {
          flash(run.chain > 1 ? `${run.chain} smashed!` : 'Smashed!')
        }
        if (event.cue === 'blessing' && event.power) {
          flash(`${powers[event.power].name} / ${powers[event.power].effect}`)
          if (run.powerName === 'Earthquake') announce('Earthquake · Wider stomps')
          else if (run.ranked && !run.powerName && run.ranks.wind && (run.ranks.guard || run.ranks.lotus)) {
            announce(`Sprint for ${run.ranks.guard ? 'Thunder' : 'Monsoon'}`)
          }
        }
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
        if (event.cue === 'sprint') {
          if (run.powerName === 'Thunder') flash('Thunder shield!')
          else if (run.monsoon && !run.powerTime) flash('Monsoon!')
        }
        if (event.cue === 'moon' || event.cue === 'crown') {
          flash(event.cue === 'moon' ? 'Lotus shimmer' : 'Sun crown')
          secrets.add(event.cue)
          try { localStorage.setItem(`vana.${event.cue}`, '1') } catch { /* Session only. */ }
        }
      }
      if (run.hit) { lose(); break }
      if (run.beaten) { loseFight(); break }
      if (impactUntil > now && !run.finished) break
      if (run.finished) {
        if (run.arrived) void finishLevel()
        else if (run.kuan) {
          if (run.ranked) saveDistance()
          skippable = passport.seen || run.kuan.drill || reduced.matches
          if (!run.safar) passport.finish(run)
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
    if (run.arrived || run instanceof Prologue) { /* A film is playing and moves things on when it ends. */ }
    else if (run.kuan) wellEnding(before)
    else if (before < 2.65 && ending >= 2.65) {
      sound?.reply()
      text('answer', 'Something answered.')
    }
    if (!run.kuan && !run.arrived && !(run instanceof Prologue) && ending >= 4.4) wishResult()
  }
  if (mode === 'lost') sinceHit += dt
  if (mode !== 'lost' || sinceHit < 0.8) paint(dt)
  animation = requestAnimationFrame(frame)
}

el('go').onclick = () => play()
el('retryLevel').onclick = () => play(false, run.level)
// A dare can be on a level that isn't open yet.
el('chooseLevel').onclick = () => selectLevel(Math.min(run.level, journey.unlocked))
el('fastRetry').onclick = () => play()
el('continue').onclick = () => play(true)
el('pause').onclick = pause
el('angle').onclick = () => {
  if (!scene) return
  const center = scene.changeCamera()
  el('angle').setAttribute('aria-pressed', String(center))
  el('angle').title = center ? 'Centered camera (C)' : 'Shoulder camera (C)'
  if (mode === 'play') flash(center ? 'Center' : 'Shoulder')
  else if (mode === 'ready' && run.endless && !run.safar) text('eyebrow', center ? 'Camera  /  Centered' : 'Camera  /  Shoulder')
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
const ways: Record<string, readonly [x: number, d: number]> = { KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0], KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1] }
// Out in the open. Somewhere to go, or wherever he is already facing.
function aim(x = steer, d = rise) {
  const { field } = run
  if (field) field.aimed = Math.hypot(x, d) > .3 ? { x, d, at: run.time } : { x: Math.sin(field.yaw), d: Math.cos(field.yaw), at: run.time }
}
function charge(x: number, d: number) {
  aim(x, d)
  if (Math.abs(x) > Math.abs(d)) run.swipe(x)
  else if (d > 0) run.jump(false)
  else run.swipeDown()
}
el('jump').onpointerdown = () => { aim(); run.jump() }
el('heavy').onpointerdown = () => {
  if (mode !== 'play') return
  // The stick held over makes it a tail whip to that side.
  if (run.field && Math.hypot(steer, rise) > .4) charge(steer, rise)
  else if (Math.abs(steer) > .55) run.swipe(steer)
  else run.tap(run.y ? run.tailTap?.takeoff : run.lines?.takeoff)
}
el('sprint').onpointerdown = e => {
  el('sprint').setPointerCapture(e.pointerId)
  if (run.field) { aim(); run.attack('ram') } else run.hold(false)
  sprint = true
}
el('sprint').onlostpointercapture = () => { sprint = false }
el('duck').onpointerdown = e => {
  el('duck').setPointerCapture(e.pointerId)
  aim()
  run.attack('down')
  run.stomp()
  duck = true
}
el('duck').onlostpointercapture = () => { duck = false }
canvas.oncontextmenu = e => { if (mode === 'play' && run.cargo) e.preventDefault() }
canvas.onpointerdown = e => {
  if (mode === 'ready' || (mode === 'lost' && sinceHit > 0.32)) {
    // He was being tapped at a moment ago, so a fight never restarts by accident.
    if (mobile?.scheme !== 'tilt' && !run.beaten) void play()
  } else if (mode === 'play') {
    if (run.cargo || (mobile?.gestures && e.pointerType !== 'mouse')) {
      if (e.button !== 0) return
      canvas.setPointerCapture(e.pointerId)
      playfield.begin(e, run)
      if (!mobile || mobile.gestures || e.pointerType === 'mouse' || e.clientX > innerWidth * .6) return
    } else if (e.pointerType === 'mouse' || e.clientX > innerWidth * 0.6) {
      run.jump()
      return
    }
    if (stick == null) {
      stick = e.pointerId
      origin = e.clientX
      raised = e.clientY
      canvas.setPointerCapture(stick)
    }
  }
}
canvas.onpointermove = e => {
  playfield.move(e, run)
  if (stick !== e.pointerId) return
  steer = Math.min(1, Math.max(-1, (e.clientX - origin) / 39))
  // Out in the open it goes every way.
  rise = run.field ? Math.min(1, Math.max(-1, (raised - e.clientY) / 39)) : 0
  el('nub').style.transform = `translate(${steer * 33}px,${rise * -33}px)`
}
canvas.onpointerup = e => {
  if (mode === 'play') playfield.release(e, run)
}
canvas.onpointercancel = e => playfield.end(e.pointerId, true)
canvas.onlostpointercapture = e => {
  playfield.end(e.pointerId)
  if (stick === e.pointerId) {
    stick = null
    steer = rise = 0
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
  if (mode === 'play' && run.field) {
    keys.add(k)
    if (ways[k]) return charge(...ways[k])
    if (k === 'KeyX') return run.tap()
    if (k === 'KeyQ' || k === 'KeyE') return charge(k === 'KeyQ' ? -1 : 1, 0)
    if (k === 'Space') { aim(0, 0); return run.jump() }
    if (k.startsWith('Shift')) { aim(0, 0); return run.attack('ram') }
  }
  if (mode === 'play' && k === 'KeyX') run.tap()
  if (mode === 'play' && (k === 'KeyQ' || k === 'KeyE')) run.swipe(k === 'KeyQ' ? -1 : 1)
  if (mode === 'play' && k.startsWith('Shift')) run.hold(false)
  if (mode === 'play' && (k === 'KeyS' || k === 'ArrowDown')) { run.attack('down'); run.stomp() }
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
  playfield.locate = (x, y) => world.locate(run, x, y)
  scene.onSound(kind => sound?.fall(kind === 'land'))
  openPath()
}).catch(error => {
  console.error(error)
  text('status', 'Trail unavailable. Check WebGL 2 and reload the page.')
  progress.hidden = true
})
