import './style.css'
import './safar.css'
import { Sound } from './audio'
import { loadCheckpoint, storeCheckpoint } from './checkpoint'
import { MobileControls, type Scheme } from './mobile'
import { moves, Tutorial } from './tutorial'
import { Run, action, apex, apexSize, approachLead, axle, bridge, grapes, length, lip, maxLead, openingGate, powers, rampWidth,
  step, threshold, titanSize, torches, type Power, type Secret, type Thing } from './run'
import { createWorld } from './world'
import { celestial, hides, Trials } from './trials'
import { fortune, shareWish } from './wish'
import { indiaDay, parseInvite, parseRaasta, question, raasta, raastaEnd, safeWidth, wagon, wellAt, type Invite, type Raasta } from './kuan'
import { saveWellCard, shareMove, shareWell } from './invite'
import { collections, Passport } from './passport'
import { chapterAt, chapters, completeLevel, finishDistance, levels, levelsPerChapter, loadJourney, storeJourney, totalStars } from './safar'
import { makers } from './makers'
import { playFilm } from './film'
import { lineMoves, lineName, style, type TailCue } from './tailLines'
import type { Finisher } from './cargo'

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
const finishCue: Record<Finisher, { label: string; lesson: number }> = {
  'Spin Shot': { label: 'Spin', lesson: 8 }, 'Fruit Storm': { label: 'Storm', lesson: 16 },
  Boomerang: { label: 'Return', lesson: 32 }, Shockwave: { label: 'Wave', lesson: 64 },
}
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
let wreckLesson = 0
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
let shownSplit = 0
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
  wreckLesson = Number(localStorage.getItem('vana.wreckLesson')) || 0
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
  learnWreck(0)
  teachWell = true
  text('resetHints', 'Hints reset')
}
el('replay').onclick = () => {
  if (!mobile || preparing) return
  journal.close()
  pick = 0
  history.replaceState(history.state, '', '#safar')
  choosePath('safar')
  void play(false, 0, true)
}

function showJournal(page = mode === 'pause' ? 'guide' : run.safar ? 'tapes' : 'trialsPage') {
  if (preparing) return
  el('safarFeel').hidden = !run.safar
  el('vibration').hidden = !mobile || !navigator.vibrate || reduced.matches
  el('slowMotion').hidden = reduced.matches
  el('slowMotion').setAttribute('aria-pressed', String(slowMotion))
  el('vibration').setAttribute('aria-pressed', String(vibration))
  el('effectsOnly').setAttribute('aria-pressed', String(effectsOnly))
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
  text('replay', mode === 'pause' ? 'Exit run & replay tutorial' : 'Replay tutorial')
  text('resetHints', 'Reset in-run hints')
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
  return mode === 'lost' && run.arrived && run.level < levels.length - 1
}

function safarAction() {
  if (mode === 'lost') return nextLevel() ? 'Next level' : 'Retry'
  return !journey.unlocked ? 'Begin' : `Play ${levelNumber(pick)}`
}

function selectLevel(index: number) {
  if (preparing || index > journey.unlocked) return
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

interface LevelClear { mask: number; record: string; rewards: number[] }

function showCampaign(clear?: LevelClear) {
  const ready = mode === 'ready'
  el('campaign').hidden = !run.safar || run instanceof Tutorial || !(ready || mode === 'lost' || mode === 'pause')
  el('retryLevel').hidden = !nextLevel()
  el('chooseLevel').hidden = !run.safar || ready
  el('trials').hidden = nextLevel()
  if (el('campaign').hidden) return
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
  text('skillGoal', level.goal + (!ready && !run.skillMet && level.skill !== 'score' ? ` (${run.skillCount}/${level.target})` : ''))
  el('objectives').querySelectorAll<HTMLElement>(':scope > span').forEach((goal, n) => {
    const earned = !!(mask & (1 << n))
    goal.classList.toggle('gold', earned)
    goal.setAttribute('aria-label', `${goal.textContent}: ${earned ? 'star earned' : 'not earned'}`)
  })
  const cargo = run.cargo?.broken
  text('attempt', ready ? '' : `${clock(run.levelTime, true)}  ·  ${scoreLine()}${cargo ? `  ·  Cargo: ${cargo}` : ''}`)
  const firstTime = i === journey.unlocked && !journey.home && i < levels.length - 1
  const duration = firstTime ? '60–90 sec  ·  Finish to unlock the next level' : '60–90 sec  ·  No personal best yet'
  text('records', journey.best[i] ? `Best  ${clock(journey.best[i], true)}  ·  ${points.format(journey.scores[i])} pts` +
    (clear?.record ? `  /  ${clear.record}` : '') : ready ? duration : '')
  const best = journey.lines[i]
  const line = ready ? best : run.lines?.best
  el('bestLine').hidden = !line
  if (line) {
    const title = ready ? 'Best Line' : clear && line === best ? 'New best line' : 'Best this run'
    text('lineTitle', `${title}  /  ${lineName(line)}`)
    text('lineStyle', `${points.format(style(line))} style`)
    text('lineMoves', lineMoves(line))
  }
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
  radioUntil = run.time + 4.6
  sound?.tune()
}

function chapterCard() {
  const card = el('card')
  const [count, name, where] = card.children
  count.textContent = `${chapters[run.chapter].name}  /  Level ${levelNumber(run.level)}`
  name.textContent = levels[run.level].name
  where.textContent = chapters[run.chapter].where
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

async function finishLevel() {
  const i = run.level
  const final = i === levels.length - 1
  const first = !journey.best[i]
  const faster = run.levelTime < journey.best[i]
  const higher = run.score > journey.scores[i]
  const record = first ? 'First clear' : faster && higher ? 'New bests' : faster ? 'New best time' : higher ? 'New top score' : ''
  const locked = hides.map((_, index) => !trials.unlocked(index))
  const mask = completeLevel(journey, i, run.levelTime, run.skillMet, run.score, run.lines?.best,
    run.udaan?.clean ? run.udaan.splits : undefined)
  journey.tapes |= run.tapes
  storeJourney(journey)
  trials.safarStars = totalStars(journey)
  if (final) trials.grantJourney()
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
  } else sound?.checkpoint()
  change('lost', { mask, record, rewards })
  text('action', safarAction())
  if (final) {
    text('eyebrow', 'Safar complete')
    text('title', 'Akela nahi.')
    const found = chapters.filter((_, i) => journey.tapes & (1 << i)).length
    text('tagline', 'Not the last one after all.')
    text('result', found === chapters.length ? 'All six tapes found. The whole story is in Tapes.'
      : `${found} of ${chapters.length} tapes found. The rest are still out there.`)
  } else {
    const chapterClear = (i + 1) % levelsPerChapter === 0
    text('eyebrow', `Safar  /  ${i + 1} of ${levels.length}`)
    text('title', chapterClear ? 'Chapter clear' : 'Level clear')
    text('tagline', `Next: ${levelNumber(i + 1)}  /  ${levels[i + 1].name}`)
    text('result', mask === 7 ? 'All three stars!' : levels[i].tip)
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
    const { chapter } = run
    const { name, where } = chapters[chapter]
    // A clean stretch of the chapter for the portrait. Play starts a fresh run.
    run.distance += 9
    run.things = run.next = []
    run.size = 1.12
    run.ranks.guard = 0
    text('eyebrow', `Vana Rush  /  Safar  /  ${levels.length} levels`)
    text('topLine', chapter ? name.split(' ').slice(0, -1).join(' ') || 'Safar' : 'Samay Ke')
    text('bottomLine', chapter ? name.split(' ').at(-1)! : 'Us Paar')
    text('tagline', chapter ? where : 'He fell out of his time and into ours.')
    text('result', journey.home ? 'Safar complete. Any level, any time.'
      : pick ? levels[pick].tip : 'Delhi is empty. A radio is still playing. Follow it.')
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
  playfield.releaseDrag()
  if (run.cargo) run.cargo.charged = false
  el('heavy').hidden = true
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
  document.body.classList.toggle('training', run instanceof Tutorial)
  document.body.classList.toggle('kuan', !!run.kuan?.invite || (!!run.kuan?.fate && (!run.safar || mode === 'ending')))
  el('fastRetry').hidden = true
  el('today').hidden = mode !== 'ready' || !run.ranked
  showCampaign(clear)
  el('stageHud').hidden = !run.safar
  el('scoreHud').hidden = !run.safar && !run.ranked
  el('runScore').hidden = !run.ranked || (mode !== 'lost' && mode !== 'pause')
  if (!el('runScore').hidden) text('runScore', scoreLine())
  resetControls()
  last = performance.now()
  accumulator = 0
  impactUntil = vibrateAfter = 0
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
  sound?.enable(!muted, run.safar)
  if (run.safar && !muted) sound?.prepareSafar(!effectsOnly)
  el('mute').querySelector('use')!.setAttribute('href', muted ? '#quiet' : '#audio')
  el('mute').title = muted ? 'Enable sound (M)' : 'Mute (M)'
  el('mute').setAttribute('aria-label', el('mute').title)
}

function flash(message: string, milestone: boolean | 'titan' = false) {
  if (!milestone && run.smash?.contains(run.at)) return
  if (run.safar && portraitTouch.matches && (!milestone || el('trialUpdate').getAnimations().length)) return
  if (!run.newYear && milestone !== 'titan' && run.titan && run.time < run.titanAt + 1.25) return
  if (!milestone && run.time < holdNoticeUntil) return
  if (milestone) holdNoticeUntil = run.time + 1.25
  notice.removeAttribute('data-tail')
  notice.textContent = message
  for (const a of notice.getAnimations()) a.cancel()
  notice.animate([{ opacity: 0 }, { opacity: 1, offset: 0.09 }, { opacity: 1, offset: 0.74 }, { opacity: 0 }],
    { duration: milestone ? 1450 : 990, fill: 'forwards' })
}

function learnWreck(stage: number) {
  wreckLesson = stage
  try { localStorage.setItem('vana.wreckLesson', String(stage)) } catch { /* This tab only. */ }
}

function tailNotice(cue: TailCue) {
  const line = run.lines!
  if (cue === 'windup' || run.nearCollapse || run.nearWell || run.swing || run.hit ||
    (run.level === 29 && run.levelDistance > 1675) || el('trialUpdate').getAnimations().length) return
  const bank = cue === 'bank'
  const result = bank ? line.banked : line.live
  const name = result && (bank || cue === 'carry') ? lineName(result) : 'Linked'
  if (cue === 'drop' && run.events.some(e => e.cue === 'blocked' || e.cue === 'graze')) return
  if (run.titan && run.time < run.titanAt + 1.25) return
  flash(result ? `${name}  ·  ${style(result)} ${bank ? 'style' : 'live'}` : 'Line dropped', true)
  notice.dataset.tail = bank ? 'bank' : 'live'
}

async function play(resumeCheckpoint = false, safarLevel = nextLevel() ? run.level + 1 : pick, replay = false) {
  if (mode === 'loading' || mode === 'play' || (mode === 'ending' && el('fastRetry').hidden) || journal.open || preparing) return
  if (run.safar && safarLevel > journey.unlocked) return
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
    const opening = run.safar && !safarLevel && !journey.unlocked && !journey.tapes
    goalShown = false
    shownSplit = 0
    if (run.safar) {
      const before = run
      preparing = true
      if (opening && !replay && mode === 'ready') {
        audio()
        await playFilm('start', muted)
      }
      await scene.prepare(safarLevel)
      preparing = false
      if (run !== before || document.hidden) return
      pick = safarLevel
    }
    const story = run.safar
    const guided = mobile && (replay || (opening && mobile.needsTutorial))
    run = guided ? new Tutorial() : story ? storyRun() : route ? Run.today(route) : invite ? Run.wells(invite.reply ? { index: invite.index, lap: invite.lap, ...invite.reply } : invite)
      : run.newYear ? Run.midnight() : resumeCheckpoint && checkpoint ? Run.resume(checkpoint) : new Run(undefined, firstRun)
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
    delete notice.dataset.tail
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

function pause() {
  if (mode !== 'play') return
  change('pause')
  text('eyebrow', run.safar ? `Safar  /  Level ${levelNumber(run.level)}` : run.continuedFrom ? `Continued from ${run.continuedFrom} m` : 'Vana Rush')
  text('title', 'Paused')
  text('action', 'Resume')
  text('result', run.safar ? levels[run.level].tip : run.newYear ? 'Catch all twelve purple grapes in one run.' : run.chasing
    ? 'Dodge red and release Duck after each arch.' : run.y ? 'Tap down to stomp' : 'Sprint for bonus speed and torches.')
  phoneMenu()
  if (run instanceof Tutorial) {
    text('eyebrow', 'Safar  /  Practice')
    text('tagline', `${run.completed} of ${moves.length} moves learnt`)
    return
  }
  if (run.safar) {
    text('tagline', `${Math.floor(run.levelDistance)} of ${finishDistance} m`)
    const inventory = powerNames.filter(key => run.ranks[key]).map(key => `${powers[key].name} ${run.ranks[key]}`)
    if (run.jugaad === 'ready') inventory.push('Jugaad')
    text('pauseStats', [run.segment?.name, el('stage').textContent, ...inventory, run.powerName].filter(Boolean).join(' · '))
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
  return `${points.format(run.score)} pts  ·  ${run.bestCombo}× max`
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
  text('eyebrow', `Safar  /  ${Math.floor(run.levelDistance)} of ${finishDistance} m`)
  text('title', run.kuan?.fate ? run.kuan.caption : 'Ruko mat.')
  text('tagline', reason)
  text('result', levels[run.level].tip)
  text('action', 'Retry')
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

function tutorialHud(practice: Tutorial) {
  const move = practice.prompt
  const button = !mobile!.gestures
  const completed = practice.completed
  const instruction = move === 'steer' ? button ? 'Drag the stick left' : `${mobile!.steering} left for fruit`
    : move === 'jump' ? button ? 'Tap Jump' : 'Swipe up to jump'
    : move === 'duck' ? button ? 'Hold Duck' : 'Swipe down to duck'
    : move === 'stomp' ? button ? 'Tap Stomp in air' : 'Swipe down to stomp'
    : move === 'rush' ? 'Hold Rush to sprint'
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
el('skipTutorial').onclick = finishTutorial

function stageHud() {
  const level = levels[run.level]
  const tape = el('tapeHud')
  text('stageIndex', levelNumber(run.level))
  text('landmark', run.segment?.name ?? '')
  tape.toggleAttribute('hidden', run.level % levelsPerChapter !== 2)
  tape.classList.toggle('found', !!(run.tapes & (1 << run.chapter)))
  text('elapsed', clock(run.levelTime))
  text('par', ` / ${clock(level.par)}`)
  el('timer').classList.toggle('late', run.levelTime > level.par)
  courseProgress.style.width = `${100 * run.levelDistance / finishDistance}%`
  text('skillName', level.goal)
  text('skillValue', run.skillMet ? '✓' : level.skill === 'score' ? '' : `${run.skillCount}/${level.target}`)
  el('skillHud').classList.toggle('gold', run.skillMet)
  if (run.skillMet && !goalShown) {
    goalShown = true
    announce('Skill met · Finish to earn the star')
  }
}

function blessingHint(key: Power) {
  const { name, effect } = powers[key]
  if (run.ranks[key] === 3) return `${name} max`
  if ((!run.ranked && !run.safar) || run.ranks[key]) return effect
  const { lotus, guard, wind } = run.ranks
  const held = Number(!!lotus) + Number(!!guard) + Number(!!wind)
  if (!held) return effect
  if (held === 2) return `${name} · All three`
  const pair = key !== 'guard' && !guard ? 'Monsoon' : key !== 'lotus' && !lotus ? 'Thunder' : 'Earthquake'
  return `${name} · ${pair}`
}

function hud() {
  const cargo = run.cargo
  if (cargo) {
    const charged = playfield.charged(run, performance.now())
    if (charged && !cargo.charged) sound?.chargeWheel()
    cargo.charged = charged
  }
  const shortcut = cargo?.shortcutCart(run)?.shortcut
  el('heavy').hidden = !mobile || mobile.gestures || !(cargo?.rally || shortcut) || !!run.y || run.nearCollapse || run.nearWell
  if (!el('heavy').hidden) {
    const control = shortcut ? finishCue[shortcut].label : 'Smash'
    text('heavy', control)
    el('heavy').setAttribute('aria-label', shortcut ?? 'Heavy wheel strike')
  }
  text('duckLabel', run.y ? 'Stomp' : 'Duck')
  el('duck').classList.toggle('air', !!run.y)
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
  if (run.safar) {
    narrate()
    stageHud()
  }
  if (run.safar || run.ranked) {
    text('multiplier', `${run.combo}×`)
    text('points', `${points.format(run.score)} pts`)
    el('scoreHud').classList.toggle('chained', run.combo > 1)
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
  text('stage', run.titan ? run.safar ? 'Titan' : `Titan ${titanSize}\u00d7` : run.apex ? `Apex / Titan ${remaining}s`
    : run.hunter ? `Hunter / ${apex}` : `Young / ${threshold}`)
  text('speed', String(Math.round(run.speed * 3.6)))
  const progress = run.apex ? run.time / run.titanAt : run.fruit / (run.hunter ? apex : threshold)
  meter.style.width = `${Math.min(1, progress) * 100}%`
  el('level').classList.toggle('titan', run.titan)
  const charge = run.sprinting ? 'active' : run.exhausted ? 'spent' : 'ready'
  if (el('charge').dataset.mode !== charge) el('charge').dataset.mode = charge
  const active = run.powerTime ? `Pralay ${Math.ceil(run.powerTime)}s` : run.powerName
  const sprintLabel = run.monsoon ? 'Monsoon' : run.sprinting ? 'Rush' : 'Sprint'
  text('chargeLabel', run.exhausted && !run.powerTime ? run.energy < 0.15 ? 'Refill' : 'Release' : active || sprintLabel)
  const fuel = `${Math.round(run.energy * 100)}%`
  energy.style.width = fuel
  if (mobile && run.safar && portraitTouch.matches) {
    el('sprint').style.setProperty('--fuel', fuel)
    text('rushLabel', run.powerTime ? `${Math.ceil(run.powerTime)}s` :
      run.exhausted ? 'Release' : run.sprinting && active ? active : 'Rush')
  } else if (mobile) text('rushLabel', 'Rush')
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
  const next = run.things.find(o => !o.used && !(run.routeOpen && o.kind === 'gap') && o.s - run.at > (o.kind === 'arch' ? -1.6 : 0) && o.s - run.at <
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
      const name = fast ? run.routeOpen ? 'Fast bridge' : 'Shortcut \u00b7 Jump' : 'Safe bridge'
      if (node.textContent !== name) node.textContent = name
      node.classList.toggle('fast', fast)
      const onSide = (i ? run.x : -run.x) >= bridge.split
      node.classList.toggle('active', onSide || (!split.half && !fast && Math.abs(run.x) < bridge.split))
    }
    label = ''
  }
  if (!next && !run.lines?.live && !run.cargo?.waves.length && !run.smash?.contains(run.at) && !run.newYear && !run.raasta && !run.chasing && !run.y && !run.lantern && !run.sprinting &&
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
  const line = run.lines
  const flight = run.udaan
  if (flight && !cue && !run.nearCollapse && !run.nearWell && fork.hidden && choice.hidden &&
    (!next || move === 'smash') && !run.diving) {
    const sky = flight.lane && run.at >= 25 && run.at < lip && !run.y
    if (sky) {
      const aligned = run.x * flight.lane >= 1.65 && Math.abs(run.x) <= rampWidth
      const right = run.x < flight.lane * 2.47
      const steer = mobile?.gestures ? mobile.steering : 'Steer'
      label = aligned ? 'Kite line · Fly high' : `High jump · ${steer} ${right ? 'right' : 'left'}`
      type = 'sky'
      arrow = undefined
    } else if (flight.soaring) {
      label = ''
      type = 'sky'
      arrow = undefined
    } else if (flight.streak > .1 && mobile) {
      label = `${Math.round(run.speed * 3.6)} km/h`
      type = 'sky'
      arrow = undefined
    }
  }
  if (line && !cue && choice.hidden && fork.hidden && !run.nearCollapse && !run.nearWell &&
    type !== 'sky' && !run.launched && !run.diving && run.levelDistance < finishDistance - 110) {
    const tap = mobile ? 'Tap' : 'Click or X'
    const rally = cargo?.rally
    if (!run.y && (!next || move === 'smash') && rally) {
      const hold = !mobile ? 'Z' : mobile.gestures ? 'Hold' : 'Smash'
      const light = mobile ? 'Tap' : 'X'
      const action = rally.phase === 'hub' ? 'lift' : rally.phase === 'low' ? 'bank' : 'drop'
      const quick = rally.phase === 'hub' ? 'low' : rally.phase === 'low' ? 'drive' : 'volley'
      label = cargo.charged ? `Release to ${action}` : `${light}: ${quick}  /  ${hold}: ${action}`
      type = cargo.charged ? 'charged' : 'wheel'
      arrow = undefined
    } else if ((!next || move === 'smash') && !run.y && cargo?.followUp) {
      const extra = finishCue[cargo.followUp.name].label
      label = `${cargo.lastShot}  /  ${mobile ? 'Tap' : 'X'}: ${extra}`
      type = 'follow'
      arrow = undefined
    } else if ((!next || move === 'smash') && !run.y && cargo?.special) {
      label = `${cargo.special.name}  ·  ${cargo.special.count} cargo`
      type = 'charged'
      arrow = undefined
    } else if ((!next || move === 'smash') && !run.y && cargo?.lastShot && run.time - cargo.shotAt < .85) {
      label = cargo.lastShot
      type = 'charged'
      arrow = undefined
    } else if (!label && run.y && rally && run.tailTap) {
      label = `${tap} to volley`
      type = 'wheel'
      arrow = undefined
    } else if (!label && run.y && run.tailTap && (line.marked || move === 'jump') && (line.live || !(wreckLesson & 2))) {
      label = line.live ? `${tap} to finish` : `${tap} in air to smash`
      type = 'tail'
    } else if ((!next || move === 'smash') && shortcut && (cargo?.charged || !(wreckLesson & finishCue[shortcut].lesson))) {
      label = cargo?.charged ? `Release · ${shortcut}` : mobile && !mobile.gestures
        ? `Press ${finishCue[shortcut].label}` : `${mobile ? 'Hold' : 'Z'} for ${shortcut}`
      type = cargo?.charged ? 'charged' : 'wheel'
      arrow = undefined
    } else if (!run.y && !next && !(wreckLesson & 4) && cargo?.ready(run)?.sling) {
      label = `${tap} to free the wheel`
      type = 'wheel'
    } else if (!run.y && !next && !(wreckLesson & 1) && cargo?.ready(run)) {
      label = `${tap} to ${['smash', 'sweep', 'wreck it all'][cargo.beat]}`
      type = 'tail'
    }
    if (type === 'tail') arrow = undefined
  }
  if (notice.dataset.tail === 'live' && line?.move) {
    for (const a of notice.getAnimations()) a.cancel()
    notice.textContent = ''
    delete notice.dataset.tail
  }
  if (flight?.clean && shownSplit < flight.splits.length && !next && !label && !cue && choice.hidden &&
    fork.hidden && !run.nearWell && !run.nearCollapse && !run.y && !radioUntil && !cardUntil &&
    run.time >= holdNoticeUntil && !el('trialUpdate').getAnimations().length) {
    shownSplit = flight.splits.length
    const best = journey.udaanSplits[run.level][shownSplit - 1]
    if (best && run.at < 55) {
      const difference = best - flight.splits[shownSplit - 1]
      const delta = Math.abs(difference) < .05 ? 'On pace' : `${Math.abs(difference).toFixed(1)} s ${difference > 0 ? 'ahead' : 'behind'}`
      flash(`${levels[run.level].sections[shownSplit - 1].name} · ${delta}`, true)
      notice.dataset.tail = 'split'
    }
  }
  if (hint.dataset.action !== type) hint.dataset.action = type
  if (hint.dataset.move !== (arrow ?? '')) hint.dataset.move = arrow ?? ''
  text('hint', label)
  el('streaks').style.opacity = String(Math.min(1, (flight?.streak ?? 0) * .85 + run.rush * .76 + (run.sprinting ? .85 : 0)))
}

function announce(message: string) {
  const update = el('trialUpdate')
  if (run.safar && portraitTouch.matches) {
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
    if (run.cargo) run.cargo.slowMotion = slowMotion && !reduced.matches
    accumulator += dt
    while (accumulator + 1e-9 >= step / run.timeScale) {
      accumulator -= step / run.timeScale
      const left = keys.has('KeyA') || keys.has('ArrowLeft')
      const right = keys.has('KeyD') || keys.has('ArrowRight')
      const direction = stick == null ? Number(right) - Number(left) || mobile?.direction(run) || 0 : steer
      const completed = run instanceof Tutorial ? run.completed : 0
      const gate = run.step(direction, duck || keys.has('KeyS') || keys.has('ArrowDown'),
        sprint || keys.has('ShiftLeft') || keys.has('ShiftRight'))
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
        if (event.tail) tailNotice(event.tail)
        if (event.sweep) {
          const learned = event.sweep.finisher ? 5 | finishCue[event.sweep.finisher].lesson :
            event.sweep.shot ? 5 : event.sweep.landing ? 2 : event.sweep.heavy ? 1 : 0
          if ((wreckLesson | learned) !== wreckLesson) learnWreck(wreckLesson | learned)
        }
        if (run.smash && !reduced.matches) {
          const slam = event.cue === 'stomp' || event.cue === 'shatter'
          const impact = event.sweep?.count || (event.piece && !event.piece.cargo) || event.cue === 'smash' ||
            event.cue === 'cascade' || (event.item?.vehicle && event.cue === 'break')
          if (slam && !run.inDanger) impactUntil = now + 50
          if (event.sweep?.heavy && !run.udaan?.carrying && !run.nearCollapse && !run.nearWell) impactUntil = Math.max(impactUntil, now + 32)
          if (mobile && vibration && (slam || (impact && now >= vibrateAfter))) {
            navigator.vibrate?.(slam || event.sweep?.heavy ? 22 : event.piece || event.sweep?.count === 1 ? 6 : 12)
            vibrateAfter = now + 180
          }
        }
        if (event.cue === 'span') flash('Timber bridge!', true)
        if (event.cue === 'pass' && run.kuan && run.endless && !run.goalMet) flash(run.safar || run.raasta ? 'Bach gaya!' : `Well ${run.kuan.number} clear!`)
        if (event.cue === 'perfect') flash('Perfect landing!', true)
        if (event.cue === 'route') flash('Fast bridge open!', true)
        if (event.cue === 'chain') flash('Chain reaction!')
        if (event.cue === 'power') {
          flash('Pralay!', true)
          announce(run.safar && portraitTouch.matches ? 'Pralay · 6s rampage' : '6s rampage · Avoid falls')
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
        if (event.cue === 'blessing' && event.power) {
          flash(`${powers[event.power].name} / ${powers[event.power].effect}`)
          if (run.powerName === 'Earthquake') announce('Earthquake · Wider stomps')
          else if ((run.safar || run.ranked) && !run.powerName && run.ranks.wind && (run.ranks.guard || run.ranks.lotus)) {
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
        if (event.cue === 'glide' && !run.events.some(e => e.cue === 'udaan')) flash('Long jump!')
        if (event.cue === 'udaan' && !run.nearCollapse && !run.nearWell) {
          flash('Udaan · High glide', true)
          notice.dataset.tail = 'bank'
        }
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
    if (run.arrived) { /* The film is playing; finishLevel takes it from here. */ }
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
el('retryLevel').onclick = () => play(false, run.level)
el('chooseLevel').onclick = () => selectLevel(run.level)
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
el('jump').onpointerdown = () => run.jump()
el('heavy').onpointerdown = () => {
  if (mode === 'play' && !run.y && (run.cargo?.rally || run.cargo?.shortcutCart(run))) run.tap(-1, true)
}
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
canvas.oncontextmenu = e => { if (mode === 'play' && run.cargo) e.preventDefault() }
canvas.onpointerdown = e => {
  if (mode === 'ready' || (mode === 'lost' && sinceHit > 0.32)) {
    if (mobile?.scheme !== 'tilt') void play()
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
      canvas.setPointerCapture(stick)
    }
  }
}
canvas.onpointermove = e => {
  playfield.move(e, run)
  if (stick !== e.pointerId) return
  steer = Math.min(1, Math.max(-1, (e.clientX - origin) / 39))
  el('nub').style.transform = `translateX(${steer * 33}px)`
}
canvas.onpointerup = e => {
  if (mode === 'play') playfield.release(e, run)
}
canvas.onpointercancel = e => playfield.end(e.pointerId, true)
canvas.onlostpointercapture = e => {
  playfield.end(e.pointerId)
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
  if (mode === 'play' && k === 'KeyX') run.tap()
  if (mode === 'play' && k === 'KeyZ' && !run.y) run.tap(-1, true)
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
