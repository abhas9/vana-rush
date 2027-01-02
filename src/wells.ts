import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bellShape } from './encounters'
import { bridgeHalf, milestoneBell, wagon, wells } from './kuan'
import { bend, ground, Run } from './run'
import type { Kit } from './materials'
import type { createRex } from './rex'

type Rex = ReturnType<typeof createRex>
const { lerp, smoothstep } = T.MathUtils
const tau = Math.PI * 2

function masonry(radius: number, kit: Kit, maps: Record<string, T.Texture>) {
  const group = new T.Group()
  const stones = [], leaves = []
  const stone = new T.MeshStandardMaterial({ map: maps.rock, color: 0xd1b99b, roughness: .93, vertexColors: true })
  // Bend individual courses of stone, leaving thin mortar joints between blocks.
  for (let j = 0; j < 3; j++) {
    const count = j === 2 ? 21 : 24
    for (let i = 0; i < count; i++) {
      const block = new T.BoxGeometry(1, .303, .52, 5, 1, 1)
      const { position: p, uv } = block.attributes
      const colors = []
      for (let k = 0; k < p.count; k++) {
        const a = (i + j * .37 + .973 * p.getX(k)) * tau / count
        const r = radius + .28 + p.getZ(k) * (j === 2 ? 1.14 : 1) + .023 * Math.cos(i * 15.1)
        const tone = (.74 + .17 * Math.cos(i * 25.64 + j)) * (j === 2 ? 1.22 : .91)
        colors.push(tone, tone, tone)
        uv.setXY(k, uv.getX(k) * .41 + .31 * i, uv.getY(k) * .24 + .37 * j)
        p.setXYZ(k, Math.sin(a) * r, p.getY(k) + j * .322 - .23 + .018 * Math.sin(i * 2.75), Math.cos(a) * r)
      }
      block.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      block.computeVertexNormals()
      stones.push(block)
    }
  }
  const blocks = new T.Mesh(mergeGeometries(stones), stone)
  blocks.castShadow = blocks.receiveShadow = true
  const shaft = new T.Mesh(new T.CylinderGeometry(radius + .18, radius, 4, 48, 1, true),
    new T.MeshStandardMaterial({ map: maps.basalt, color: 0x473a30, side: T.BackSide }))
  shaft.position.y = -1.9
  const water = new T.Mesh(new T.CircleGeometry(radius, 48), new T.MeshBasicMaterial({ color: 0x0a2b29 }))
  water.rotation.x = -Math.PI / 2
  water.position.y = -2.5
  for (let i = 0; i < 13; i++) {
    const a = Math.sin(i * 17.2) * 3.5
    const blade = new T.PlaneGeometry(.65 + .29 * Math.cos(i), .65).rotateX(-.45).rotateY(a)
    leaves.push(blade.translate(Math.sin(a) * (radius + .57), .26, Math.cos(a) * (radius + .57)))
  }
  const foliage = new T.Mesh(mergeGeometries(leaves),
    new T.MeshLambertMaterial({ map: maps.creeper, alphaTest: .45, side: T.DoubleSide }))
  const garlands = []
  for (let i = 0; i < 10; i++) {
    const swag = new T.PlaneGeometry(1, 1, 12, 2)
    const { position, uv } = swag.attributes
    for (let j = 0; j < position.count; j++) {
      const u = uv.getX(j), v = uv.getY(j)
      const a = (i + u) * tau / 10, r = radius + .62
      position.setXYZ(j, Math.sin(a) * r, .52 - .23 * Math.sin(u * Math.PI) + (v - .5) * .15, Math.cos(a) * r)
    }
    swag.computeVertexNormals()
    garlands.push(swag)
  }
  const marigolds = new T.Mesh(mergeGeometries(garlands), new T.MeshLambertMaterial({
    map: maps.marigold, emissiveMap: maps.marigold, emissive: 0x88502a, side: T.DoubleSide, alphaTest: .42,
  }))
  group.add(blocks, shaft, water, foliage, marigolds)
  return group
}

function brassBucket(kit: Kit) {
  const group = new T.Group()
  const pail = new T.Mesh(new T.CylinderGeometry(.46, .34, .61, 24, 1, true), kit.Brass)
  const base = new T.Mesh(new T.CylinderGeometry(.35, .35, .04, 24), kit.Brass)
  base.position.y = -.3
  const hoops = new T.Mesh(mergeGeometries([-.26, .25].map(y =>
    new T.TorusGeometry(.414 + y * .2, .031, 6, 24).rotateX(Math.PI / 2).translate(0, y, 0))), kit.Iron)
  const handle = new T.Mesh(new T.TorusGeometry(.46, .026, 6, 22, Math.PI).translate(0, .25, 0), kit.Brass)
  const trim = new T.Mesh(mergeGeometries(Array.from({ length: 14 }, (_, i) =>
    new T.OctahedronGeometry(.08).scale(1, 1.65, .65).translate(0, .01, .41).rotateY(tau * i / 14))),
    new T.MeshStandardMaterial({ color: 0x43f1d0, emissive: 0x094a3e, metalness: .27 }))
  group.add(pail, base, hoops, handle, trim)
  return { bucket: group, trim }
}

export function createWells(scene: T.Object3D, kit: Kit, maps: Record<string, T.Texture>, rex: Rex, friend: Rex) {
  const group = new T.Group()
  group.visible = false
  scene.add(group)
  const rings = wells.map(w => {
    const rim = masonry(w.radius, kit, maps)
    rim.position.set(bend(w.s) + w.x, 0, -w.s)
    group.add(rim)
    return rim
  })
  const { bucket, trim } = brassBucket(kit)
  const rope = new T.Mesh(new T.CylinderGeometry(.042, .042, 1, 7), kit.Rope)
  const tether = rope.clone()
  const planks = new T.Group()
  const deck = Array.from({ length: 6 }, (_, i) =>
    new T.CylinderGeometry(.26, .26, 7.15, 10).rotateX(Math.PI / 2).translate((i - 2.5) * bridgeHalf / 3, 0, 0))
  planks.add(new T.Mesh(mergeGeometries(deck), kit.Wood),
    new T.Mesh(mergeGeometries([-2.6, 0, 2.6].map(z => new T.BoxGeometry(3.15, .55, .11).translate(0, 0, z))), kit.Brass))
  const bell = new T.Mesh(bellShape(), kit.Brass)
  bell.scale.setScalar(2.3)
  const goal = new T.Group()
  goal.position.set(bend(milestoneBell), ground(milestoneBell, 0), -milestoneBell)
  bell.position.y = 3.1
  goal.add(bell, new T.Mesh(mergeGeometries([
    new T.BoxGeometry(12.2, .36, .52).translate(0, 5.85, 0),
    ...[-5.35, 5.35].map(x => new T.CylinderGeometry(.22, .34, 7, 8).translate(x, 2.57, 0)),
  ]), kit.Wood), new T.Mesh(new T.CylinderGeometry(.06, .06, 1.6, 8).translate(0, 5.15, 0), kit.Rope))
  const spray = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: 0xb9f7ff, transparent: true, opacity: .87 }), 88)
  spray.frustumCulled = false
  const bead = new T.Object3D()
  const flower = new T.Mesh(new T.PlaneGeometry(.44, .44), new T.MeshBasicMaterial({
    map: maps.bloom, alphaTest: .4, side: T.DoubleSide,
  }))
  group.add(bucket, rope, tether, planks, goal, spray, flower)
  const head = rex.root.getObjectByName('skull')!
  const chest = rex.root.getObjectByName('chest')!
  const peerHead = friend.root.getObjectByName('skull')!
  const tail = rex.root.getObjectByName('tailC')!
  const actor = new Run(0)
  const anchor = new T.Vector3(), hook = new T.Vector3(), up = new T.Vector3(0, 1, 0)
  function connect(a: T.Vector3, b: T.Vector3, line = rope) {
    line.visible = true
    line.position.lerpVectors(a, b, .5)
    line.scale.y = Math.max(.01, a.distanceTo(b))
    line.quaternion.setFromUnitVectors(up, b.sub(a).normalize())
  }
  function splash(pos: T.Vector3, t: number) {
    spray.visible = t > 0 && t < 1.55
    if (!spray.visible) return
    for (let i = 0; i < spray.count; i++) {
      const phase = t - (i % 7) * .056, a = i * 2.4
      const radius = .38 + (i % 9) * .1 + phase * 1.15
      const h = .42 + (6 + 2.2 * Math.sin(i)) * phase - 8.4 * phase ** 2
      bead.position.set(pos.x + radius * Math.cos(a), pos.y + h, pos.z + radius * Math.sin(a))
      bead.scale.set(.027, .084, .026).multiplyScalar(phase < 0 || h < .39 ? 0 : .72 + .4 * Math.sin(a))
      bead.rotation.set(Math.sin(a) * .48, 0, Math.cos(a) * .34)
      bead.updateMatrix()
      spray.setMatrixAt(i, bead.matrix)
    }
    spray.instanceMatrix.needsUpdate = true
  }
  function emerge(model: Rex, skull: T.Object3D, pos: T.Vector3, side: number, height: number, clock: number, t: number) {
    model.root.rotation.set(0, side === 1 ? -.31 : Math.PI + .51, 1.05, 'YXZ')
    model.pose(actor, clock, true, 0, 0, 0, 0, 1.4)
    skull.rotation.z -= .20
    skull.rotation.y += side * (1 - smoothstep(t, .96, 1.56)) * .62
    skull.getWorldPosition(anchor)
    model.root.position.sub(anchor).add(pos)
    model.root.position.x -= side * .96
    model.root.position.y += height
  }
  return (run: Run, camera: T.PerspectiveCamera, clock: number, ending: number, reduced: boolean, idle: boolean,
    shadow: T.Mesh) => {
    const k = run.kuan
    if (!k) {
      if (group.visible) friend.equip(0)
      group.visible = false
      return
    }
    group.visible = true
    trim.visible = run.ceremonial
    if (run.endless && !run.safar && run.distance >= milestoneBell && run.distance < milestoneBell + 60) rex.crown.visible = true
    const w = k.well
    const pos = rings[k.index].position
    const t = reduced && k.fate ? 3 : ending
    actor.size = k.fate === 'clear' && k.rescue ? .84 : 1.08
    actor.roarAge = Infinity
    spray.visible = false
    flower.visible = false
    rings.forEach((rim, i) => {
      const ahead = w.s - run.at
      rim.visible = i === k.index && (k.fate ? k.fate !== 'clear' || k.rescue : ahead > -12 && ahead < 85)
      if (!rim.visible) return
      rim.position.y = run.ground(w.s, w.x)
      rim.rotation.x = Math.atan((run.ground(w.s + 2, w.x) - run.ground(w.s - 2, w.x)) / 4)
    })
    goal.visible = !run.safar && !k.invite && !run.lap && run.distance > milestoneBell - 80
    const ringAge = Math.max(0, run.distance - milestoneBell + 4) / run.speed
    bell.rotation.z = reduced ? 0 : Math.sin(ringAge * 10) * Math.max(0, .72 - ringAge * .36)
    planks.visible = k.built && !k.fate && rings[k.index].visible
    if (planks.visible) {
      const f = smoothstep(run.at, wagon.s - 2, w.s - 7)
      planks.position.set(lerp(bend(wagon.s) + wagon.x, pos.x, f),
        lerp(run.ground(wagon.s, wagon.x) + 1.94, pos.y + .48, f) + Math.sin(f * Math.PI) * 1.65,
        -lerp(wagon.s, w.s, f))
      planks.rotation.set((1 - f) * tau + rings[k.index].rotation.x, (1 - f) * Math.PI / 2, 0)
    }
    tether.visible = rope.visible = bucket.visible = false
    friend.root.visible = k.rescue
    if (k.invite) friend.equip(k.friendHide)
    bucket.scale.setScalar(1)
    if (idle && !k.fate && !run.safar) {
      const portrait = camera.aspect < 1
      camera.position.set(pos.x + 1.15, pos.y + 3.37, pos.z + Math.max(8, 6.15 / camera.aspect))
      camera.lookAt(pos.x - (portrait ? 0 : 2.1), pos.y + (portrait ? 2.03 : 1.04), pos.z)
      camera.fov = 46
      camera.updateProjectionMatrix()
      rex.root.visible = !k.rescue
      rex.root.position.set(pos.x + 1.3, pos.y, pos.z - w.radius - .58)
      rex.root.rotation.set(0, Math.PI + .65, .13)
    } else rex.root.visible = true
    if (run.swing || run.bucketTime) {
      const p = run.swing ? run.swingProgress : 1
      const arc = Math.sin(Math.PI * p)
      shadow.visible = !run.swing
      rex.root.position.y += arc * (reduced ? .7 : 2.45)
      if (!reduced) {
        const turn = Math.min(.92, camera.aspect * 3.45 / run.size)
        rex.root.rotation.y += arc * turn
        rex.root.rotation.z += arc * .22
      }
      rex.crown.visible = false
      bucket.visible = true
      bucket.scale.setScalar(.64 * run.size)
      rex.crown.localToWorld(anchor.set(.021, .003, 0))
      bucket.position.copy(anchor)
      bucket.position.y += run.size * .2 + (reduced ? 0 : (1 - p) * 2.6)
      bucket.rotation.set(0, 0, (Math.PI + .04) * (reduced ? 1 : smoothstep(p, .3, 1)))
      if (run.bucketTime && !reduced) {
        const f = 1 - run.bucketTime / .72
        flower.visible = true
        flower.position.copy(bucket.position)
        flower.position.x += f * 1.8
        flower.position.z += f * run.size * 4
        const bounce = .65 * Math.abs(Math.sin(8 * f)) * (1 - f)
        flower.position.y = lerp(bucket.position.y, run.ground(run.at, 0) + .24, smoothstep(f, 0, .59)) + bounce
        flower.rotation.set(0, 0, f * 6)
        flower.scale.setScalar(run.size * (1 - smoothstep(f, .72, 1)))
      }
      if (run.swing && !reduced) {
        chest.localToWorld(anchor.set(.09, -.081, -.056))
        connect(anchor, hook.copy(bucket.position))
        connect(anchor, hook.set(pos.x + .5, pos.y - .25, pos.z), tether)
        splash(pos, p * 1.5)
      }
      return
    }
    if (!rings[k.index].visible && !k.fate) return
    if (!k.fate || k.falling(t)) {
      if (k.rescue) {
        const duck = !idle && k.built ? smoothstep(run.at, w.s - 19, w.s - 11) : 0
        emerge(friend, peerHead, pos, 1, 1.25 + .09 * Math.sin(clock * 5) - 2.5 * duck, clock, t)
      }
      bucket.visible = true
      const rim = rings[k.index]
      const radius = w.radius + .28
      // The standing Rex occupies the far rim in the solo and dare previews.
      const angle = idle && !k.rescue ? -.42 : Math.PI - .48
      bucket.position.set(Math.sin(angle) * radius, .89, Math.cos(angle) * radius)
      rim.localToWorld(bucket.position)
      bucket.rotation.copy(rim.rotation)
      bucket.localToWorld(anchor.set(0, .71, 0))
      connect(anchor, hook.set(pos.x + .5, pos.y - .55, pos.z))
      const dx = rex.root.position.x - pos.x, dz = run.at - w.s
      if (k.fate) {
        const fall = smoothstep(t, 0, .32)
        if (k.fate === 'well') {
          rex.root.position.x = lerp(rex.root.position.x, pos.x, fall)
          rex.root.position.z = lerp(rex.root.position.z, pos.z, fall)
        } else rex.root.position.x += Math.sign(run.x) * fall * .8
        rex.root.position.y -= 3.5 * fall * fall
        rex.root.rotation.z -= .9 * fall
        shadow.visible = false
      } else if (!idle && Math.abs(dz) < 5) {
        const onDeck = k.built && Math.abs(dx) <= bridgeHalf
        const height = onDeck ? .74 * (1 - smoothstep(Math.abs(dz), 3.26, 4.3))
          : .56 * (1 - smoothstep(Math.hypot(dx, dz), w.radius + .55, w.radius + 1.26))
        rex.root.position.y += Math.max(0, height - run.y)
        shadow.position.y += height
        shadow.visible = onDeck || Math.hypot(dx, dz) > w.radius + 1
      }
      return
    }

    // Frame both faces in the middle of the phone, leaving room above and below for the reply.
    const win = k.fate === 'clear'
    const edge = k.fate === 'khai'
    const finish = win && !k.rescue
    const centre = finish ? run.at : w.s
    const x = finish ? bend(centre) : pos.x
    const y = finish ? ground(centre, 0) : pos.y
    const span = win && k.rescue ? 10.6 : edge ? 9.5 : 6.9
    const frameX = x + (win && k.rescue ? .73 : 0)
    const distance = Math.max(win ? 10.3 : 8.4, span / camera.aspect)
    // Widen the portrait lens instead of backing through the hillside on the market bend.
    const arm = run.endless && k.index === 2 ? Math.min(distance, 12) : distance
    camera.position.set(frameX, y + (edge ? 4.6 : 3.6), -centre + arm)
    camera.lookAt(frameX, y + (edge ? -.84 : 1.25), -centre)
    camera.fov = arm === distance ? 44 : T.MathUtils.radToDeg(2 * Math.atan(.404 * distance / arm))
    camera.updateProjectionMatrix()
    if (finish) {
      actor.roarAge = k.missed ? Infinity : t
      rex.root.position.set(x, y + .04, -centre)
      rex.root.rotation.set(0, -.48, 0)
      rex.pose(actor, clock, true, 0, 0, 0, 0, k.missed ? .8 : 0)
      return
    }
    if (k.rescue) {
      const lift = win ? smoothstep(t, .36, 1.65) : 0
      const duck = k.fate === 'well' ? smoothstep(t, .08, .42) * (1 - smoothstep(t, .66, 1.2)) : 0
      emerge(friend, peerHead, pos, 1, 1.32 + lift * 1.33 - duck * 1.92, clock, t)
      if (win) {
        const pull = smoothstep(t, 0, 1.85)
        rex.root.position.set(x + 1.85 + .84 * pull, y + .55, -centre + .26)
        rex.root.rotation.set(0, -.24, .06)
        actor.roarAge = t - 1.52
        rex.pose(actor, clock, true, 0, 0, 0, 0)
        friend.root.position.x -= .16 * lift
        bucket.visible = true
        bucket.position.copy(pos)
        bucket.position.x -= 1.45
        bucket.position.z += .15
        bucket.position.y += .14 + lift * 1.32
        bucket.scale.setScalar(1.64)
        bucket.rotation.set(0, 0, -.12)
        tail.getWorldPosition(hook)
        anchor.copy(bucket.position).y += 1.1
        connect(anchor, hook)
        if (!reduced) splash(pos, t - .48)
        return
      }
    }
    if (edge) {
      const slide = smoothstep(t, 0, .94)
      actor.size = .82
      rex.root.position.set(x + .6, y + .72 - slide * 1.93, -centre + w.radius + 1.78)
      rex.root.rotation.set(0, Math.PI + .48, -.72 * slide)
      rex.pose(actor, clock, true, .82, 0, .45, 0)
      return
    }
    if (!reduced) splash(pos, t - .31)
    const rise = smoothstep(t, .58, 1.25)
    const bob = Math.sin(t * 25) * smoothstep(t, 1.61, 1.7) * (1 - smoothstep(t, 1.7, 2.08))
    const sink = smoothstep(t, 0, .39) * (1 - rise)
    emerge(rex, head, pos, -1, 1.39 - 3.7 * sink - .12 * bob, clock, t)
    if (!k.rescue) rex.root.position.x -= 1
    const arc = smoothstep(t, .36, 1.65)
    bucket.visible = t > .35
    bucket.scale.setScalar(.64)
    rex.crown.localToWorld(anchor.set(.021, .003, 0))
    bucket.position.set(lerp(pos.x + 1.45, anchor.x, arc),
      lerp(pos.y + .12, anchor.y + .2, arc) + 3.1 * Math.sin(Math.PI * arc), anchor.z)
    bucket.rotation.set(0, 0, (Math.PI + .04) * arc + .12 * bob)
    if (bucket.visible && t < 1.04) {
      anchor.copy(bucket.position)
      connect(anchor, hook.set(pos.x + .52, pos.y - .25, pos.z))
    }
  }
}
