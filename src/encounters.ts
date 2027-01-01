import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { groundNormal, type buildTrail } from './ground'
import type { Kit } from './materials'
import { createValley, valleyProps } from './valley'
import { createCrossings } from './crossings'
import { smashProps } from './smashProps'
import { vehicleAt } from './bill'
import { looks } from './biome'
import { chapters, type Biome } from './safar'
import { placeAt, type Street } from './street'
import { clamp, action, bend, breakable, bridge, bridgeEdge, ford, length, lip, obstacleX, obstacleYaw, powers, surface,
  type Power, type Run, type Thing } from './run'

export function halo() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const shade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  shade.addColorStop(0, '#ffffff')
  shade.addColorStop(0.33, '#ffffffb0')
  shade.addColorStop(1, '#ffffff00')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, 64, 64)
  return new T.CanvasTexture(canvas)
}

function fruit(red: boolean, glow: T.Texture, freckles: T.Texture) {
  const group = new T.Group()
  const flesh = new T.SphereGeometry(0.43, 20, 14)
  const { position } = flesh.attributes
  const colors = []
  const top = new T.Color(red ? 0xff9791 : 0xffec34)
  const bottom = new T.Color(red ? 0xd51437 : 0xff5d04)
  for (let i = 0; i < position.count; i++) {
    const h = position.getY(i)
    const mix = T.MathUtils.smoothstep(h + position.getX(i) * 0.4, -0.24, 0.38)
    colors.push(...bottom.clone().lerp(top, mix).toArray())
    if (!red) position.setX(i, position.getX(i) * (1 + h * 0.34) + 0.075 * Math.sin(h * 4))
  }
  flesh.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  flesh.computeVertexNormals()
  const skin = new T.MeshStandardMaterial({
    vertexColors: true, map: freckles, bumpMap: freckles, bumpScale: 0.018,
    emissive: red ? 0x63060e : 0x742800, roughness: 0.43,
  })
  const body = new T.Mesh(flesh, skin)
  body.scale.y = red ? 1 : 1.23
  body.rotation.z = 0.31
  body.castShadow = true
  const leaves = new T.MeshLambertMaterial({ color: 0x6ab317, emissive: 0x203306 })
  const crown: T.BufferGeometry[] = [-1, 1].map(i => new T.SphereGeometry(1, 10, 6)
    .scale(0.285, 0.052, 0.122).rotateZ(i * 0.48).rotateY(i * 0.36).translate(i * 0.17, 0.52, 0))
  crown.push(new T.CylinderGeometry(0.017, 0.032, 0.24, 6).rotateZ(0.26).translate(-0.025, 0.51, 0))
  group.add(new T.Mesh(mergeGeometries(crown), leaves))
  const sprite = new T.Sprite(new T.SpriteMaterial({
    color: red ? 0xff5d40 : 0xffc225, map: glow, transparent: true, opacity: 0.31,
    depthWrite: false, blending: T.AdditiveBlending,
  }))
  sprite.scale.set(2.14, 2.14, 1)
  sprite.position.z = -0.22
  group.add(body, sprite)
  return group
}

function wishGrape(glow: T.Texture, freckles: T.Texture) {
  const group = new T.Group()
  const orb = new T.SphereGeometry(0.88, 24, 18).scale(1, 1.14, 1)
  const colors = []
  const tint = new T.Color(), blush = new T.Color(0xf195ff)
  for (let i = 0; i < orb.attributes.position.count; i++) {
    const y = orb.attributes.position.getY(i)
    colors.push(...tint.setHex(0x4714a8).lerp(blush, (y + 1) ** 3 / 8).toArray())
  }
  orb.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const skin = new T.MeshStandardMaterial({
    vertexColors: true, emissive: 0x4f0b95, roughness: 0.23, bumpMap: freckles, bumpScale: 0.012,
  })
  const leaves = new T.MeshStandardMaterial({ color: 0x96ed52, emissive: 0x185d16 })
  const vine = new T.CatmullRomCurve3([
    new T.Vector3(0, 0.85, 0), new T.Vector3(-0.13, 1.39, 0), new T.Vector3(-0.5, 1.5, 0),
    new T.Vector3(-0.62, 1.29, 0), new T.Vector3(-0.46, 1.25, 0),
  ])
  const gold = new T.MeshBasicMaterial({ color: 0xffe689 })
  const stars = []
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6
    stars.push(new T.OctahedronGeometry(0.1).scale(0.7, 1.65, 0.7).translate(0, 1.67, 0).rotateZ(a))
  }
  const aura = new T.Sprite(new T.SpriteMaterial({
    map: glow, color: 0xcf5eff, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  }))
  aura.scale.setScalar(5.8)
  aura.position.z = -0.45
  group.add(new T.Mesh(orb, skin), new T.Mesh(mergeGeometries([
    new T.TubeGeometry(vine, 16, 0.057, 6),
    new T.SphereGeometry(1, 14, 8).scale(0.57, 0.21, 0.1).rotateZ(0.42).translate(0.37, 1.19, 0),
  ]), leaves), new T.Mesh(mergeGeometries([...stars, new T.TorusGeometry(1.67, 0.023, 6, 56).toNonIndexed()]), gold), aura)
  return group
}

function pigment(map: T.Texture, color: number, detail: T.Texture) {
  return new T.MeshStandardMaterial({
    map, color, normalMap: detail, normalScale: new T.Vector2(0.44, 0.44),
    alphaTest: 0.36, roughness: 0.74, emissiveMap: map, emissive: color, emissiveIntensity: 0.47,
  })
}

function mark(move: NonNullable<ReturnType<typeof action>>, gold: T.Material, red: T.Material, arrows: T.Material) {
  if (move === 'smash') return new T.Mesh(new T.PlaneGeometry(3.14, 2.17).translate(0, 1.42, 0.36), gold)
  if (move === 'left' || move === 'right') {
    return new T.Mesh(new T.PlaneGeometry(1.81, 1.81).translate(0, 1.3, 1.06), red)
  }
  const down = move === 'duck'
  const chevrons = [-2, -1, 0, 1, 2].map(i => new T.PlaneGeometry(down ? 1.02 : 0.89, down ? 0.76 : 0.56)
    .rotateZ(down ? Math.PI : 0).translate(i * (down ? 2.1 : 1.1), down ? 2.85 : 0.31, down ? 0.74 : 0.59))
  return new T.Mesh(mergeGeometries(chevrons), arrows)
}

function lotus(blue: boolean) {
  const petals = []
  const root = new T.Group()
  const tip = new T.Color(blue ? 0xcfffff : 0xffebeb)
  const base = new T.Color(blue ? 0x0462aa : 0xbc0d54)
  for (let i = 0; i < 22; i++) {
    const inner = i >= 12
    const petal = new T.SphereGeometry(1, 9, 8)
    const { position } = petal.attributes
    const colors = []
    for (let j = 0; j < position.count; j++) {
      const y = position.getY(j)
      const x = position.getX(j) * (1 - 0.6 * y)
      position.setXYZ(j, x * 0.17, y * 0.423, position.getZ(j) * 0.055 + x * x * 0.076 + y * y * 0.042)
      colors.push(...base.clone().lerp(tip, (y + 1) * 0.48).toArray())
    }
    petal.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    petal.computeVertexNormals()
    petals.push(petal.rotateX(inner ? 0.5 : 1.18).translate(0, inner ? 0.12 : -0.086, inner ? 0.21 : 0.36)
      .rotateY(i * Math.PI * 2 / (inner ? 10 : 12)))
  }
  const crystal = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, emissive: blue ? 0x064677 : 0x820e47 })
  const heart = new T.Mesh(new T.SphereGeometry(0.132, 12, 9), new T.MeshStandardMaterial({ color: 0xffce50, emissive: 0xbd670b }))
  heart.position.y = 0.34
  root.add(new T.Mesh(mergeGeometries(petals), crystal), heart)
  if (blue) {
    const pad = new T.Mesh(new T.CircleGeometry(0.87, 26, 0.18, 5.86), new T.MeshStandardMaterial({ color: 0x397141 }))
    pad.rotation.x = -Math.PI / 2
    pad.position.y = -0.19
    root.add(pad)
  }
  return root
}

function relic(key: Power, glow: T.Texture, maps: Record<string, T.Texture>, brass: T.Material) {
  const group = new T.Group()
  if (key === 'wind') {
    const quill = new T.PlaneGeometry(0.92, 2.27, 12, 16)
    const { position } = quill.attributes
    for (let i = 0; i < position.count; i++) {
      position.setZ(i, position.getY(i) ** 2 * 0.21 - Math.abs(position.getX(i)) * 0.48)
    }
    quill.computeVertexNormals()
    const feather = new T.Mesh(quill, new T.MeshStandardMaterial({
      map: maps.feather, emissive: 0x57cdec, emissiveMap: maps.feather, roughness: 0.29,
      alphaTest: 0.36, side: T.DoubleSide, bumpMap: maps.feather, bumpScale: 0.028,
    }))
    feather.rotation.z = -0.51
    group.add(feather)
  } else if (key === 'lotus') {
    const flower = lotus(false)
    flower.scale.setScalar(1.33)
    flower.rotation.x = 0.59
    group.add(flower)
  } else {
    const cap = new T.CircleGeometry(0.87, 40)
    cap.attributes.position.setZ(0, 0.29)
    cap.computeVertexNormals()
    const shield = new T.Mesh(cap, new T.MeshStandardMaterial({
      map: maps.dhal, normalMap: maps.dhalNormal, roughness: 0.41, metalness: 0.18,
      emissiveMap: maps.dhal, emissive: 0x36bc47,
    }))
    const gem = new T.Mesh(new T.IcosahedronGeometry(0.141, 1),
      new T.MeshStandardMaterial({ color: 0x71ea50, emissive: 0x268802, roughness: 0.13, flatShading: true }))
    gem.position.z = 0.29
    group.add(shield, gem, new T.Mesh(new T.TorusGeometry(0.851, 0.039, 7, 40), brass))
  }
  const aura = new T.Sprite(new T.SpriteMaterial({
    map: glow, color: powers[key].color, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.52,
  }))
  aura.position.z = -0.25
  aura.scale.setScalar(3.25)
  group.add(aura)
  return group
}

export function bellShape() {
  const profile = [[0.03, 0.55], [0.21, 0.49], [0.32, 0.24], [0.36, 0.05], [0.53, -0.21], [0.55, -0.31], [0.48, -0.34]]
  return mergeGeometries([
    new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x, y)), 18),
    new T.SphereGeometry(0.15, 12, 8).translate(0, -0.37, 0),
    new T.TorusGeometry(0.52, 0.046, 5, 18).rotateX(Math.PI / 2).translate(0, -0.26, 0),
    new T.TorusGeometry(0.108, 0.035, 5, 12).translate(0, 0.58, 0),
  ])
}

function causeway(models: T.Group, kit: Kit, maps: Record<string, T.Texture>, trail: ReturnType<typeof buildTrail>) {
  const group = new T.Group()
  const wood = kit.Wood.clone()
  // Each bridge gets its own pair of cracks, leaving the route markings and missing planks intact.
  wood.onBeforeCompile = shader => trail.warnOnTrail(shader,
    'vec3(position.x * 10.8, -(instanceMatrix * vec4(position, 1.)).z, max(0., normal.y))')
  const planks = new T.InstancedMesh(new T.BoxGeometry(1, 0.24, 1), wood, 96)
  const trim = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial({
    map: maps.alloy, bumpMap: maps.alloy, bumpScale: .017, roughness: .65, metalness: .19,
  }), 192)
  const rims = new T.InstancedMesh(new T.BoxGeometry(0.14, 0.18, 1.04),
    new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.64, emissive: 0x281507 }), 192)
  const marker = new T.Mesh(new T.PlaneGeometry(2.16, 1.7), pigment(maps.arrows, 0xff5626, maps.stoneNormal))
  const express = new T.Mesh(mergeGeometries([-1, 1].flatMap(side => [0, 1].map(j =>
    new T.PlaneGeometry(1.31, .34).rotateZ(-side * .48).translate(side * .52, j * 1.04, 0)))),
  new T.MeshBasicMaterial({ color: 0xffec7b }))
  planks.receiveShadow = true
  planks.frustumCulled = rims.frustumCulled = trim.frustumCulled = false
  for (const mesh of [planks, rims, trim]) mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(planks, rims, marker, trim, express)
  models.add(group)
  const dummy = new T.Object3D()
  const amber = new T.Color(0xffba2d), green = new T.Color(0x62e5c0), red = new T.Color(0xfb321f)
  const tint = new T.Color(), lit = new T.Color(0xffda56).multiplyScalar(1.65)
  rims.setColorAt(0, green)
  planks.setColorAt(0, tint)
  trim.setColorAt(0, tint)
  let fixed: Thing | undefined, repaired = false
  return (run: Run) => {
    const fork = run.fork
    group.visible = !!fork && run.at > bridge.entry - 84 && run.at < bridge.exit + 12
    if (!fork || !group.visible) return
    // The deck is stationary until the trailing edge starts falling away.
    const stable = run.at - run.lead <= bridge.entry - .5
    if (stable && fixed === fork && repaired === run.routeOpen) return
    fixed = stable ? fork : undefined
    repaired = run.routeOpen
    const feature = run.segment?.feature
    const roof = feature === 'roof', truck = feature === 'truck', rail = feature === 'rail'
    const hard = roof || truck || rail || feature === 'flyover'
    wood.map = hard ? rail || truck ? maps.alloy : maps.slab : kit.Wood.map
    wood.normalMap = hard ? maps.stoneNormal : kit.Wood.normalMap
    wood.normalScale.setScalar(hard ? .31 : 1)
    let n = 0, details = 0
    for (const side of [-1, 1]) {
      const fast = side * fork.x > 0
      for (let s = bridge.entry - 0.5; s <= bridge.exit + 0.5; s++) {
        const gap = Math.abs(s - bridge.gap)
        if (fast && !run.routeOpen && gap < 3) continue
        const wide = !fork.half && !fast
        const inner = bridgeEdge(s, wide) - 0.26
        const outer = 5.46
        const x = (inner + outer) * side / 2
        const fall = Math.max(0, run.at - run.lead - s)
        if (fall > 5) continue
        const y = run.ground(s, x) - 0.055 - fall * fall * 0.67
        dummy.position.set(bend(s) + x, y, -s)
        const slope = run.ground(s + .5, x) - run.ground(s - .5, x)
        const tilt = Math.atan(slope)
        const bank = feature ? (run.ground(s, x + 1) - run.ground(s, x - 1)) * .5 : .018 * Math.sin(s * 2)
        const curve = bend(s - .5) - bend(s + .5)
        const taper = side * (bridgeEdge(s - .5, wide) - bridgeEdge(s + .5, wide))
        dummy.rotation.set(tilt, 0, bank + side * fall * .31)
        dummy.scale.set(outer - inner, 1, .99)
        dummy.updateMatrix()
        // Match both endpoints of each rail, even on a steep banked bend. A yawed
        // box would stick into the neighbouring section or leave a sawtooth edge.
        if (feature && !fall) dummy.matrix.set(outer - inner, 0, curve + taper * .5, bend(s) + x,
          bank * (outer - inner), 1, -slope, y, 0, 0, 1.002, -s, 0, 0, 0, 1)
        planks.setMatrixAt(n, dummy.matrix)
        const index = Math.floor(s - bridge.entry)
        const tile = truck ? (index % 9 < 2 ? 0xff7433 : 0x6199c1) : roof ? 0xffd7b1 : rail ? 0xb7cbd7 : 0xffffff
        planks.setColorAt(n, tint.setHex(fast && run.routeOpen && gap < 3 ? 0xffb930 : tile))
        for (let i = 0; i < 2; i++) {
          const offset = (i ? outer : inner) * side
          dummy.position.set(bend(s) + offset, y + .13 + (feature ? (offset - x) * bank : 0), -s)
          dummy.scale.set(1, 1, 1.08)
          dummy.updateMatrix()
          if (feature && !fall) dummy.matrix.set(1, 0, curve + (i ? 0 : taper), bend(s) + offset,
            bank, 1, -slope, dummy.position.y, 0, 0, 1, -s, 0, 0, 0, 1)
          rims.setMatrixAt(2 * n + i, dummy.matrix)
          rims.setColorAt(2 * n + i, fast ? run.routeOpen ? lit : gap < 5 ? red : amber : green)
        }
        if (hard && !fall) {
          // Tarp lashings, coach roof vents, skylights and worn highway paint.
          const vent = rail && index % 4 === 0, glass = roof && index % 9 < 3
          if (truck || vent || glass || (!rail && !roof && index % 6 < 3)) {
            dummy.position.set(bend(s) + x, y + .145, -s)
            dummy.scale.set(truck ? outer - inner - .15 : vent || glass ? 1.5 : .14, .055, truck ? .08 : .86)
            dummy.updateMatrix()
            trim.setMatrixAt(details, dummy.matrix)
            trim.setColorAt(details++, tint.setHex(glass ? 0x547383 : vent ? 0x394453 : truck ? 0x26303f : 0xfff6c1))
          }
        }
        n++
      }
    }
    planks.count = n
    rims.count = 2 * n
    trim.count = details
    trim.visible = details > 0
    if (details) trim.instanceMatrix.needsUpdate = trim.instanceColor!.needsUpdate = true
    planks.instanceMatrix.needsUpdate = rims.instanceMatrix.needsUpdate = true
    planks.instanceColor!.needsUpdate = rims.instanceColor!.needsUpdate = true
    marker.position.set(bend(bridge.gap) + fork.x, run.ground(bridge.gap, fork.x) + 0.95, -bridge.gap)
    marker.visible = !run.routeOpen && run.at < bridge.gap
    express.visible = run.routeOpen && run.at < bridge.gap + 1
    if (express.visible) {
      express.position.copy(marker.position)
      express.position.y -= .66
      express.rotation.x = -Math.PI / 2 + Math.atan((run.ground(bridge.gap + 1, fork.x) - run.ground(bridge.gap - 1, fork.x)) / 2)
    }
  }
}

// A radio cassette. The label is drawn once on a small canvas.
function cassette(glow: T.Texture) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 160
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#1c2730'
  ctx.fillRect(0, 0, 256, 160)
  ctx.fillStyle = '#f3e3bd'
  ctx.fillRect(16, 14, 224, 98)
  for (const [i, c] of ['#e2553a', '#f0a431', '#2f9c93'].entries()) {
    ctx.fillStyle = c
    ctx.fillRect(16, 46 + i * 7, 224, 6)
  }
  ctx.fillStyle = '#1c2730'
  ctx.font = 'italic 700 23px "Barlow Condensed", sans-serif'
  ctx.fillText('RADIO RAASTA', 27, 39)
  ctx.fillRect(58, 72, 140, 34)
  ctx.fillStyle = '#f3e3bd'
  for (const x of [82, 174]) {
    ctx.beginPath()
    ctx.arc(x, 89, 12, 0, 7)
    ctx.fill()
  }
  const label = new T.CanvasTexture(canvas)
  label.colorSpace = T.SRGBColorSpace
  const group = new T.Group()
  const shell = new T.MeshStandardMaterial({ color: 0x1c2730, roughness: .5, emissive: 0x0a2a2c })
  const face = new T.MeshStandardMaterial({ map: label, emissiveMap: label, emissive: 0x777777, roughness: .55 })
  const body = new T.Mesh(new T.BoxGeometry(1.5, .94, .22), [shell, shell, shell, shell, face, face])
  body.castShadow = true
  const aura = new T.Sprite(new T.SpriteMaterial({
    map: glow, color: 0x4df0e2, transparent: true, opacity: .62, depthWrite: false, blending: T.AdditiveBlending,
  }))
  aura.scale.setScalar(4.2)
  aura.position.z = -.3
  group.add(body, aura)
  return group
}

export function createEncounters(trail: ReturnType<typeof buildTrail>, glow: T.Texture,
  kit: Kit, maps: Record<string, T.Texture>, street: Street, low: boolean) {
  const gold = pigment(maps.goldleaf, 0xffed55, maps.grain)
  const red = pigment(maps.vermilion, 0xf66147, maps.stoneNormal)
  const arrows = pigment(maps.arrows, 0xff6248, maps.stoneNormal)
  // Every red mark carries the gold one that replaces it once he is big enough.
  function sign(move: 'jump' | 'duck' | 'left') {
    const pair = new T.Group(), before = mark(move, gold, red, arrows)
    const claws = move === 'left' ? [new T.PlaneGeometry(2.5, 1.9).translate(0, 1.3, 1.08)] : [-3.1, 0, 3.1].map(x => move === 'jump' ?
      new T.PlaneGeometry(1.7, .92).translate(x / 1.93, .5, .62) : new T.PlaneGeometry(2.3, 1.05).translate(x, 2.85, .76))
    const after = new T.Mesh(mergeGeometries(claws), gold)
    after.visible = false
    pair.name = 'sign'
    pair.add(before, after)
    return pair
  }
  const brush = new T.Mesh(trail.fronds, trail.fern)
  brush.scale.set(1.18, 0.65, 1.18)
  const jewels = (Object.keys(powers) as Power[]).map(key => {
    const gem = relic(key, glow, maps, kit.Brass)
    gem.name = key
    return gem
  })
  // Safar has no Guard. Its third blessing is a mango the size of his head.
  const feast = fruit(false, glow, maps.freckles)
  feast.scale.setScalar(2.1)
  const grow = new T.Group()
  grow.name = 'grow'
  grow.add(feast)
  feast.position.y = -.25
  jewels.push(grow)
  const bell = new T.Mesh(bellShape(), new T.MeshStandardMaterial({
    color: 0xffbd39, emissive: 0x703706, roughness: 0.35, side: T.DoubleSide,
  }))
  const contact = new T.Mesh(new T.PlaneGeometry(2.42, 1.62), new T.MeshBasicMaterial({
    map: glow, transparent: true, depthWrite: false, opacity: 0.67, color: 0x361406,
  }))
  contact.rotation.x = -Math.PI / 2
  const templates = {
    ...valleyProps(kit, maps, gold),
    gate: kit.piece('Timber'), brush, low: kit.piece('Thorns'), arch: kit.piece('Lintel'),
    rock: kit.piece('Barricade'), blessing: new T.Group(), moon: lotus(true), crown: bell,
    guava: fruit(true, glow, maps.freckles), mango: fruit(false, glow, maps.freckles), grape: wishGrape(glow, maps.freckles), tape: cassette(glow),
  }
  templates.gate.add(mark('smash', gold, red, arrows))
  templates.low.add(sign('jump'))
  templates.low.scale.x = 5.9 / 3.06
  templates.arch.add(sign('duck'))
  templates.rock.add(sign('left'))
  // The journey blocks the road with whatever each place left behind. The sizes match the stone originals.
  const skins = new Map<string, T.Object3D>()
  for (const key of ['coach', 'truck', 'tuk', 'ambassador']) {
    const train = key === 'coach'
    const block = new T.Group(), body = street.shell(key)
    const height = train ? 3.55 : key === 'truck' ? 2.56 : 1.7
    const depth = train ? 2.26 : key === 'truck' ? 1.82 : 1.33
    body.matrix.premultiply(new T.Matrix4().makeRotationY(Math.PI / 2))
      .premultiply(new T.Matrix4().makeScale(1, height, depth))
      .premultiply(new T.Matrix4().makeTranslation(0, height * .5, 0))
    body.castShadow = body.receiveShadow = true
    block.add(body)
    if (train) {
      const lamp = new T.MeshBasicMaterial({ color: 0xff3523 })
      const bar = new T.Mesh(new T.BoxGeometry(1, .19, depth + .04), lamp)
      bar.position.y = 2.95
      const cross = mark('left', gold, red, arrows)
      cross.position.set(0, .39, .17)
      block.add(bar, cross)
    }
    skins.set(key, block)
  }
  for (const { id } of chapters) {
    const { rock, arch } = looks[id].skins
    if (rock) {
      const block = new T.Group(), wreck = street.model(rock)
      if (rock === 'boat') wreck.rotation.set(.95, 0, .04)
      else if (rock === 'paan') wreck.rotation.set(0, .12, -.07)
      else if (rock !== 'divider') wreck.rotation.set(0, 1.48, .05)
      wreck.scale.setScalar({ tuk: 1.42, ambassador: 1.02, paan: 1.4, boat: .7 }[rock] ?? 1.12)
      if (rock === 'boat') wreck.position.y = .62
      const cross = sign('left')
      cross.position.set(0, .1, rock === 'paan' ? .85 : .5)
      block.add(wreck, cross)
      skins.set(`rock:${id}`, block)
    }
    if (arch) {
      const beam = new T.Group()
      beam.add(street.model(arch), sign('duck'))
      skins.set(`arch:${id}`, beam)
    }
    const high = new T.Group(), warning = sign('duck')
    warning.scale.setScalar(1.24)
    warning.position.set(0, id === 'baoli' || id === 'narmada' ? 1.88 : 2.3, id === 'baoli' ? .05 : -.28)
    high.add(street.overhang(id), warning)
    skins.set(`high:${id}`, high)
  }
  const chain = new T.Mesh(new T.CylinderGeometry(0.034, 0.034, 1, 6).translate(0, 0.5, 0), kit.Brass)
  chain.position.y = 0.55
  bell.add(chain)
  for (const x of [-2.79, 2.79]) {
    const socket = new T.Group()
    socket.position.set(x, 1.81, 0)
    for (const gem of jewels) socket.add(gem.clone())
    const shadow = contact.clone()
    shadow.position.x = x
    templates.blessing.add(socket, shadow)
  }
  // Pool only the objects within the view window, including the start of the next lap.
  const models = new T.Group()
  const footprints = new T.InstancedMesh(contact.geometry, contact.material, 32)
  footprints.instanceMatrix.setUsage(T.DynamicDrawUsage)
  footprints.frustumCulled = false
  models.add(footprints)
  const pad = new T.Object3D()
  const crossing = causeway(models, kit, maps, trail)
  const sets = createCrossings(models, street, trail, maps.detail)
  const valley = createValley(models, kit, templates.mango, maps)
  const smash = smashProps(models, glow, maps, low)
  const ward = jewels.find(gem => gem.name === 'guard')!.clone()
  const shine = new T.Sprite(new T.SpriteMaterial({
    map: glow, color: 0x54ffb1, opacity: 0.78, blending: T.AdditiveBlending, depthWrite: false,
  }))
  shine.scale.set(5.5, 4.6, 1)
  shine.position.z = -0.3
  ward.add(shine)
  models.add(ward)
  // About to give way: gold light in the cracks and along the worn faces. It is
  // done in the surface, so it follows the shape and keeps each thing's own colours.
  const heat = { value: 0 }
  const gilt = new Map<T.Material, T.MeshStandardMaterial>(), bare = new Map<T.Material, T.Material>()
  function leaf(from: T.Material) {
    if (!(from instanceof T.MeshStandardMaterial || from instanceof T.MeshLambertMaterial) || from === gold || from === red || from === arrows) return from
    // Creeper stays green. It hangs on the thing; it isn't the thing.
    if (from.alphaTest) return from
    let to = gilt.get(from)
    if (!to) {
      to = new T.MeshStandardMaterial({
        map: from.map, normalMap: from.normalMap, normalScale: from.normalScale, bumpMap: from.bumpMap, bumpScale: from.bumpScale,
        side: from.side, color: from.color, roughness: .5, metalness: .12,
      })
      to.customProgramCacheKey = () => 'gilt'
      to.onBeforeCompile = shader => {
        shader.uniforms.crackMap = { value: maps['kit-plaster'] }
        shader.uniforms.heat = heat
        shader.vertexShader = 'varying vec3 crackAt;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          crackAt = position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
        `)
        shader.fragmentShader = `uniform sampler2D crackMap; uniform float heat; varying vec3 crackAt; float vein; float glow;
          vec2 cell(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
          // Distance to the nearest fracture between two broken plates.
          float fracture(vec2 p){
            vec2 g = floor(p), f = fract(p); float a = 8., b = 8.;
            for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
              vec2 r = vec2(i,j)+cell(g+vec2(i,j))-f; float d = dot(r,r);
              if(d<a){ b = a; a = d; } else b = min(b,d);
            }
            return sqrt(b)-sqrt(a);
          }
          ` + shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          vec2 at = vec2(crackAt.x+crackAt.z*.76,crackAt.y-crackAt.z*.62+crackAt.x*.18);
          // Jagged at the edges, wide where it is giving way, gone where it still holds.
          vec2 jag = texture2D(crackMap,at*.13).rg*1.5+texture2D(crackMap,at*.61).gr*.34;
          float give = .3+.7*smoothstep(.06,.5,texture2D(crackMap,at*.045+.3).r+.35*sin(at.x*.9+at.y*1.7));
          float gap = fracture(at*vec2(.74,.92)+jag), hair = fracture(at*1.5+jag*1.4+7.);
          vein = (1.-smoothstep(.008,.028+.066*give,gap))*(.35+.65*give);
          vein = max(vein,.34*give*(1.-smoothstep(.0,.05,hair)));
          glow = (1.-smoothstep(.0,.34,gap))*give;
          float wear = sqrt(clamp(dot(diffuseColor.rgb,vec3(.3,.59,.11)),0.,1.));
          diffuseColor.rgb = mix(diffuseColor.rgb*1.1,vec3(1.,.52,.08)*(.12+wear),.5);
        `).replace('#include <emissivemap_fragment>', `
          #include <emissivemap_fragment>
          totalEmissiveRadiance += diffuseColor.rgb*.2+vec3(1.,.4,.04)*glow*glow*(.42+.2*heat)+vec3(1.,.62,.17)*vein*(1.+.4*heat);
        `)
      }
      gilt.set(from, to)
      bare.set(to, from)
    }
    return to
  }
  function gild(model: T.Object3D, on: boolean) {
    const swap = (m: T.Material) => on ? leaf(m) : bare.get(m) ?? m
    model.traverse(part => {
      if (part instanceof T.Mesh) part.material = Array.isArray(part.material) ? part.material.map(swap) : swap(part.material)
    })
  }
  const pools = new Map<string, T.Object3D[]>()
  const active = new Map<Thing, T.Object3D>()
  const up = new T.Vector3(0, 1, 0), bank = new T.Quaternion(), pivot = new T.Vector3()
  for (const key of [...Object.keys(templates), ...skins.keys()]) pools.set(key, [])
  function take(run: Run, item: Thing, kind: keyof typeof templates, place: Biome) {
    const skin = `${kind}:${place}`
    const key = item.fan ? item.kind === 'pots' ? 'single' : 'fanCart' :
      item.train ? 'coach' : item.vehicle ? vehicleAt(run, item.s)
      : item.high ? `high:${place}` : skins.has(skin) ? skin : kind
    const model = pools.get(key)!.pop() ?? (skins.get(key) ?? templates[key as keyof typeof templates]).clone()
    model.userData.pool = key
    if (!model.parent) models.add(model)
    if (model.userData.wrecked !== undefined) {
      model.userData.wrecked = undefined
      model.scale.set(1, 1, 1)
      model.rotation.set(0, 0, 0)
    }
    model.position.set(bend(item.s) + item.x, run.ground(item.s, item.x), -item.s)
    if (breakable(item.kind)) {
      model.rotation.set(0, obstacleYaw(item.s), 0, 'YXZ')
      if (run.smash || run.growth) {
        bank.setFromUnitVectors(up, groundNormal(run, item.s, item.x, item.vehicle ? 1.2 : .55))
        model.quaternion.premultiply(bank)
        model.position.y -= item.vehicle ? .055 : .025
      }
      model.userData.bank = model.rotation.z
    } else model.rotation.y = obstacleYaw(item.s)
    if (item.kind === 'gate') model.scale.x = item.half / 2.87
    if (item.train || item.vehicle) {
      model.children[0].matrix.copy(skins.get(key)!.children[0].matrix)
        .premultiply(new T.Matrix4().makeScale(item.half * 2, 1, 1))
      if (item.train) model.children[1].scale.x = item.half * 2
      model.children[0].matrixWorldNeedsUpdate = true
    }
    model.visible = true
    if (item.kind === 'low' || item.kind === 'rock' || item.kind === 'arch') {
      const marks = model.getObjectByName('sign')
      model.userData.sign = marks
      if (marks) { marks.scale.setScalar(1); marks.children[0].visible = true; marks.children[1].visible = false }
      gild(model, false)
    }
    if (item.kind === 'brush') {
      model.scale.copy(brush.scale)
      if (Math.abs(item.s - ford) < 9) {
        model.scale.setScalar(0.34)
        model.position.y = surface - 0.1
      }
    }
    if (item.kind === 'blessing') {
      for (const shadow of model.children) {
        if (shadow instanceof T.Mesh) shadow.position.y = run.ground(item.s, shadow.position.x) - run.ground(item.s, 0) + 0.074
      }
    }
    active.set(item, model)
    return model
  }
  function wreck(model: T.Object3D, item: Thing, t: number, reduced: boolean) {
    const age = t - (model.userData.wrecked ??= t), done = item.kind === 'arch' ? .34 : .05
    // Once it has given way the light goes out, and it is just a wreck.
    if (age >= done && model.userData.lit) { gild(model, false); model.userData.lit = false }
    const u = reduced ? 1 : Math.min(1, age / (item.kind === 'arch' ? .34 : .085))
    if (item.kind === 'arch') {
      // Topples away from him about its feet, then bounces once.
      const rock = reduced ? 0 : .11 * Math.max(0, Math.sin((age - .34) * 15)) * Math.exp(-(age - .34) * 6)
      model.rotation.x = -1.49 * u * u + (u < 1 ? 0 : rock)
      return
    }
    const spring = u < 1 || reduced ? 0 : .13 * Math.exp(-age * 11) * Math.abs(Math.sin(age * 24))
    model.scale.set(1 + .14 * u, 1 - .82 * u + spring, 1 + .3 * u)
    model.rotation.z = (model.userData.bank ?? 0) + .035 * u * Math.sin(item.s)
    model.rotation.x += (.05 * u - model.rotation.x) * .2
  }
  function update(run: Run, t: number, idle: boolean, reduced: boolean) {
    crossing(run)
    sets(run, reduced ? 0 : t)
    valley(run, t, idle, reduced)
    smash(run, t, idle, reduced)
    footprints.count = 0
    ward.visible = false
    heat.value = reduced ? .5 : .5 + .5 * Math.sin(t * 6)
    gold.emissiveIntensity = 0.93 + 0.49 * Math.max(0, Math.sin(t * 6)) ** 6
    for (const model of active.values()) model.visible = false
    for (const batch of [run.things, run.next]) for (const item of batch) {
      const distance = item.s - run.at + (batch === run.next ? length : 0)
      if (distance > 80) break
      if (item.kind === 'fork' || item.kind === 'gap' || item.kind === 'collapse') continue
      if (item.kind === 'brush' && item.s > lip - 10 && item.s < lip + 10) continue
      if (item.tossed) continue
      const move = item.gold ? 'gold' : action(item)
      // Cars and gold go flat, or over, and stay in the road behind him.
      const wrecked = item.used && !idle && (item.gold ? item.deflected : item.vehicle) && item.kind !== 'low' ? active.get(item) : undefined
      if (wrecked && distance > -19) {
        wreck(wrecked, item, t, reduced)
        wrecked.visible = true
        wrecked.position.z = -item.s - (batch === run.next ? length : 0)
        continue
      }
      if (item.high && !item.looms ? distance < -12 : distance < (move ? -1.56 : -2.4) || (item.deflected && !item.train) || (item.used && (!move || move === 'smash')) ||
        (item.kind === 'crown' && run.crowned)) continue
      const model = active.get(item) ?? take(run, item, item.kind, placeAt(run))
      model.visible = true
      model.position.z = -item.s - (batch === run.next ? length : 0)
      if ((run.smash || run.growth) && breakable(item.kind) && distance < 38) {
        pad.position.copy(model.position)
        pad.position.y += item.vehicle ? .14 : .093
        pad.rotation.set(model.rotation.x, obstacleYaw(item.s), model.userData.bank, 'YXZ')
        pad.rotateX(-Math.PI / 2)
        pad.scale.set(item.half * 2.13, item.vehicle ? 2.72 : item.fan ? 2.25 : 1.84, 1)
        pad.updateMatrix()
        footprints.setMatrixAt(footprints.count++, pad.matrix)
      }
      if (!ward.visible && !idle && !item.used && distance > 0 && distance < 52 && run.offersGuard(item)) {
        ward.visible = true
        ward.position.copy(model.position)
        ward.position.y += (item.kind === 'tower' ? 4.2 : 2.05) + .12 * Math.sin(t * 4)
        ward.position.z += 1.48
        ward.rotation.y = obstacleYaw(item.s)
      }
      if (item.gold) {
        const marks = model.userData.sign as T.Object3D | undefined
        if (marks?.children[0].visible) {
          marks.children[0].visible = false
          model.userData.gilded = t
          gild(model, true)
          model.userData.lit = true
        }
        // One bright pop as the paint turns.
        const pop = reduced ? 0 : Math.max(0, 1 - (t - (model.userData.gilded ?? -9)) * 3.2)
        marks?.scale.setScalar(1 + .45 * pop * pop)
      }
      if (item.vehicle) {
        const aligned = Math.abs(item.x - run.x) <= item.half + .38 * run.size
        const weight = run.smash && !reduced && aligned && distance > 0 && run.y < 1.4 ?
          1 - T.MathUtils.smoothstep(distance, 2, 7) : 0
        model.scale.y = 1 - weight * .22
        model.scale.z = 1 + weight * .18
        model.rotation.z = model.userData.bank + weight * .09 * Math.sin(t * 25)
      } else if (item.sliding || item.train) {
        const x = obstacleX(item, distance)
        model.position.x = bend(item.s) + x
        model.position.y = run.ground(item.s, x)
      } else if (item.kind === 'pots' || item.kind === 'jars' || item.kind === 'tower' || item.kind === 'cane') {
        model.rotation.z = model.userData.bank + ((run.smash || run.growth) && run.titan && !reduced ? .055 * Math.sin(t * 38 + item.s) *
          (1 - T.MathUtils.smoothstep(distance, 2, 15)) : 0)
      } else if (item.kind === 'gate') {
        const line = Math.abs(run.x - item.x)
        const buckle = run.apex ? (1 - T.MathUtils.smoothstep(distance, 4, 16)) *
          (1 - T.MathUtils.smoothstep(line, item.half, item.half + 1)) : 0
        model.rotation.x = -0.22 * buckle
        model.rotation.z = 0.07 * buckle * Math.sin(t * 28)
        model.scale.y = 1 - 0.16 * buckle
      } else if (item.high) {
        // The paint only shows once it is his problem.
        const marks = model.userData.sign as T.Object3D
        if (marks.visible !== !!item.looms) {
          marks.visible = !!item.looms
          model.userData.gilded = t
        }
        const pop = reduced ? 0 : Math.max(0, 1 - (t - (model.userData.gilded ?? -9)) * 3.2)
        marks.scale.setScalar(1.24 * (1 + .3 * pop * pop))
      } else if (item.kind === 'arch') {
        // The sculpt clears a 2.4 m opening; the duck pose is about 1.5 m per unit of scale.
        model.scale.y = Math.max(1, run.size * 0.7)
      } else if (item.kind === 'blessing') {
        for (const socket of model.children) {
          if (!(socket instanceof T.Group)) continue
          const choice = run.choice(item.s, socket.position.x < 0)
          const key = choice === 'guard' && run.growth ? 'grow' : choice
          socket.position.y = 1.79 + 0.19 * Math.sin(3 * t)
          socket.rotation.y = 0.37 * Math.sin(t * 2.7 + socket.position.x)
          for (const gem of socket.children) gem.visible = gem.name === key
        }
      } else if (item.kind === 'tape') {
        model.position.y = run.ground(item.s, item.x) + 1.35 * Math.sqrt(run.size) + .14 * Math.sin(t * 3)
        model.rotation.y = .55 * Math.sin(t * 1.9)
        model.scale.setScalar(.8 + .25 * run.size)
      } else if (item.kind === 'moon') {
        model.rotation.y = t * 0.55
        model.position.y = surface + 0.23 + Math.sin(t * 3.5) * 0.018
      } else if (item.kind === 'crown') {
        const height = 1.85 * run.size + 1.5
        model.position.y = run.ground(item.s, item.x) + height
        model.children[0].scale.y = 12.6 - height
        model.rotation.z = Math.sin(2.5 * t) * 0.08
      } else if (item.kind === 'grape') {
        const pull = (1 - T.MathUtils.smoothstep(distance, run.size * 1.7, run.size * 1.7 + 6)) *
          (1 - T.MathUtils.smoothstep(Math.abs(run.x - item.x), item.half - 0.25, item.half))
        model.position.x = bend(item.s) + T.MathUtils.lerp(item.x, run.x, pull)
        model.position.y = run.ground(item.s, item.x) + T.MathUtils.lerp(2.5 + 0.12 * Math.sin(t * 3),
          run.size * 1.5 + run.y, pull)
        model.scale.setScalar((1.15 - pull * 0.55) * T.MathUtils.smoothstep(distance, -2, 1))
        model.children[2].rotation.z = t * 0.55
      } else if (item.kind === 'mango' || item.kind === 'guava') {
        const lift = run.udaan?.fruitHeight(item) ?? item.lift
        const vertical = Math.abs(run.y - lift)
        const arc = item.lift > 1.6
        const aligned = arc ? 1 - T.MathUtils.smoothstep(vertical, 1.65, 2.35)
          : run.ranks.lotus ? 1 : 1 - T.MathUtils.smoothstep(vertical, 0.84, 1.4)
        const mouth = 1.9 * run.size
        const pull = idle || !run.canPull(item) ? 0 : (1 - T.MathUtils.smoothstep(distance, mouth, mouth + 2.72 + run.pull))
          * (1 - T.MathUtils.smoothstep(Math.abs(run.x - item.x), run.pull - 0.25, run.pull + 0.25))
          * aligned
        model.position.x = bend(item.s) + T.MathUtils.lerp(item.x, run.x, pull)
        model.position.y = run.ground(item.s, item.x) + T.MathUtils.lerp(1.29 + lift +
          0.11 * Math.sin(t * 3.45 + item.s), 1.45 * run.size + run.y, pull)
        model.rotation.y = item.s * 0.7 + 0.65 * Math.sin(t * 2.4 + item.s)
        model.rotation.z = Math.cos(t * 3.14 + item.s) * 0.13
        const scale = arc && run.at > lip && (!run.launched || run.diving) ? 0.35 : 1
        model.scale.setScalar(scale * (0.9 - 0.63 * pull) * T.MathUtils.smoothstep(distance, -2.4, 0.4))
      }
    }
    const prop = run.fight?.prop, flung = prop?.item && active.get(prop.item)
    if (flung && !idle) {
      if (flung.userData.lit) { gild(flung, false); flung.userData.lit = false }
      const marks = flung.userData.sign as T.Object3D | undefined
      if (marks) marks.scale.setScalar(0)
      const at = run.fight!.place(run, prop), s = run.at + at.ds, x = clamp(run.x + at.x, -5.8, 5.8)
      const spin = (run.time - prop!.turn) * (reduced ? .6 : prop!.carried ? 1.2 : 4.4)
      // Turn it about its middle, not about the patch of road it was parked on.
      flung.userData.wrecked = 0
      flung.scale.setScalar(clamp(.62 + .1 * run.size, .66, .92))
      flung.rotation.set(-spin, obstacleYaw(s) + .5 * prop!.side * Math.sin(spin * .6), prop!.side * .6 * Math.sin(spin * .8), 'YXZ')
      pivot.set(0, -.85, 0).applyEuler(flung.rotation)
      flung.position.set(bend(s) + x, Math.max(run.ground(s, x) + .5, run.ground(run.at, run.x) + run.y + at.y + .4), -s).add(pivot)
      flung.visible = true
    }
    footprints.visible = footprints.count > 0
    if (footprints.visible) footprints.instanceMatrix.needsUpdate = true
    for (const [item, model] of active) if (!model.visible) {
      pools.get(model.userData.pool)!.push(model)
      active.delete(item)
    }
  }
  const library = new T.Group()
  library.add(...Object.values(templates), ...skins.values())
  // Compile the gold with everything else, not the first time he outgrows something.
  for (const model of [templates.low, templates.rock, templates.arch, ...skins.values()]) {
    const golden = model.clone()
    gild(golden, true)
    library.add(golden)
  }
  return { models, library, update }
}
