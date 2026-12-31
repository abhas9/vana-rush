import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { looks } from './biome'
import { groundNormal } from './ground'
import { propTile, type PropTile } from './materials'
import { bend, clamp, obstacleYaw, type Run } from './run'
import { spectrum, type Piece } from './smash'
import { placeAt } from './street'
import { matka, turned } from './valley'

function paint(g: T.BufferGeometry, tile?: PropTile, colour = 0xffffff) {
  if (tile) propTile(g, tile)
  const p = g.getAttribute('position')
  const rgb = new T.BufferAttribute(new Float32Array(p.count * 3), 3)
  const c = new T.Color(colour)
  for (let i = 0; i < p.count; i++) {
    const shade = .51 + .49 * T.MathUtils.smoothstep(p.getY(i), 0, .72)
    rgb.setXYZ(i, c.r * shade, c.g * shade, c.b * shade)
  }
  return g.setAttribute('color', rgb)
}

function band(radius: number, y: number, tile: PropTile, colour = 0xffffff) {
  return paint(new T.TorusGeometry(radius, .033, 4, 16).rotateX(Math.PI / 2).translate(0, y, 0), tile, colour)
}

function stripedMelon() {
  const stem = new T.CatmullRomCurve3([new T.Vector3(0, 1.05, 0), new T.Vector3(.03, 1.21, 0),
    new T.Vector3(-.07, 1.27, .03), new T.Vector3(-.14, 1.23, .07)])
  return mergeGeometries([
    paint(new T.SphereGeometry(.58, 24, 14).scale(1.16, .96, 1).translate(0, .55, 0), 'melon'),
    paint(new T.TubeGeometry(stem, 7, .026, 5, false), 'bamboo', 0x9aab55),
    paint(new T.SphereGeometry(.1, 8, 4).scale(1, .3, 1).translate(0, 1.1, 0), 'bamboo', 0x86794b),
  ])
}

function tank() {
  return mergeGeometries([
    paint(turned([[.51, 0], [.61, .065], [.62, .16], [.61, 1.29], [.58, 1.4], [.46, 1.47], [.24, 1.49]], 20)
      .rotateY(-Math.PI / 4), 'tank'),
    ...[.1, .38, 1.13, 1.33].map(y => band(.61, y, 'metal', 0x617b74)),
    paint(new T.CylinderGeometry(.26, .28, .12, 12).translate(0, 1.51, 0), 'metal', 0x294040),
    band(.26, 1.55, 'brass'),
    paint(new T.BoxGeometry(.32, .067, .09).translate(0, 1.59, 0), 'metal', 0xbbab8c),
  ])
}

function crate() {
  const parts = []
  for (let i = 0; i < 9; i++) {
    const board = new T.BoxGeometry(1.35, .47, .84).rotateZ(Math.PI / 2).translate((i - 4) * .49, .675, 0)
    parts.push(paint(board, 'plank', [0xffedcd, 0xcfc6b0, 0xdbc7ac][i % 3]))
  }
  for (const y of [.15, 1.23]) {
    parts.push(paint(new T.BoxGeometry(4.5, .19, 1).translate(0, y, 0), 'trim'))
  }
  for (const x of [-1.5, 0, 1.5]) {
    parts.push(paint(new T.BoxGeometry(1.64, .17, .12).rotateZ(.64).translate(x, .68, .49), 'trim'))
  }
  for (const x of [-2.12, -.75, .75, 2.12]) {
    parts.push(paint(new T.BoxGeometry(.086, 1.39, .87).translate(x, .68, 0), 'metal', 0x62533c))
  }
  return mergeGeometries(parts)
}

function bundle() {
  const stalks = []
  for (let i = -3; i <= 3; i++) {
    const height = 2.03 + .31 * Math.cos(i * 2.2)
    const stalk = turned([[.102, 0], [.095, height], [.067, height], [.062, height - .17], [0, height - .18]], 8)
    stalks.push(paint(stalk.translate(i * .207, 0, 0), 'bamboo', i % 2 ? 0xbad49d : 0xffe8ae))
    for (const h of [.32, 1.41]) {
      const knot = new T.CylinderGeometry(.112, .113, .054, 8).translate(i * .207, h + .1 * Math.sin(i * 5), 0)
      stalks.push(paint(knot, 'bamboo', 0x91744a))
    }
  }
  for (const h of [.61, 1.12]) {
    stalks.push(paint(new T.BoxGeometry(1.51, .1, .28).translate(0, h, 0), 'jute'))
    for (const x of [-.48, .48]) {
      stalks.push(paint(new T.CylinderGeometry(.045, .045, .31, 6).rotateZ(.48).translate(x, h, .14), 'jute', 0xc77948))
    }
  }
  return mergeGeometries(stalks)
}

function basket() {
  const flowers = [
    paint(turned([[.41, 0], [.49, .07], [.6, .31], [.63, .52], [.57, .55], [0, .46]]), 'wicker'),
    band(.63, .5, 'jute'), band(.62, .44, 'jute', 0xb94a29), band(.46, .06, 'jute'),
  ]
  for (let i = 0; i < 21; i++) {
    const angle = i * 2.4, r = .56 * Math.sqrt(i / 21)
    const bud = new T.SphereGeometry(.153 + .026 * Math.sin(i * 36), 8, 6)
    const p = bud.attributes.position
    for (let j = 0; j < p.count; j++) {
      const scale = 1 + .14 * Math.sin(70 * p.getX(j) + 135 * p.getZ(j))
      p.setXYZ(j, p.getX(j) * scale, p.getY(j) * scale, p.getZ(j) * scale)
    }
    bud.computeVertexNormals()
    flowers.push(paint(bud.translate(r * Math.sin(angle), .99 - r * .7, r * Math.cos(angle)),
      'flower', i % 3 ? 0xff7f0b : 0xffcc22))
    if (i % 3 === 0) flowers.push(paint(new T.SphereGeometry(1, 6, 4).scale(.09, .04, .27).rotateX(-.42)
      .translate(0, .6, .48).rotateY(angle), 'bamboo', 0x719742))
  }
  return mergeGeometries(flowers)
}

function mound() {
  const g = turned([[1, 0], [.81, .13], [.45, .47], [.21, .67], [.1, .71], [0, .72]], 18)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    p.setXY(i, p.getX(i) + .17 * y, y + .042 * Math.sin(13 * p.getX(i) + 19 * p.getZ(i)))
  }
  g.computeVertexNormals()
  return paint(g, 'powder')
}

function tyre() {
  return mergeGeometries([
    paint(new T.TorusGeometry(.43, .16, 8, 20), 'metal', 0x2d2926),
    paint(new T.CylinderGeometry(.33, .33, .21, 16).rotateX(Math.PI / 2), 'metal'),
    paint(new T.CylinderGeometry(.14, .14, .29, 10).rotateX(Math.PI / 2), 'brass'),
    ...[-.11, .11].map(z => paint(new T.TorusGeometry(.285, .032, 4, 16).translate(0, 0, z), 'brass')),
  ]).rotateY(Math.PI / 2)
}

function shotWheel() {
  const parts = [tyre()]
  for (let i = 0; i < 18; i++) {
    const a = Math.PI * i / 9
    parts.push(paint(new T.BoxGeometry(.26, .031, .088).rotateY(i % 2 ? .18 : -.18)
      .translate(0, .579, 0).rotateX(a), 'metal', 0x433d39))
    if (i % 3) continue
    parts.push(paint(new T.BoxGeometry(.061, .2, .059).translate(.128, .21, 0).rotateX(a), 'brass'))
    parts.push(paint(new T.SphereGeometry(.033, 6, 4).translate(.154, .215, 0).rotateX(a), 'metal'))
  }
  return mergeGeometries(parts)
}

function handcart() {
  const parts = [
    paint(new T.BoxGeometry(1.06, .12, 4).translate(0, .32, 0), 'plank'),
  ]
  for (const x of [-.5, .5]) {
    parts.push(paint(new T.BoxGeometry(.08, .15, 4.08).translate(x, .44, 0), 'trim'))
    for (const z of [-1.44, 1.44]) {
      parts.push(tyre().scale(.33, .33, .33).translate(x, .19, z))
      parts.push(paint(new T.BoxGeometry(.084, .43, .13).translate(x, .49, z), 'brass'))
      parts.push(paint(new T.BoxGeometry(.09, .11, .16).translate(x, .55, z), 'jute'))
    }
  }
  return mergeGeometries(parts)
}

function hoist() {
  const parts = []
  for (const z of [-1.97, 1.97]) {
    parts.push(paint(new T.CylinderGeometry(.072, .12, 5.9, 9).translate(1.58, 2.91, z), 'bamboo'))
    parts.push(paint(new T.BoxGeometry(2.98, .15, .17).translate(.37, 5.64, z), 'trim'))
    parts.push(paint(new T.BoxGeometry(1.54, .105, .13).rotateZ(-.83).translate(1.08, 5.04, z), 'plank'))
    parts.push(tyre().scale(.41, .41, .41).translate(1.55, .23, z))
    for (const h of [.3, 1.1, 4.52, 5.6]) {
      parts.push(paint(new T.CylinderGeometry(.132, .13, .22, 9).translate(1.58, h, z), 'jute'))
    }
    for (const x of [-.8, .8]) {
      parts.push(paint(new T.CylinderGeometry(.039, .039, 2.1, 6).translate(x, 4.62, z), 'jute'))
      parts.push(paint(new T.CylinderGeometry(.08, .06, .16, 8).translate(x, 5.47, z), 'brass'))
    }
  }
  return mergeGeometries(parts)
}

function hammock() {
  const parts = [paint(new T.BoxGeometry(1.81, .105, 4.04).translate(0, 3.62, 0), 'wicker')]
  for (const side of [-1, 1]) {
    parts.push(paint(new T.BoxGeometry(.09, .2, 4.12).translate(.88 * side, 3.74, 0), 'brass'))
    parts.push(paint(new T.BoxGeometry(1.81, .19, .09).translate(0, 3.74, side * 2), 'trim'))
    for (let i = 0; i < 13; i++) {
      const z = (i - 6) * .31
      parts.push(paint(new T.SphereGeometry(.16, 7, 5).translate(side * .88, 3.47 + .085 * Math.cos(i * 1.03), z),
        'flower', i % 2 ? 0xff751a : 0xffce21))
    }
    for (let i = -3; i <= 3; i++) {
      parts.push(paint(new T.CylinderGeometry(.024, .024, 1, 5).rotateX(i * .062).translate(.84 * side, 4.26, i * .52), 'jute'))
    }
  }
  return mergeGeometries(parts)
}

// Sample both the rim and its afterimage on the same curved road. Rebuilding
// the short ribbon from simulation time keeps it smooth on 30 Hz phones.
function wheelArc(group: T.Group) {
  const steps = 24, indices = []
  const geometry = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array((steps + 1) * 9), 3).setUsage(T.DynamicDrawUsage)
  const colours = new T.BufferAttribute(new Float32Array((steps + 1) * 12), 4).setUsage(T.DynamicDrawUsage)
  for (let i = 0; i < steps; i++) for (const k of [3 * i, 3 * i + 1]) {
    indices.push(k, k + 3, k + 1, k + 1, k + 3, k + 4)
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position', positions)
  geometry.setAttribute('color', colours)
  const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({
    transparent: true, vertexColors: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
  }))
  mesh.frustumCulled = mesh.visible = false
  group.add(mesh)
  const head = new T.Vector3()
  return (run: Run, enabled: boolean) => {
    const shot = run.cargo?.special
    mesh.visible = false
    if (!enabled || !shot || (shot.name !== 'Spin Shot' && shot.name !== 'Boomerang')) return
    const age = (run.time - shot.start) / .56
    if (age >= 1) return
    const back = shot.name === 'Boomerang'
    mesh.visible = true
    for (let i = 0; i <= steps; i++) {
      const fade = 1 - i / steps
      const u = Math.max(0, age - .42 * (1 - fade))
      const a = Math.PI * u
      const offset = shot.side * (back ? -Math.cos(a) : Math.cos(a * 3)) * (2.65 + 1.5 * u)
      const s = run.at + (back ? 17 - 11 * Math.sin(a) : 4 + 2.6 * Math.sin(3 * a) + 7 * u) + 5 * u
      const x = bend(s) + offset
      const y = run.ground(s, offset) + 1.04 + (back ? 2.1 : 2.77) * Math.sin(a)
      if (!i) head.set(x, y, -s)
      const size = Math.sqrt(fade) * .76
      for (const edge of [-1, 0, 1]) {
        const n = i * 3 + edge + 1
        positions.setXYZ(n, x, y + size * edge, -s + .67 * size * edge)
        const alpha = Math.sqrt(fade) * Math.min(1, (1 - age) * 6)
        colours.setXYZW(n, back ? .11 : 1, back ? 1 : .66, back ? .92 : .06, alpha * (edge ? 0 : 1))
      }
    }
    positions.needsUpdate = colours.needsUpdate = true
    return head
  }
}

// One draw per visible material, even for the fifty-pot run. Only the
// instance transforms change when a domino tips or a pot bursts.
export function smashProps(group: T.Group, glow: T.Texture, maps: Record<string, T.Texture>, low: boolean) {
  const arc = wheelArc(group)
  const material = new T.MeshStandardMaterial({
    vertexColors: true, map: maps.smash, bumpMap: maps.smash, bumpScale: .025, roughness: .84,
  })
  const metal = material.clone()
  metal.metalness = .22
  const fresh = material.clone()
  fresh.bumpScale = .012
  const rim = new T.MeshBasicMaterial({ color: 0xffffff })
  const ink = new T.Color()
  function batch(geometry: T.BufferGeometry, mat: T.Material = material, capacity = 64) {
    const mesh = new T.InstancedMesh(geometry, mat, capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.setColorAt(0, ink)
    mesh.frustumCulled = false
    mesh.castShadow = !low && !mat.transparent
    mesh.receiveShadow = !mat.transparent
    mesh.count = 0
    group.add(mesh)
    return mesh
  }
  const meshes = {
    clay: batch(paint(matka()), material, 224),
    melon: batch(stripedMelon(), fresh, 256),
    water: batch(tank(), metal, 128),
    flowers: batch(basket(), material, 128), wood: batch(crate()), bamboo: batch(bundle()),
    cart: batch(handcart(), material, 24), tyre: batch(shotWheel(), metal, 16),
    hoist: batch(hoist(), material, 5), sling: batch(hammock(), material, 5),
    rim: batch(new T.TorusGeometry(.33, .024, 6, 24).rotateY(Math.PI / 2).translate(.157, 0, 0), rim, 16),
    gulal: batch(mergeGeometries([
      paint(turned([[.45, 0], [.48, .08], [.37, .17], [.38, .26], [.72, .44], [.83, .67], [.84, .78], [.77, .81], [0, .7]]), 'brass'),
      band(.82, .77, 'brass', 0xffdb8c), band(.74, .51, 'brass', 0x8e4424), band(.46, .07, 'brass'),
    ]), metal),
    fill: batch(mound()),
    fruit: batch(mergeGeometries([-.09, .09].map(x => paint(new T.SphereGeometry(.112, 9, 6)
      .scale(1, 1.38, 1).rotateZ(x * 6).translate(x, 0, 0), 'flower'))), fresh, 192),
    surface: batch(paint(new T.CircleGeometry(.213, 14).rotateX(-Math.PI / 2), 'metal'), fresh),
    shadow: batch(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({
      map: glow, transparent: true, opacity: .93, color: 0x1c100a, depthWrite: false,
    }), 160),
  }
  const batches = Object.values(meshes)
  const pose = new T.Object3D()
  const up = new T.Vector3(0, 1, 0)
  // Only a loose cart moves to a different patch of ground.
  const seats = new WeakMap<Piece, { s: number; base: T.Vector3; normal: T.Vector3; bank: T.Quaternion }>()
  function fit(run: Run, p: Piece) {
    const cached = seats.get(p)
    if (cached?.s === p.s) return cached
    const seat = cached ?? { base: new T.Vector3(), normal: new T.Vector3(), bank: new T.Quaternion(), s: p.s }
    seat.s = p.s
    seat.normal.copy(groundNormal(run, p.s, p.x))
    seat.bank.setFromUnitVectors(up, seat.normal)
    seat.base.set(bend(p.s) + p.x, run.ground(p.s, p.x), -p.s).addScaledVector(seat.normal, p.lift - .017)
    seats.set(p, seat)
    return seat
  }
  function show(mesh: T.InstancedMesh, colour = 0xffffff) {
    pose.updateMatrix()
    mesh.setMatrixAt(mesh.count, pose.matrix)
    mesh.setColorAt(mesh.count++, ink.setHex(colour))
  }
  function draw(run: Run, p: Piece, t: number, reduced: boolean, pin: boolean, rattle = 0) {
    const gap = p.s - run.at
    // Pressed flat for an instant before it goes.
    const squash = p.broken ? (run.time - (p.brokeAt ?? -1)) / .075 : 0
    if (squash >= 1 || (squash && reduced) || gap < -3 || gap > 76) return
    const wall = !pin && run.smash!.pattern === 'wall'
    const seed = Math.sin(p.index * 14.71 + p.x * 22)
    const round = !wall && !pin && p.kind !== 'bamboo'
    const scale = p.cargo?.scale ?? (round ? 1 + .055 * seed : 1)
    const yaw = obstacleYaw(p.s) + (round || pin ? seed * (p.kind === 'water' ? .28 : 1.7) : 0)
    const { base, normal, bank } = fit(run, p)
    const sway = !reduced && (run.titan || rattle) ? (.06 * (1 - T.MathUtils.smoothstep(gap, 2, 14)) + rattle) * Math.sin(t * 36 + p.s) : 0
    const lean = reduced || p.cargo ? 0 : run.smash!.tilt(p)
    pose.position.copy(base)
    pose.rotation.set(-lean * 1.14, yaw, sway, 'YXZ')
    pose.quaternion.premultiply(bank)
    const buckle = !reduced && wall && Math.abs(run.x - p.x) < 2.8 ? 1 - T.MathUtils.smoothstep(gap, 2, 5) : 0
    pose.scale.set(scale + .09 * buckle, scale - .14 * buckle, scale * p.thickness)
    if (squash) {
      pose.scale.y *= 1 - .8 * squash
      pose.scale.x *= 1 + .5 * squash
      pose.scale.z *= 1 + .5 * squash
    }
    show(meshes[p.kind], seed > .45 ? 0xffeccd : seed < -.45 ? 0xd8d3c7 : 0xffffff)
    if (wall && p.kind === 'bamboo') {
      // Bind three bundles rather than stretching individual round stalks.
      for (const side of [-1, 1]) {
        pose.position.copy(base)
        pose.translateX(1.49 * side)
        pose.scale.y = .86 - .14 * buckle
        show(meshes.bamboo, 0xdedaa8)
      }
    }
    if (squash) return
    if (p.fill || p.kind === 'gulal') {
      const powder = p.kind === 'gulal'
      pose.translateY((powder ? .75 : .84) * scale)
      if (p.fill === 'water') show(meshes.surface, 0x95e9f2)
      else if (p.fill === 'mango' || p.fill === 'flowers') show(meshes.fruit, p.fill === 'mango' ? 0xffc329 : 0xff8411)
      else {
        pose.scale.setScalar((powder ? .82 : .24) * scale)
        show(meshes.fill, spectrum[p.index % spectrum.length])
      }
    }
    if (p.lift) return
    pose.position.copy(base).addScaledVector(normal, .086)
    pose.rotation.set(0, obstacleYaw(p.s), 0)
    pose.quaternion.premultiply(bank)
    pose.scale.set(wall ? 8.5 : p.kind === 'clay' ? 2.3 : 3.55, 1, wall ? 1.6 + p.thickness : 3.1)
    show(meshes.shadow)
  }
  function seat(run: Run, s: number, x: number) {
    pose.position.set(bend(s) + x, run.ground(s, x), -s)
    pose.quaternion.setFromUnitVectors(up, groundNormal(run, s, x))
    pose.rotateY(obstacleYaw(s))
  }
  function goldWheel(scale: number, angle: number, color: number, spin = 0) {
    pose.rotateY(-Math.PI / 2 + angle)
    pose.rotateX(spin)
    pose.scale.setScalar(scale)
    show(meshes.tyre)
    show(meshes.rim, color)
  }
  const slingBase = new T.Vector3(), slingBank = new T.Quaternion()
  function cargo(run: Run, t: number, reduced: boolean) {
    const stock = run.cargo!
    const ready = stock.ready(run)
    const rally = stock.rally
    // Rolling Thunder throws one of the actual landing melons into the
    // jump arc. It still bursts only if the landing earns a sweep.
    const line = run.lines
    const melon = !reduced && (run.level === 8 || run.udaan?.loaded) && !rally && run.y && line && line.takeoff >= 0
      ? stock.loads.find(l => l.reaction === 'spill' && !l.taken && l.s > run.at - 12 && l.s < run.at + 43)?.pieces[0]
      : undefined
    const gold = 0xffbc43
    for (const group of [stock.loads, stock.extras]) for (const pile of group) {
      const gap = pile.s - run.at
      const wave = stock.waves.find(w => w.load === pile)
      if ((gap > 47 && !wave) || gap < -23) continue
      if (pile.bonus === 'sling') {
        if (gap < -6) continue
        seat(run, pile.s + 1.54, pile.side * 3.815)
        if (pile.side < 0) pose.rotateY(Math.PI)
        pose.scale.setScalar(1)
        show(meshes.hoist)
        if (!pile.taken || wave?.flight || wave?.delayUntil !== undefined) {
          if (!reduced && rally?.load.sling === pile && rally.phase === 'high') pose.rotateZ(.025 * Math.sin(t * 16))
          show(meshes.sling)
          slingBase.copy(pose.position)
          slingBank.copy(pose.quaternion)
          for (const p of pile.pieces) {
            pose.position.copy(slingBase)
            pose.quaternion.copy(slingBank)
            pose.translateX((p.x - pile.side * 3.815) * pile.side)
            pose.translateY(p.lift)
            pose.translateZ((pile.s + 1.54 - p.s) * pile.side)
            pose.rotateY(p.index * 2.4)
            pose.scale.setScalar(p.cargo!.scale)
            show(meshes.melon, p.index % 2 ? 0xf5e9cb : 0xffffff)
          }
        }
        continue
      }
      for (const p of pile.pieces) {
        if (melon === p) continue
        const rattle = wave && Math.abs(p.s - wave.front) < 4 ? .22 : pile === ready ? .065 : 0
        draw(run, p, t, reduced, true, rattle)
      }
      for (const deck of pile.decks) {
        if (deck.last.broken || deck.s < run.at - 5) continue
        seat(run, deck.s, pile.side * (deck.double ? 4.28 : 4.73))
        pose.scale.set(deck.double ? 1.85 : 1, 1, deck.depth / 4)
        if (wave && !reduced && Math.abs(deck.s - wave.front) < 2.3) pose.rotateZ(-pile.side * .18)
        show(meshes.cart, pile === ready ? 0xffedab : 0xe6dfd5)
        pose.translateY(.07)
        pose.scale.set(2.7, 1, deck.depth * 1.5)
        show(meshes.shadow)
      }
      if (pile.sling && !pile.taken && gap > -1) {
        seat(run, pile.s + 2.4, pile.side * 4.38)
        pose.translateY(1.02)
        goldWheel(pile === ready ? 1.5 : 1.18, -.39 * pile.side, gold)
      }
    }
    if (melon && line) {
      const rise = T.MathUtils.smoothstep(run.time - line.takeoff, 0, .31)
      const volley = line.move ? T.MathUtils.smoothstep(run.time - Math.max(line.started, line.takeoff + .32), 0,
        run.udaan?.loaded ? .81 : .65) : 0
      const u = rise * (1 - volley)
      const x = T.MathUtils.lerp(melon.x, run.x + 1.63 * melon.side, u)
      const s = T.MathUtils.lerp(melon.s, run.at + 2.5, u)
      seat(run, s, x)
      pose.translateY((run.y + .62) * u + 2 * Math.sin(Math.PI * volley))
      pose.rotateY(t * 11)
      pose.scale.setScalar(.73 + .23 * u)
      show(meshes.melon)
    }
    const special = stock.special
    if (special && !reduced) {
      const age = (run.time - special.start) / .64
      if (special.name === 'Fruit Storm' && age < 1) {
        for (let i = 0; i < 14; i++) {
          const t = clamp(age * 1.45 - i * .033, 0, 1)
          if (!t || t === 1) continue
          const side = i % 2 ? -1 : 1
          seat(run, run.at + 6 + (i % 7) * 1.76, side * (1.33 + t * 3.1))
          pose.translateY((1 - t * t) * (3.43 + i % 4 * .62))
          pose.rotateZ(i + t * 7)
          pose.scale.setScalar(.6 + .2 * Math.sin(i))
          show(meshes.melon)
        }
      }
    }
    if (rally) {
      const side = rally.load.side, age = run.time - rally.since
      const high = rally.phase === 'high'
      const rise = reduced ? 1 : T.MathUtils.smoothstep(age, 0, .22)
      const pull = rally.phase === 'hub' ? 1 - rise : 0
      const s = T.MathUtils.lerp(run.at + 3.6, rally.load.s + 2.4, pull)
      const x = T.MathUtils.lerp(clamp(run.x + side * (1.72 + run.size * .53), -4.3, 4.3), side * 4.38, pull)
      seat(run, s, x)
      pose.translateY(.08)
      pose.scale.set(2.4, 1, 2.8)
      show(meshes.shadow)
      pose.translateY(.8 + (high ? 2.44 * rise : Math.sin(pull * Math.PI) * 1.26) +
        (reduced ? 0 : .21 * Math.abs(Math.sin(age * 10))))
      goldWheel(1.48, side * .56, 0x7affdc,
        reduced ? 0 : -run.time * 9)
    }
    for (const wave of stock.waves) {
      if (!wave.heavy || wave.delayUntil !== undefined) continue
      const { side, reaction } = wave.load
      if (wave.flight) {
        const f = wave.flight, u = clamp((run.time - f.start) / f.duration, 0, 1)
        const bank = wave.shot === 'Carrom Cut', up = wave.shot === 'Gully Six'
        const s = f.s + (wave.origin - f.s) * u
        const x = bank ? f.side * (2.45 + 2 * Math.min(1, u * 4) - 9 * Math.max(0, (u - .25) / .75)) :
          side * (2.45 + u * 1.47)
        seat(run, s, x)
        const h = f.height + ((up ? 3.92 : .83) - f.height) * u
        pose.translateY(h + (reduced ? 0 : Math.sin(Math.PI * u) * (up ? 1.8 : .92)))
        goldWheel(1.51, side * .72, gold, reduced ? 0 : -run.time * 16)
      } else if (wave.shot === 'Gully Six') {
        if (!reduced) for (let i = wave.next; i < wave.end; i++) {
          const p = wave.load.pieces[i]
          const fall = clamp((wave.front - wave.origin) / (p.s - wave.origin), 0, 1)
          const s = T.MathUtils.lerp(wave.origin + i * .18, p.s, fall)
          seat(run, s, T.MathUtils.lerp(side * (3.4 + i % 2 * .8), p.x, fall))
          pose.translateY(3.72 * (1 - fall * fall))
          pose.rotateY(i * 3 + fall * 8)
          pose.scale.setScalar(.67)
          show(meshes.melon)
        }
      } else if (wave.finisher) continue
      else if (reaction === 'tyre' || wave.shot === 'Carrom Cut' || wave.shot === 'Straight Drive') {
        const roll = (wave.front - wave.origin) / 10
        const hop = reduced ? 0 : Math.abs(Math.sin(roll * Math.PI * 2))
        seat(run, wave.front, side * (3.62 - 1.18 * Math.sin(roll * Math.PI)))
        pose.translateY(.08)
        pose.scale.set(2.4, 1, 3)
        show(meshes.shadow)
        pose.translateY(.86 + hop * .64)
        pose.rotateY(side * .54 * Math.cos(roll * Math.PI))
        pose.rotateZ(-side * .19)
        pose.rotateX(-wave.front * 1.46)
        pose.scale.setScalar(1.57)
        show(meshes.tyre)
      } else if (reaction === 'spill') {
        for (let i = 0; i < 3; i++) {
          seat(run, wave.front - i * .95, side * (3.3 + .72 * Math.sin(i * 3 + wave.front * .4)))
          pose.translateY(.45)
          pose.rotateX(-wave.front * 2)
          pose.translateY(-.45)
          pose.scale.setScalar(.82)
          show(meshes.melon)
        }
      }
    }
  }
  return (run: Run, t: number, idle: boolean, reduced: boolean) => {
    for (const mesh of batches) mesh.count = 0
    const head = arc(run, !idle && !reduced && !run.hit && !run.finished)
    if (head && run.cargo?.special) {
      const shot = run.cargo.special
      const phase = (run.time - shot.start) / .56
      pose.position.copy(head)
      pose.rotation.set(Math.sin(phase * Math.PI * 2) * .89, 0, shot.side * .34)
      goldWheel(1.63 * Math.min(1, (1 - phase) * 6), shot.side * .52,
        shot.name === 'Spin Shot' ? 0xffcd43 : 0x79ffed, -phase * 34)
    }
    if (!idle && run.smash) {
      const look = looks[placeAt(run)]
      const rain = look.layers.rain ?? 0
      material.roughness = .84 - .27 * rain
      metal.roughness = .56 - .19 * rain
      fresh.roughness = .54 - .18 * rain
      material.color.setRGB(1 - .09 * rain, 1 - .13 * look.dust, 1 - .24 * look.dust)
      metal.color.copy(material.color)
      fresh.color.copy(material.color)
      for (const p of run.smash.pins) draw(run, p, t, reduced, true)
      for (const p of run.smash.pieces) draw(run, p, t, reduced, false)
      if (run.cargo) cargo(run, t, reduced)
    }
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true
    }
  }
}
