import type { Combo } from './fight'
import { makes, type Kind } from './maidan'
import type { BossKind } from './murge'
import { wet, type Event, type Run, type Thing } from './run'
import type { Piece } from './smash'

// Slots in the local Foley reel, 640 ms apart including release tails.
const clips = { clay: 0, bamboo: 3, wood: 4, metal: 5, water: 6, melon: 7, gulal: 8, flowers: 9, stone: 10, strike: 11 }

// The second reel, recorded for Safar: start and length in seconds.
const reel = {
  melon1: [0.05, 0.6], melon2: [0.7, 0.45], melon3: [1.2, 0.7], clay1: [1.95, 0.5], clay2: [2.5, 0.5],
  crate1: [3.05, 0.5], crate2: [3.6, 0.5], bamboo: [4.15, 0.4], car1: [4.6, 1.2], car2: [5.85, 0.7],
  glass: [6.6, 0.8], step: [7.45, 0.55], thud: [8.05, 0.5], chirp: [8.6, 0.65], roarMid: [9.3, 1.25],
  roarBig: [10.6, 1.82], grow: [12.47, 1.05], shrink: [13.57, 0.6], collapse: [14.22, 3.2], punch1: [17.47, 0.7],
  punch2: [18.22, 0.7], water: [18.97, 0.6], gild: [19.62, 0.6], petals: [20.27, 0.6], swipe: [20.92, 0.4],
  printer: [21.37, 0.95], till: [22.37, 0.8], pop: [23.22, 0.35],
} as const
type Clip = keyof typeof reel

// The chickens have a reel of their own. See tools/sound/murga.py.
const coop = {
  cluck1: [0.05, 0.6], cluck2: [0.73, 0.75], cluck3: [1.561, 0.68], squawk1: [2.321, 0.68], squawk2: [3.081, 0.88], squawk3: [4.041, 0.77],
  flap: [4.894, 0.8], panic: [5.774, 2.47], murmur: [8.327, 5], crow: [13.407, 1.76], badroar: [15.246, 1.59], giant: [16.918, 1.6], whistle: [18.598, 0.68],
  band: [19.358, 7], splat: [26.438, 0.48], crack: [26.998, 0.6], bat: [27.678, 0.48], zap: [28.238, 0.6], bones: [28.918, 0.88], umbrella: [29.877, 0.48],
  chirp: [30.437, 1], paper: [31.517, 1.25], bass: [32.853, 0.88],
} as const
type Hen = keyof typeof coop
// The band plays three bars round and round, in time with the crowd.
const bars = { murmur: [8.377, 13.277], band: [19.49, 25.028] } as const
const breaks: Partial<Record<Piece['kind'], Clip[]>> = {
  melon: ['melon1', 'melon3', 'melon2'], clay: ['clay1', 'clay2'], wood: ['crate1'], bamboo: ['bamboo'], water: ['water'], flowers: ['petals'],
}
const stuff: Partial<Record<Kind, readonly (keyof typeof clips)[]>> = {
  pots: ['clay', 'clay'], drums: ['metal', 'metal'], pump: ['metal', 'water'], tank: ['water', 'clay'], tower: ['metal', 'water'], signal: ['metal', 'strike'], stop: ['metal', 'wood'], brazier: ['clay', 'metal'],
  pillar: ['stone', 'stone'], arch: ['stone', 'stone'], sluice: ['wood', 'metal'], wheel: ['wood', 'clay'], rack: ['bamboo', 'bamboo'], scarecrow: ['bamboo'], hay: ['flowers', 'bamboo'], lights: ['bamboo', 'metal'],
  stall: ['wood', 'melon'], cart: ['wood', 'melon'], tent: ['bamboo', 'wood'], stage: ['wood', 'bamboo'], gate: ['bamboo', 'flowers'], charpai: ['wood', 'bamboo'], table: ['wood', 'metal'],
  tuk: ['metal', 'strike'], auto: ['metal', 'strike'], ambassador: ['metal', 'metal'], truck: ['metal', 'strike'], coach: ['metal', 'strike'], paan: ['wood', 'metal'], boat: ['wood', 'wood'],
}
// Back-to-back smashes climb this ladder, so a whole shelf plays a run of notes.
const ladder = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]

const scores = [
  { root: 65.41, scale: [1, 1.125, 1.2, 1.5, 1.6], drone: [1, 1.5, 2], pace: [0, 6, 10] },
  { root: 73.42, scale: [1, 1.125, 1.25, 1.5, 1.6667], drone: [1, 1.5, 2], pace: [0, 3, 6, 8, 11, 14] },
  { root: 58.27, scale: [1, 1.125, 1.3333, 1.5, 1.7778], drone: [1, 1.3333, 2], pace: [0, 5, 8, 13] },
  { root: 55, scale: [1, 1.0667, 1.25, 1.5, 1.6], drone: [1, 1.5, 2], pace: [0, 2, 4, 6, 8, 10, 12, 14] },
  { root: 69.3, scale: [1, 1.2, 1.3333, 1.5, 1.8], drone: [1, 1.5, 2.4], pace: [0, 3, 6, 8, 10, 13] },
  { root: 65.41, scale: [1, 1.125, 1.25, 1.5, 1.6667], drone: [1, 1.5, 2, 2.5], pace: [0, 6, 8, 14] },
]

export class Sound {
  private ctx = new AudioContext()
  private mix = this.ctx.createGain()
  private output = this.ctx.createGain()
  private squeeze = this.ctx.createDynamicsCompressor()
  private music = this.ctx.createGain()
  private bank?: AudioBuffer
  private crunch?: AudioBuffer
  private hens?: AudioBuffer
  private lastHen = -1
  private readonly loops: Partial<Record<keyof typeof bars, GainNode>> = {}
  private speech?: AudioBufferSourceNode
  private line = -1
  private rung = 0
  private rungAt = 0
  private fist = 0
  private loading = false
  private variation = 0
  private lastBurst = -1
  private duckedUntil = 0
  private musicOn = true
  private wind = this.ctx.createGain()
  private filter = this.ctx.createBiquadFilter()
  private noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate)
  private beat = -1
  private phase = 0
  private heard = 0
  private combo = 1
  private power = ''
  private train?: Thing
  private beam?: Thing
  private lastAccent = -1
  private lastGild = -1
  private started = false

  constructor() {
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    this.mix.connect(this.squeeze).connect(this.output).connect(this.ctx.destination)
    this.music.connect(this.mix)
    this.filter.frequency.value = 735
    this.wind.gain.value = 0
  }

  enable(on: boolean, safar: boolean) {
    if (on) {
      void this.ctx.resume()
      if (!this.started) {
        this.started = true
        const air = this.ctx.createBufferSource()
        air.buffer = this.noise
        air.loop = true
        air.connect(this.filter).connect(this.wind).connect(this.mix)
        air.start()
      }
    }
    // Leave room for the crack and low-end thump arriving on the same sample.
    this.output.gain.value = safar ? .92 : 1
    // The default squeeze flattens a smash to the level of a footstep. Safar only catches peaks.
    const { threshold, ratio, knee, attack, release } = this.squeeze
    threshold.value = safar ? -10 : -24
    ratio.value = safar ? 5 : 12
    knee.value = safar ? 9 : 30
    attack.value = .003
    release.value = safar ? .11 : .25
    this.mix.gain.setTargetAtTime(on ? 0.75 : 0, this.ctx.currentTime, 0.018)
  }

  prepareSafar(music: boolean) {
    this.musicOn = music
    this.duckedUntil = 0
    this.music.gain.cancelScheduledValues(this.ctx.currentTime)
    this.music.gain.setTargetAtTime(music ? 1 : 0, this.ctx.currentTime, .03)
    if (this.loading || this.bank) return
    this.loading = true
    fetch(new URL('smash.mp3', document.baseURI))
      .then(response => response.arrayBuffer())
      .then(bytes => this.ctx.decodeAudioData(bytes))
      .then(buffer => { this.bank = buffer })
      .catch(() => { /* Keep synthesised impacts when offline or decoding fails. */ })
      .finally(() => { this.loading = false })
    fetch(new URL('crunch.mp3', document.baseURI))
      .then(response => response.arrayBuffer())
      .then(bytes => this.ctx.decodeAudioData(bytes))
      .then(buffer => { this.crunch = buffer })
      .catch(() => { /* The first reel still covers every hit. */ })
    fetch(new URL('murga.mp3', document.baseURI))
      .then(response => response.arrayBuffer())
      .then(bytes => this.ctx.decodeAudioData(bytes))
      .then(buffer => { this.hens = buffer })
      .catch(() => { /* Quiet chickens. */ })
  }

  private play(clip: Clip, volume: number, pan = 0, rate = 1, delay = 0) { return this.take(this.crunch, reel[clip], volume, pan, rate, delay) }
  private hen(clip: Hen, volume: number, pan = 0, rate = 1, delay = 0) { return this.take(this.hens, coop[clip], volume, pan, rate, delay) }

  // Whoever is nearest complains. A hundred of them at once is only noise.
  private squawk(volume: number, pan: number, rate = 1, delay = 0) {
    const n = this.variation++
    this.hen((['squawk1', 'cluck2', 'squawk2', 'cluck1', 'squawk3', 'cluck3'] as const)[n % 6], volume, pan, rate * (.88 + .3 * Math.random()), delay)
  }

  private loop(name: keyof typeof bars, volume: number) {
    const on = this.loops[name]
    if (on) return on.gain.setTargetAtTime(volume, this.ctx.currentTime, .25)
    if (!this.hens || !volume) return
    const source = this.ctx.createBufferSource(), amp = this.ctx.createGain()
    source.buffer = this.hens
    source.loop = true
    ;[source.loopStart, source.loopEnd] = bars[name]
    amp.gain.value = 0
    amp.gain.setTargetAtTime(volume, this.ctx.currentTime, .25)
    source.connect(amp).connect(name === 'band' ? this.music : this.mix)
    source.start(0, source.loopStart)
    this.loops[name] = amp
  }

  // Radio Raasta. Each line is a small file of its own, fetched as the level starts.
  speak(line: number) {
    this.speech?.stop()
    this.speech = undefined
    this.line = line
    fetch(new URL(`raasta/${String(line).padStart(2, '0')}.mp3`, document.baseURI))
      .then(response => response.arrayBuffer())
      .then(bytes => this.ctx.decodeAudioData(bytes))
      .then(buffer => {
        if (this.line !== line) return
        const source = this.ctx.createBufferSource(), amp = this.ctx.createGain(), t = this.ctx.currentTime
        source.buffer = buffer
        amp.gain.value = 1.35
        source.connect(amp).connect(this.mix)
        source.start(t + .28)
        this.speech = source
        if (!this.musicOn) return
        this.duckedUntil = t + buffer.duration
        this.music.gain.cancelScheduledValues(t)
        this.music.gain.setTargetAtTime(.3, t, .08)
        this.music.gain.setTargetAtTime(1, t + buffer.duration, .3)
      })
      .catch(() => { /* The words are on the screen. */ })
  }

  private take(buffer: AudioBuffer | undefined, [start, length]: readonly [number, number], volume: number, pan: number, rate: number, delay: number) {
    if (!buffer) return false
    const source = this.ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate * (.97 + Math.random() * .06)
    const amp = this.ctx.createGain()
    amp.gain.value = volume
    const stereo = this.ctx.createStereoPanner()
    stereo.pan.value = Math.max(-.82, Math.min(.82, pan))
    source.connect(amp).connect(stereo).connect(this.mix)
    source.start(this.ctx.currentTime + delay, start, length)
    return true
  }

  // The bill prints, then the till opens on the total.
  bill(rows: number) {
    this.play('printer', .4, 0, 1.05, .1)
    this.play('till', .55, 0, 1, .42 + rows * .095)
  }

  private softenMusic() {
    const t = this.ctx.currentTime
    if (!this.musicOn || t < this.duckedUntil) return
    this.duckedUntil = t + .13
    const gain = this.music.gain
    gain.cancelScheduledValues(t)
    gain.setTargetAtTime(.19, t, .009)
    gain.setTargetAtTime(1, t + .18, .14)
  }

  private sample(kind: keyof typeof clips, volume: number, pan: number, rate = 1, delay = 0) {
    if (!this.bank) return
    const source = this.ctx.createBufferSource()
    source.buffer = this.bank
    const slot = clips[kind] + (kind === 'clay' ? this.variation++ % 3 : 0)
    source.playbackRate.value = rate * (.958 + Math.random() * .084)
    const amp = this.ctx.createGain()
    amp.gain.value = volume
    const stereo = this.ctx.createStereoPanner()
    stereo.pan.value = Math.max(-.82, Math.min(.82, pan))
    source.connect(amp).connect(stereo).connect(this.mix)
    source.start(this.ctx.currentTime + delay, slot * .64, .605)
  }

  private burst({ kind, fill, index, x, thickness, side, cargo }: Piece, fast: boolean) {
    // A Stomp can flatten a whole row in one tick. Keep one crisp transient
    // instead of summing a dozen copies into the limiter.
    const t = this.ctx.currentTime
    if (t - this.lastBurst < .027) return
    this.lastBurst = t
    if (index === 0 || kind === 'wood') this.softenMusic()
    const pan = fast ? (index % 2 ? -.53 : .53) : cargo ? side * .54 : side ? .48 * (index % 2 ? -1 : 1) : x * .21
    if (cargo?.deckEnd) this.sample('bamboo', .36, pan, .84, .025)
    const pitch = kind === 'gulal' ? 2 ** ((index - 3) / 12) : kind === 'clay' ? .95 + index * .004 : 1.07 - thickness * .1
    this.rung = t - this.rungAt > .55 ? 0 : this.rung + (t - this.rungAt > .06 ? 1 : 0)
    if (!this.rung || t - this.rungAt > .06) {
      this.rungAt = t
      this.play('pop', .2, pan, .8 * 2 ** (ladder[Math.min(ladder.length - 1, this.rung)] / 12))
    }
    const takes = breaks[kind]
    const crisp = takes && this.play(takes[this.variation++ % takes.length], kind === 'melon' ? .5 : .4, pan, pitch * (1 + .018 * Math.min(12, this.rung)))
    this.sample(kind, (kind === 'clay' ? .43 : .53) * (crisp ? .5 : 1), pan, pitch)
    if (kind === 'bamboo') this.sample(kind, .24, -pan, 1.26, .033)
    if (fill && index % 3 === 0) this.sample(fill === 'mango' ? 'melon' : fill, .26, -pan, 1.15, .021)
    if (!this.bank || kind === 'wood' || kind === 'gulal' || kind === 'water') {
      this.hit(270 * pitch, 58 * pitch, .11 + .045 * thickness, .13)
      this.hit(kind === 'wood' ? 1580 : 3050, 440, .18, .095, true)
    }
  }

  private hit(start: number, end: number, volume: number, duration: number, noise = false, delay = 0, output = this.mix) {
    const ctx = this.ctx
    const t = ctx.currentTime + delay
    const envelope = ctx.createGain()
    envelope.gain.setValueAtTime(0, t)
    envelope.gain.linearRampToValueAtTime(volume, t + 0.006)
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    envelope.connect(output)
    const source = noise ? ctx.createBufferSource() : ctx.createOscillator()
    let pitch: AudioParam
    if (source instanceof AudioBufferSourceNode) {
      source.buffer = this.noise
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      pitch = filter.frequency
      source.connect(filter).connect(envelope)
      source.start(t, Math.random() * 0.5)
    } else {
      pitch = source.frequency
      source.connect(envelope)
      source.start(t)
    }
    pitch.setValueAtTime(start, t)
    pitch.exponentialRampToValueAtTime(end, t + duration * 0.74)
    source.stop(t + duration)
  }

  roar(echo = false) {
    const t = this.ctx.currentTime
    const body = this.ctx.createGain()
    body.gain.setValueAtTime(0, t)
    body.gain.linearRampToValueAtTime(0.52, t + 0.105)
    body.gain.linearRampToValueAtTime(0.33, t + 0.44)
    body.gain.exponentialRampToValueAtTime(0.001, t + 1.25)
    body.connect(this.mix)
    if (echo) {
      const valley = this.ctx.createDelay(1)
      const reflection = this.ctx.createGain()
      valley.delayTime.value = 0.78
      reflection.gain.value = 0.32
      body.connect(valley).connect(reflection).connect(this.mix)
    }
    const throat = this.ctx.createBiquadFilter()
    throat.type = 'lowpass'
    throat.frequency.setValueAtTime(240, t)
    throat.frequency.exponentialRampToValueAtTime(820, t + 0.15)
    throat.frequency.exponentialRampToValueAtTime(135, t + 0.94)
    throat.connect(body)
    for (const pitch of [52, 55, 79]) {
      const growl = this.ctx.createOscillator()
      growl.type = 'sawtooth'
      const f = growl.frequency
      f.setValueAtTime(pitch, t)
      f.exponentialRampToValueAtTime(pitch * 2.05, t + 0.13)
      for (let i = 1; i <= 21; i++) {
        f.linearRampToValueAtTime(pitch * (2.05 - i * 0.069 + 0.13 * Math.sin(i * 2.6)), t + 0.13 + i * 0.044)
      }
      growl.connect(throat)
      growl.start(t)
      growl.stop(t + 1.25)
    }
    this.hit(1150, 230, 0.93, 1.04, true, 0.11)
    this.hit(153, 43, 0.6, 0.99, false, 0.29)
  }

  reply() {
    for (const [i, note] of [186, 231, 277].entries()) {
      this.hit(note, note * 2.15, 0.15, 0.26, false, i * 0.046)
      this.hit(note * 2.15, note * 0.82, 0.19, 0.49, false, 0.17 + i * 0.046)
    }
    this.hit(540, 142, 0.19, 0.63, true)
    for (const [i, note] of [494, 659, 740, 988, 1318].entries()) {
      this.hit(note, note, 0.14, 1.8, false, 0.7 + i * 0.135)
    }
  }

  checkpoint() {
    for (const [i, pitch] of [659, 988, 1318].entries()) {
      this.hit(pitch, pitch, 0.14, 0.92, false, i * 0.11)
    }
  }

  // Someone turning a dial: a sweep of static, a whistle that settles, then the station.
  tune() {
    this.hit(900, 3900, .17, .5, true)
    this.hit(3300, 1500, .1, .34, true, .2)
    this.hit(2300, 690, .022, .42, false, .05)
    for (const [i, note] of [587.33, 880].entries()) this.hit(note, note, .045, .5, false, .5 + i * .12)
  }

  // Running through a gate: the note bends the wrong way, then snaps back.
  slip() {
    this.hit(180, 1760, .2, .62)
    this.hit(2640, 220, .15, .8, false, .08)
    this.hit(420, 5200, .34, .7, true)
    for (const [i, note] of [1318, 988, 1480, 1174].entries()) this.hit(note, note * 1.02, .05, .9, false, .3 + i * .07)
  }

  // Something coming down beside the road, and landing.
  fall(landed: boolean) {
    if (landed) {
      this.hit(96, 30, .5, .42)
      this.hit(900, 110, .34, .38, true)
      this.hit(312, 240, .06, .3, false, .03)
    } else this.hit(1500, 420, .055, 1.15)
  }

  // The journey's score. Each place has its own scale, pulse and lead, all plucked from oscillators.
  private score(run: Run, beat: number) {
    // Nothing plays on the last stretch, or once she is standing there.
    if (!this.musicOn || run.finale?.state === 'hush' || (run.level === 29 && run.storyDistance > 1675 && !run.arrived)) return
    const play = (from: number, to: number, volume: number, duration: number, noise = false, delay = 0) =>
      this.hit(from, to, volume, duration, noise, delay, this.music)
    // The endless road has no chapters, so the tune moves on every few laps instead.
    const { root, scale, drone, pace } = scores[run.safar ? run.chapter : Math.floor(run.lap / 3) % scores.length]
    const bar = Math.floor(beat / 16), pulse = beat % 16
    if (!(beat % 8)) for (const [i, ratio] of drone.entries()) {
      play(root * ratio, root * ratio * 1.002, .13 / (i + 1), 2.3, false, i * .21)
    }
    if (pace.includes(pulse)) {
      play(172, 62, .27, .3)
      play(236, 196, .07, .36)
    }
    if (pulse % 4 === 2 || (run.sprinting && pulse % 2)) play(5400, 1900, .04, .1, true)
    if ((run.segment?.feature === 'rail' || run.segment?.feature === 'tunnel') && pulse % 4 === 0) {
      for (const delay of [0, .115]) {
        play(690, 136, .12, .135, true, delay)
        play(472, 446, .036, .1, false, delay)
      }
    }
    // A four-bar phrase that turns back on itself, so the melody has a shape rather than a pattern.
    const phrase = [0, 2, 3, 2, 4, 3, 1, 0, 2, 4, 5, 4, 3, 1, 2, 0]
    if ([0, 3, 6, 10, 12].includes(pulse) && bar % 4 !== 3) {
      const step = phrase[(bar * 5 + pulse) % phrase.length]
      const note = root * 4 * scale[step % scale.length] * (step >= scale.length ? 2 : 1)
      play(note * .985, note, .075, .74)
      play(note * 2, note * 2, .024, .4)
      play(note * 3.01, note * 3, .01, .2)
    }
  }

  bucket() {
    for (const f of [378, 625, 981, 1670]) this.hit(f, f * .93, .18, .52)
    this.hit(1400, 181, .45, .13, true)
    this.hit(690, 655, .12, .4, false, .19)
  }

  rope() {
    for (let i = 0; i < 7; i++) this.hit(232 + i * 34, 196 + i * 27, .12, .105, false, .052 * i)
  }

  // Short diegetic accents answer an action, rather than another looping
  // song competing with the warnings. All use the existing local Foley.
  private accent(run: Run, cue: Event['cue'], item?: Thing) {
    const pan = (item?.x ?? run.x) * .18
    const t = this.ctx.currentTime
    const spaced = t - this.lastAccent > .7
    if (cue === 'step' && spaced) {
      this.lastAccent = t
      switch (run.level) {
        case 0: this.hit(1250, 1830, .047, .13, false, .13); break
        case 3: this.sample('stone', .16, pan, 1.47); break
        case 5: this.hit(3870, 3910, .018, .21, false, .2); break
        case 7: this.sample('gulal', .089, -.65, 1.12); break
        case 9: if (run.storyDistance > 1400) this.hit(3400, 630, .09, .14, true); break
        case 10: this.hit(865, 1360, .059, .24, false, .15); break
        case 12: this.sample('water', .12, pan, .78); break
        case 14: this.sample('gulal', .13, .55, .58); break
        case 17: this.sample('wood', .12, -.56, .73); break
        case 19: if (run.storyDistance < 1640) for (const delay of [0, .12]) this.sample('metal', .094, .76, 1.32, delay); break
        case 21: this.sample('wood', .107, pan, 1.35); break
        case 25: this.hit(172, 93, .16, .42, false, .23); break
        case 26: this.sample('water', .195, -.5, 1.26); break
        case 27: this.sample('flowers', .21, pan, .8); break
      }
    }
    if (cue === 'break' && item?.vehicle) {
      if (run.level === 2) for (const hz of [391, 492]) this.hit(hz, hz * .88, .13, .32, false, .058)
      if (run.level === 6) this.sample('gulal', .48, pan, .74, .11)
    }
    if (cue === 'perfect' && run.level === 8) this.sample('stone', .44, pan, .7, .15)
    if (cue === 'perfect' && run.level === 28) this.sample('stone', .25, -.38, 1.64, .2)
    if (cue === 'bound' && run.level === 11) this.hit(620 - (run.at - 194) * 7, 132, .17, .36)
    if (cue === 'route' && run.level === 4) for (let i = 0; i < 3; i++) this.sample('metal', .24, pan, 1 + i * .12, .14 * i)
    if (cue === 'shortcut' && run.level === 18) this.sample('metal', .34, pan, 1.28)
    if (cue === 'chain' && run.level === 20) {
      this.sample('metal', .27, pan, 1.53)
      for (let j = 0; j < 3; j++) this.hit(1200 + j * 303, 870, .071, .088, false, .076 * j)
    }
    if (cue === 'span' && run.level === 21) for (let j = 0; j < 3; j++) this.sample('wood', .28, pan, .91 + .12 * j, .11 * j)
    if (cue === 'chain' && run.level === 22) this.sample('strike', .25, pan, 1.3)
    if (cue === 'chain' && run.level === 24) this.hit(623, 327, .083, .36, false, .135)
    if (cue === 'shortcut' && run.level === 27) this.sample('wood', .29, pan, .79)
  }

  // Everything the chickens do that makes a noise. Returns false for anything else.
  private coop(run: Run, { cue, at = 0, side = 1, boss, heavy }: Event) {
    const t = this.ctx.currentTime, kind: BossKind | undefined = run.flock?.boss?.kind
    switch (cue) {
      case 'fowl': {
        if (t - this.lastHen < .045) return true
        this.lastHen = t
        this.rung = t - this.rungAt > .55 ? 0 : this.rung + 1
        this.rungAt = t
        this.play('pop', .26, side * .4, .8 * 2 ** (ladder[Math.min(ladder.length - 1, this.rung)] / 12))
        for (let i = 0; i < Math.min(3, at); i++) this.squawk(.62 - .1 * i, side * (.2 + .25 * i), 1, i * .045)
        this.hen('flap', .6, side * .4)
        if (at > 3) this.hen('panic', Math.min(.6, .2 + .03 * at), -side * .3, 1.1)
        if (heavy) { this.softenMusic(); this.play('punch1', .8, side * .3, .86); this.hit(150, 38, .6, .28) }
        return true
      }
      case 'bump': this.hen('cluck3', .8, side * .3, .8); this.hit(310, 150, .25, .12); return true
      case 'splat': if (t - this.lastHen > .03) { this.hen('splat', at ? .9 : .45, 0, heavy ? .7 : 1); if (heavy) this.hit(130, 40, .6, .3) } return true
      case 'crack': this.hen('crack', .5, Math.random() - .5); return true
      case 'zap': this.hen('zap', .6, side * .3); return true
      case 'six': this.softenMusic(); this.hen('bat', 1.1); this.hen('panic', .55, 0, 1.2, .12); this.hit(900, 1800, .1, .3); return true
      case 'crowd': this.hen(at > 20 ? 'panic' : 'crow', .5, this.variation++ % 2 ? .5 : -.5); return true
      case 'flap': this.hen('flap', .8, 0, .9); this.squawk(.5, Math.random() - .5, 1.15); return true
      case 'boss': {
        const puppet = kind === 'puppet'
        if (boss === 'enter') { this.softenMusic(); this.hen(kind === 'hawaldar' ? 'whistle' : kind === 'disco' ? 'bass' : puppet ? 'badroar' : 'giant', 1, -.3); this.hit(900, 160, .2, .7, true) }
        else if (boss === 'land') { this.softenMusic(); this.play('thud', 1.1, -.2, .62); this.hit(120, 26, 1, .6); this.hen('panic', .4, .3) }
        else if (boss === 'wind') { this.hen(kind === 'hawaldar' ? 'whistle' : puppet ? 'badroar' : 'giant', .95, -.3, 1.12); this.hit(220, 660, .22, .9) }
        else if (boss === 'strike') { if (at > 2.8) this.softenMusic(); this.play('punch2', at > 2.8 ? 1.1 : .5, 0, .8); this.hit(140, 34, at > 2.8 ? .9 : .4, .4) }
        else if (boss === 'miss') { this.play('swipe', 1, 0, .6); this.play('thud', .8, -.3, .7); this.hen('cluck2', .9, -.3, .6, .15); for (const [i, note] of [523, 784].entries()) this.hit(note, note, .14, .4, false, i * .09) }
        else { this.softenMusic(); this.hen('giant', .9, -.2, .8); this.hen('panic', .9, .2, 1, .1); this.play('collapse', .9, -.2, 1.2); this.hit(110, 26, 1, .9) }
        return true
      }
      case 'carried': this.softenMusic(); this.play('shrink', .8); this.play('roarMid', .7, 0, 1.5); this.hen('crow', .8, .4, 1, .5); this.hen('panic', .6, -.3, 1, .3); return true
      case 'hush': this.softenMusic(); this.hen('chirp', .9, .1, 1, 1.5); return true
      case 'billed': this.answer(run.chapter / 5); this.hen('cluck1', .8, .3, 1, .5); this.hen('paper', 1, .2, 1, 1.05); return true
    }
    return false
  }

  // Out in the open. What a thing is made of decides what it sounds like, and how
  // big it is decides how low. One crisp hit at a time, however much he is standing in.
  private havoc(run: Run, { cue, at = 1, side = 1, mess, heavy, blow }: Event) {
    const t = this.ctx.currentTime, pan = mess ? Math.max(-.8, Math.min(.8, (mess.x - run.x) * .09)) : side * .4
    switch (cue) {
      case 'charge':
        if (blow !== 'bite') this.play('swipe', .55, pan, 1.05 - .1 * run.size)
        else this.play('punch1', .26, 0, 1.3)
        return true
      case 'wreck': {
        if (!mess || t - this.lastBurst < .03) return true
        this.lastBurst = t
        const low = [1, 1.1, .92, .74][at], loud = [.5, .6, .8, 1.1][at]
        this.play(this.fist++ % 2 ? 'punch1' : 'punch2', loud * (heavy ? .9 : .6), pan, low)
        if (!heavy) { this.sample(stuff[mess.kind]?.[0] ?? 'wood', .34, pan, low * 1.1); return true }
        if (at > 1) this.softenMusic()
        for (const [i, kind] of (stuff[mess.kind] ?? ['wood']).entries()) {
          this.sample(kind, .62 * loud + .16, pan * (i ? -.4 : 1), low * (1 - .1 * i), i * .05)
          this.sample(kind, .34 * loud, -pan * .5, low * .8, .13 + i * .07)
        }
        if (makes[mess.kind].slides) { this.play(at > 2 ? 'car1' : 'car2', .9, pan, low); this.play('glass', .3, -pan, 1, .06) }
        else if (at > 1) this.play('crate1', .5 * loud, pan, low, .03)
        if (at > 2) this.play('collapse', .8, pan, 1.25, .05)
        this.hit(210 * low, 34, .4 * loud + .2, .16 + .12 * at)
        return true
      }
      case 'fell':
        this.softenMusic()
        this.play('collapse', .9, pan, 1.1)
        this.play('thud', 1, pan, .66)
        this.hit(110, 26, 1, .7)
        this.hit(620, 80, .5, .6, true)
        for (let i = 0; i < 5; i++) this.sample(stuff[mess!.kind]?.[i % 2] ?? 'stone', .6 - .08 * i, pan + .3 * Math.sin(i * 3), .8 + .3 * Math.random(), .08 + i * .09)
        return true
      case 'flood': this.sample('water', .9, pan, .8); this.sample('water', .6, -pan, .62, .09); this.hit(1500, 260, .5, .8, true); return true
      // The dust thins. Nobody says anything for a moment.
      case 'reveal': this.softenMusic(); this.hen('murmur', .5, 0, .9, .3); this.hen('cluck2', .7, .5, .9, 1.5); return true
    }
    return false
  }

  // The voice he is following: small, a long way off, and once more off the hills.
  private answer(near: number) {
    if (!this.hens) return
    this.softenMusic()
    for (const [late, loud] of [[.1, 1], [.62, .38]]) {
      const source = this.ctx.createBufferSource(), far = this.ctx.createBiquadFilter(), amp = this.ctx.createGain()
      source.buffer = this.hens
      far.type = 'lowpass'
      far.frequency.value = 900 + 3600 * near
      amp.gain.value = (.34 + .5 * near) * loud
      source.connect(far).connect(amp).connect(this.mix)
      source.start(this.ctx.currentTime + late, ...coop.chirp)
    }
  }

  // One long collapse: a crack, the drop, then rubble settling.
  private rubble(run: Run, whole: boolean) {
    const material = (['stone', 'metal', 'wood', 'metal', 'clay', 'stone'] as const)[run.chapter]
    this.softenMusic()
    this.play('collapse', whole ? 2 : 1, 0, whole ? 1 : 1.3)
    this.play('punch2', 1.2, 0, .7)
    this.play('punch1', .8, -.3, .8, .22)
    this.play('crate1', .7, .4, .7, .4)
    if (whole) this.play('glass', .3, .4, .8, .5)
    this.sample('strike', .95, 0, .7)
    this.hit(118, 26, 1, whole ? 1.5 : .6)
    this.hit(520, 70, .8, whole ? 1.7 : .5, true, .05)
    for (let i = 0; i < (whole ? 15 : 5); i++) {
      const late = i / 15
      this.sample(i % 3 ? 'stone' : material, .8 * (1 - .6 * late), Math.sin(i * 2.4) * .8, .62 + .5 * Math.random(), .06 + i * .085 + .3 * late * late)
    }
    if (!whole) return
    this.hit(64, 28, .75, 1.3, false, .55)
    this.play(run.size > 1.6 ? 'roarBig' : 'roarMid', 1.5, 0, 1.3 - .1 * run.size, .5)
  }

  // A named move gets a signature: a rising run of hits, and his voice at the end of it.
  private flourish(name: Combo, side: number, size: number) {
    this.softenMusic()
    const notes = { 'Jaw Breaker': [294, 440, 587], 'Double Whip': [392, 392, 587], 'Battering Ram': [220, 294, 330, 440], Chakri: [440, 523, 659, 784], Meteor: [880, 587, 220] }[name]
    for (const [i, note] of notes.entries()) this.hit(note, note, .13, .3, false, i * .055)
    if (name === 'Chakri') for (let i = 0; i < 3; i++) this.play('swipe', .55, (i % 2 ? -side : side) * .8, .95 + .12 * i, i * .13)
    if (name === 'Double Whip') for (const i of [0, 1]) this.play('swipe', .7, (i ? side : -side) * .9, .98, i * .12)
    this.play(size > 2 ? 'roarMid' : 'chirp', size > 2 ? .9 : .45, 0, size > 2 ? 1.25 : 1.5 - .2 * size, .08)
    this.hit(150, 40, .6, .3)
  }

  cue(run: Run, event: Event) {
    const { cue, power, item, piece, side = 1, bell = 0, tail, sweep, at = 0, blow: struck, combo, heavy: hard } = event
    if (this.coop(run, event) || this.havoc(run, event)) return
    if (cue === 'pound') {
      // Each blow lands lower and heavier as the thing starts to give.
      const whole = struck && struck !== 'bite' ? 1.25 : 1
      if (whole > 1) this.play('swipe', .5, side * .6, 1.1 - .12 * run.size)
      if (struck === 'down') this.play('thud', .8, 0, .76)
      if (combo) this.play('crate1', .8, side * .3, .72, .04)
      this.play(this.fist++ % 2 ? 'punch1' : 'punch2', (.62 + .2 * at) * whole, side * .4, 1.12 - .3 * at)
      this.play('thud', .4, 0, 1.1 - .35 * at)
      this.sample('stone', .5, side * .4, 1.25 - .5 * at)
      this.sample('strike', .34 + .4 * at, -side * .3, 1.2 - .45 * at)
      this.hit(210 - 90 * at, 42, .62 + .3 * at, .2)
      return
    }
    if (cue === 'ram') {
      this.softenMusic()
      this.play('punch2', 1.3, 0, .82)
      this.play('punch1', 1.1, .3, .74, .03)
      this.play('thud', .9, 0, .7)
      this.play('crate1', .6, -.4, .7, .06)
      this.play('collapse', .8 * at + .3, 0, 1.4, .05)
      this.sample('strike', .8, 0, .7)
      this.hit(170, 27, 1.1, .55)
      return
    }
    if (cue === 'topple' || cue === 'through') return this.rubble(run, cue === 'topple')
    if (cue === 'meteor') {
      this.hit(96, 27, .8, .7)
      this.hit(900, 90, .5, .55, true)
      this.sample('stone', .5, Math.sign(side) * .7, .6)
      return
    }
    if (cue === 'gild') {
      if (this.ctx.currentTime - this.lastGild < .09) return
      this.lastGild = this.ctx.currentTime
      if (!this.play('gild', .26, (item?.x ?? 0) * .1)) for (const [i, note] of [880, 1318, 1760].entries()) this.hit(note, note, .085, .42, false, i * .05)
      return
    }
    if (cue === 'blocked' && run.growth) {
      this.sample('strike', .7, 0, .8)
      this.hit(330, 58, .6, .5)
      this.play('shrink', .55, 0, 1, .05)
      for (const [i, note] of [622, 466, 311].entries()) this.hit(note, note * .9, .12, .26, false, .06 + i * .09)
      return
    }
    if ((cue === 'grow' || cue === 'minute') && run.growth) {
      // Squeak, then growl, then the real thing.
      const { tier } = run.growth
      this.softenMusic()
      this.play('grow', 1.1, 0, 1.42 - .07 * tier)
      this.hit(82, 164, .5, .5)
      for (const [i, note] of [330, 494, 659, 988].entries()) this.hit(note * .5, note, .08, .5, false, i * .045)
      const voiced = tier < 4 ? this.play('chirp', .8, 0, 1.3 - .16 * tier, .1)
        : tier < 6 ? this.play('roarMid', 1.7, 0, 1.3 - .12 * (tier - 4), .1) : this.play('roarBig', 1.9, 0, 1.1 - .12 * (tier - 6), .08)
      if (!voiced && cue === 'minute') this.roar()
      return
    }
    if (cue === 'break' && item?.gold) {
      this.softenMusic()
      const pan = item.x * .16
      if (item.kind === 'low') {
        this.play('crate1', 1.1, pan, .84)
        this.play('bamboo', .6, -pan, .8)
        this.play('crate2', .6, pan)
      } else if (item.kind === 'arch') {
        this.play('punch2', 1.1, 0, .85)
        // It hits the road a third of a second later.
        this.play('collapse', .5, 0, 1.5, .3)
        this.play('punch1', .7, 0, .7, .34)
      } else {
        this.play('car1', 1.15, pan, 1.06)
        this.play('car2', .7, pan)
        this.play('glass', .3, -pan, 1.1, .05)
      }
      this.sample(item.kind === 'low' ? 'wood' : 'metal', .6, pan, .74)
      this.sample('strike', .5, 0, 1)
      this.hit(170, 36, .8, .34)
      return
    }
    if (piece) return this.burst(piece, !!run.udaan?.streak && !piece.cargo)
    if (cue === 'udaan' || cue === 'surfrun') {
      this.softenMusic()
      this.hit(178, 41, .74, .38)
      for (const sign of [-1, 1]) this.sample('flowers', .42, sign * .69, 1.18, sign < 0 ? 0 : .08)
      return
    }
    if (cue === 'launch' && run.udaan?.soaring) {
      this.hit(177, 2630, .39, .59, true)
      this.sample('flowers', .42, run.udaan.lane * .67, 1.28)
      return
    }
    if (cue === 'perfect' && run.udaan?.charged) this.hit(112, 52, .46, .24)
    if (cue === 'jump' && run.udaan?.loaded) this.hit(290, 1770, .28, .37)
    if (cue === 'step' && run.udaan?.streak) {
      this.hit(74 + 86 * run.udaan.streak, 52 + 59 * run.udaan.streak, .16, .16)
    }
    if (cue === 'snap') {
      this.sample('bamboo', .69, side * .55, 1.21)
      this.hit(2150, 186, .26, .14, true)
      return
    }
    if (cue === 'combo') return this.flourish(combo!, side, run.size)
    if (cue === 'toss') {
      // Torn off its wheels, and up.
      this.play(item ? 'car2' : 'crate2', .85, side * .4, 1.16)
      this.play('swipe', .5, side * .5, .8)
      this.sample(item ? 'metal' : 'wood', .55, side * .5, .82)
      this.hit(96, 620, .3, .3)
      return
    }
    if (cue === 'juggle') {
      // Each hit in the air rings a step higher than the last.
      const step = 2 ** (ladder[Math.min(ladder.length - 1, run.fight?.hits ?? 0)] / 24)
      this.play(this.fist++ % 2 ? 'punch1' : 'punch2', .7, side * .4, 1.1 * step)
      this.sample(item ? 'metal' : 'wood', .5, side * .5, .9 * step)
      if (item) this.play('glass', .16, side * .4, 1.3)
      this.hit(240 * step, 120, .3, .11)
      return
    }
    if (cue === 'slam') {
      if (hard) this.softenMusic()
      this.play(item ? 'car1' : 'crate1', hard ? 1.1 : .6, side * .12, hard ? .84 : 1.05)
      if (hard) this.play('thud', .8, 0, .78)
      if (item) this.play('glass', .3, -side * .12, .95, .04)
      this.hit(hard ? 150 : 190, 32, hard ? .9 : .45, hard ? .42 : .2)
      return
    }
    if (sweep) {
      const { heavy, count, side, blow, strong } = sweep
      if (blow && blow !== 'bite') {
        // The move itself, whether or not it finds anything.
        if (blow === 'left' || blow === 'right') {
          this.play('swipe', .62, side * .7, 1.16 - .12 * run.size)
          this.hit(2100, 190, .24, .17, true)
        } else if (blow === 'up') {
          this.play('swipe', .5, 0, .74)
          this.hit(190, 980, .26, .2)
        } else if (blow === 'down') {
          this.play('thud', strong ? 1 : .62, 0, strong ? .72 : .95)
          this.sample('stone', strong ? .7 : .45, 0, strong ? .6 : .86)
          this.hit(strong ? 130 : 170, 30, strong ? .95 : .55, strong ? .6 : .28)
        } else {
          this.hit(70, 210, .42, .34)
          this.hit(900, 2600, .2, .3, true)
        }
      } else {
        // Teeth.
        this.hit(1400, 250, count ? .18 : .075, .13, true)
        this.play('swipe', count ? .34 : .16, side * .4, 1.5 - .16 * run.size)
        if (blow) this.hit(2600, 700, .17, .035, true, .055)
      }
      if (!count) return
      if (blow && blow !== 'bite') this.play(this.fist++ % 2 ? 'punch1' : 'punch2', strong ? .9 : .5, side * .4, strong ? .9 : 1.12, .03)
      this.hit(heavy ? 190 : 270, heavy ? 39 : 83, heavy ? .75 : .32, heavy ? .32 : .14)
      if (count > 1) this.sample('wood', .36, side * .4, 1.24)
      if (heavy) {
        this.softenMusic()
        this.sample('strike', .47, side * .25, .86, .055)
        this.sample('stone', .52, side * .52, .79, .22)
        if (sweep.target?.kind === 'clay') this.sample('metal', .35, side * .45, .76, .13)
        if (run.terrain === 'market') {
          for (const delay of [.04, .14]) this.hit(2560, 370, .36, .082, true, delay)
        }
      }
      return
    }
    if (cue === 'clearBeam') return
    if (tail && run.lines) {
      if (run.level === 29 && run.storyDistance > 1675) return
      const pan = run.x * .17
      if (tail === 'windup') this.hit(435, run.lines.move === 'drag' ? 198 : 1910, .26, .32, true)
      if (tail === 'carry') {
        this.sample(run.lines.surface, .29, pan, .79)
        if (run.lines.surface === 'metal') {
          for (const delay of [.09, .175, .26]) this.sample('metal', .15, pan, 1.6, delay)
        }
        this.hit(910, 218, .16, .45, true)
        this.hit(554, 554, .105, .68)
      }
      if (tail === 'link') this.hit(740, 740, .1, .31)
      if (tail === 'bank') {
        this.hit(831, 831, .13, .32)
        this.hit(1108, 1108, .13, .65, false, .097)
      }
      if (tail === 'drop') this.hit(415, 220, .064, .22)
      return
    }
    if (cue === 'land' && run.lines?.live && run.terrain === 'steps') this.sample('water', .24, run.x * .17, 1.35)
    const water = run.inPool ? 1 : run.flooded ? wet(run.at) : 0
    const heavy = run.size
    if (run.smash || run.cargo) {
      if (run.smash) this.accent(run, cue, item)
      if (cue === 'blessing' && power && run.level === 23) {
        const hz = { lotus: 554, wind: 740, guard: 988 }[power]
        this.hit(hz, hz * 1.5, .13, .74, false, .18)
      }
      const pan = (item?.x ?? run.x) * .16
      if (cue === 'stomp' || cue === 'shatter' || cue === 'smash' || cue === 'cascade' || (item?.vehicle && cue === 'break')) {
        this.softenMusic()
      }
      if (cue === 'stomp' || cue === 'shatter') this.sample(water ? 'water' : 'stone', .68, pan, .84)
      if (cue === 'cascade') this.sample('strike', .63, pan, 1, .1)
      // Pitter-patter to earthquake.
      if (cue === 'step' && run.growth) {
        if (heavy > 1.2) this.play('step', Math.min(.62, .1 * heavy), pan, 1.55 - .2 * heavy)
        if (heavy > 2.4) this.play('thud', .13 * heavy, pan, 1.3 - .13 * heavy)
        if (heavy < 1) {
          this.hit(620 - 320 * heavy, 210, .13 + .1 * heavy, .05)
          this.hit(3900, 1500, .06, .035, true)
          return
        }
      } else if (cue === 'step' && run.titan) this.sample(water ? 'water' : 'stone', .13, pan, 1.3)
      if (cue === 'break' && item && this.bank) {
        if (item.vehicle || item.train) {
          this.play('car1', 1.05, pan, 1.15)
          this.play('car2', .6, pan, 1.1)
          this.play('glass', .26, -pan, 1.2, .05)
          this.sample('metal', .5, pan, .85)
        }
        else if (item.kind === 'pots' || item.kind === 'jars') {
          this.sample('clay', .59, pan)
          this.hit(328, 96, .16, .13)
          return
        } else this.sample(item.kind === 'cane' ? 'bamboo' : 'wood', .56, pan)
      }
      if (cue === 'smash' && this.bank) {
        this.play('crate1', 1.15, pan, .95)
        this.play('crate2', .9, pan)
        this.play('punch2', .5, pan, 1.15)
        this.sample('wood', .8, pan, .86)
        this.hit(154, 36, .8, .33)
        return
      }
    }
    if (cue === 'perfect') {
      this.hit(554, 1108, .12, .22)
      this.hit(1318, 1318, .115, .64, false, .09)
    } else if (cue === 'power') {
      this.hit(98, 38, .48, 1.31)
      this.hit(330, 3200, .34, .85, true)
      for (const [i, pitch] of [247, 370, 494, 740, 988].entries()) {
        this.hit(pitch, pitch, .16, 1.44, false, .074 * i)
        this.hit(pitch * 2.02, pitch * 2, .044, .81, false, .074 * i)
      }
    } else if (cue === 'route') {
      for (const [i, pitch] of [587, 880, 1175, 1760].entries()) this.hit(pitch, pitch, .115, 1, false, .18 + i * .093)
    } else if (cue === 'chain') {
      for (const [i, pitch] of [523, 659, 784, 1046].entries()) {
        this.hit(pitch, pitch * 1.01, .12, .43, false, i * .072)
      }
    } else if (cue === 'swing') {
      this.rope()
    } else if (cue === 'pail') {
      this.bucket()
    } else if (cue === 'jugaad') {
      this.hit(510, 765, .24, .38)
      this.hit(1020, 1020, .15, .54, false, .12)
    } else if (cue === 'milestone' || cue === 'market') {
      this.checkpoint()
    } else if (cue === 'pass' || cue === 'span') {
      const root = cue === 'span' ? 294 : 392
      for (const [i, ratio] of [1, 1.5, 2].entries()) this.hit(root * ratio, root * ratio, .16, .52, false, .075 * i)
    } else if (cue === 'graze') {
      this.hit(180, 48, .5, .4, true)
    } else if (cue === 'wish' || cue === 'miss') {
      const pitch = [294, 330, 370, 440, 494, 587, 659, 740, 880, 988, 1175, 1318][item!.month!]
      if (cue === 'miss') this.hit(220, 147, 0.2, 0.56)
      else {
        for (const ratio of [1, 2.01, 2.47, 4.1]) this.hit(pitch * ratio, pitch * ratio * 0.998, 0.25 / ratio, 1.45)
        if (item!.month === 0 || item!.month === 10) this.roar(true)
      }
    } else if (cue === 'shield') {
      for (const [i, pitch] of [392, 587, 784].entries()) this.hit(pitch, pitch, .14, .84, false, i * .055)
    } else if (cue === 'tumble' || cue === 'timber') {
      this.hit(cue === 'timber' ? 143 : 212, 58, .47, .36)
      this.hit(530, 90, .31, .42, true)
    } else if (cue === 'bound') {
      this.hit(165, 440, .15, .25, true)
    } else if (cue === 'splash') {
      this.hit(3200, 442, .75, .86, true)
      this.hit(560, 2240, .48, .54, true, .08)
    } else if (cue === 'shatter') {
      this.hit(152, 31, 1.65, .82)
      this.hit(863, 109, .82, .46, true)
      this.hit(92, 39, .74, .58, false, .13)
    } else if (cue === 'warning') {
      this.hit(392, 196, 0.38, 0.24)
      this.hit(294, 147, 0.38, 0.32, false, 0.16)
      this.hit(210, 37, 0.91, 0.67, true)
    } else if (cue === 'rumble') {
      this.hit(118, 27, 0.93, 1.2, true)
      this.hit(72, 36, 0.58, 0.91)
    } else if (cue === 'shortcut') {
      for (const [i, note] of [392, 587, 784].entries()) this.hit(note, note, 0.19, 0.53, false, i * 0.082)
    } else if (cue === 'roar') {
      this.roar()
    } else if (cue === 'chime') {
      const pitch = [294, 392, 587, 1175][bell]
      const gain = [0.28, 0.22, 0.18, 0.095][bell]
      for (const r of [1, 2.01, 2.47, 4.1]) this.hit(pitch * r, pitch * r * 0.998, gain / r, bell === 3 ? 0.54 : 1.45)
    } else if (cue === 'surge') {
      this.hit(170, 3400, 0.52, 0.76, true)
      this.hit(2500, 185, 0.71, 0.87, true, 0.73)
      if (run.reverseFalls) this.hit(174, 880, 0.13, 0.9)
    } else if (cue === 'splinters') {
      this.hit(3800, 680, 0.43, 0.32, true)
    } else if (cue === 'dive' || cue === 'launch') {
      this.hit(cue === 'dive' ? 3600 : 230, cue === 'dive' ? 100 : 2400, 0.51, 0.29, true)
    } else if (cue === 'stomp') {
      this.hit(151, 29, 1.7, 0.66)
      this.hit(392, 75, 1.1, 0.31, true)
      this.hit(98, 34, 0.9, 0.53, false, 0.072)
      this.hit(3030, 180, 0.54, 0.29, true, 0.032)
      if (run.powerName === 'Earthquake' || run.powerTime) this.hit(143, 41, .75, 1.28, true, .14)
    } else if (cue === 'break') {
      if (item?.vehicle || item?.train) {
        this.hit(233, 48, .56, .38)
        this.hit(4800, 650, .48, .32, true)
        for (const [i, hz] of [985, 1694, 2736].entries()) this.hit(hz, hz * .73, .094, .41, false, .036 * i)
      } else if (item?.kind === 'pots' || item?.kind === 'jars') {
        for (const [i, t] of [0, 0.043, 0.115].entries()) {
          this.hit(876 + i * 217, 645 + i * 211, 0.2, 0.105, false, t)
          this.hit(3250, 1100, 0.55, 0.09, true, t)
        }
      } else {
        this.hit(412, 66, 0.67, 0.25)
        for (let i = 0; i < 5; i++) this.hit(2200 + i * 830, 340, 0.42, 0.13, true, i * 0.028)
      }
    } else if (cue === 'axle' || cue === 'roll' || cue === 'cascade') {
      const base = cue === 'axle' ? 293.66 : cue === 'roll' ? 440 : 587.33
      for (const r of [1, 2, 2.51]) this.hit(base * r, base * r, 0.16 / r, 0.85)
      if (cue === 'axle') for (let i = 0; i < 10; i++) this.hit(184, 64, 0.28, 0.09, true, i * 0.068)
      if (cue === 'cascade') this.hit(880, 880, 0.13, 1.23, false, 0.14)
    } else if (cue === 'torch' || cue === 'lantern' || cue === 'finish' || cue === 'minute') {
      const notes = cue === 'torch' ? [392 * (1 + run.lights * 0.25)]
        : cue === 'lantern' ? [293.66, 440, 587.33, 880] : [587.33, 880, 1174.66]
      notes.forEach((pitch, i) => {
        this.hit(pitch, pitch, 0.17, 1.04, false, i * 0.105)
        this.hit(pitch * 2.47, pitch * 2.5, 0.035, 0.58, false, i * 0.105)
      })
      this.hit(164, 40, 0.52, 0.5)
    } else if (cue === 'sprint') {
      this.hit(195, 2180, 0.42, 0.67, true)
      this.hit(53, 102, 0.37, 0.43)
    } else if (cue === 'blessing' || cue === 'moon' || cue === 'crown' || cue === 'blocked') {
      if (cue === 'blocked' && !run.newYear) this.hit(132, 83, .55, .86)
      const base = cue === 'moon' ? 392 : cue === 'crown' ? 294 : cue === 'blocked' ? 196 : 440
      const duration = cue === 'blessing' ? 0.89 : 1.7
      for (const [i, ratio] of [1, 1.5, 2, 2.51].entries()) {
        const frequency = base * ratio
        this.hit(frequency, frequency * 0.997, 0.19, duration, false, i * 0.087)
        this.hit(frequency * 2.03, frequency * 2, 0.071, 0.62, false, i * 0.083)
      }
      if (cue === 'blessing') {
        const chime = power === 'wind' ? 1175 : power === 'lotus' ? 880 : 659
        this.hit(chime, chime, 0.1, 1.63, false, 0.31)
        this.hit(chime * 2.69, chime * 2.69, 0.036, 0.81, false, 0.31)
      }
    } else if (cue === 'step' || cue === 'land' || cue === 'glide') {
      const force = (cue === 'step' ? 0.46 : 1.2) * (run.growth ? cue === 'step' ? .34 : .6 : 1)
      this.hit(134 / Math.sqrt(heavy), 39 / Math.sqrt(heavy), 0.78 * force, 0.29 * heavy)
      this.hit(338, 74, force, 0.36, true)
      this.hit(3240, 728, (0.24 + water * 0.52) * force, 0.21 + water * 0.43, true, 0.014)
    } else if (cue === 'bite') {
      const note = [440, 554, 659, 880][(run.fruit - 1) % 4]
      this.hit(2900, 550, 0.29, 0.21, true)
      this.hit(484, 134, 0.29, 0.12)
      this.hit(note, note, 0.14, 0.39, false, 0.036)
    } else if (cue === 'crash') {
      this.hit(105, 24, 1.6, 0.55)
      this.hit(400, 85, 1.45, 0.39, true)
    } else if (cue === 'smash') {
      this.hit(164, 26, 1.4, 0.85)
      this.hit(1220, 99, 1.5, 0.82, true)
      for (let i = 0; i < 12; i++) {
        this.hit(1250 + Math.random() * 4200, 280, 0.35, 0.16, true, i * i * 0.004)
        this.hit(230 + 45 * i, 155, 0.13, 0.092, false, i * i * 0.004)
      }
    } else if (cue === 'grow') {
      for (let i = 0; i < 20; i++) {
        this.hit(96 + Math.sin(i * 0.25) * 31, 51, 0.18, 0.18, false, i * 0.038)
        this.hit(255 + i * 16, 128, 0.43, 0.28, true, i * 0.038)
      }
    } else {
      this.hit(cue === 'jump' ? 260 : 1960, cue === 'jump' ? 1730 : 290, 0.33, 0.49, true)
    }
  }

  update(run: Run) {
    const power = run.powerName
    if (power !== this.power) {
      this.power = power
      if (power === 'Thunder') {
        this.hit(5600, 170, .22, .39, true)
        this.hit(120, 43, .34, .6)
      } else if (power === 'Monsoon') {
        for (const [i, hz] of [740, 988, 1480].entries()) this.hit(hz * .72, hz, .083, .29, false, .078 * i)
      } else if (power === 'Earthquake') this.hit(160, 58, .31, .58)
    }
    if (run.combo > this.combo && (run.safar || run.ranked)) {
      const note = [0, 0, 554, 659, 831, 1108][run.combo]
      this.hit(note, note, .084, .52, false, .115)
      if (run.level === 13) this.hit(note / 2, note, .125, .53, false, .19)
    }
    this.combo = run.combo
    if (run.smash && (run.level === 1 || run.level === 16)) {
      const beam = run.things.find(o => o.kind === 'arch' && o.s - run.at < 31 && o.s - run.at > 21)
      if (beam && this.beam !== beam) {
        this.beam = beam
        this.sample('metal', .36, 0, run.level === 1 ? 1.28 : .87)
        if (run.level === 16) this.hit(460, 235, .1, .44, false, .14)
      }
    }
    if (run.smash && run.chapter === 3) {
      const car = run.things.find(item => item.train && item.s - run.at < 52 && item.s - run.at > 30)
      if (car && car !== this.train) {
        this.train = car
        for (const hz of [277, 349, 415]) this.hit(hz, hz * .94, .105, .78)
        this.hit(1350, 2600, .11, .69, true)
      }
    }
    const flock = run.flock, near = flock ? flock.mode === 'road' ? flock.birds.reduce((n, b) => n + Number(Math.abs(b.d - run.distance) < 24), 0) * .5 : flock.mode === 'hush' ? 0 : flock.birds.length : 0
    this.loop('murmur', Math.min(.85, .09 * Math.sqrt(near)))
    this.loop('band', flock?.mode === 'mob' && flock.mob.manner === 'beat' ? .95 : 0)
    const wetness = Math.max(run.flooded ? wet(run.at) : 0, run.tide, power === 'Monsoon' ? .71 : 0)
    const wind = Math.min(1, run.time * 2.2) * (0.054 + run.speed * 0.006 + 0.12 * run.rush + wetness * 0.29)
    const hush = run.level === 29 && run.storyDistance > 1675 || run.level === 5 && run.launched ||
      run.udaan?.soaring || run.udaan?.loaded
    this.wind.gain.setTargetAtTime(wind * run.timeScale * (hush ? .14 : 1) * (run.growth ? .42 + .4 * (run.gear - 1) : 1), this.ctx.currentTime, 0.13)
    this.filter.frequency.setTargetAtTime(512 + run.speed * 17 + (run.sprinting ? 820 : 0) + wetness * 1100 + (run.udaan?.streak ?? 0) * 950,
      this.ctx.currentTime, 0.18)
    // The song keeps up with him.
    this.phase = run.time < this.heard ? 0 : this.phase + (run.time - this.heard) * 4.5 * (1 + .43 * (run.gear - 1))
    this.heard = run.time
    const beat = Math.floor(run.growth ? this.phase : run.time * 4.5)
    if (this.beat === beat || run.launched || run.roarAge < 1.24) return
    this.beat = beat
    if (run.safar || run.growth) {
      if (run.chasing && run.lead < 6 && !(beat % 2)) this.hit(160, 45, .5, .34, true)
      return this.score(run, beat)
    }
    if (run.chasing && run.lead < 6 && !(beat % 2)) this.hit(160, 45, 0.58, 0.34, true)
    const root = [55, 73.42, 65.41, 49][Math.floor(beat / 16) % 4]
    if (!(beat % 4)) {
      this.hit(root, root, 0.23, 1.37)
      this.hit(root * 1.5, root * 1.5, 0.09, 1.24)
    }
    if ([0, 3, 6].includes(beat % 8)) {
      this.hit(164, 68, 0.26, 0.37)
      this.hit(225, 200, 0.082, 0.43)
    }
    if (beat % 2 || run.sprinting) this.hit(7320, 2100, 0.046, 0.16, true)
    if (run.lantern) {
      this.hit(beat % 2 ? 230 : 158, 56, 0.36, 0.29)
      this.hit(root * 6, root * 6, 0.086, 0.7)
    }
    if ([0, 5, 9, 14].includes(beat % 16)) {
      const note = [392, 440, 523.25, 587.33, 659.25][Math.floor(beat / 4) % 5]
      this.hit(note * 0.94, note, 0.064, 0.52)
      this.hit(note * 2, note * 2.01, 0.025, 0.27)
    }
  }

  stop() {
    for (const amp of [this.wind, ...Object.values(this.loops)]) amp.gain.setTargetAtTime(0, this.ctx.currentTime, .1)
    this.line = -1
    this.speech?.stop()
    this.speech = undefined
  }
}
