import * as T from 'three'
import { bend, bridge, ford, length, pool, type Run } from './run'
import type { Atmosphere } from './atmosphere'
import { looks } from './biome'
import { openSpan, poolHeight, random, shoulder } from './ground'

const { smoothstep } = T.MathUtils
const tau = Math.PI * 2

function flowerBanks(group: T.Group, air: Atmosphere) {
  const rand = random(440)
  const bloom = new T.BufferGeometry()
  const vertices = [], colors = []
  const color = new T.Color()
  for (let i = 0; i < 46; i++) {
    const a = rand() * tau, d = rand() * .91
    const x = Math.cos(a) * d, y = (1 - d) * .48 + rand() * .31, z = Math.sin(a) * d
    color.setHex([0xff6014, 0xe22b10, 0xff9b06, 0xff4210][i % 4])
    for (let j = 0; j < 3; j++) {
      const b = a + j * 2.1, u = .12 * Math.sin(b), v = .12 * Math.cos(b)
      vertices.push(x, y, z, x + u, y + .21, z + v, x + u - v, y + .12, z + v + u,
        x + u, y + .21, z + v, x + 1.25 * u - .61 * v, y + .23, z + 1.25 * v + .61 * u, x + u - v, y + .12, z + v + u)
      colors.push(color.r * .5, color.g * .32, 0, 1, color.g + .21, .026, color.r, color.g, color.b,
        1, color.g + .21, .026, 1, color.g + .17, .02, color.r, color.g, color.b)
    }
  }
  bloom.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  bloom.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const bank = new T.InstancedMesh(bloom, new T.MeshBasicMaterial({
    vertexColors: true, side: T.DoubleSide, fog: false,
  }), 48)
  bank.frustumCulled = false
  group.add(bank)
  const dummy = new T.Object3D()
  return (run: Run, t: number) => {
    bank.visible = air.flowers > .02 && !run.field
    const look = looks[air.here]
    ;(bank.material as T.MeshBasicMaterial).color.setHex(look.tint)
    if (!bank.visible) return
    let n = 0
    for (let i = 0; i < length / 4; i++) {
      const s = i * 4, ahead = (s - run.at + length + 8) % length - 8
      if (ahead > 58 || Math.abs(s - ford) < 12 || (openSpan(run) && s >= bridge.entry && s <= bridge.exit)) continue
      const fade = 1 - smoothstep(ahead, 38, 58)
      for (const side of [-1, 1]) {
        const off = side * (6.52 + Math.cos(i * 31 + side) * .56)
        const wave = air.gust * Math.exp(-.014 * (ahead - air.gustFront) ** 2)
        const wind = .32 * air.wind + wave + (air.motion ? .06 * Math.sin(t * 3 + i) : 0)
        dummy.position.set(bend(s) + off, run.ground(s, off) + .15, -run.at - ahead)
        dummy.rotation.set(.1, i * 3.4, -side * wind)
        dummy.scale.setScalar(air.flowers * fade * (1.26 + Math.sin(i * 1.53 + side) * .55))
        dummy.updateMatrix()
        bank.setMatrixAt(n++, dummy.matrix)
      }
    }
    bank.count = n
    bank.instanceMatrix.needsUpdate = true
  }
}

function valleyMist(group: T.Group, air: Atmosphere, powder: T.Texture) {
  const clouds = new T.InstancedMesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({
    alphaMap: powder, transparent: true, depthWrite: false, fog: false,
  }), 16)
  clouds.frustumCulled = false
  group.add(clouds)
  const dummy = new T.Object3D(), tint = new T.Color()
  clouds.setColorAt(0, tint)
  const pigments = [
    [0xff0061, 0xffa400, 0xff168d, 0xff5200, 0xb71eff, 0xffdd07],
    [0x00d8df, 0xff0089, 0x009dff, 0xff4300, 0x5b3bff, 0xffbf00],
    [0xff8c00, 0xa329ff, 0xffcd08, 0xff0080, 0xff2600, 0x574aff],
  ]
  return (run: Run, t: number, low: boolean) => {
    const pass = run.at < 128 ? 0 : run.at < 222 ? 1 : 2
    const bank = 102 + 91 * pass
    const rise = smoothstep(run.at - bank, -65, -24)
    const gulal = air.powder * rise * (1 - smoothstep(run.at - bank, 4, 24)) * (1 - .55 * air.focus)
    const mist = air.dawn + air.rain + (run.smash ? .47 * air.fire : 0)
    const colour = gulal > .02
    clouds.visible = (colour || mist > .02) && !run.field
    if (!clouds.visible) return
    clouds.material.opacity = colour ? .97 * gulal : Math.min(.5, .38 * mist)
    const count = low ? 12 : 16
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1
      const s = colour ? bank + i * 1.45 - 8 : (i * 23.6 - run.distance % 70 + 70) % 70 + run.at + 5
      const drift = Math.sin(t * .83 + i)
      const tier = i % 6
      const x = side * (colour ? 7.9 + .64 * tier + .75 * drift : 22 + i * 6.7 % 24)
      const y = colour ? 2.1 + tier * 1.05 + rise * 2.7 + drift : 5 - 10 * air.dawn + 2.3 * drift
      const size = colour ? (10.4 + .53 * tier + drift) * (.51 + .49 * rise)
        : 28 * Math.sin(Math.PI * (s - run.at - 5) / 70)
      dummy.position.set(bend(s) + x, run.ground(s % length, 0) + y, -s)
      dummy.rotation.z = colour ? i * 1.8 + t * .24 : .15 * drift
      dummy.scale.set(size, size * (colour ? 1.18 : .49), 1)
      dummy.updateMatrix()
      clouds.setMatrixAt(i, dummy.matrix)
      clouds.setColorAt(i, tint.setHex(colour ? pigments[pass][tier] : air.dawn > .5 || (run.smash && air.fire > .1) ? 0xffceaf : 0xb5e4ee))
    }
    clouds.count = count
    clouds.instanceMatrix.needsUpdate = true
    clouds.instanceColor!.needsUpdate = true
  }
}

function risingPool(group: T.Group, air: Atmosphere, noise: T.Texture) {
  const bed = new T.PlaneGeometry(12.6, 23, 24, 36).rotateX(-Math.PI / 2)
  const p = bed.attributes.position
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + bend(pool - p.getZ(i)))
  const tide = { value: 0 }, splash = { value: 10 }
  const surface = new T.Mesh(bed, new T.ShaderMaterial({
    uniforms: { clock: air.uniforms.time, tide, splash, noise: { value: noise } },
    transparent: true, depthWrite: false,
    vertexShader: `uniform float clock, tide, splash;
      varying vec2 flow; varying float crest;
      void main(){
        vec3 q=position;
        flow=(uv-.5)*vec2(12.6,23.);
        float chop=sin(flow.y*1.7-clock*5.+flow.x)+.5*sin(flow.x*4.+clock*2.7);
        float edge=abs(flow.x)-5.+.25*chop;
        float wake=length(flow)-splash*13.;
        crest=exp(-edge*edge*2.)*tide+exp(-wake*wake*3.)*max(0.,1.-splash);
        q.y+=.03*chop+crest*(1.21+.21*chop);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
      }`,
    fragmentShader: `uniform sampler2D noise; uniform float clock, tide; varying vec2 flow; varying float crest;
      void main(){
        vec2 a=texture2D(noise,flow*.085+vec2(.02,-.45)*clock).rg-.5;
        float b=texture2D(noise,flow.yx*.16+a*.32+vec2(clock*.19,.0)).g;
        float glint=smoothstep(.64,.82,b+a.r*.6);
        float shore=1.-smoothstep(8.4,11.42,abs(flow.y)+a.y*1.12);
        float spray=smoothstep(.46,1.08,crest+b*.55);
        vec3 colour=mix(vec3(.012,.146,.19),vec3(.055,.49,.51),b+.18*tide)+.18*glint;
        colour=mix(colour,vec3(.8,1.,1.),spray);
        float alpha=(.36+.28*tide+spray*.55+.24*glint)*shore*(1.-smoothstep(5.46,6.28,abs(flow.x)));
        gl_FragColor=vec4(colour,min(alpha,.95));
        #include <colorspace_fragment>
      }`,
  }))
  group.add(surface)
  return (run: Run) => {
    surface.visible = run.safar && !run.field && run.terrain === 'steps' && run.at > pool - 76 && run.at < pool + 24
    if (!surface.visible) return
    tide.value = run.tide
    splash.value = air.splash
    surface.position.set(0, poolHeight(run), -pool)
  }
}

function rainShower(group: T.Group, air: Atmosphere) {
  const rand = random(56)
  const plane = new T.PlaneGeometry()
  const geo = new T.InstancedBufferGeometry()
  geo.setIndex(plane.index)
  geo.setAttribute('position', plane.attributes.position)
  const seeds = Float32Array.from({ length: 1100 * 4 }, rand)
  geo.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4))
  const time = { value: 0 }, rain = { value: 0 }
  // Project streaks at several depths rather than drawing one-pixel GL lines.
  const drops = new T.Mesh(geo, new T.ShaderMaterial({
    uniforms: { time, rain, aspect: air.uniforms.aspect },
    transparent: true, depthWrite: false,
    vertexShader: `uniform float time, aspect;
      attribute vec4 seed;
      varying float fade;
      varying vec2 uvDrop;
      void main() {
        float nearDrop = seed.z*seed.z;
        float speed = (.54+nearDrop*1.5)*(.8+.4*seed.w);
        float path = seed.y-time*speed;
        float y = fract(path)*2.26-1.13;
        float x = fract(seed.x+floor(path)*.618)*2.5-1.25;
        float wind = .14+.035*sin(time*1.8)+seed.w*.04;
        uvDrop = position.xy*2.;
        float tail = position.y * (.039+.115*nearDrop)*(.7+.52*seed.w);
        vec2 p = vec2(x+((y+tail)*wind+position.x*(.0031+.0039*nearDrop))/aspect,y+tail);
        vec4 clip = projectionMatrix*vec4(0.,0.,-mix(41.,4.,seed.z),1.);
        gl_Position = vec4(p*clip.w,clip.zw);
        float lane = (1.-smoothstep(.16,.78,abs(p.x)))*(1.-smoothstep(.02,.48,y));
        fade = (.27+.38*nearDrop)*(1.-.64*lane)*(.58+.42*seed.w);
      }`,
    fragmentShader: `uniform float rain;
      varying float fade;
      varying vec2 uvDrop;
      void main(){
        float edge = 1.-uvDrop.x*uvDrop.x;
        float taper = (1.-smoothstep(-.95,1.,uvDrop.y))*smoothstep(-1.,-.85,uvDrop.y);
        gl_FragColor=vec4(.76,.93,1.,rain*fade*edge*taper);
      }`,
  }))
  drops.frustumCulled = false
  drops.renderOrder = 4
  const circles = new T.InstancedMesh(new T.RingGeometry(.82, 1, 12).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xc3f4ff, transparent: true, depthWrite: false, fog: false }), 64)
  const splash = new T.InstancedMesh(new T.OctahedronGeometry(1), circles.material, 128)
  splash.frustumCulled = false
  circles.frustumCulled = false
  group.add(drops, circles, splash)
  const dummy = new T.Object3D()
  return (run: Run, t: number, low: boolean) => {
    const shower = Math.max(air.rain, run.powerName === 'Monsoon' ? .82 : 0)
    drops.visible = circles.visible = splash.visible = shower > .02 && air.motion && !run.swing
    if (!drops.visible) return
    time.value = t
    rain.value = shower * (1 - air.focus * .54)
    geo.instanceCount = low ? 670 : 1100
    const atFord = run.flooded && Math.abs(run.at - ford) < 34
    const atPool = run.terrain === 'steps' && Math.abs(run.at - pool) < 34
    circles.material.opacity = rain.value * .59
    const count = low ? 40 : 64
    let rings = 0, beads = 0
    for (let i = 0; i < count; i++) {
      const phase = (seeds[i * 4] + t * 2.6) % 1
      const x = seeds[i * 4 + 1] * 9 - 4.5
      const s = atPool || atFord ? (atFord ? ford : pool) + seeds[i * 4 + 2] * 16 - 8
        : run.at + ((seeds[i * 4 + 2] * 34 - run.distance % 34 + 34) % 34) - 6
      if (run.kuan && Math.abs(s - run.kuan.well.s) < 5) continue
      const y = atPool && run.safar ? poolHeight(run) + .055 : run.ground(s, x) + (atFord ? .26 : atPool ? .11 : .055)
      const center = bend(s) + x
      if (phase < .48) {
        for (const sign of [-1, 1]) {
          dummy.position.set(center + sign * phase * .41, y + phase * (.48 - phase) * 3.6, -s)
          dummy.scale.set(.029, .083, .029)
          dummy.updateMatrix()
          splash.setMatrixAt(beads++, dummy.matrix)
        }
      }
      dummy.position.set(center, y, -s)
      dummy.scale.setScalar((atFord || atPool ? .41 : .19) * phase)
      dummy.updateMatrix()
      circles.setMatrixAt(rings++, dummy.matrix)
    }
    circles.count = rings
    splash.count = beads
    circles.instanceMatrix.needsUpdate = splash.instanceMatrix.needsUpdate = true
  }
}

function jugnu(group: T.Group, air: Atmosphere, halo: T.Texture) {
  const geometry = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(3 * 360), 3)
  const rgb = new T.BufferAttribute(new Float32Array(3 * 360), 3)
  geometry.setAttribute('position', positions)
  geometry.setAttribute('color', rgb)
  const flies = new T.Points(geometry, new T.PointsMaterial({
    map: halo, size: .39, vertexColors: true, transparent: true, depthWrite: false, fog: false,
    blending: T.AdditiveBlending,
  }))
  flies.frustumCulled = false
  group.add(flies)
  return (run: Run, t: number, low: boolean) => {
    flies.visible = air.fireflies > .02 && !air.quiet
    if (!flies.visible) return
    const n = low ? 240 : 360
    geometry.setDrawRange(0, n)
    for (let i = 0; i < n; i++) {
      const ahead = (i * 18.382 - run.distance % 56 + 56) % 56 - 7
      const s = run.at + ahead
      const scatter = 1 - smoothstep(ahead, -2, 13)
      const side = i % 2 ? 1 : -1
      const x = side * (6.4 + .59 * Math.sin(s * .28) + .69 * Math.sin(i * 83.1 + t) + scatter * 2)
      const y = 4.48 + 1.74 * Math.sin(s * .3 + side + t) + Math.sin(i + t) + scatter * 2.7
      positions.setXYZ(i, bend(s) + x, run.ground((s + length) % length, 0) + y, -s)
      const power = air.fireflies * (1 - .68 * air.focus) * (1 - smoothstep(ahead, 28, 49)) * (1.5 + Math.sin(t * 4 + i))
      rgb.setXYZ(i, power * (i % 9 ? .27 : 1), power, power * (i % 9 ? .87 : .28))
    }
    positions.needsUpdate = rgb.needsUpdate = true
  }
}

// Mustard gone wild: rows of flowering stems from the verge out to where the painted field takes over.
export function mustardClump(fine = false) {
  const rand = random(91)
  const vertices: number[] = [], colors: number[] = [], tint = new T.Color()
  for (let i = 0; i < (fine ? 19 : 26); i++) {
    const x = (rand() - .5) * 2.6, z = (rand() - .5) * 2.6, h = .75 + rand() * .55, lean = (rand() - .5) * .3
    const turn = rand() * Math.PI, u = Math.cos(turn) * .035, v = Math.sin(turn) * .035
    vertices.push(x - u, 0, z - v, x + u, 0, z + v, x + lean, h, z)
    for (const c of [0x35421a, 0x35421a, 0x7d8c2c]) colors.push(...tint.setHex(c).toArray())
    if (fine) for (let j = 0; j < 3; j++) {
      // Leaves, lower down.
      const a = rand() * 6.3, y = h * (.14 + .2 * j), r = .3 - .05 * j, c = Math.cos(a), s = Math.sin(a)
      vertices.push(x, y, z, x + c * r - s * .07, y + .1, z + s * r + c * .07, x + c * r * 1.25 + s * .05, y - .02, z + s * r * 1.25 - c * .05)
      for (const g of [0x3d5220, 0x6d8a34, 0x52702a]) colors.push(...tint.setHex(g).toArray())
    }
    for (let j = 0; j < (fine ? 13 : 7); j++) {
      const a = rand() * 6.3, r = (.05 + rand() * .2) * (fine ? .8 : 1), y = h - .32 * rand() + .06
      const cx = x + lean * (y / h) + Math.cos(a) * r, cz = z + Math.sin(a) * r, q = (.075 + rand() * .05) * (fine ? .78 : 1)
      vertices.push(cx - q, y, cz, cx + q, y, cz + q * .5, cx, y + q * 1.5, cz)
      for (let k = 0; k < 3; k++) colors.push(...tint.setHex(fine ? j % 5 === 4 ? 0xb9ad38 : j % 2 ? 0xffd52c : 0xf0b81a : j % 3 ? 0xffd21c : 0xf3b80d).toArray())
    }
  }
  const clump = new T.BufferGeometry()
  clump.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  clump.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return clump
}

function mustard(group: T.Group, air: Atmosphere) {
  const clump = mustardClump()
  const field = new T.InstancedMesh(clump, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), 420)
  field.frustumCulled = false
  field.visible = false
  group.add(field)
  const dummy = new T.Object3D()
  let previous = -1
  return (run: Run, low: boolean) => {
    field.visible = !run.field && (run.level === 5 || (run.level === 8 && run.storyDistance < 750) ||
      (run.level === 4 && run.storyDistance > 1620))
    const step = Math.floor(run.distance / 2.4)
    if (!field.visible || step === previous) return
    previous = step
    let n = 0
    for (let i = step - 3; i < step + (low ? 18 : 27); i++) {
      const distance = i * 2.4, s = ((distance % length) + length) % length
      if (Math.abs(s - ford) < 13) continue
      for (let j = 0; j < 14 && n < field.instanceMatrix.count; j++) {
        const side = j % 2 ? 1 : -1, x = side * (8.6 + (j >> 1) * 2.7 + Math.sin(i * 3.7 + j) * .7)
        if (Math.abs(x) > 9 && Math.abs(x) < 12.5 && Math.sin(i * .33 + side) > .2) continue
        const rise = run.lift(s, side * 6, Math.floor(distance / length) !== run.lap)
        const ground = run.level === 4 ? run.ground(s, 0) + .25 : shoulder(s, x, 'highway') + rise - .05
        dummy.position.set(bend(s) + x, ground, -(distance - run.lap * length))
        dummy.rotation.y = i * 2.3 + j
        dummy.scale.setScalar(1 + .3 * Math.sin(i * 1.9 + j * 2.7))
        dummy.updateMatrix()
        field.setMatrixAt(n++, dummy.matrix)
      }
    }
    field.count = n
    field.instanceMatrix.needsUpdate = true
  }
}

// The sky layer sits behind the playable geometry. Use the same normalized
// projection as the panorama so the flock crosses the moon in portrait too.
function skyLife(group: T.Group, air: Atmosphere) {
  const kites = new T.BufferGeometry()
  const vertices: number[] = [], colors: number[] = []
  const tint = new T.Color()
  function triangle(a: number[], b: number[], c: number[], color: number) {
    vertices.push(...a, ...b, ...c)
    tint.setHex(color)
    for (let i = 0; i < 3; i++) colors.push(tint.r, tint.g, tint.b)
  }
  triangle([0, 1, 0], [-.92, .2, 0], [0, -1.1, 0], 0xb52b33)
  triangle([0, 1, 0], [.92, .2, 0], [0, -1.1, 0], 0xff764a)
  for (let i = 0; i < 9; i++) {
    const v = -1.04 - i * .29, u = .23 * Math.sin(i) + i * .13
    triangle([u, v, 0], [u + .29, v - .44, 0], [u - .095, v - .24, 0], i % 2 ? 0xffb525 : 0xe85446)
  }
  kites.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  kites.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const birds = new T.BufferGeometry()
  birds.setAttribute('position', new T.Float32BufferAttribute([
    0, 0, 0, .47, .27, 0, 1, .08, 0, 0, -.09, 0, .47, .27, 0, .29, .05, 0,
  ], 3))
  const wing = new T.InstancedMesh(birds, new T.MeshBasicMaterial({ side: T.DoubleSide, fog: false }), 38)
  const paper = new T.InstancedMesh(kites, new T.MeshBasicMaterial({ side: T.DoubleSide, fog: false, vertexColors: true }), 5)
  wing.frustumCulled = paper.frustumCulled = false
  group.add(paper, wing)
  const dummy = new T.Object3D()
  return (run: Run, camera: T.PerspectiveCamera, t: number) => {
    const aspect = camera.aspect
    const extent = 174 * Math.tan(camera.fov * Math.PI / 360)
    const kiteTime = air.flowers * (1 - air.powder)
    paper.visible = kiteTime > .02
    wing.visible = (air.dawn + air.moon) > .02 && !air.quiet && run.at > 188 && run.at < 284
    if (!paper.visible && !wing.visible) return
    camera.updateMatrixWorld()
    for (let i = 0; paper.visible && i < paper.count; i++) {
      const x = .117 + .165 * Math.sin(i * 7.55 + air.seed * 3 + t * .16)
      const y = .379 + .052 * Math.cos(i * 8.91 + t * .47)
      dummy.position.set(x * aspect * extent, y * extent, -87).applyMatrix4(camera.matrixWorld)
      dummy.scale.setScalar(extent * (.008 + .004 * Math.cos(i)) * kiteTime)
      dummy.rotation.z = .32 * Math.sin(t + i) + .18
      dummy.updateMatrix()
      paper.setMatrixAt(i, dummy.matrix)
    }
    paper.instanceMatrix.needsUpdate = true
    if (!wing.visible) return
    const path = smoothstep(run.at, 188, 284)
    wing.material.color.setHex(air.dawn > .5 ? 0xfff4df : 0x13213c)
    for (let i = 0; i < wing.count; i++) {
      const j = Math.floor(i / 2)
      const portrait = 1 - smoothstep(aspect, .58, 1)
      const x = path - .5 + .103 * Math.sin(j * 38.1) + .136 * portrait
      const y = .37 + .026 * Math.cos(j * 9.3) - x * .12 - .04 * portrait
      dummy.position.set(x * extent * aspect, y * extent, -87).applyMatrix4(camera.matrixWorld)
      const size = extent * (.006 + .004 * Math.sin(j * 26)) * (air.moon + air.dawn) * Math.sin(path * Math.PI)
      dummy.scale.set(i % 2 ? size : -size, size, size)
      dummy.rotation.z = (i % 2 ? 1 : -1) * Math.sin(t * 9 + j) * .44
      dummy.updateMatrix()
      wing.setMatrixAt(i, dummy.matrix)
    }
    wing.instanceMatrix.needsUpdate = true
  }
}

function fireworks(group: T.Group, air: Atmosphere) {
  const rand = random(3491), seeds = [], paths = []
  // Interleave shells so the low budget shortens the star list, not the show.
  for (let i = 0; i < 384; i++) {
    const angle = i * 2.4 + .26 * rand()
    const r = Math.sqrt(1 - rand() ** 2) * (.73 + .37 * rand())
    const speed = .82 + .45 * rand(), hue = rand()
    for (let j = 0; j < 12; j++) {
      const tail = j ? (j + rand() * .6) / 12 : 0
      const drift = tail * .045 * (rand() - .5)
      seeds.push(Math.cos(angle + drift) * r, Math.sin(angle + drift) * r, i % 4)
      paths.push(tail, speed, hue)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(seeds, 3))
  geometry.setAttribute('trail', new T.Float32BufferAttribute(paths, 3))
  const phase = { value: 0 }, scale = { value: 1 }, brightness = { value: 1 }
  const sparks = new T.Points(geometry, new T.ShaderMaterial({
    uniforms: { phase, scale, brightness, aspect: air.uniforms.aspect, finale: air.uniforms.painted },
    depthWrite: false, transparent: true, blending: T.AdditiveBlending,
    vertexShader: `
      uniform float phase, scale, aspect, brightness, finale;
      attribute vec3 trail;
      varying vec4 glow;
      void main(){
        int shell = int(position.z);
        float delay = shell == 0 ? 213. : shell == 1 ? 232. : shell == 2 ? 238. : 249.;
        vec2 center = shell == 0 ? vec2(-.39,.65) : shell == 1 ? vec2(.39,.6)
          : shell == 2 ? vec2(-.29,.68) : vec2(.074,.76);
        if (shell == 2) center += vec2(.14,.095)*(1.-smoothstep(.58,1.,aspect));
        if (finale > .5) {
          center = vec2(.08,.65);
          delay = 213.;
        }
        vec3 gold = vec3(1.,.52,.064);
        vec3 hue = shell == 0 ? vec3(1.,.046,.29) : shell == 1 ? gold
          : shell == 2 ? vec3(.04,.71,1.) : vec3(1.,.056,.43);
        if (trail.z > .76) hue = shell == 1 ? vec3(1.,.134,.34) : gold;
        float age = (phase-delay)/(shell == 1 ? 46. : shell == 3 ? 29. : 37.);
        float tail = trail.x;
        float size = min(.32,aspect*.57) * (shell == 2 ? .82 : shell == 3 ? .59 : 1.);
        float power;
        vec2 p;
        if (age < 0.) {
          float lift = clamp(1.+age*2.5-.33*tail,0.,1.);
          p = vec2(.1*sin(lift*3.14),-1.32*(1.-lift)) + position.xy*.014;
          power = (1.-tail)*lift*.38*step(.86,trail.z);
          hue = gold;
        } else {
          float t = max(0.,age-.184*tail);
          float radius = 1.-exp(-4.2*t);
          p = position.xy*radius*trail.y;
          p.y -= t*t*(shell == 1 ? 1.05 : .73);
          p.x += t*t*.12;
          float blink = .67+.33*sin(59.*age+trail.z*170.);
          power = (1.-smoothstep(.44,1.,age*trail.y))*(1.-tail)*smoothstep(.0,.035,t)
            * mix(.68,1.,step(tail,.01)) * mix(1.,blink,smoothstep(.21,.55,age));
          hue = mix(hue,gold,smoothstep(.28,.95,age));
        }
        vec2 screen = center+p*vec2(1./aspect,1.)*size;
        gl_Position = vec4(screen,.9986,1.);
        if (power < .005) gl_Position.x = 2.;
        gl_PointSize = scale*(.63+.37*step(tail,.01))*(1.-.43*tail);
        glow = vec4(hue,brightness*power*smoothstep(.28,.53,screen.y));
      }`,
    fragmentShader: `varying vec4 glow;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float r=dot(q,q);
        gl_FragColor=vec4(glow.rgb,glow.a*(1.4*exp(-r*69.)+.32*exp(-r*15.)));
      }`,
  }))
  sparks.frustumCulled = false
  group.add(sparks)
  return (run: Run, height: number, low: boolean) => {
    const show = run.level === 24 && run.distance > run.levelEnd - 53
    phase.value = run.safar ? 252 + run.distance - run.levelEnd : run.at
    sparks.visible = air.motion && !run.swing && (run.safar ? show : air.festival > .9 && run.at > 197 && run.at < 288)
    brightness.value = (run.lantern ? .63 : run.safar && air.night < .5 ? 1.7 : 1) * (1 - .58 * air.focus)
    scale.value = Math.max(5, height * .013) * (run.safar ? 1.45 : 1)
    geometry.setDrawRange(0, low ? 3456 : seeds.length / 3)
  }
}

export function scenery(scene: T.Scene, air: Atmosphere, powder: T.Texture, halo: T.Texture, noise: T.Texture) {
  const group = new T.Group()
  scene.add(group)
  const flowers = flowerBanks(group, air)
  const clouds = valleyMist(group, air, powder)
  const rain = rainShower(group, air)
  const tide = risingPool(group, air, noise)
  const flies = jugnu(group, air, halo)
  const crop = mustard(group, air)
  const spark = fireworks(group, air)
  const life = skyLife(group, air)
  return (run: Run, camera: T.PerspectiveCamera, height: number, low: boolean) => {
    group.visible = air.active
    if (!group.visible) return
    const t = air.motion ? run.time : 0
    flowers(run, t)
    clouds(run, t, low)
    rain(run, t, low)
    tide(run)
    flies(run, t, low)
    crop(run, low)
    spark(run, height, low)
    life(run, camera, t)
  }
}
