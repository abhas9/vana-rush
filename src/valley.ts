import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Kit } from './materials'
import { axle, bend, ford, ground, heading, lip, rampWidth, screens, surface, type Run } from './run'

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

export function valleyProps(kit: Kit, maps: Record<string, T.Texture>, gold: T.Material) {
  const pots = new T.Group()
  const clay = new T.MeshStandardMaterial({
    color: 0xe57135, bumpMap: maps.basalt, bumpScale: 0.06, roughness: 0.79, side: T.DoubleSide,
  })
  const belly = new T.LatheGeometry([[0.21, 0], [0.33, 0.09], [0.46, 0.33], [0.45, 0.52],
    [0.25, 0.72], [0.23, 0.79], [0.29, 0.82], [0.28, 0.88], [0.22, 0.88], [0.19, 0.78]]
    .map(([r, y]) => new T.Vector2(r, y)), 16)
  const stripe = new T.TorusGeometry(0.458, 0.033, 5, 16).rotateX(Math.PI / 2)
  const jars = [], bands = []
  for (const [x, y, scale] of [[-0.5, 0, 1], [0.46, 0, 1], [0, 0.79, 0.72]]) {
    jars.push(belly.clone().scale(scale, scale, scale).translate(x, y, 0))
    for (const h of [0.36, 0.49]) bands.push(stripe.clone().scale(scale, scale, scale).translate(x, y + h * scale, 0))
  }
  batch(pots, clay, jars)
  batch(pots, kit.Brass, bands)

  const cane = new T.Group()
  const bamboo = new T.MeshStandardMaterial({
    color: 0xf3bf58, map: maps.freckles, normalMap: maps.grain, roughness: 0.59,
  })
  const stalks = [], ties = []
  for (let i = -7; i <= 7; i++) {
    const h = 1.41 + Math.sin(i * 6.8) * 0.18 + 0.23 * Math.cos(i * 2.17)
    stalks.push(new T.CylinderGeometry(0.064, 0.078, h + 0.16, 7).translate(i * 0.165, h / 2 - 0.08, 0))
    for (const y of [0.17, 0.88]) {
      ties.push(new T.CylinderGeometry(0.082, 0.082, 0.07, 7).translate(i * 0.165, y + Math.sin(i) * 0.06, 0))
    }
  }
  for (const y of [0.34, 1.05]) ties.push(new T.BoxGeometry(2.55, 0.095, 0.21).translate(0, y, 0))
  batch(cane, bamboo, stalks)
  batch(cane, kit.Rope, ties)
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
  batch(cart, kit.Wood, wood)
  batch(cart, kit.Brass, trim)
  const harvest = []
  for (let i = 0; i < 26; i++) {
    harvest.push(new T.SphereGeometry(0.22, 8, 6).scale(1, 1.24, 1).rotateZ(i * 2.7)
      .translate((i % 7 - 3) * 0.42, 1.53 + 0.13 * Math.sin(i * 12.78), Math.floor(i / 7) * 0.37 - 0.54))
  }
  batch(cart, new T.MeshStandardMaterial({ color: 0xffb619, map: maps.freckles, emissive: 0xa23b00 }), harvest)
  const garland = new T.MeshBasicMaterial({ map: maps.marigold, alphaTest: 0.42 })
  cart.add(new T.Mesh(new T.PlaneGeometry(3.38, 0.37).translate(0, 1.42, 0.98), garland))
  const sun = new T.MeshStandardMaterial({ map: maps.rosette, emissiveMap: maps.rosette, emissive: 0xffae36 })
  cart.add(new T.Mesh(new T.CircleGeometry(0.46, 24).translate(0, 0.86, 1.21), sun))
  return { cart, pots, cane }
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
    const visible = phase > 0 && phase < 1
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

export function createValley(models: T.Group, kit: Kit, fruit: T.Group, scales: T.Texture) {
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
  const wheel = cartwheel(kit)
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
  const { fish, swim } = mahseer(scales)
  models.add(ramp, ring, aim, wheel, prize, footprint, prints, fish)
  function at(mesh: T.Object3D, s: number, x: number) {
    mesh.position.set(bend(s) + x, ground(s, x) + 0.12, -s)
    const tilt = Math.atan(ground(s + 0.5, x) - ground(s - 0.5, x))
    mesh.rotation.set(-Math.PI / 2 + tilt, heading(s), 0, 'YXZ')
  }
  return (run: Run, t: number) => {
    const s = run.at
    prints.visible = run.newYear && s > 225
    swim(run, t)
    ramp.visible = s > 12 && s < lip + 8
    ring.visible = s > 38 && s < axle + 2 && !run.cart.used
    if (ring.visible) {
      at(ring, axle, run.cart.x)
      ring.scale.set(2.19, 2.8, 1)
      ring.material.opacity = 0.77 + 0.21 * Math.cos(t * 8)
    }
    aim.visible = run.launched && !run.diving && !run.cart.used && s < axle
    if (aim.visible) {
      at(aim, axle - run.landingGap, run.x)
      aim.material.color.setHex(run.onTarget ? 0xffde37 : 0xfff8d4)
      aim.scale.setScalar(run.onTarget ? 1.22 : 0.84)
    }
    footprint.visible = !!run.lastLanding && s > 43 && s < run.lastLanding.s + 2
    if (footprint.visible) at(footprint, run.lastLanding!.s, run.lastLanding!.x)
    const w = run.wheel
    wheel.visible = !!w
    if (w) {
      const d = w.s - axle
      const hop = Math.abs(Math.sin(d * Math.PI / 15)) * (w.onLine ? 0.9 : 0.32)
      wheel.position.set(bend(w.s) + w.x, ground(w.s, w.x) + 0.88 + hop, -w.s)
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
