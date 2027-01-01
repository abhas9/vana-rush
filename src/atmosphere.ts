import * as T from 'three'
import { loadValleyLights } from './assets'
import { milestoneBell } from './kuan'
import { action, length, titanTime, type Event, type Run } from './run'
import { layers, looks } from './biome'
import { chapters as journey, type Biome } from './safar'

const { smoothstep, lerp } = T.MathUtils

// One lighting pass for the skyline, its reflection and the horizon fade.
// Light, fracture strength and the part of the painted skyline down the road.
const routes = [
  // Dilli: open, cool shade, ochre depot, height, last light.
  [0xfff1dc, .24, 0], [0xb4cee2, .09, -.13], [0xffcd91, .14, .21], [0xffe6ee, .35, -.18], [0xffb380, .54, .08],
  [0xffefb0, .21, .24], [0xffdaac, .14, -.08], [0xffbf84, .15, -.23], [0x9ba6bb, .34, -.27], [0x9dc0c1, .26, 0],
  [0xeee8d9, .09, -.16], [0x88cdd0, .17, .22], [0xcab69f, .21, -.25], [0x8fcaff, .11, .04], [0x789bbd, .59, .14],
  [0xffd5a0, .11, -.1], [0x736989, .03, .15], [0xffaf6a, .21, .24], [0xf0bba7, .25, -.17], [0xd58692, .53, 0],
  [0xeca879, .02, -.09], [0x81d8fb, .08, .24], [0xf58c69, .06, -.25], [0xbb92ef, .16, .02], [0xfcc3a0, .19, -.18],
  [0xe5edff, .17, -.2], [0xa2d8db, .13, .23], [0xffd1a3, .12, -.12], [0xead3aa, .05, .11], [0xfff5d7, .27, 0],
] as const

const chapters: Partial<Record<typeof layers[number], number>>[] = [
  { flowers: .82 },
  { flowers: 1, powder: 1 },
  { rain: 1 },
  { fire: 1 },
  { night: 1, festival: 1 },
  { night: 1, fireflies: 1 },
  { dawn: 1 },
  { flowers: .15 },
  { rain: .22, flowers: 1, powder: .64 },
  { rain: .62, dawn: .44 },
  { fire: .9, flowers: .35 },
  { fire: .28, night: .68, fireflies: .15 },
  { night: 1, moon: 1 },
  { dawn: 1, flowers: .3 },
]

function chapter(lap: number) {
  // After the first two days, seven sky phases drift against the four terrain profiles.
  if (lap < chapters.length) return chapters[lap]
  return chapters[lap % 7 === 4 && lap % 4 === 0 ? 12 : lap % 7]
}

export class Atmosphere {
  readonly weather = new T.Vector4(0, 0, 0, 0)
  readonly scenery = new T.Vector4(0, 0, 0, 0)
  readonly uniforms = {
    weather: { value: this.weather }, scenery: { value: this.scenery },
    lightsMap: { value: null as T.Texture | null }, aspect: { value: 1 }, ignition: { value: 1 },
    skyA: { value: null as T.Texture | null }, painted: { value: 0 }, skyline: { value: 0 },
    // Broken time: `slip` swaps the horizon for another age, `ripple` is a colour wave (front, strength, hue).
    bygone: { value: null as T.Texture | null }, slip: { value: 0 }, rift: { value: 0 }, time: { value: 0 },
    ripple: { value: new T.Vector3() }, localLight: { value: new T.Vector3(1, 1, 1) },
  }
  here: Biome = 'shivalik'
  sky: (place: Biome, level: number) => T.Texture | null = () => null
  private slipped = -10
  private rippled = -10
  private hue = 0
  private titanStep = -1
  private gustStart = -100
  private gustLength = 0
  private stompTime = -10
  active = false
  motion = false
  quiet = false
  focus = 0
  market = 0
  rain = 0
  fire = 0
  night = 0
  dawn = 0
  flowers = 0
  powder = 0
  festival = 0
  fireflies = 0
  moon = 0
  wind = 0
  gust = 0
  gustFront = 0
  wave = 0
  splash = 0
  seed = 0
  private readonly tint = new T.Color()
  private readonly local = new T.Color()

  reset() {
    this.titanStep = -1
    this.gustStart = -100
    this.stompTime = -10
    this.slipped = this.rippled = -10
  }

  cue(run: Run, { cue }: Event) {
    if (!run.endless) return
    if ((run.safar && ['slip', 'chapter', 'tape', 'pass', 'stomp', 'shatter', 'minute', 'route'].includes(cue))
      || cue === 'power') {
      if (cue === 'slip') this.slipped = run.time
      this.rippled = run.time
      this.hue = (this.hue + .37) % 1
    }
    if (cue === 'minute' && (run.safar || (this.titanStep < 0 && (!run.growth || run.time < titanTime)))) this.titanStep = Infinity
    if (this.titanStep === Infinity && (cue === 'step' || cue === 'land' || cue === 'stomp')) {
      this.titanStep = run.time
    }
    if ((cue === 'shatter' && run.terrain === 'steps') || (cue === 'stomp' && run.inPool && run.safar)) this.stompTime = run.time
    if (cue === 'pass' || cue === 'milestone' || cue === 'market' || cue === 'lantern' ||
      cue === 'chain' || (cue === 'smash' && run.chain === 5)) {
      this.gustStart = run.distance
      this.gustLength = cue === 'pass' ? 22 : 45
    }
  }

  light(sun: T.DirectionalLight, rim: T.DirectionalLight, ambient: T.HemisphereLight, fog: T.FogExp2) {
    const { rain, fire, night, dawn, fireflies, flowers, tint } = this
    const colour = (c: T.Color, wet: number, ember: number, dark: number, morning: number, cool: number) =>
      c.lerp(tint.setHex(wet), rain).lerp(tint.setHex(ember), fire).lerp(tint.setHex(dark), night)
        .lerp(tint.setHex(morning), dawn).lerp(tint.setHex(cool), fireflies)
    sun.intensity *= 1 - .44 * rain - .56 * night - .15 * dawn
    sun.position.y -= 18 * fire + 13 * dawn
    colour(sun.color, 0xa2eaff, 0xffb555, 0xabaaff, 0xffd198, 0x75f2ff)
    rim.intensity += .9 * rain + .56 * fire + 1.35 * night + .53 * dawn
    colour(rim.color.setHex(0xffe1a5), 0xb1f4ff, 0xff9a4a, 0xffac80, 0xffdbac, 0x9af6ff)
    ambient.intensity = 1.53 - .43 * rain - .68 * night - .28 * fire
    colour(ambient.color, 0x8cd4e4, 0xb3a3ef, 0xa1b5ff, 0xffdeeb, 0x9cfff1)
    colour(ambient.groundColor.setHex(0xffd19a), 0x86a69d, 0xc76468, 0xba8299, 0xe99aa7, 0x617fbd)
    fog.density = .0084 + .005 * rain + .0025 * dawn + .002 * fire
    colour(fog.color, 0x609b9e, 0xaf5477, 0x343066, 0xffbc94, 0x185866)
    if (this.uniforms.painted.value) {
      const look = looks[this.here]
      fog.color.setHex(look.air)
      fog.color.multiply(this.local).lerp(ambient.color, .075 + .16 * rain)
      sun.color.multiply(this.local)
      ambient.color.lerp(this.local, .11)
      fog.density *= look.haze * (1.06 + .12 * rain)
      sun.intensity *= look.sun * (1 - .17 * fire - .13 * dawn)
    }
    if (flowers) sun.color.lerp(tint.setHex(0xffdf98), .36 * flowers)
  }

  update(run: Run, aspect: number, reduced: boolean, warm: boolean) {
    this.active = run.endless
    this.motion = this.active && !reduced && !run.hit && !run.finished
    this.quiet = !this.motion || run.nearCollapse || !!run.swing
    let clearance = (run.kuan?.well.s ?? -1) - run.at
    if (clearance < -3) clearance = Infinity
    for (const item of run.things) {
      const ahead = item.s - run.at
      if (ahead > 35) break
      if (ahead < -2 || item.used) continue
      const move = action(item)
      if (move && move !== 'smash') clearance = Math.min(clearance, ahead)
    }
    this.focus = this.quiet ? 1 : 1 - smoothstep(clearance, 12, 35)
    this.market = !this.quiet && run.terrain === 'market' && run.kuan?.passed === 'bridge'
      ? smoothstep(run.at, 298, 310) * (1 - smoothstep(run.at, 334, 349)) : 0
    this.uniforms.aspect.value = aspect
    if (this.active && !run.safar && !warm && run.distance >= length && !this.uniforms.lightsMap.value) {
      // Not a dependency of the loader or any other game mode.
      this.uniforms.lightsMap.value = loadValleyLights()
    }
    const d = run.distance
    this.local.setScalar(1)
    this.uniforms.skyline.value = 0
    let rift = 0, lamps = 0
    if (run.safar) {
      this.here = journey[run.chapter].id
      const weather = looks[this.here].layers
      for (const key of layers) this[key] = weather[key] ?? 0
      rift = looks[this.here].rift
      lamps = looks[this.here].lamps
      if (run.smash) {
        const [tone, fracture, offset] = routes[run.level]
        this.uniforms.skyline.value = offset * (1 - .65 * smoothstep(aspect, .65, 1.95))
        const travel = run.storyDistance
        const exit = smoothstep(travel, 1480, 1750)
        this.local.setHex(tone).lerp(this.tint.setHex(0xffffff), .62)
        rift = fracture * smoothstep(travel, 45, 185)
        this.powder = this.festival = this.fireflies = 0
        if (run.chapter === 0) {
          this.dawn = [.35, .04, .15, .72, .51][run.level]
          this.flowers = run.level === 0 ? .24 : 0
        } else if (run.chapter === 1) {
          this.flowers = run.level === 5 ? 1 : .14
          this.rain = run.level === 8 ? .57 * smoothstep(travel, 360, 1440) : run.level === 9 ? .82 * exit : 0
        } else if (run.chapter === 2) {
          this.rain = [.17 + .37 * exit, .43, .26, .25, .5 + .5 * smoothstep(travel, 90, 950) - .87 * exit][run.level - 10]
        } else if (run.chapter === 3) {
          this.fire = [.52, .16, .83, .71, 1][run.level - 15]
          this.night = run.level === 16 ? .57 : run.level === 19 ? .46 * exit : 0
        } else if (run.chapter === 4) {
          this.fireflies = run.level === 21 ? .24 : 0
          this.festival = run.level === 23 && run.powerTime ? 1 : run.level === 24 && travel < 1640 ? .48 : 0
          lamps = [.24 + .86 * smoothstep(run.litTo - travel, -14, 56), .32, .61, run.powerTime ? 1.4 : .16, 1 - exit][run.level - 20]
          if (run.level === 23 && run.powerTime) rift = .46
        } else {
          this.flowers = run.level === 28 ? .68 : .12
          this.dawn = [.21, .35, .6, .41, .92][run.level - 25]
          if (run.level === 29) rift *= 1 - exit
        }
        if (run.era === 'past') {
          this.fire = 1
          this.dawn = rift = lamps = 0
          this.local.setHex(0xffa06a)
        }
      }
    } else {
      this.here = 'shivalik'
      const lap = Math.max(1, Math.floor((d + 36) / length))
      const blend = lap === 1 ? smoothstep(d, milestoneBell, milestoneBell + 72)
        : smoothstep(d - lap * length, -36, 50)
      const a = chapter(lap - 1), b = chapter(lap)
      for (const key of layers) this[key] = this.active ? lerp(a[key] ?? 0, b[key] ?? 0, blend) : 0
    }
    this.uniforms.painted.value = run.safar ? 1 : 0
    const since = run.time - this.slipped, wave = run.time - this.rippled
    this.uniforms.rift.value = rift
    this.uniforms.localLight.value.set(this.local.r, this.local.g, this.local.b)
    this.uniforms.time.value = this.motion ? run.time : 0
    this.uniforms.slip.value = run.era === 'past' ? 1 : this.motion && since >= 0 && since < 1.9 ? smoothstep(since, 0, .1) * (1 - smoothstep(since, .75, 1.9)) : 0
    this.uniforms.ripple.value.set(wave * 62 - 3, this.motion && wave >= 0 && wave < 1.4 ? 1 - wave / 1.4 : 0, this.hue)
    this.uniforms.skyA.value = this.sky(this.here, run.level)
    this.weather.set(this.rain, this.fire, this.night, this.dawn)
    this.seed = ((run.routeSeed + Math.floor(d / (7 * length)) * 397) % 997) / 997
    this.gust = this.quiet || !this.gustLength ? 0 : Math.sin(Math.PI * smoothstep(d - this.gustStart, 0, this.gustLength))
    this.gustFront = (d - this.gustStart) * 1.5
    this.wind = this.quiet ? 0 : .24 * this.rain + .48 * this.gust + (run.lantern ? .24 : 0)
    this.splash = this.motion ? Math.max(0, run.time - this.stompTime) : 10
    // Use the first planted foot, not a guessed metre mark. Resumes have no pending wave.
    // His first giant footfall lights the valley. If he is still small after a minute, it lights itself.
    const age = this.titanStep >= 0 ? run.time - this.titanStep : run.safar ? 10 : run.time - titanTime
    this.wave = !this.quiet && age >= 0 && age < 3 ? age / 3 : -1
    const lit = !run.safar && this.motion && d < length * 5 ? smoothstep(age, .05, 2.7) : 1
    this.uniforms.ignition.value = lit
    if (!run.safar) lamps = this.festival * smoothstep(lit, 0, .31) + this.moon * .7 + this.fireflies * .16
    this.scenery.set(run.safar ? 0 : this.flowers, lamps,
      run.safar ? 0 : this.fireflies, this.moon)
  }
}

// Sky, fogged silhouettes and the phone's river reflection must sample the same artwork.
export const valleyShader = `
  uniform vec4 weather, scenery;
  uniform float aspect, ignition;
  uniform sampler2D lightsMap, skyA;
  uniform sampler2D bygone;
  uniform float painted, slip, rift, time, skyline;
  uniform vec3 ripple, localLight;
  vec3 prism(float t) { return .5+.5*cos(6.2832*(t+vec3(0.,.33,.67))); }
  vec3 panorama(vec2 uv) {
    // Where the land falls away below the painting, let it carry on as its own reflection.
    uv.y = abs(uv.y);
    // Past the edge of the painting, fold back rather than smear its last column.
    vec3 c = texture2D(skyA,vec2(1.-abs(1.-abs(uv.x+skyline)),uv.y)).rgb;
    if (slip > 0.) c = mix(c,texture2D(bygone,vec2(uv.x*1.5-.25,uv.y)).rgb*1.15,slip);
    return c * localLight;
  }
  vec3 paintValley(vec3 c, vec2 uv, vec2 screen) {
    // The journey's skies are painted at their own hour. Only Endless relights its horizon.
    if (painted > .5) return c;
    float l = dot(c, vec3(.28,.6,.12));
    float mist = 1.-smoothstep(.0,.19,abs(uv.y-.57));
    c *= 1. + scenery.x * vec3(.10,.02,-.10);
    c = mix(c, vec3(.013,.042,.062) + c*vec3(.09,.31,.42)
      + l*vec3(.14,.25,.21) + mist*vec3(.03,.065,.065), weather.x);
    if (weather.y > 0.) {
      float high = smoothstep(.63,.93,uv.y);
      vec3 copper = mix(vec3(1.45,.33,.056),vec3(.22,.09,.55),high);
      vec3 sunset = vec3(.029,.008,.046) + c*vec3(.36,.16,.24) + copper*l
        + vec3(.71,.45,.128)*l*l*l;
      vec2 delta = (screen-vec2(.58,.794))*vec2(aspect,1.);
      float r = length(delta);
      float clearSky = texture2D(lightsMap,uv).g;
      sunset += vec3(.64,.152,.014)*exp(-r*6.)*(.26+.74*clearSky);
      float sun = 1.-smoothstep(.048,.051,r);
      sunset += clearSky * vec3(1.,.68,.28) * (sun + .39*exp(-r*17.));
      c = mix(c,sunset,weather.y);
    }
    c = mix(c, c*vec3(1.,.55,.55) + vec3(.097,.041,.09)
      + l*vec3(.44,.15,.12) + mist*vec3(.27,.128,.082), weather.w);
    if (weather.z > 0.) {
      vec2 city = texture2D(lightsMap,uv).rg;
      vec3 night = vec3(.006,.011,.042) + l*vec3(.075,.12,.33) + c*vec3(.07,.032,.1);
      night += smoothstep(.47,.86,uv.y) * vec3(.038,.008,.064)
        + smoothstep(.61,.94,uv.x) * l * vec3(.28,.05,.068);
      night = mix(night,vec3(.003,.023,.038)+l*vec3(.036,.28,.31),scenery.z);
      night += city.g * city.r * vec3(1.3,1.45,1.64);
      if (scenery.w > 0.) {
        vec2 center = mix(vec2(.636,.814),vec2(.503,.872),smoothstep(.58,1.,aspect));
        vec2 disc = (screen-center)*vec2(aspect,1.)/min(.108,.132*aspect);
        float radius = length(disc);
        float halo = .28*exp(-radius*radius*.6)+.14*exp(-abs(radius-1.)*9.);
        night += vec3(.46,.69,1.)*halo*scenery.w*(.18+.82*city.g);
        // The bottom left 384px square in the atlas's spare blue channel holds the Moon.
        vec2 lunarUV = (.5+.495*disc)*vec2(384./2016.,384./864.);
        float maria = texture2D(lightsMap,lunarUV).b;
        vec3 pearl = mix(vec3(1.14,.89,.65),vec3(.81,.92,1.03),smoothstep(-1.,.66,disc.y));
        float limb = .86+.17*sqrt(max(0.,1.-radius*radius))+.06*disc.x;
        vec3 surface = pearl * (.12+1.23*maria*maria)*limb;
        night = mix(night,surface,city.g*scenery.w*(1.-smoothstep(.983,1.007,radius)));
      }
      c = mix(c,night,weather.z);
      float lights = city.r * (1.-city.g);
      float wave = smoothstep(.0,.15,ignition*1.23-abs(uv.x-.48)*1.46-.28*uv.y);
      c += scenery.y * wave * (vec3(.64,.165,.021)*lights + vec3(.68,.38,.08)*lights*lights);
    }
    return c;
  }`
