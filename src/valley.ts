import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { propTile, type Kit } from './materials'
import { poolHeight } from './ground'
import { axle, bend, bridge, chute, ford, ground, heading, length, lip, pool, rampWidth, screens, surface, terraces, type Run } from './run'

function batch(parent: T.Group, material: T.Material, pieces: T.BufferGeometry[]) {
  const mesh = new T.Mesh(mergeGeometries(pieces), material)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
}

function cartwheel(kit: Kit) {
  const wheel = new T.Group()
  const rim = new T.TorusGeometry(0.78, 0.106, 7, 32)
  const spokes = Array.from({ length: 6 }, (_, i) =>
    new T.BoxGeometry(0.076, 1.51, 0.095).rotateZ(i * Math.PI / 6))
  batch(wheel, kit.Wood, [rim, ...spokes])
  batch(wheel, kit.Brass, [
    new T.CylinderGeometry(0.19, 0.19, 0.38, 16).rotateX(Math.PI / 2),
    new T.TorusGeometry(0.82, 0.043, 5, 32).translate(0, 0, 0.078),
    new T.TorusGeometry(0.82, 0.043, 5, 32).translate(0, 0, -0.078),
  ])
  return wheel
}

function timber(kit: Kit, bark: T.Material, radius: number, span: number) {
  const log = new T.Group()
  const trunk = new T.CylinderGeometry(radius, radius * .94, span, 14).rotateZ(Math.PI / 2)
  batch(log, bark, [trunk])
  const ends = [], ties = []
  for (const side of [-1, 1]) {
    ends.push(new T.CircleGeometry(radius * 0.89, 14).rotateY(side * Math.PI / 2).translate(side * (span / 2 + 0.01), 0, 0))
    for (const d of [.29, .33]) {
      ties.push(new T.TorusGeometry(radius, 0.035, 5, 14).rotateY(Math.PI / 2).translate(side * d * span, 0, 0))
    }
  }
  batch(log, kit.Wood, ends)
  batch(log, kit.Brass, ties)
  return log
}

// Map by physical height so a painted stripe stays level across a rolled rim.
export function turned(points: number[][], sides = 16) {
  const g = new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), sides)
  const height = Math.max(...points.map(p => p[1]))
  const uv = g.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setY(i, g.attributes.position.getY(i) / height)
  return g
}

export function matka() {
  return propTile(turned([[.24, 0], [.32, .065], [.45, .29], [.47, .42], [.43, .56],
    [.27, .71], [.23, .78], [.29, .82], [.28, .88], [.22, .88], [.19, .78], [0, .67]]), 'clay')
}

export function valleyProps(kit: Kit, maps: Record<string, T.Texture>, gold: T.Material) {
  const pots = new T.Group()
  const clay = new T.MeshStandardMaterial({
    map: maps.smash, bumpMap: maps.smash, bumpScale: .025, roughness: .84,
  })
  const belly = matka()
  const stripe = new T.TorusGeometry(.464, .014, 4, 16).rotateX(Math.PI / 2)
  const vessels = [], bands = []
  for (const [x, y, scale] of [[-0.5, 0, 1], [0.46, 0, 1], [0, 0.79, 0.72]]) {
    vessels.push(belly.clone().rotateY(x * 3.27).scale(scale, scale, scale).translate(x, y, 0))
    for (const h of [.33, .49]) bands.push(stripe.clone().scale(scale, scale, scale).translate(x, y + h * scale, 0))
  }
  batch(pots, clay, vessels)
  batch(pots, kit.Brass, bands)

  const cane = new T.Group()
  const bamboo = new T.MeshStandardMaterial({ map: maps.smash, roughness: .75 })
  const stalks = [], ties = []
  for (let i = -7; i <= 7; i++) {
    const h = 1.41 + Math.sin(i * 6.8) * 0.18 + 0.23 * Math.cos(i * 2.17)
    stalks.push(new T.CylinderGeometry(0.064, 0.078, h + 0.16, 7).translate(i * 0.165, h / 2 - 0.08, 0))
    for (const y of [0.17, 0.88]) {
      ties.push(new T.CylinderGeometry(0.082, 0.082, 0.07, 7).translate(i * 0.165, y + Math.sin(i) * 0.06, 0))
    }
  }
  for (const y of [0.34, 1.05]) ties.push(new T.BoxGeometry(2.55, 0.095, 0.21).translate(0, y, 0))
  batch(cane, bamboo, [...stalks.map(g => propTile(g, 'bamboo')), ...ties.map(g => propTile(g, 'jute'))])
  cane.add(new T.Mesh(new T.PlaneGeometry(1.08, 0.75).translate(0, 0.7, 0.12), gold))

  const cart = new T.Group()
  const wood = [new T.BoxGeometry(3.38, 0.2, 1.66).translate(0, 0.83, 0)]
  const trim = []
  for (const side of [-1, 1]) {
    for (const y of [1.07, 1.39]) {
      wood.push(new T.BoxGeometry(3.33, 0.28, 0.1).translate(0, y, side * 0.78))
      wood.push(new T.BoxGeometry(0.1, 0.28, 1.64).translate(side * 1.64, y, 0))
    }
    for (const z of [-0.86, 0.86]) {
      wood.push(new T.BoxGeometry(0.17, 1.34, 0.16).translate(side * 1.48, 1.12, z))
      for (const y of [0.79, 1.53]) trim.push(new T.BoxGeometry(0.2, 0.12, 0.19).translate(side * 1.48, y, z))
    }
    const wheel = cartwheel(kit)
    wheel.position.set(0, 0.86, side * 0.99)
    cart.add(wheel)
  }
  const wagon = cart.clone()
  batch(wagon, kit.Wood, wood)
  batch(wagon, kit.Brass, trim)
  const fanCart = wagon.clone()
  const bark = new T.MeshStandardMaterial({ map: maps.bark, roughness: .87 })
  const payload = timber(kit, bark, 0.72, 4.8)
  payload.position.y = 1.94
  wagon.add(payload)
  const stack = new T.Group()
  const logs = []
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3 - i; j++) {
      logs.push(new T.CylinderGeometry(0.37, 0.39, 3.05, 10).rotateZ(Math.PI / 2)
        .translate(0, 0.39 + i * 0.68, (j - 1 + i * 0.5) * 0.8))
    }
  }
  batch(stack, bark, logs)
  batch(stack, kit.Rope, [-1, 1].map(side => new T.TorusGeometry(1.15, .072, 5, 12)
    .rotateY(Math.PI / 2).translate(side * 1.12, 0.89, 0)))
  batch(cart, kit.Wood, wood)
  batch(cart, kit.Brass, trim)
  const harvest = []
  for (let i = 0; i < 26; i++) {
    harvest.push(new T.SphereGeometry(0.22, 8, 6).scale(1, 1.24, 1).rotateZ(i * 2.7)
      .translate((i % 7 - 3) * 0.42, 1.53 + 0.13 * Math.sin(i * 12.78), Math.floor(i / 7) * 0.37 - 0.54))
  }
  const mango = new T.MeshStandardMaterial({ color: 0xf8a82c, map: maps.freckles, roughness: .52, emissive: 0x602304 })
  batch(cart, mango, harvest)
  const garland = new T.MeshBasicMaterial({ map: maps.marigold, alphaTest: 0.42 })
  cart.add(new T.Mesh(new T.PlaneGeometry(3.38, 0.37).translate(0, 1.42, 0.98), garland))
  const sun = new T.MeshStandardMaterial({ map: maps.rosette, emissiveMap: maps.rosette, emissive: 0xffae36 })
  cart.add(new T.Mesh(new T.CircleGeometry(0.46, 24).translate(0, 0.86, 1.21), sun))
  const barrow = cart.clone()
  batch(barrow, kit.Wood, [-1, 1].map(i => new T.CylinderGeometry(.075, .11, 3.1, 7)
    .rotateX(Math.PI / 2).translate(i * .64, .68, -2.05)))
  barrow.add(new T.Mesh(new T.PlaneGeometry(1.1, .74).translate(0, 1.35, 1.26), gold))
  const painted = clay.clone()
  painted.color.setRGB(1.24, 1.55, 1.63)
  batch(fanCart, painted, [-1, 0, 1].map(x => belly.clone().rotateY(x * 2)
    .translate(x * .97, 1.43, 0)))
  batch(fanCart, kit.Rope, [-1, 1].map(i => new T.BoxGeometry(.092, .94, 1.8).translate(i * .5, 1.56, 0)))
  batch(fanCart, kit.Wood, [new T.BoxGeometry(2.5, .84, .11).translate(0, 1.32, 1.07)])
  fanCart.add(new T.Mesh(new T.PlaneGeometry(2.2, .92).translate(0, 1.34, 1.14), gold))
  const single = new T.Group()
  batch(single, painted, [belly.clone().scale(1.42, 1.42, 1.42)])
  batch(single, kit.Brass, [stripe.clone().scale(1.42, 1.42, 1.42).translate(0, .47, 0)])
  const jars = new T.Group()
  const clayPile = [], rims = []
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3 - i; j++) {
      const x = (j - 1 + i * 0.5) * 0.93
      clayPile.push(belly.clone().rotateY(j * 2.16 + i).translate(x, i * .79, 0))
      rims.push(stripe.clone().translate(x, i * .79 + .33, 0))
    }
  }
  batch(jars, clay, clayPile)
  batch(jars, kit.Brass, rims)

  const stall = new T.Group(), tower = new T.Group()
  const cloth = new T.MeshStandardMaterial({ map: maps.silk, side: T.DoubleSide, roughness: 0.83 })
  for (const building of [stall, tower]) {
    const high = building === tower
    const h = high ? 4.85 : 2.62
    const frame = [], lashings = []
    for (const side of [-1, 1]) {
      for (const z of [-.8, .8]) {
        frame.push(new T.CylinderGeometry(.085, .136, h + .5, 8).translate(side * 1.46, h / 2 - .12, z))
        for (const y of [1, h - .27]) {
          lashings.push(new T.CylinderGeometry(.158, .156, .22, 8).translate(side * 1.46, y, z))
        }
      }
      frame.push(new T.BoxGeometry(3.54, .13, .16).translate(0, h - .27, side * .8))
      if (high) frame.push(new T.CylinderGeometry(.078, .093, 4.55, 7).rotateZ(.69 * side).translate(0, 1.92, .85))
    }
    const shelf = high ? 3.28 : 1
    frame.push(new T.BoxGeometry(3.3, .2, 1.85).translate(0, shelf, 0))
    frame.push(new T.BoxGeometry(3.48, .3, .16).translate(0, shelf + .13, .92))
    batch(building, high ? bamboo : kit.Wood, high ? frame.map(g => propTile(g, 'bamboo')) : frame)
    batch(building, kit.Rope, lashings)
    const awning = new T.PlaneGeometry(3.96, 2.49, 16, 6)
    const p = awning.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getY(i)
      p.setXYZ(i, x, h + (high ? 1 : .51) * (1 - Math.abs(x) / 2) - .16 * z + .04 * Math.cos(16 * x), -z)
    }
    awning.computeVertexNormals()
    building.add(new T.Mesh(awning, cloth), new T.Mesh(new T.PlaneGeometry(3.84, .48).translate(0, h - .06, 1.24), garland))
    if (high) building.add(new T.Mesh(new T.PlaneGeometry(1.4, 1.32).translate(0, h - .92, 1.02), cloth))
    else batch(stall, mango, harvest.map(g => g.clone().translate(0, -.22, 0)))
  }
  for (const [model, y, z] of [[stall, .95, 1.08], [tower, 2.2, 1.08], [jars, 1, .5],
    [stack, 1, 1.26], [wagon, 1.24, 1.1]] as const) {
    model.add(new T.Mesh(new T.PlaneGeometry(1.39, .97).translate(0, y, z), gold))
  }
  return { cart, pots, cane, jars, stall, tower, stack, wagon, barrow, fanCart, single }
}

// Project each vertex down onto the trail so paint stays flush on the bank and ramp.
function stamp(shape: T.BufferGeometry, s: number, x: number) {
  const p = shape.attributes.position
  for (let i = 0; i < p.count; i++) {
    const at = s + p.getY(i), side = x + p.getX(i)
    p.setXYZ(i, bend(at) + side, ground(at, side) + 0.07, -at)
  }
  return shape
}

// A pair of turquoise chevrons sits just inside either verge of a clean downhill.
// Use the same four-metre grade as a perfect landing, not the camera's smoothed pitch.
function landings(models: T.Group) {
  const arrows = new T.InstancedMesh(mergeGeometries([-1, 1].flatMap(side => [0, .52].map(z =>
    new T.PlaneGeometry(.52, .145).rotateZ(-side * .66).translate(side * .18, z, 0).rotateX(-Math.PI / 2)))),
  new T.MeshBasicMaterial({ color: 0x77ffe7, transparent: true, opacity: .8, depthWrite: false }), 16)
  arrows.frustumCulled = false
  models.add(arrows)
  const matrix = new T.Matrix4()
  return (run: Run, idle: boolean) => {
    arrows.visible = !idle && (run.safar || run.ranked) && !run.hit && !run.finished && !run.swing && !run.diving
    if (!arrows.visible) return
    let n = 0
    for (let at = Math.ceil(run.at / 6) * 6; at < run.at + 42; at += 6) {
      const s = at % length
      if ((run.fork && s >= bridge.entry - 2 && s <= bridge.exit + 2) ||
        (run.terrain === 'steps' && s >= terraces[0] - 2 && s < pool + 12) ||
        (run.terrain === 'chute' && s >= chute.lip - 2 && s < chute.stack + 4) ||
        Math.abs(s - ford) < 12 || Math.abs(s - (run.kuan?.well.s ?? -20)) < 10 ||
        (run.safar && run.distance + at - run.at >= run.levelEnd - 12)) continue
      if (run.ground(s - 2, run.x) - run.ground(s + 2, run.x) <= .38) continue
      for (const x of [-4.14, 4.14]) {
        const slope = run.ground(s - .5, x) - run.ground(s + .5, x)
        const bank = run.ground(s, x + .5) - run.ground(s, x - .5)
        matrix.set(1, 0, bend(s - .5) - bend(s + .5), bend(s) + x,
          bank, 1, slope, run.ground(s, x) + .084, 0, 0, 1, -at, 0, 0, 0, 1)
        arrows.setMatrixAt(n++, matrix)
      }
    }
    arrows.count = n
    arrows.visible = n > 0
    if (n) arrows.instanceMatrix.needsUpdate = true
  }
}

function mahseer(scales: T.Texture) {
  const fish = new T.Group()
  const body = new T.SphereGeometry(1, 24, 14)
  const { position } = body.attributes
  const colors = []
  const tint = new T.Color()
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i)
    const taper = 1 + x * 0.38
    position.setXYZ(i, 0.75 * x, 0.28 * y * taper, 0.19 * position.getZ(i) * taper)
    tint.setHex(y > 0.42 ? 0xbc510d : y < -0.34 ? 0xffedaf : 0xffbc2b)
    colors.push(...tint.toArray())
  }
  body.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  body.computeVertexNormals()
  fish.add(new T.Mesh(body, new T.MeshStandardMaterial({
    map: scales, vertexColors: true, roughness: 0.25, metalness: 0.28, emissive: 0x361300,
  })))
  const red = new T.MeshStandardMaterial({ color: 0xed5b15, roughness: 0.39, emissive: 0x581207 })
  const fin = new T.SphereGeometry(1, 10, 6).scale(0.28, 0.09, 0.035)
  const tail = new T.Mesh(mergeGeometries([-1, 1].map(sign =>
    fin.clone().rotateZ(sign * 0.68).translate(-0.14, -sign * 0.105, 0))), red)
  tail.position.x = -0.66
  const eyes = [], iris = [], fins = [fin.clone().rotateZ(-0.44).translate(-0.07, 0.255, 0)]
  for (const side of [-1, 1]) {
    fins.push(fin.clone().scale(0.73, 0.8, 1).rotateZ(0.53).translate(0.11, -0.15, side * 0.17))
    eyes.push(new T.SphereGeometry(0.062, 10, 8).translate(0.51, 0.068, side * 0.159))
    iris.push(new T.SphereGeometry(0.036, 8, 6).translate(0.53, 0.069, side * 0.203))
  }
  fish.add(tail, new T.Mesh(mergeGeometries(fins), red),
    new T.Mesh(mergeGeometries(eyes), new T.MeshStandardMaterial({ color: 0xffed9a })),
    new T.Mesh(mergeGeometries(iris), new T.MeshStandardMaterial({ color: 0x151414, roughness: 0.16 })))
  let side = 1
  fish.visible = false
  return { fish, swim(run: Run, t: number) {
    const phase = (run.at - ford + 15) / 28
    const visible = run.flooded && phase > 0 && phase < 1
    if (visible && !fish.visible) side = run.x > 0 ? -1 : 1
    fish.visible = visible
    if (!visible) return
    const arc = Math.sin(phase * Math.PI)
    const s = run.at + 4.5 + Math.cos(phase * Math.PI) * 1.5
    const x = T.MathUtils.lerp(4.2 * side, run.x * 0.63 + 2.55 * side, arc)
    fish.position.set(bend(s) + x, surface + 0.12 + arc * (1.84 * run.size + 0.96), -s)
    tail.rotation.y = Math.sin(t * 27) * 0.7
    fish.rotation.set(0, side * (Math.PI / 2 + 0.92) + heading(s), 0.76 * Math.cos(phase * Math.PI), 'YXZ')
    fish.scale.setScalar(1.23 * T.MathUtils.smoothstep(arc, 0, 0.4))
  } }
}

function kiteLine(models: T.Group, maps: Record<string, T.Texture>) {
  const group = new T.Group()
  const paper = new T.MeshLambertMaterial({ map: maps.canvas, side: T.DoubleSide, color: 0xff5122, emissive: 0x581403 })
  const gold = new T.MeshLambertMaterial({ map: maps.silk, side: T.DoubleSide, color: 0xffce53, emissive: 0x6d3802 })
  const sail = new T.PlaneGeometry(1.48, 1.48, 2, 2).rotateZ(Math.PI / 4)
  sail.attributes.position.setZ(4, .14)
  sail.computeVertexNormals()
  const kite = new T.Mesh(sail, paper)
  const frame: T.BufferGeometry[] = [new T.BoxGeometry(.042, 2.13, .045).translate(0, 0, .15),
    new T.BoxGeometry(2.12, .04, .045).translate(0, 0, .15)]
  for (const side of [-1, 1]) {
    frame.push(new T.BoxGeometry(.11, 1.21, .035).rotateZ(-side * .785).translate(side * .43, -.41, .14))
  }
  frame.push(new T.PlaneGeometry(.37, .37).rotateZ(Math.PI / 4).translate(0, 0, .19))
  kite.add(new T.Mesh(mergeGeometries(frame.map(g => g.toNonIndexed())), gold))
  const tassels: T.Mesh[] = []
  for (let i = 0; i < 6; i++) {
    const strip = new T.Mesh(new T.PlaneGeometry(.087, .49).translate(0, -.22, 0), i % 2 ? gold : paper)
    strip.position.y = i ? -.42 : -1
    if (i % 2) strip.add(new T.Mesh(new T.PlaneGeometry(.27, .2).rotateZ(.65).translate(0, -.24, .01), gold))
    const parent = tassels.at(-1) ?? kite
    parent.add(strip)
    tassels.push(strip)
  }
  const petals = new T.InstancedMesh(propTile(new T.CircleGeometry(1, 6), 'flower'),
    new T.MeshLambertMaterial({ map: maps.smash, side: T.DoubleSide, emissive: 0x7a4401 }), 108)
  const pose = new T.Object3D(), tint = new T.Color()
  petals.frustumCulled = false
  petals.instanceMatrix.setUsage(T.DynamicDrawUsage)
  for (let i = 0; i < petals.count; i++) petals.setColorAt(i, tint.setHex(i % 4 ? 0xffda18 : 0xff870b))
  const lane = new T.InstancedMesh(new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ color: 0xffde71, transparent: true, opacity: .86, depthWrite: false }), 24)
  lane.frustumCulled = false
  group.add(kite, petals, lane)
  models.add(group)
  return (run: Run, clock: number, reduced: boolean, idle: boolean) => {
    const side = run.udaan?.lane
    group.visible = !!side && !idle && run.at < 125 && !run.hit
    if (!side || !group.visible) return
    const t = reduced ? 0 : clock
    const high = run.udaan?.soaring
    const x = 2.47 * side
    const rise = high ? T.MathUtils.smoothstep(run.at, lip, lip + 14) : 0
    const kiteS = high ? 82 + (run.at - lip) * .66 : 82
    kite.position.set(bend(kiteS) + side * (3.9 + 2.2 * rise), 8.6 + 3.6 * rise + .34 * Math.sin(t * 2), -kiteS)
    kite.rotation.set(.27, heading(kiteS) - side * .35, side * (.42 + .19 * Math.sin(t * 2.7)), 'YXZ')
    kite.scale.setScalar(.85 + .32 * rise)
    kite.visible = run.at < kiteS + 2
    for (const [i, tie] of tassels.entries()) tie.rotation.z = .21 * Math.sin(i * .88 - t * 8) - side * .11
    petals.visible = run.at < lip + 3
    if (petals.visible) {
      for (let i = 0; i < petals.count; i++) {
        const u = (i * .618034 + t * .13) % 1
        const s = 42 + u * 31
        const dx = x + .58 * Math.sin(i * 22 + t * 3)
        const rise = Math.max(0, s - lip + 3)
        pose.position.set(bend(s) + dx, run.ground(s, dx) + .13 + .13 * Math.sin(i + t * 5) + .064 * rise * rise, -s)
        pose.rotation.set(-1 + .48 * Math.cos(i + t * 6), t * 2 + i, i * 2.3)
        pose.scale.set(.18, .105, .18)
        pose.updateMatrix()
        petals.setMatrixAt(i, pose.matrix)
      }
      petals.instanceMatrix.needsUpdate = true
    }
    lane.count = 0
    for (let i = 0; i < 11; i++) {
      const s = high ? 111 + i * 1.46 : 43 + i * 2.1
      if (s < run.at - 1) continue
      const flow = high ? T.MathUtils.clamp(run.x, -3.45, 3.45) : x
      for (const edge of [-1, 1]) {
        const dx = flow + edge * (high ? 1.19 : .87)
        pose.position.set(bend(s) + dx, run.ground(s, dx) + .105, -s)
        pose.rotation.set(-Math.PI / 2 + Math.atan(run.ground(s + .5, dx) - run.ground(s - .5, dx)),
          heading(s), -edge * .26, 'YXZ')
        pose.scale.set(high ? .23 : .15, high ? 1.12 : 1.44, 1)
        pose.updateMatrix()
        lane.setMatrixAt(lane.count++, pose.matrix)
      }
    }
    lane.instanceMatrix.needsUpdate = true
  }
}

export function createValley(models: T.Group, kit: Kit, fruit: T.Group, maps: Record<string, T.Texture>) {
  const downhill = landings(models)
  const flightLine = kiteLine(models, maps)
  const paint = new T.MeshBasicMaterial({ color: 0xffce4b, transparent: true, opacity: 0.92, depthWrite: false })
  const lines = []
  for (const side of [-1, 1]) {
    lines.push(stamp(new T.PlaneGeometry(0.13, 8, 1, 20), lip - 4, side * rampWidth))
    for (let i = 0; i < 3; i++) {
      lines.push(stamp(new T.PlaneGeometry(2.95, 0.29, 24).rotateZ(-side * 0.35),
        lip - 1.2 - i * 2.34, side * 1.37))
    }
  }
  const ramp = new T.Mesh(mergeGeometries(lines), paint)
  const ring = new T.Mesh(new T.RingGeometry(0.94, 1, 48), paint.clone())
  const aim = new T.Mesh(new T.RingGeometry(0.83, 1, 40), paint.clone())
  const stomp = new T.Mesh(new T.PlaneGeometry(2.15, 1.4).rotateZ(Math.PI),
    new T.MeshBasicMaterial({ map: maps.arrows, color: 0xffc931, alphaTest: .32 }))
  const wheel = cartwheel(kit)
  const log = timber(kit, new T.MeshStandardMaterial({ map: maps.bark }), .72, 4.8)
  batch(log, new T.MeshBasicMaterial({ color: 0xffc04a }), [-1, 1].map(side =>
    new T.TorusGeometry(.735, .042, 5, 18).rotateY(Math.PI / 2).translate(1.77 * side, 0, 0)))
  const halo = new T.Mesh(new T.TorusGeometry(0.89, 0.037, 6, 36),
    new T.MeshBasicMaterial({ color: 0xffe47c }))
  wheel.add(halo)
  const prize = fruit.clone()
  const footprint = new T.Mesh(mergeGeometries([-1, 0, 1].map(i =>
    new T.CircleGeometry(1, 9).scale(0.125, 0.55, 1).translate(0, 0.41, 0).rotateZ(i * 0.61))),
  new T.MeshBasicMaterial({ color: 0xfff1c6, transparent: true, opacity: 0.64, depthWrite: false }))
  const prints = new T.InstancedMesh(footprint.geometry, new T.MeshBasicMaterial({
    color: 0xbffcff, transparent: true, opacity: 0.88, depthWrite: false,
  }), 24)
  const claws = new T.InstancedMesh(footprint.geometry, new T.MeshBasicMaterial({
    color: 0x96ffec, transparent: true, depthWrite: false,
  }), 2)
  claws.frustumCulled = false
  models.add(claws)
  // Tiny tracks cross the ridge toward July, then reappear on the final climb.
  const print = new T.Object3D()
  for (let i = 0; i < prints.count; i++) {
    const s = 287 + i * 2.6
    const x = 2.65 * Math.cos(i * 0.145) + (i % 2 ? 0.33 : -0.33)
    at(print, s, x)
    print.scale.setScalar(0.72)
    print.updateMatrix()
    prints.setMatrixAt(i, print.matrix)
  }
  const { fish, swim } = mahseer(maps.freckles)
  const tracks = new T.InstancedMesh(mergeGeometries([
    new T.CircleGeometry(1, 9).scale(.27, .24, 1).translate(0, -.11, 0),
    ...[-1, 0, 1].map(i => new T.CircleGeometry(1, 9).scale(.14, i ? .34 : .43, 1)
      .translate(0, .49, 0).rotateZ(i * .74)),
  ]), new T.MeshBasicMaterial({
    transparent: true, color: 0xffdf9a, opacity: .73, depthWrite: false, side: T.DoubleSide,
  }), 50)
  tracks.frustumCulled = false
  tracks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  models.add(ramp, ring, aim, stomp, wheel, log, prize, footprint, prints, fish, tracks)
  function followTracks(run: Run) {
    const start = run.era === 'past' ? Infinity : run.level === 28 ? 5 : run.level === 29 ? 1725 : run.level === 27 ? 1698 :
      run.level === 21 ? 1741 : Infinity
    tracks.count = 0
    const from = Math.max(start, run.levelDistance - 6), end = Math.min(1777, run.levelDistance + 58)
    for (let d = Math.ceil(from / 3) * 3; d < end; d += 3) {
      const s = d % length
      if (run.kuan && Math.abs(run.kuan.well.s - s) < 16) continue
      const step = Math.sin(d / 17) * 1.18
      for (const small of [true, false]) {
        if (!small && run.level !== 28) continue
        const x = (small ? 1.42 + step : -1.75 - .53 * step) + (d % 2 ? .21 : -.21)
        const grade = Math.atan(run.ground(s + .5, x) - run.ground(s - .5, x))
        print.position.set(bend(s) + x, run.ground(s, x) + .095, run.levelDistance - run.at - d)
        print.rotation.set(-Math.PI / 2 + grade, heading(s) - Math.atan(Math.cos(d / 17) * .08), 0, 'YXZ')
        const scale = (small ? .61 : 1.07) * T.MathUtils.smoothstep(end - d, 0, 10)
        print.scale.setScalar(scale)
        print.updateMatrix()
        tracks.setMatrixAt(tracks.count++, print.matrix)
      }
    }
    tracks.visible = tracks.count > 0
    if (tracks.visible) tracks.instanceMatrix.needsUpdate = true
  }
  function at(mesh: T.Object3D, s: number, x: number) {
    mesh.position.set(bend(s) + x, ground(s, x) + 0.12, -s)
    const tilt = Math.atan(ground(s + 0.5, x) - ground(s - 0.5, x))
    mesh.rotation.set(-Math.PI / 2 + tilt, heading(s), 0, 'YXZ')
  }
  return (run: Run, t: number, idle: boolean, reduced: boolean) => {
    const s = run.at
    flightLine(run, t, reduced, idle)
    const last = run.udaan?.prints
    claws.visible = !!last && !idle && run.time - last.time < .7
    if (last && claws.visible) {
      claws.material.opacity = .92 * (1 - (run.time - last.time) / .7)
      for (let i = 0; i < 2; i++) {
        const x = last.x + (i ? .56 : -.56) * run.size
        at(print, last.s, x)
        print.position.y = run.ground(last.s, x) + .16
        print.scale.setScalar(run.size * 1.4)
        print.updateMatrix()
        claws.setMatrixAt(i, print.matrix)
      }
      claws.instanceMatrix.needsUpdate = true
    }
    downhill(run, idle)
    prints.visible = run.newYear && s > 225
    followTracks(run)
    swim(run, t)
    log.visible = !!run.log
    if (run.log) {
      const { s, x } = run.log
      const rise = T.MathUtils.smoothstep(s, chute.stack - 5, chute.stack)
      log.position.set(bend(s) + x, run.ground(s, x) + .72 + 2.2 * rise, -s)
      log.rotation.set(-(s - chute.wagon) / .72, heading(s), .05 * Math.sin(s), 'YXZ')
    }
    const launch = run.segment?.ramp ?? true
    ramp.visible = launch && s > 12 && s < lip + 8
    const landing = run.terrain === 'steps' && s > 205 && s < pool + 2 ? pool
      : run.log && s > 209 && s < chute.stack + 2 ? chute.stack : 0
    ring.visible = !!landing || launch && !run.udaan?.soaring && s > 38 && s < axle + 2 && !run.cart.used
    stomp.visible = !!(run.fork && run.segment && !landing && ring.visible)
    if (ring.visible) {
      const targetX = landing ? run.log?.x ?? 0 : run.cart.x
      at(ring, landing || axle, targetX)
      if (stomp.visible) {
        stomp.position.copy(ring.position)
        stomp.position.y += 2.35
      }
      if (landing) {
        ring.position.y = run.safar && landing === pool ? poolHeight(run) + .14 : run.ground(landing, targetX) + .19
        ring.rotation.x = -Math.PI / 2
      }
      ring.scale.set(2.19, 2.8, 1)
      ring.material.opacity = 0.77 + 0.21 * Math.cos(t * 8)
    }
    aim.visible = run.launched && !run.diving && !run.udaan?.soaring && (run.finisher || (launch && !run.cart.used && s < axle))
    if (aim.visible) {
      const targetS = run.landingTarget - run.landingGap
      at(aim, targetS, run.x)
      if (run.finisher) {
        aim.position.y = run.ground(targetS, run.x) + .23
        if (run.safar && landing === pool) aim.position.y = Math.max(aim.position.y, poolHeight(run) + .16)
        aim.rotation.x = -Math.PI / 2 + Math.atan(run.ground(targetS + .5, run.x) - run.ground(targetS - .5, run.x))
      }
      aim.material.color.setHex(run.onTarget ? 0xffde37 : 0xfff8d4)
      aim.scale.setScalar(run.onTarget ? 1.22 : 0.84)
    }
    footprint.visible = launch && !!run.lastLanding && s > 43 && s < run.lastLanding.s + 2
    if (footprint.visible) {
      const { s, x } = run.lastLanding!
      at(footprint, s, x)
      if (run.safar) footprint.position.y = run.ground(s, x) + .13
      if (run.safar && run.inPool) footprint.position.y = poolHeight(run) + .095
    }
    const w = run.wheel
    wheel.visible = !!w
    if (w) {
      const d = w.s - axle
      const hop = Math.abs(Math.sin(d * Math.PI / 15)) * (w.onLine ? 0.9 : 0.32)
      wheel.position.set(bend(w.s) + w.x, run.ground(w.s, w.x) + 0.88 + hop, -w.s)
      wheel.rotation.set(0, heading(w.s) - 0.91 - Math.atan(w.drift), -d / 0.84, 'YXZ')
      halo.visible = w.onLine
      wheel.scale.setScalar(T.MathUtils.smoothstep(8 - Math.abs(w.x), 0, 3))
    }
    prize.visible = run.reward > 0
    if (prize.visible) {
      const f = 1 - run.reward / 0.44
      const x = T.MathUtils.lerp(run.rewardX, run.x, f)
      const z = T.MathUtils.lerp(screens[1], s + run.size * 1.7, f)
      prize.position.set(bend(z) + x, ground(z, x) + 1.4 * run.size + 3.2 * Math.sin(f * Math.PI), -z)
      prize.scale.setScalar(1.4 - f * 0.7)
    }
  }
}
