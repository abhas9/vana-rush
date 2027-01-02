import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { approachLead, bend, ford, length, obstacleX, powers, surface, wet, type Event, type Run, type Thing } from './run'
import type { Atmosphere } from './atmosphere'
import { poolHeight, random } from './ground'
import { makes, type Mess } from './maidan'
import { propTile, type PropTile } from './materials'
import { spectrum, type Piece } from './smash'

const powerColours = { Thunder: 0xffe064, Monsoon: 0x53f2ff, Earthquake: 0xff9037, Pralay: 0xff76c7 }
const tailColours = { metal: 0xffcb68, water: 0x8dfff5, clay: 0xff995b, stone: 0xffdc96, flowers: 0xffc32b }

// A strip through the actual tail-tip positions. Keep samples in journey
// coordinates so the whole trail crosses a section seam with the runner.
// Which end of him is leaving a mark in the air.
function swinging(run: Run) {
  const act = run.fight?.act
  if (!act || run.time - act.at > .42) return
  return act.blow === 'left' || act.blow === 'right' ? 'tail' : act.blow === 'up' ? 'up' : undefined
}

function tailTrail(scene: T.Scene) {
  const count = 24, samples = Array.from({ length: count }, () => new T.Vector3())
  const ages = new Float64Array(count)
  const geometry = new T.BufferGeometry(), indices = []
  const positions = new T.BufferAttribute(new Float32Array(count * 9), 3).setUsage(T.DynamicDrawUsage)
  const colours = new T.BufferAttribute(new Float32Array(count * 12), 4).setUsage(T.DynamicDrawUsage)
  for (let i = 0; i < count - 1; i++) for (const n of [i * 3, i * 3 + 1]) {
    indices.push(n, n + 1, n + 3, n + 1, n + 4, n + 3)
  }
  geometry.setAttribute('position', positions)
  geometry.setAttribute('color', colours)
  geometry.setIndex(indices)
  const strip = new T.Mesh(geometry, new T.MeshBasicMaterial({
    transparent: true, depthWrite: false, vertexColors: true, side: T.DoubleSide, forceSinglePass: true,
  }))
  strip.frustumCulled = false
  strip.visible = false
  scene.add(strip)
  let used = 0, before = 0, along = 0
  const ink = new T.Color()
  function reset() { used = along = 0; strip.visible = false }
  // `swung`: the mark of a blow hangs in the air around him instead of streaming out behind.
  function draw(run: Run, tip: T.Vector3 | undefined, swung = false) {
    if (!run.lines || run.hit || run.finished || run.swing || run.diving) return reset()
    const offset = run.levelDistance - run.at, moved = run.levelDistance - before
    before = run.levelDistance
    if (swung !== !!along) { used = 0; along = swung ? .9 : 0 }
    if (along && moved > 0 && moved < 4) for (let i = 0; i < used; i++) samples[i].z -= moved * along
    // As long as he is: a full-length ribbon behind a knee-high Rex is just a loose string.
    const keep = .28 * Math.min(1, .12 + .88 * run.size)
    while (used && run.time - ages[used - 1] > keep) used--
    if (tip && (!used || run.time > ages[0])) {
      used = Math.min(count, used + 1)
      for (let i = used - 1; i > 0; i--) {
        samples[i].copy(samples[i - 1])
        ages[i] = ages[i - 1]
      }
      samples[0].copy(tip).z -= offset
      ages[0] = run.time
      ink.setHex(run.lines.live ? tailColours[run.lines.surface] : swung ? 0xffe3b4 : 0xffd476)
    }
    strip.visible = used > 1
    if (!strip.visible) return
    const strength = run.lines.live ? .35 + .65 * T.MathUtils.smoothstep(run.lines.until - run.time, 0, 1) : 1
    for (let i = 0; i < used; i++) {
      const p = samples[i], newer = samples[Math.max(0, i - 1)], after = samples[Math.min(used - 1, i + 1)]
      const fade = 1 - (run.time - ages[i]) / keep
      const dx = after.x - newer.x, dz = after.z - newer.z
      const width = (.1 + .23 * Math.sin(fade * Math.PI)) * run.size / Math.max(.01, Math.hypot(dx, dz))
      for (const side of [-1, 0, 1]) {
        const n = i * 3 + side + 1
        positions.setXYZ(n, p.x + dz * side * width, p.y, p.z + offset - dx * side * width)
        colours.setXYZW(n, ink.r, ink.g, ink.b, side ? 0 : (swung ? .6 : .86) * fade * strength)
      }
    }
    geometry.setDrawRange(0, (used - 1) * 12)
    positions.needsUpdate = colours.needsUpdate = true
  }
  return { draw, reset }
}

// Four narrow, tapered ribbons. They sit outside the runner's silhouette, never across a hazard.
function powerTrails(scene: T.Scene) {
  const steps = 16, count = 4 * (steps + 1) * 2
  const geometry = new T.BufferGeometry()
  const p = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
  const c = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
  const faces = []
  for (let i = 0; i < count; i += 2) {
    if (i / 2 % (steps + 1) !== steps) faces.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
  }
  geometry.setAttribute('position', p)
  geometry.setAttribute('color', c)
  geometry.setIndex(faces)
  const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({
    transparent: true, blending: T.AdditiveBlending, vertexColors: true, depthWrite: false, fog: false,
    side: T.DoubleSide, forceSinglePass: true,
  }))
  mesh.frustumCulled = false
  scene.add(mesh)
  const ink = new T.Color()
  return (run: Run, reduced: boolean) => {
    const name = run.powerName
    mesh.visible = !reduced && !run.hit && !run.finished && !!(name || run.perfect)
    if (!mesh.visible) return
    const quake = name === 'Earthquake', rain = name === 'Monsoon', storm = name === 'Pralay'
    const span = quake ? 2.25 : storm ? 4.2 : 3.5
    mesh.position.set(bend(run.at) + run.x, run.ground(run.at, run.x) + run.y, -run.at)
    mesh.scale.setScalar(run.size)
    mesh.rotation.y = -Math.atan((bend(run.at + 1) - bend(run.at - 1)) * .5)
    mesh.material.opacity = (quake ? .32 : .68) * (storm ? Math.min(1, run.powerTime * 3) : name ? 1 : Math.min(1, run.perfect * 3))
    let n = 0
    for (let j = 0; j < 4; j++) {
      const side = j % 2 ? 1 : -1
      ink.setHex(storm && j > 1 ? 0x72efff : name ? powerColours[name] : 0xffdf5e)
      for (let i = 0; i <= steps; i++) {
        const u = i / steps, phase = run.time * 8 - u * 7 + j * 2
        const wave = name === 'Thunder' ? Math.sin(i * 71 + Math.floor(run.time * 14)) * .15 : Math.sin(phase) * .16
        const taper = Math.sin(u * Math.PI)
        const x = side * (.55 + .84 * u + .22 * j + (rain ? .44 : .16) * Math.cos(phase))
        const y = quake ? .22 + .48 * wave : .42 + wave + .23 * j + (rain ? .32 : .13) * Math.sin(phase)
        const z = (u - .33) * span
        const w = (storm || rain ? .12 : .075) * taper
        p.setXYZ(n, x, y - w, z)
        p.setXYZ(n + 1, x + side * .08 * taper, y + w, z)
        c.setXYZ(n++, ink.r * taper, ink.g * taper, ink.b * taper)
        c.setXYZ(n++, ink.r * .16, ink.g * .16, ink.b * .16)
      }
    }
    p.needsUpdate = c.needsUpdate = true
  }
}

function splinter() {
  const geo = new T.BoxGeometry(1, 1, 1, 1, 5, 1)
  const { position } = geo.attributes
  const colors = []
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i)
    const shift = Math.sin(29 * y + x * 3) * 0.16
    position.setX(i, x + shift + y * 0.12)
    position.setY(i, y * (x < 0 ? 0.37 : 1))
    colors.push(...(Math.abs(geo.attributes.normal.getX(i)) > 0.5 ? [2.6, 2.4, 2.3] : [1, 1, 1]))
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}

// A sliver of the curved belly, with an uneven fracture and a lighter inner lip.
function shard(tile: PropTile) {
  const g = new T.LatheGeometry([[.68, -.57], [1, -.07], [.93, .32], [.71, .58], [.65, .55]]
    .map(([r, y]) => new T.Vector2(r, y)), 4, -.61, 1.22).translate(0, 0, -.86)
  const v = g.getAttribute('position')
  const uv = g.getAttribute('uv')
  const tint = []
  for (let i = 0; i < v.count; i++) {
    v.setY(i, v.getY(i) + Math.sin(i * 26) * .13)
    uv.setXY(i, .15 + .26 * uv.getX(i), .21 + .55 * uv.getY(i))
    tint.push(...(i % 5 === 4 ? [1.5, 2.4, 3.6] : [1, 1, 1]))
  }
  g.computeVertexNormals()
  return propTile(g.setAttribute('color', new T.Float32BufferAttribute(tint, 3)), tile)
}

// Torn bodywork: a thin sheet, folded and buckled.
function panel() {
  const g = new T.BoxGeometry(1, 1, 1, 4, 1, 4), p = g.getAttribute('position'), tint = []
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i)
    const fold = 1.5 * Math.abs(x + .22 * Math.sin(z * 5)) + .9 * Math.sin(z * 6.3 + x * 2) * (.4 + Math.abs(x))
    p.setXYZ(i, x * (1 - .16 * Math.abs(z)) + .07 * Math.sin(z * 17), p.getY(i) * .5 + fold, z + .08 * Math.sin(x * 15))
    tint.push(...(Math.abs(x) > .45 || Math.abs(z) > .45 ? [1.25, 1.2, 1.12] : [.82, .82, .84]))
  }
  g.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
  g.computeVertexNormals()
  return g
}

function tire() {
  const tyre = new T.TorusGeometry(.34, .13, 8, 18)
  const rim = new T.CylinderGeometry(.25, .25, .15, 14).rotateX(Math.PI / 2)
  const hub = new T.CylinderGeometry(.108, .108, .19, 8).rotateX(Math.PI / 2)
  for (const [g, tint] of [[tyre, .024], [rim, .67], [hub, .17]] as const) {
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(tint), 3))
  }
  return propTile(mergeGeometries([tyre, rim, hub]), 'metal')
}

const splinters: Partial<Record<string, number[]>> = {
  clay: [0xc4643a, 0xe08a5a, 0x8f3f22], hay: [0xe9c76a, 0xf7e09a, 0xb98f3c], stall: [0xff7b25, 0xe8402a, 0xd8a878], cart: [0x5fa03a, 0xd33a3a, 0xc98d5c], pillar: [0xe0c9a4, 0xb9a27c, 0xf3e2c0], archway: [0xe0c9a4, 0xb9a27c, 0xf3e2c0],
  tuk: [0xf0b93a, 0x2b7470, 0xbfe2e6], ambassador: [0xe9e2d2, 0x8f949a, 0xbfe2e6], truck: [0xd9702f, 0x2b7470, 0xffd35c], coach: [0x8e3a33, 0xd8c6a4, 0xbfe2e6], drums: [0x8f5a3c, 0xd9702f, 0x5b7c94],
  tent: [0xc8372f, 0xf7dfae, 0xe2a02c], stage: [0xa92f2c, 0xf2b84a, 0xb98a63], gateway: [0xff8a1c, 0xffb52e, 0xc8372f], lights: [0xffd077, 0xc8372f, 0xb98a63], chairs: [0xc0392b, 0xffbc46, 0xe9d9bd], rack: [0xe2583c, 0xf3b13c, 0x3f9d98],
  brazier: [0xff7a22, 0xffb04a, 0xb5694a], tanker: [0xa9624a, 0x8fc4c8, 0xc98a70], signal: [0xc9492f, 0xe7ded0, 0x59544e], water: [0x2f8f9a, 0xe8b596, 0xd6e2e6], shutter: [0xe7bd8e, 0xc9d3cc, 0x59b0a6],
}

export function createEffects(scene: T.Scene, glow: T.Texture, timber: T.Material, air: Atmosphere,
  maps: Record<string, T.Texture>, tailTip: (out: T.Vector3) => T.Vector3,
  snout: (out: T.Vector3) => T.Vector3) {
  const trail = tailTrail(scene), tip = new T.Vector3()
  const ripples = [0, 1].map(() => {
    const ring = new T.Mesh(new T.RingGeometry(.91, 1, 36).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({
      transparent: true, depthWrite: false, color: 0xa8fff5, side: T.DoubleSide,
    }))
    ring.visible = false
    scene.add(ring)
    return { ring, born: -1 }
  })
  const trails = powerTrails(scene)
  const dummy = new T.Object3D()
  const tint = new T.Color()
  const fibers = timber.clone()
  fibers.vertexColors = true
  const chip = new T.MeshLambertMaterial()
  const mist = new T.MeshBasicMaterial({
    map: glow, transparent: true, depthWrite: false, opacity: 0.31, side: T.DoubleSide, forceSinglePass: true,
  })
  const pigment = new T.MeshBasicMaterial({ alphaMap: maps.powder, transparent: true, depthWrite: false, opacity: .93, fog: false })
  const scenicRandom = random(7389)
  // `lies` is how a landed piece comes to rest: on its face, or as it is.
  function pool(geometry: T.BufferGeometry, material: T.Material, count: number, bounce = false, droplet = false, lies = false) {
    const billow = material === mist || material === pigment
    const instances = new T.InstancedMesh(geometry, material, count)
    // Allocate the colour attribute before compileAsync, not on the first impact.
    instances.setColorAt(0, tint)
    instances.frustumCulled = false
    instances.instanceMatrix.setUsage(T.DynamicDrawUsage)
    const items = Array.from({ length: count }, () => ({
      pos: new T.Vector3(), v: new T.Vector3(), size: new T.Vector3(), life: 0, max: 0, spin: 0, color: 0, still: 0,
    }))
    let next = 0, active = false
    function spawn(x: number, y: number, z: number, dx: number, dy: number, dz: number,
      w: number, h: number, d: number, life: number, color: number, spin = Math.random()) {
      const item = items[next++ % count]
      active = true
      item.pos.set(x, y, z)
      item.v.set(dx, dy, dz)
      // Solid pieces land and stay. A clean road after a smash feels like nothing happened.
      item.life = item.max = life + (bounce ? 1.5 : 0)
      item.still = 0
      item.size.set(w, h, d)
      item.spin = spin * 12 - 6
      item.color = color
    }
    function move(dt: number, run?: Run, wrap = false) {
      if (!active && !instances.visible) return
      let used = 0
      for (const item of items) {
        if (item.life <= 0) continue
        if (wrap && item.pos.z < -length / 2) item.pos.z += length
        item.life -= dt
        const life = Math.max(0, item.life / item.max)
        if (!item.still) {
          item.v.y -= dt * (billow ? -0.4 : bounce ? 25 : 18)
          item.pos.addScaledVector(item.v, dt)
        }
        if (bounce && !item.still && run && item.v.y < 0) {
          const s = -item.pos.z
          const floor = Math.max(run.flooded && wet(s) ? surface : -Infinity, run.ground(s, item.pos.x - bend(s))) + item.size.y * (lies ? .24 : .5)
          if (item.pos.y < floor) {
            item.pos.y = floor
            if (item.v.y > -4.2) item.still = item.life
            item.v.y *= -.44
            item.v.x *= .7
            item.v.z *= .7
          }
        }
        dummy.position.copy(item.pos)
        const t = item.spin * (item.still || item.life)
        if (item.still) dummy.rotation.set(lies ? -1.5 : 0, lies ? .16 * Math.sin(t * 9) : t, lies ? t : 0, 'XYZ')
        else if (droplet) {
          dummy.rotation.set(Math.atan2(item.v.z, Math.hypot(item.v.x, item.v.y)), 0, -Math.atan2(item.v.x, item.v.y), 'ZXY')
        } else if (billow) dummy.rotation.set(0, 0, t, 'XYZ')
        else dummy.rotation.set(t * 2, t, t * 1.5, 'XYZ')
        dummy.scale.copy(item.size).multiplyScalar(billow ? Math.sin(life * Math.PI) : bounce ? Math.min(1, item.life * 5) : Math.min(1, life * 4))
        dummy.updateMatrix()
        instances.setMatrixAt(used, dummy.matrix)
        instances.setColorAt(used++, tint.setHex(item.color))
      }
      instances.count = used
      active = instances.visible = used > 0
      instances.instanceMatrix.needsUpdate = true
      if (instances.instanceColor) instances.instanceColor.needsUpdate = true
    }
    scene.add(instances)
    return { spawn, move, reset() { for (const p of items) p.life = 0 } }
  }
  const bits = pool(new T.OctahedronGeometry(0.72), chip, 220)
  const glitter = pool(new T.OctahedronGeometry(.72), new T.MeshBasicMaterial(), 90)
  const planks = pool(splinter(), fibers, 90, true)
  const petals = pool(new T.SphereGeometry(1, 6, 4), new T.MeshLambertMaterial({ emissive: 0x471505 }), 90)
  const harvest = pool(new T.SphereGeometry(1, 9, 6), new T.MeshStandardMaterial({
    map: maps.freckles, emissive: 0x432000, roughness: .5,
  }), 80, true)
  const metal = pool(propTile(panel(), 'metal'), new T.MeshStandardMaterial({
    map: maps.smash, vertexColors: true, roughness: .58, metalness: .23,
  }), 96, true)
  const chips = new T.MeshLambertMaterial({ vertexColors: true, map: maps.smash, side: T.DoubleSide })
  const fragments = pool(shard('clay'), chips, 260, true, false, true)
  const rind = pool(shard('melon'), chips, 130, true, false, true)
  const tires = pool(tire(), new T.MeshStandardMaterial({ map: maps.smash, vertexColors: true, roughness: .69 }), 10, true, false, true)
  const florets = pool(propTile(new T.CircleGeometry(1, 6), 'flower'), new T.MeshLambertMaterial({
    map: maps.smash, side: T.DoubleSide, emissive: 0x301000,
  }), 410)
  const spray = pool(new T.SphereGeometry(1, 5, 4), new T.MeshBasicMaterial({
    transparent: true, opacity: .74, depthWrite: false,
  }), 160, false, true)
  const clouds = pool(new T.PlaneGeometry(), mist, 52)
  const colours = pool(new T.PlaneGeometry(), pigment, 14)
  const pools = [bits, planks, clouds, colours, glitter, petals, harvest, metal, fragments, rind, tires, florets, spray]
  const wave = new T.Mesh(new T.RingGeometry(0.87, 1, 56), new T.MeshBasicMaterial({
    color: 0xffc955, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide,
  }))
  wave.visible = false
  scene.add(wave)
  let life = 0
  // The ring a named move or a slam leaves on the road: how wide, and how fast.
  let quake = 0
  function ring(run: Run, s: number, x: number, lift: number, wide: number, colour: number) {
    wave.material.color.setHex(colour)
    wave.position.set(bend(s) + x, run.ground(s, x) + lift, -s)
    wave.rotation.x = -Math.PI / 2 + Math.atan((run.ground(s + 2, x) - run.ground(s - 2, x)) / 4)
    life = 1
    quake = wide
  }
  const ward = new T.Mesh(new T.SphereGeometry(1, 24, 15), new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { strength: { value: 0 } },
    vertexShader: `varying float rim;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(eye.xyz)));
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `varying float rim; uniform float strength;
      void main(){
        gl_FragColor=vec4(.36,1.,.61,strength*(.065+rim*rim));
        #include <colorspace_fragment>
      }`,
  }))
  scene.add(ward)
  const rand = Math.random
  let density = 1, lap = 0
  function burst(run: Run, p: Piece) {
    const { kind, s, index, fill } = p
    const x = bend(s) + p.x, y = run.ground(s, p.x) + p.lift
    // Flick the front of the load back into view. Flinging everything
    // outwards loses almost the whole impact off the edge of a phone.
    const sign = p.cargo ? -p.side : p.side || Math.sign(p.x - run.x) || (index % 2 ? -1 : 1)
    const amount = density * (air.quiet ? .27 : 1) * (p.cargo && index ? .58 : 1)
    const wall = run.smash?.pattern === 'wall' && (kind === 'wood' || kind === 'bamboo')
    const force = wall ? .77 + .44 * p.thickness : 1
    const colour = spectrum[index % spectrum.length]
    const contents = fill ?? kind
    if (p.cargo?.deckEnd) {
      for (let i = 0; i < 10 * amount; i++) {
        planks.spawn(x, y + .37, -s, rand() * 9 - 4.5, 3 + rand() * 6, -13 - rand() * 8,
          .73, .09, .16, .54, i % 2 ? 0x995433 : 0xffb865)
      }
    }
    if (kind === 'clay' || kind === 'melon' || kind === 'gulal') {
      const shards = kind === 'melon' ? rind : fragments
      for (let i = 0; i < 8 * amount; i++) {
        const dx = (rand() - .5) * .92
        const v = sign * 4 + dx * 12
        const size = (p.cargo ? .23 : .14) + .22 * rand()
        shards.spawn(x + dx, y + .48, -s, v, 1 + rand() * (p.cargo ? 9 : 6), (p.cargo ? -17 : -8) - rand() * 10,
          size, size, size, .57, i % 3 ? 0xffecd4 : 0xffffff)
      }
    }
    if (contents === 'mango') {
      for (let i = 0; i < 4 * amount; i++) harvest.spawn(x, y + .75, -s, (rand() - .5) * 10 + sign * 3,
        3 + rand() * 7, -13 - rand() * 10, .22, .29, .22, .73, i % 2 ? 0xffbb07 : 0xfc7f04)
    } else if (contents === 'gulal') {
      for (let i = 0; i < 20 * amount; i++) {
        bits.spawn(x, y + .67, -s, sign * 2 + rand() * 11 - 5.5, rand() * 9,
          -5 - rand() * 14, .094, .12, .09, .42, colour)
      }
      for (const side of [-1, 1]) {
        if (p.side && p.side !== side) continue
        const size = (fill ? 3.6 : 8) * (air.quiet ? .31 : 1)
        colours.spawn(x + side * .6, y + .89, -s, side * 9, 6, -8, size, size * 1.18, 1, .72, colour)
      }
    } else if (contents === 'flowers') {
      for (let i = 0; i < (fill ? 22 : 105) * amount; i++) {
        const r = .045 + rand() * .093
        florets.spawn(x + rand() - .5, y + .74, -s, (rand() - .5) * 10 + sign * 4, 2 + rand() * 8,
          -4 - rand() * 15, r, r * .52, r, .72 + rand() * .25, i % 3 ? 0xff7c06 : 0xffde14)
      }
    } else if (contents === 'water' || contents === 'melon') {
      const wet = contents === 'water'
      const high = wet && !fill
      for (let i = 0; i < (high ? 54 : 22) * amount; i++) {
        const side = sign * (2 + rand() * 8)
        const r = (p.cargo ? .065 : .032) + rand() * .092
        if (!wet && i % 3 === 0) {
          bits.spawn(x, y + .64, -s, side, 2 + rand() * 7, -14, .055, .1, .055, .5, 0x39151c)
        } else spray.spawn(x + rand() - .5, y + (high ? 1.24 : .6), -s, side, 1 + rand() * (high ? 11 : 6),
          (p.cargo ? -17 : -6) - rand() * 16, r, r * (high ? 4 : 1.9), r, .54, wet ? (i % 3 ? 0x59d7ff : 0xf1ffff) : i % 2 ? 0xff193d : 0xff5344)
      }
      if (high) {
        // The tank comes apart into painted staves.
        for (let i = 0; i < 6 * amount; i++) planks.spawn(x, y + 1, -s, sign * (3 + rand() * 7),
          3 + rand() * 6, -9 - rand() * 6, .42 + rand() * .4, .06, .13, .62, i % 3 ? 0x5fa7a4 : 0xc99a62)
        for (let i = 0; i < 4 * amount; i++) {
          clouds.spawn(x, y + .8, -s, sign * (3 + 2 * i), 3 + 2 * i, -8, 3.5, 5, 1, .57, i % 2 ? 0x86dcff : 0xffffff)
        }
      }
    } else {
      const cane = kind === 'bamboo'
      for (let i = 0; i < (wall ? 17 : 9) * amount; i++) {
        const dx = (rand() - .5) * (wall ? 4.1 : 1.36)
        const v = (dx * 5 + (wall ? Math.sign(dx) : sign) * 3) * force
        planks.spawn(x + dx, y + .39 + rand(), -s, v, 1 + rand() * 7, -6 - rand() * 13,
          cane ? .095 : .43 + rand() * .64, cane ? .82 + rand() : .15, .1 * p.thickness,
          .52, cane ? 0xffdf65 : i % 3 ? 0xd38a3e : 0xffdd88)
      }
    }
  }
  // Something big in the air: torn loose, hit again, and brought down.
  function fling(run: Run, cue: 'toss' | 'juggle' | 'slam', side: number, at: number, lift: number, heavy: boolean, item?: Thing) {
    const prop = run.fight?.prop, place = prop && run.fight!.place(run, prop)
    const s = cue === 'slam' ? at : run.at + (place?.ds ?? 3), x = cue === 'slam' ? side : run.x + (place?.x ?? 0)
    const px = bend(s) + x, py = cue === 'slam' ? run.ground(s, T.MathUtils.clamp(x, -6, 6)) + .3 + .3 * lift : run.ground(run.at, run.x) + run.y + (place?.y ?? 1)
    const big = .6 + .3 * run.size, forward = -run.speed * .82
    const dust = air.rain > .5 ? 0xaeb4ac : 0xd8bd97
    if (cue === 'slam') {
      if (heavy) ring(run, s, T.MathUtils.clamp(x, -5, 5), .2, 7 + 2 * run.size, 0xffd9a0)
      for (let i = 0; i < (heavy ? 12 : 6) * density; i++) {
        const a = i * 2.4
        clouds.spawn(px, py, -s, Math.cos(a) * 7, 1.5 + rand() * 2, Math.sin(a) * 6 + forward * .5, 1.5 * big, 1.2 * big, 1, .55, dust)
      }
    }
    const n = (cue === 'slam' ? heavy ? 46 : 20 : cue === 'toss' ? 20 : 16) * density
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, v = (cue === 'slam' ? 6 : 3.4) * (.6 + rand() * .9), dx = Math.cos(a) * v, dy = 2 + rand() * (cue === 'slam' ? 9 : 5), dz = Math.sin(a) * v + forward
      const r = (.06 + rand() * .11) * big
      if (item && i % 3 === 0) glitter.spawn(px, py, -s, dx * 1.5, dy, dz, .06, .1, .2, .4, i % 2 ? 0xe9fbff : 0xffd98a)
      else if (item) fragments.spawn(px, py, -s, dx, dy, dz, r, r * .5, r * 1.4, .7, [0xd8a32c, 0x3b4240, 0x8d9b98][i % 3])
      else if (i % 2) planks.spawn(px, py, -s, dx, dy, dz, .5 * big, .05 * big, .11 * big, .6, 0xffb069)
      else bits.spawn(px, py, -s, dx, dy, dz, .09 * big, .12 * big, .1 * big, .5, i % 3 ? 0xc98a4c : 0xffd9a0)
    }
  }

  // Chips, splinters and straw off whatever he has just gone through in the open.
  function havoc(run: Run, cue: string, mess: Mess | undefined, at: number, whole: boolean) {
    const here = bend(run.at), y = run.ground(run.at, 0), zero = run.distance - run.at, S = run.size
    if (cue === 'charge') {
      const { yaw } = run.field!, x = here + run.x, z = -run.at, dx = -Math.sin(yaw), dz = Math.cos(yaw)
      if (!run.field!.dash) return
      for (let i = 0; i < 9 * density; i++) clouds.spawn(x + dx * S * .4 + (rand() - .5) * S, y + .25, z + dz * S * .4 + (rand() - .5) * S, dx * (3 + rand() * 5) + rand() - .5, .6 + rand(), dz * (3 + rand() * 5) + rand() - .5,
        .8 + .5 * S, .6 + .36 * S, 1, .5, air.rain > .5 ? 0xaeb4ac : 0xd8bd97)
      return
    }
    if (!mess) return
    const x = here + mess.x, z = zero - mess.d, { dx, dd } = mess, shades = splinters[makes[mess.kind].good] ?? [0xb98a63, 0xe0c090, 0x7c5434]
    if (cue === 'flood') {
      for (let i = 0; i < 130 * density; i++) {
        const a = rand() * 6.28, v = (2 + rand() * 9) * (.5 + at * .1)
        spray.spawn(x + Math.cos(a) * .8, y + .6 + rand() * 2, z + Math.sin(a) * .8, Math.cos(a) * v, 3 + rand() * 9, Math.sin(a) * v, .1, .4, .1, .6 + rand() * .5, i % 3 ? 0x8fe0f2 : 0xf3ffff)
      }
      for (let i = 0; i < 10 * density; i++) clouds.spawn(x, y + .6, z, Math.cos(i * 2.4) * 6, 2, Math.sin(i * 2.4) * 6, 2.2, 1.8, 1, .6, 0xdff2f2)
      return
    }
    const long = cue === 'fell' ? makes[mess.kind].topples ?? 0 : 0, n = (cue === 'fell' ? 60 : whole ? 18 + 20 * at : 9) * density
    for (let i = 0; i < n; i++) {
      const u = rand() * long, r = .06 + rand() * (.07 + .04 * at), v = 3 + 2 * at
      const sx = x + dx * u + (rand() - .5) * at, sz = z - dd * u + (rand() - .5) * at, vx = dx * v * rand() + (rand() - .5) * 8, vz = -dd * v * rand() + (rand() - .5) * 8, c = shades[i % shades.length]
      if (i % 3) fragments.spawn(sx, y + .4 + rand() * at, sz, vx, 2 + rand() * (4 + 2 * at), vz, r, r, r, .6 + rand() * .5, c)
      else planks.spawn(sx, y + .4 + rand() * at, sz, vx, 2 + rand() * (4 + 2 * at), vz, r * 4, r * .5, r, .6 + rand() * .5, c)
    }
  }

  function emit(run: Run, { cue, item, piece, power, side = 1, at, tail, sweep, combo, lift = 0, heavy, boss, mess }: Event) {
    if (piece) return burst(run, piece)
    if (cue === 'gild' && item) {
      const x = bend(item.s) + obstacleX(item, item.s - run.at), y = run.ground(item.s, item.x) + (item.kind === 'arch' ? 2.8 : item.kind === 'low' ? .5 : 1.3)
      const wide = item.kind === 'rock' ? 1.3 : 4.6
      for (let i = 0; i < 26 * density; i++) {
        glitter.spawn(x + (rand() * 2 - 1) * wide, y + rand() * .5, -item.s + .8, (rand() - .5) * 5, 2 + rand() * 5, 2 + rand() * 3,
          .09, .13, .09, .5 + rand() * .3, i % 3 ? 0xffd24a : 0xfff6cf)
      }
      return
    }
    if (cue === 'ram' || cue === 'pound' || cue === 'topple' || cue === 'through') {
      const huge = cue !== 'pound', x = bend(run.at) + run.x, reach = run.at + 1.95 * run.size
      const y = run.ground(run.at, run.x) + (huge ? 2 : 1.1 * run.size)
      // In a crowd most of it lands on chickens, and they throw up feathers instead.
      const some = density * (!huge && run.finale?.state === 'mob' ? .3 : 1)
      for (let i = 0; i < (huge ? 120 : 26) * some; i++) {
        const dx = (rand() * 2 - 1) * (huge ? 9 : 1.6)
        bits.spawn(x + dx + side * (huge ? 0 : 1), y + rand() * (huge ? 9 : 1.5), -reach, dx * (huge ? .8 : 3), 1 + rand() * 9, 3 + rand() * 9,
          .1 + rand() * .16, .1 + rand() * .13, .12, .5 + rand() * .6, i % 3 ? 0xc9b8a4 : 0x8d7d70)
      }
      if (run.chapter === 2 && at && at > .5) for (let i = 0; i < (huge ? 150 : 40) * density; i++) {
        // The flood gate leaks before it goes.
        const dx = (rand() * 2 - 1) * 5
        spray.spawn(x + dx, y + rand() * 3, -reach - 1, dx, 2 + rand() * 6, 9 + rand() * 12, .09, .42, .09, .7, i % 3 ? 0x7fdcf5 : 0xf3ffff)
      }
      // Grit off the thing he hit, and dust from under his feet.
      for (let i = 0; i < (huge ? 40 : 12) * some; i++) {
        const dx = (rand() * 2 - 1) * (huge ? 7 : 1.4), r = .08 + rand() * .2
        fragments.spawn(x + dx + side * (huge ? 0 : 1), y + rand() * (huge ? 7 : 1), -reach, dx * 2, 1 + rand() * 6, 3 + rand() * 7, r, r, r, .5, i % 3 ? 0xb3a797 : 0x857767)
      }
      for (let i = 0; i < 7 * density; i++) clouds.spawn(x + (rand() * 2 - 1) * run.size, run.ground(run.at, run.x) + .3, -run.at - run.size * .6,
        (rand() * 2 - 1) * 5, .8 + rand(), 1 + rand() * 2, 1.2 + run.size * .6, .8 + run.size * .4, 1, .45, air.rain > .5 ? 0xaeb4ac : 0xd8bd97)
      return
    }
    if (run.field && (cue === 'wreck' || cue === 'fell' || cue === 'flood' || cue === 'charge' || cue === 'reveal')) return havoc(run, cue, mess, at ?? 1, !!heavy)
    const giant = cue === 'boss' ? run.flock?.boss : undefined
    if (giant && (boss === 'land' || boss === 'strike' || boss === 'miss' || boss === 'down')) {
      const hit = boss === 'strike', d = hit ? run.distance : giant.d, x = hit ? run.x : giant.x
      ring(run, run.at + d - run.distance, T.MathUtils.clamp(x, -5, 5), .2, 7 + giant.size, hit ? 0xff6a3d : 0xffd9a0)
      for (let i = 0; i < 16 * density; i++) {
        const a = i * 2.4
        clouds.spawn(bend(run.at) + x + Math.cos(a), run.ground(run.at, run.x) + .3, -(run.at + d - run.distance) + Math.sin(a), Math.cos(a) * 9, 1 + rand() * 2, Math.sin(a) * 7, 1.6, 1.1, 1, .6, air.rain > .5 ? 0xaeb4ac : 0xd8bd97)
      }
      return
    }
    if (cue === 'meteor' && at !== undefined) {
      const x = bend(at) + side, y = run.ground(at, T.MathUtils.clamp(side, -6, 6))
      for (let i = 0; i < 64 * density; i++) {
        const a = rand() * 6.28, v = 4 + rand() * 13
        bits.spawn(x, y + .6, -at, Math.cos(a) * v, 5 + rand() * 13, Math.sin(a) * v + 5, .18, .2, .18, .6 + rand() * .7, [0xff8a21, 0x5e3a28, 0xffd271][i % 3])
        if (i % 5 === 0) clouds.spawn(x, y + 1, -at, Math.cos(a) * 5, 3, Math.sin(a) * 4, 4.4, 4, 1, .95, 0x8a5b44)
      }
      return
    }
    if ((cue === 'grow' || cue === 'minute') && run.growth) {
      // He puts his weight down: dust rolls out along the road and the grit jumps.
      const { size } = run, x = bend(run.at) + run.x, y = run.ground(run.at, run.x), dust = air.rain > .5 ? 0xaeb4ac : 0xd8bd97
      for (let i = 0; i < 20 * density; i++) {
        const a = i / 20 / density * Math.PI * 2, v = (3.4 + rand()) * (.55 + size)
        clouds.spawn(x + Math.cos(a) * size * .5, y + .2 * size, -run.at + Math.sin(a) * size * .5, Math.cos(a) * v, .5 + .6 * size,
          Math.sin(a) * v - run.speed * .7, .6 + 1.15 * size, .4 + .75 * size, 1, .5 + .2 * rand(), dust)
      }
      for (let i = 0; i < 26 * density; i++) {
        const a = rand() * 6.3, v = 2 + rand() * 5 * Math.sqrt(size), r = (.03 + rand() * .06) * (.5 + .5 * size)
        fragments.spawn(x + Math.cos(a) * size, y + .1, -run.at + Math.sin(a) * size, Math.cos(a) * v, 2.5 + rand() * 4 * Math.sqrt(size),
          Math.sin(a) * v - run.speed * .8, r, r, r, .4, i % 3 ? 0x8f8577 : 0xc7b496)
      }
      return
    }
    if (cue === 'blocked' && run.growth) {
      // What he had put on comes back off him.
      const x = bend(run.at) + run.x, y = run.ground(run.at, run.x) + 1.2 * run.size
      for (let i = 0; i < 30 * density; i++) {
        const a = i * 2.4, v = 5 + rand() * 7
        if (i % 3) harvest.spawn(x, y, -run.at - run.size, Math.cos(a) * v, 5 + rand() * 6, Math.sin(a) * v - 6, .24, .3, .24, 1, i % 2 ? 0xffb924 : 0xff6a3a)
        else fragments.spawn(x, y, -run.at - run.size, Math.cos(a) * v, 4 + rand() * 7, Math.sin(a) * v - 6, .3, .3, .3, .9, 0xffe4c8)
      }
      for (let i = 0; i < 22 * density; i++) bits.spawn(x, y, -run.at - run.size, (rand() - .5) * 18, rand() * 9, -4, .1, .16, .1, .4, 0xff5a3c)
      return
    }
    if (cue === 'udaan' || cue === 'surfrun') {
      if (air.quiet) return
      const high = cue === 'udaan'
      for (let i = 0; i < (high ? 84 : 132) * density; i++) {
        const edge = i % 2 ? 1 : -1
        const s = run.at + rand() * 6
        const dx = run.x + edge * (.5 + rand() * 1.35)
        const r = .07 + rand() * .135
        florets.spawn(bend(s) + dx, run.ground(s, dx) + .12, -s, edge * (4 + rand() * 11),
          2 + rand() * 9, -run.speed * (.42 + rand() * .41), r, r * .67, r, .68,
          i % 3 ? 0xffad19 : 0xffde43)
      }
      return
    }
    if (cue === 'snap') {
      if (at === undefined || air.quiet) return
      const x = bend(at) + 3.82 * side, y = run.ground(at, 3.82 * side) + 3.66
      for (let i = 0; i < 36 * density; i++) {
        const dx = rand() * 7 - 3.5
        if (i % 4 === 0) planks.spawn(x, y, -at, dx, -rand() * 3, -9, .88, .08, .17, .54, 0xffb069)
        else florets.spawn(x, y, -at, dx, 4 * rand(), -12, .18, .13, .19, .61, i % 3 ? 0xff7518 : 0xffc64a)
      }
      return
    }
    if (cue === 'combo') {
      if (combo !== 'Chakri' && combo !== 'Double Whip') return
      // The wind off his tail, rolling out along the road with whatever was lying on it.
      const wet = air.rain > .5
      for (let i = 0; i < 34 * density; i++) {
        const a = i * 2.4, v = (5 + rand() * 4) * (.7 + .3 * run.size), cos = Math.cos(a), sin = Math.sin(a), r = 1.1 * run.size
        const x = bend(run.at) + run.x + cos * r, z = -run.at + sin * r, y = run.ground(run.at, run.x)
        if (i % 2) clouds.spawn(x, y + .3, z, (cos - .5 * sin * side) * v, .6, (sin + .5 * cos * side) * v - run.speed * .8, .8 + .7 * run.size, .5 + .45 * run.size, 1, .5, wet ? 0xaeb4ac : 0xd8bd97)
        else florets.spawn(x, y + .2, z, (cos - sin * side) * v * 1.3, 1.5 + rand() * 3, (sin + cos * side) * v - run.speed * .8, .1, .05, .1, .7, [0x8a6a3c, 0xb5602a, 0x6f7a3c][i % 3])
      }
      return
    }
    if (cue === 'toss' || cue === 'juggle' || cue === 'slam') return fling(run, cue, side, at ?? 0, lift, !!heavy, item)
    if (sweep) {
      if (sweep.blow === 'down' ? air.quiet : air.quiet || !sweep.target) return
      if (sweep.blow === 'down') {
        ring(run, run.at + 1, run.x, .2, sweep.strong ? 12 + 2 * run.size : 5 + 2 * run.size, sweep.strong ? 0xffd9a0 : 0xe8c79a)
        // The road jumps with him.
        for (let i = 0; i < (sweep.strong ? 46 : 22) * density; i++) {
          const a = i * 2.4, v = 4 + rand() * 7, r = (.05 + rand() * .09) * (.7 + .4 * run.size)
          fragments.spawn(bend(run.at) + run.x + Math.cos(a) * run.size, run.ground(run.at, run.x) + .1, -run.at - 1 + Math.sin(a) * run.size,
            Math.cos(a) * v, 3 + rand() * 6, Math.sin(a) * v - run.speed * .8, r, r, r, .55, i % 3 ? 0x8f8577 : 0xc7b496)
          if (i % 4 === 0) clouds.spawn(bend(run.at) + run.x + Math.cos(a) * run.size, run.ground(run.at, run.x) + .3, -run.at - 1,
            Math.cos(a) * 7, 1, Math.sin(a) * 5 - run.speed * .6, 1 + .8 * run.size, .7 + .5 * run.size, 1, .45, air.rain > .5 ? 0xaeb4ac : 0xd8bd97)
        }
      }
      if (!sweep.target) return
      const n = (sweep.heavy ? 42 : 20) * density
      for (let i = 0; i < n; i++) {
        const t = i / n, s = run.at + t * (sweep.target.s - run.at)
        const sign = sweep.landing && sweep.heavy && i % 2 ? -sweep.side : sweep.side
        const lateral = run.x + (sign * 4.65 - run.x) * Math.sin(t * Math.PI / 2)
        glitter.spawn(bend(s) + lateral, run.ground(s, lateral) + .41 + rand() * .48, -s, sign * 3, 1 + rand() * 4,
          -16 - rand() * 11, .067, .095, .42, .12 + .14 * t, i % 2 ? 0xffd75e : 0xfff4ca)
      }
      return
    }
    if (cue === 'land' && run.lines?.live && run.terrain === 'steps' && air.motion) {
      const ripple = ripples[run.at < 215 ? 0 : 1]
      ripple.born = run.time
      ripple.ring.position.set(bend(run.at) + run.x, run.ground(run.at, run.x) + .14, -run.at)
    }
    if (cue === 'clearBeam') return
    if (cue === 'tail') {
      if (tail !== 'bank' || !run.lines || air.quiet) return
      const colour = tailColours[run.lines.surface]
      const x = bend(run.at) + run.x, y = run.ground(run.at, run.x)
      for (let i = 0; i < 18 * density; i++) {
        const angle = i * 2.4
        glitter.spawn(x, y + .17, -run.at + 1, Math.cos(angle) * 9, 1 + rand() * 4, 4 + Math.sin(angle) * 4,
          .07, .11, .24, .32, colour)
      }
      return
    }
    if (cue === 'route' || cue === 'perfect' || cue === 'power' || cue === 'chain') {
      const line = cue === 'route' || cue === 'chain'
      const colour = cue === 'power' ? powerColours.Pralay : cue === 'chain' ? 0xff782d : 0xffda44
      const x = item?.x ?? run.x, s = item?.s ?? run.at
      for (let i = 0; i < (air.motion ? 40 : 8) * density; i++) {
        const a = i * 2.4, v = 4 + rand() * 8
        const dx = line ? (rand() - .5) * 1.9 : Math.cos(a)
        const dz = line ? rand() * -8 : Math.sin(a)
        bits.spawn(bend(s - dz) + x + dx, run.ground(s - dz, x) + .25, -s + dz, dx * v,
          2 + rand() * (cue === 'power' ? 13 : 6), line ? -22 : dz * v - 8, .088, .14, .2, .65,
          i % 3 ? colour : cue === 'power' ? 0x80faff : 0xfff7bd)
      }
      return
    }
    if (run.endless && !air.quiet && !run.nearCollapse) {
      const market = cue === 'break' && run.terrain === 'market' && run.kuan?.passed === 'bridge'
        && item?.kind === 'pots' && item.s >= 303
      const chain = cue === 'smash' && run.chain === 3
      const rang = cue === 'pass' && air.powder > .45
      if ((market || chain || rang || cue === 'milestone') && (rang || air.focus < .6)) {
        const s = market ? item.s : run.at + 9
        for (const sign of [-1, 1]) {
          if (market && sign !== Math.sign(item.x)) continue
          const size = market ? 4.6 : 9
          colours.spawn(bend(s) + sign * 6.4, run.ground(s, 0) + 2.3, -s, sign * 3, 5, 0,
            size, size * .94, 1, .95, sign < 0 ? 0xff0062 : 0xff7500, scenicRandom())
        }
      }
      if (cue === 'pass' || cue === 'timber' || cue === 'milestone' || cue === 'market') {
        const colour = cue === 'timber' ? 0xff8a26 : air.rain > .5 ? 0xb8f3ff : air.night > .5 ? 0x8affdb : 0xff5942
        const count = cue === 'pass' ? 32 : 64
        for (let i = 0; i < count * density; i++) {
          const sign = i % 2 ? 1 : -1, s = run.at + 2 + scenicRandom() * 11
          const x = sign * (5.75 + scenicRandom() * 1.55)
          const size = (rang ? .085 : .041) + scenicRandom() * .076
          glitter.spawn(bend(s) + x, run.ground(s, x) + .74, -s, sign * 2.9 + air.wind, 3 + scenicRandom() * 6,
            -4, size, size * .74, size * 1.66, .74, rang ? (sign < 0 ? 0xff00a3 : 0xffd000) : colour, scenicRandom())
        }
      }
    }
    if (run.petals && (cue === 'stomp' || cue === 'smash' || cue === 'shatter' || cue === 'pail')) {
      for (let i = 0; i < 26 * density; i++) {
        const a = i * 2.4, v = 2 + rand() * 5
        petals.spawn(bend(run.at) + run.x, run.ground(run.at, run.x) + .85, -run.at - 1.6,
          Math.cos(a) * v, 2 + rand() * 6, Math.sin(a) * v - 3, .17, .045, .1, .8, i % 2 ? 0xff6920 : 0xffcf29)
      }
    }
    if (cue === 'swing' || cue === 'jugaad' || cue === 'pail') return
    if (cue === 'roll' || cue === 'axle' || cue === 'chime' || cue === 'surge' || cue === 'roar' || cue === 'warning' ||
      cue === 'miss' || cue === 'bound' || cue === 'timber' || cue === 'tumble' || cue === 'pass' || cue === 'graze' || cue === 'span') return
    if (cue === 'splash') {
      for (let i = 0; i < 65 * density; i++) {
        const a = i * 2.4
        bits.spawn(bend(run.at) + run.x + Math.sin(a), run.ground(run.at, run.x) + .2, -run.at + Math.cos(a),
          12 * Math.sin(a), 3 + rand() * 10, 8 * Math.cos(a) - 4, .1, .35, .09, .58, i % 2 ? 0xb4faff : 0x58d3f7)
      }
      return
    }
    if (cue === 'wish') {
      for (let i = 0; i < 70 * density; i++) {
        const angle = i * 2.4
        bits.spawn(bend(run.at) + run.x, run.ground(run.at, run.x) + run.y + 1.5 * run.size, -run.at - run.size * 1.7,
          9 * Math.sin(angle), 12 * rand() - 4, 5 * Math.cos(angle), 0.11, 0.19, 0.12, 0.72,
          [0xef7fff, 0xffed9c, 0x8f83ff][i % 3])
      }
      return
    }
    if (cue === 'splinters' && item) {
      const x = bend(item.s), y = run.ground(item.s, 0)
      for (let i = 0; i < 10 * density; i++) {
        const dx = (rand() - 0.5) * 2.45
        planks.spawn(x + dx, y + 0.75 + rand(), -item.s, -dx * 4 + 6, rand() * 2, -46,
          0.09, 0.09, 1.7, 0.24, 0xffd967)
      }
      return
    }
    if (cue === 'break' && item) {
      if (item.gold && item.kind !== 'rock') {
        // Spikes and gantries span the road, so they go up across all of it.
        const high = item.kind === 'arch', y = run.ground(item.s, 0) + (high ? 2.4 : .3)
        for (let i = 0; i < 34 * density; i++) {
          const dx = (rand() * 2 - 1) * 5.4, v = dx * 2.2
          if (i % 2) metal.spawn(bend(item.s) + dx, y + rand() * .8, -item.s, v, 3 + rand() * 9, -7 - rand() * 12, .5 + rand() * .9, .11, .3, .8, high ? 0xb0a394 : 0x55504c)
          else planks.spawn(bend(item.s) + dx, y + rand(), -item.s, v, 2 + rand() * 8, -6 - rand() * 10, .7 + rand(), .13, .12, .7, 0xe6ad6c)
          if (i % 4 === 0) clouds.spawn(bend(item.s) + dx, y, -item.s, v * .4, 2, -5, 2.6, 2.3, 1, .6, 0xd9c5a8)
        }
        return
      }
      if (item.vehicle || item.train || (item.gold && run.chapter !== 2)) {
        const x = bend(item.s) + item.x, y = run.ground(item.s, item.x)
        if (run.smash && !air.quiet) for (const sign of [-1, 1]) {
          tires.spawn(x + sign, y + .48, -item.s, sign * 5, 6 + rand() * 3, -18, 1, 1, 1, .96, 0xf2e9db)
          metal.spawn(x, y + .93, -item.s, sign * 6, 5, -13, 1.1, .1, .8, .72, 0x7c878c)
        }
        for (let i = 0; i < 23 * density; i++) {
          const dx = (rand() * 2 - 1) * item.half, v = dx * 6 + side * 2
          const h = y + .42 + rand() * (item.train ? 2.6 : 1.2)
          metal.spawn(x + dx, h, -item.s, v, 2 + rand() * 8, -4 - rand() * 11, .31 + .62 * rand(),
            .077, .26 + .24 * rand(), .72, [0x4b7a7a, 0xc08a3c, 0x9aa5a8, 0x4a4648][i % 4])
          bits.spawn(x + dx, h, -item.s, v * 1.5, 2 + rand() * 11, -10, .07, .26, .14, .47, 0xb5f6ff)
          if (i < 6) clouds.spawn(x + dx, h, -item.s, v * .5, 3, -6, 2.55, 2.78, 1, .58, 0xd1c9b7)
        }
        return
      }
      const clay = item.kind === 'pots' || item.kind === 'jars'
      const fruit = item.kind === 'stall' || item.kind === 'cart' || (item.kind === 'barrow' && !item.fan)
      const cart = fruit || item.kind === 'wagon' || item.kind === 'barrow'
      const x = bend(item.s) + item.x, y = run.ground(item.s, item.x)
      if (item.fan) {
        for (let i = 0; i < (clay ? 11 : 18) * density; i++) {
          const dx = (rand() - .5) * (clay ? 1 : 2.8), size = .18 + rand() * .22
          fragments.spawn(x + dx, y + (clay ? .58 : 1.82), -item.s, dx * 6 + side * 3, rand() * 7,
            -9 - rand() * 10, size, size, size, .66, i % 3 ? 0xffe4c8 : 0xffffff)
        }
        if (clay) return
      }
      if ((run.smash || run.cargo) && clay) {
        for (const sign of [-1, 1]) burst(run, { kind: 'clay', x: item.x + sign * .45, s: item.s, side: sign,
          fill: run.inPool ? 'water' : sign < 0 ? 'flowers' : 'mango', thickness: 1, broken: true, lift: 0, index: 0 })
        return
      }
      const height = item.kind === 'tower' ? 4.7 : item.kind === 'stall' ? 2.7 : 1.55
      if (!run.newYear && fruit) {
        for (let i = 0; i < 15 * density; i++) {
          const r = 0.16 + rand() * .12
          harvest.spawn(x + rand() * 2 - 1, y + 1.52, -item.s, (rand() - .5) * 14 + side * 2,
            -2 + rand() * 8, -14 - rand() * 11, r, r * 1.25, r, .92, i % 2 ? 0xffb924 : 0xff8722)
        }
      }
      for (let i = 0; i < (cart ? 20 : 12) * density; i++) {
        const offset = (rand() * 2 - 1) * item.half
        const direction = offset * 5 + side * 3.7
        if (item.kind === 'stack') {
          planks.spawn(x + offset, y + rand() * 2, -item.s, direction, 3 + rand() * 7, -7 - rand() * 8,
            1.45, .27, .28, .65, 0xda944c)
          continue
        }
        planks.spawn(x + offset, y + 0.64 + rand() * (height - .55), -item.s, direction, 1 + rand() * 6, -3 - rand() * 7,
          clay ? 0.19 : cart ? 0.77 : 0.115, clay ? 0.13 : cart ? 0.22 : 0.96, 0.1, 0.58 + rand() * 0.3,
          clay ? 0xff8653 : cart ? 0xffdda3 : 0xffe36a)
        petals.spawn(x + offset, y + 0.6, -item.s, direction * 1.4, rand() * 6.6, -rand() * 6,
          0.078, 0.025, 0.052, 0.68, i % 2 ? 0xffb300 : 0xff650e)
      }
      return
    }
    if (cue === 'stomp' || cue === 'shatter') {
      const tidal = run.safar && run.inPool
      const x = bend(run.at) + run.x, y = tidal ? poolHeight(run) : run.ground(run.at, run.x)
      const name = run.powerName
      wave.material.color.setHex(run.inPool ? 0x93fff6 : name ? powerColours[name] : 0xffc955)
      wave.position.set(x, y + 0.17, -run.at)
      wave.rotation.x = -Math.PI / 2 + Math.atan((run.ground(run.at + 2, run.x) - run.ground(run.at - 2, run.x)) / 4)
      life = 1
      quake = 0
      for (let i = 0; i < 48 * density; i++) {
        const a = i * 2.4, xSpeed = Math.cos(a) * run.reach, zSpeed = Math.sin(a) * run.reach
        bits.spawn(x, y + 0.09, -run.at, xSpeed * 4, 1 + rand() * (tidal ? 11 : 5), zSpeed * 4,
          0.07, tidal ? .36 : .12, 0.06, 0.3 + rand() * 0.31, tidal ? 0xa3f4ff : i % 3 ? 0xffbc26 : 0xfffaaf)
        if (i % 2) clouds.spawn(x, y + 0.17, -run.at, xSpeed * 2.8, 1.7, zSpeed * 2.8,
          2.9, 1.27, 1, 0.48, (run.flooded && wet(run.at)) || run.inPool ? 0xbcefff : 0xf5c385)
      }
      return
    }
    const bite = cue === 'bite'
    const gate = cue === 'smash'
    const leaf = cue === 'rustle'
    const step = cue === 'step'
    const water = (run.flooded && wet(run.at) > 0.2) || run.inPool
    if (cue === 'duck' || cue === 'jump' || cue === 'dive') return
    const x = bend(run.at) + run.x + (step ? (Math.floor(run.stride * 2) % 2 ? -1 : 1) * 0.29 * run.size : 0)
    const y = run.ground(run.at, run.x) + (bite ? 1.52 * run.size + run.y : 0.08)
    const z = -run.at + (bite ? -1.72 * run.size : 0)
    const celebration = cue === 'lantern' || cue === 'finish' || cue === 'minute' || cue === 'cascade' || cue === 'shortcut' || cue === 'milestone'
    if (gate || cue === 'blessing' || celebration || ((step || cue === 'land' || cue === 'glide') && water)) {
      for (let i = 0; i < (step ? 5 : celebration ? 46 : 23) * density; i++) {
        const side = i % 2 ? -1 : 1
        petals.spawn(x + side * rand(), y + (gate ? 1.2 : 0.22), z, side * (rand() * 5 + 1),
          rand() * 4.8 + 1.6, 1.1 - rand() * 3.1, 0.083, 0.014, 0.046, 0.48 + rand() * 0.29,
          i % 3 ? 0xff9d0e : 0xffdc40)
      }
    }
    if (gate && item) {
      for (let i = 0; i < 28 * density; i++) {
        const side = i % 2 ? 1 : -1
        planks.spawn(bend(item.s) + item.x + side * rand() * 2.25, y + rand() * 2.4, -item.s,
          side * (4 + rand() * 12), 1 + rand() * 9, -1 - rand() * 9,
          0.38 + rand() * 1.31, 0.068 + rand() * 0.27, 0.088, 0.63 + rand() * 0.43, 0xffdeab)
      }
    }
    const magic = celebration || cue === 'torch' || cue === 'sprint' || cue === 'moon' || cue === 'crown' || cue === 'blessing' || cue === 'blocked' || cue === 'shield'
    const name = run.powerName
    const color = power ? tint.set(powers[power].color).getHex() : cue === 'blocked' ? 0x86ffac
      : name && step ? powerColours[name]
      : cue === 'moon' || run.monsoon ? 0x76edff : cue === 'crown' || run.sprinting ? 0xffc548
      : bite ? (item?.kind === 'guava' ? 0xff4b28 : 0xffc21c)
      : leaf ? 0x8cbc27 : gate ? 0xffab4d : water ? 0xc6f9ff : 0xc3854c
    const count = step ? (water || run.sprinting ? 18 : 8) : bite ? 12 : gate ? 68 + (run.combo - 1) * 7 : magic ? 59 : 36
    for (let i = 0; i < count * density; i++) {
      const r = (leaf ? 0.088 : 0.021) + rand() * 0.041
      const side = rand() - 0.5
      const launch = cue === 'torch' || celebration
      bits.spawn(launch ? bend(run.at) + Math.sign(side) * 5.54 : x + side,
        y + (launch ? 2.76 : magic ? rand() : 0), z, side * (gate ? 21 : water ? 12 : 8),
        rand() * (gate || magic ? 10 : step && !water ? 2.5 : 5.2),
        rand() * 5 - (gate ? 6 : 0.8), r, r * (water ? 1.3 : 0.51), r * (run.sprinting ? 2.6 : 1.72),
        0.21 + rand() * 0.46, color)
    }
    if (!bite && !magic) for (let i = 0; i < (step ? 3 : 11) * density; i++) {
      const r = (0.8 + rand()) * (step ? 0.66 + 0.23 * run.size : 1.58)
      clouds.spawn(x + (rand() - 0.5) * (step ? 0.58 : 3.8), y, z, (rand() - 0.5) * 3, rand() * 1.8, 1 + rand(),
        r, r, 1, 0.29 + rand() * 0.42, water ? 0xd4fcff : 0xffcc8c)
    }
  }
  return {
    emit,
    setBudget(low: boolean) { density = low ? 0.52 : 1 },
    update(dt: number, run: Run, reduced: boolean) {
      trails(run, reduced)
      const line = run.lines
      const flow = run.udaan
      if (flow && !air.quiet && dt > 0 && (flow.streak > .1 || flow.soaring || flow.loaded)) {
        const high = flow.soaring || flow.loaded
        const rate = high ? 74 : 132 * flow.streak
        for (let i = 0; i < dt * density * rate; i++) {
          const side = rand() > .5 ? 1 : -1
          const s = run.at + (high ? 2 - rand() * 3 : 5 + rand() * 14)
          const dx = high ? run.x + side * (.31 + rand() * .7) * run.size : side * (4.2 + rand() * .86)
          const y = high ? run.ground(run.at, run.x) + run.y + .45 * run.size : run.ground(s, dx)
          if (high) florets.spawn(bend(s) + dx, y, -s, side * (1 + rand() * 3), 1 + rand() * 3,
            -8, .11, .07, .11, .55, flow.loaded ? 0x79eed4 : 0xffc128)
          else glitter.spawn(bend(s) + dx, y + .26 + rand() * .93, -s, side * .8, 0, 12,
            .035, .028, .83 + rand() * 1.36, .23, i % 2 ? 0xffca47 : 0xffecad, .5)
        }
      }
      for (const { ring, born } of ripples) {
        const t = (run.time - born) / .52
        ring.visible = !reduced && !!line?.live && t >= 0 && t < 1
        if (ring.visible) {
          ring.scale.setScalar(.5 + 3.1 * t)
          ring.material.opacity = .68 * (1 - t)
        }
      }
      if (reduced || (run.level === 29 && run.storyDistance > 1675)) trail.reset()
      else if (swinging(run) === 'up' && !run.hit && !run.finished) trail.draw(run, snout(tip), true)
      else if (line && (line.move || line.live || swinging(run) || (run.cargo && run.time - run.cargo.swung < .32)) &&
        !run.diving && !run.nearCollapse && !run.hit && !run.finished) {
        tailTip(tip)
        const scrape = line.live && !run.y && !swinging(run) && (!run.cargo || run.time - run.cargo.swung >= .32)
        if (scrape) {
          const s = -tip.z
          tip.y = run.ground(s, tip.x - bend(s)) + .11
          if (run.inPool) tip.y = Math.max(tip.y, poolHeight(run) + .09)
        }
        trail.draw(run, tip, !!swinging(run) && !line.live)
        if (dt > 0 && (scrape || line.move === 'chakri') && rand() < dt * 42 * density) {
          const kind = line.move === 'chakri' ? 'flowers' : line.surface
          const dust = kind === 'water' ? spray : kind === 'metal' ? glitter : kind === 'flowers' ? florets : bits
          dust.spawn(tip.x, tip.y, tip.z, (rand() - .5) * 5, 1.5 + rand() * 2.7, 3 + rand() * 3,
            .077, kind === 'metal' ? .036 : .11, kind === 'metal' ? .32 : .066, .34, tailColours[kind])
        }
      } else trail.draw(run, undefined)
      if (run.cargo && !air.quiet && dt > 0) for (const { load, front, heavy, delayUntil } of run.cargo.waves) {
        if (!heavy || delayUntil !== undefined || load.bonus === 'sling') continue
        const side = load.side, x = bend(front) + side * 4.15, y = run.ground(front, side * 4.15)
        const water = load.reaction === 'water'
        if (water) clouds.spawn(x, y + .47, -front, side * 3, 2, -19, 2, 1.8, 1, .27, 0xaeecff)
        for (let i = 0; i < dt * density * (water ? 280 : 90); i++) {
          if (water) spray.spawn(x, y + .38, -front, side * (rand() * 9 - 2), 4 + rand() * 6, -26,
            .075, .4, .075, .46, i % 2 ? 0x68dcff : 0xe7ffff)
          else glitter.spawn(x, y + .18, -front, side * (rand() * 5 - 2), 1 + rand() * 4, -17,
            .06, .12, .22, .26, i % 2 ? 0xff7825 : 0xffe997)
        }
      }
      if (dt > 0 && (run.nearCollapse || run.nearWell) && !run.hit && !run.finished) {
        const s = run.at - run.trailLead
        for (let i = 0; i < dt * density * (reduced ? 40 : 138); i++) {
          const side = (rand() - 0.5) * 10
          const x = bend(s) + side, y = run.ground(s, side)
          bits.spawn(x, y, -s, side * 0.4, 1 + rand() * 4, 1, 0.46, 0.32, 0.43, 0.68, 0x794327)
          clouds.spawn(x, y, -s, side, 2.5, -2, 2.1, 1.4, 1, 0.44, 0xe89a4a)
        }
        // The chase camera can't see the falling edge. Carry its dust up both shoulders.
        if (!reduced && rand() < dt * density * 24) {
          const pressure = 1 - run.trailLead / approachLead
          const at = run.at + pressure * 5 + rand() * 2
          for (const side of [-1, 1]) {
            const offset = side * (4.6 + rand() * 0.6)
            const x = bend(at) + offset, y = run.ground(at, offset)
            clouds.spawn(x, y, -at, side, 2 + pressure * 4, -3, 1.5, 1 + pressure * 2, 1, 0.42, 0xe59849)
            bits.spawn(x, y, -at, side * 2, 2 + rand() * 5, -1, 0.25, 0.32, 0.23, 0.5, 0x834829)
          }
        }
      }
      const wheel = run.wheel
      if (dt > 0 && run.flooded && !reduced && Math.abs(run.at - ford) < 19) {
        const height = run.reverseFalls ? 3.85 : 2.65
        for (let i = 0; i < 330 * density * dt; i++) {
          const side = i % 2 ? 1 : -1
          const s = run.at + rand() * 8
          if (Math.abs(s - ford) > 8.7) continue
          const x = bend(s) + run.x * 0.25 + side * 3.8
          bits.spawn(x, surface + height - 0.45, -s, side * (rand() - 0.78) * 3,
            rand() * 5, -2, 0.063, 0.12, 0.055, 0.44, i % 3 ? 0xf1ffff : 0x87e5ff)
          if (run.reverseFalls && i % 2) {
            bits.spawn(bend(ford) - 8.2 + rand(), surface + rand() * 1.8, -ford + rand() * 7 - 3.5,
              rand() * 2, 15 + rand() * 9, 0, 0.08, 0.38, 0.08, 0.76, 0xc6f8ff)
          }
        }
      }
      if (wheel?.onLine && !run.hit) {
        const x = bend(wheel.s) + wheel.x, y = run.ground(wheel.s, wheel.x)
        for (let i = 0; i < 6 * density; i++) {
          const spray = run.flooded && i % 2 && wet(wheel.s)
          bits.spawn(x + rand() * 0.8 - 0.4, y + 0.24, -wheel.s, rand() * 5 - 2.5, rand() * 6.5, rand() * 3,
            0.06, 0.06, 0.24, 0.23, spray ? 0xe8ffff : 0xffc111)
        }
      }
      life = Math.max(0, life - dt * (quake ? 2 : 2.8))
      wave.visible = life > 0
      wave.scale.setScalar((1 - (quake ? life * life : life ** 3)) * (quake || run.reach))
      wave.material.opacity = life * (quake ? .42 : .85)
      if (air.quiet) {
        colours.reset()
        glitter.reset()
      }
      // Pots can break right at the seam.
      const wrap = (!!run.smash || !!run.cargo) && run.lap === lap + 1 && run.at < 6
      lap = run.lap
      for (const p of pools) p.move(dt, run, wrap)
      ward.visible = !run.growth && (run.guarded > 0 || (!run.newYear && (!!run.ranks.guard || run.rampage)))
      if (ward.visible) {
        ward.position.set(bend(run.at) + run.x, run.ground(run.at, run.x) + run.y + 1.08 * run.size, -run.at)
        ward.scale.set(1.47, 1.44, 2.67).multiplyScalar(run.size + 0.35 * Math.max(0, 0.7 - run.guarded))
        ward.material.uniforms.strength.value = run.guarded ? run.guarded * (run.newYear ? 1.48 : .84) : run.rampage ? .38 : run.smash ? .077 : .14
      }
    },
    clear() {
      life = 0
      lap = -1
      trail.reset()
      for (const ripple of ripples) ripple.born = -1
      for (const p of pools) p.reset()
    },
  }
}
