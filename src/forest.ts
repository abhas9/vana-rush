import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bellShape } from './encounters'
import { fitSurface, random } from './ground'
import type { Kit } from './materials'
import type { Atmosphere } from './atmosphere'
import { bend, checkpointAt, diyas, echoes, ford, ground, heading, lampX, length, screens, surface, torches, type Run } from './run'

function torana(kit: Kit, maps: Record<string, T.Texture>, count: number) {
  const arch = kit.piece('Torana').clone()
  const swags = [], bells = [], vines = [], inlays = []
  const bell = bellShape()
  const span = 12.94 / count
  for (let j = 0; j < count; j++) {
    const garland = new T.PlaneGeometry(1, 1, 24, 4)
    const { position, uv } = garland.attributes
    const start = -6.47 + j * span
    const depth = (count === 2 ? 0.88 : 0.69) + (j % 2) * 0.12
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i), v = uv.getY(i)
      const sag = 4 * depth * u * (1 - u)
      position.setXYZ(i, start + u * span, 7.1 - sag + (v - 0.5) * 0.48,
        1.08 + 0.17 * Math.sin(v * Math.PI) - 0.09 * sag)
    }
    garland.computeVertexNormals()
    swags.push(garland)
    for (const u of [0.12, 0.5, 0.88]) {
      const x = start + span * u
      if (Math.abs(x) < 3.65) continue
      bells.push(bell.clone().scale(0.39, 0.43, 0.39).translate(x, 6.63 - 4 * depth * u * (1 - u), 1.12))
    }
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      inlays.push(new T.CircleGeometry(0.39, 24).translate(sign * (8.67 - i * 0.14), 7.4 + 1.1 * i, 1.02))
    }
    for (let i = 0; i < 4; i++) {
      inlays.push(new T.CircleGeometry(0.22, 18).translate(sign * 6.52, 2.11 + 0.94 * i, 0.95))
    }
    vines.push(new T.PlaneGeometry(3.96, 2.26 + count * 0.25).translate(sign * 6.71, 8.74, 1.06))
    vines.push(new T.PlaneGeometry(2.22, 2.27).translate(sign * 6.82, 5.92, 1.21))
  }
  const flowers = maps.marigold
  arch.add(new T.Mesh(mergeGeometries(swags), new T.MeshStandardMaterial({
    map: flowers, alphaTest: 0.42, side: T.DoubleSide, roughness: 0.83,
    bumpMap: flowers, bumpScale: 0.036, emissiveMap: flowers, emissive: 0x7e6240,
  })), new T.Mesh(mergeGeometries(bells), kit.Brass),
  new T.Mesh(mergeGeometries(inlays), new T.MeshStandardMaterial({
    map: maps.rosette, bumpMap: maps.rosette, bumpScale: 0.041, roughness: 0.38, metalness: 0.22,
  })), new T.Mesh(mergeGeometries(vines), new T.MeshBasicMaterial({ map: maps.creeper, alphaTest: 0.46 })))
  arch.traverse(child => {
    if (!(child instanceof T.Mesh)) return
    child.material = child.material.clone()
    child.material.userData.overhead = true
  })
  return arch
}

function standards(map: T.Texture, brass: T.Material) {
  const group = new T.Group()
  const pole = new T.CylinderGeometry(0.04, 0.079, 5.57, 8).translate(0, 2.57, 0)
  const tip = new T.SphereGeometry(0.113, 8, 8).scale(1, 1.69, 1).translate(0, 5.39, 0)
  group.add(new T.Mesh(mergeGeometries([pole, tip]), brass))
  const cloth = new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.019,
    emissiveMap: map, emissive: 0x87411c, side: T.DoubleSide, roughness: 0.8 })
  const geometry = new T.PlaneGeometry(1, 1, 16, 5)
  const flag = new T.Mesh(geometry, cloth)
  flag.position.y = 4.58
  group.add(flag)
  const { position, uv } = geometry.attributes
  function wave(t: number, wind: number) {
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i), v = uv.getY(i)
      position.setXYZ(i, 2 * u, (v - 0.5) * (1.33 - 1.1 * u) + u * (0.15 * Math.sin(7 * u - t * 3.8) - 0.24 + wind),
        u * ((0.29 + .25 * wind) * Math.sin(u * 9 - t * 5.3 + v) + 0.09 * Math.sin(u * 18 - t * 6.1)))
    }
    geometry.computeVertexNormals()
    position.needsUpdate = true
  }
  return { group, wave }
}

function landmark(map: T.Texture, h: number, flip: boolean, tower = false) {
  const material = new T.MeshBasicMaterial({ map, alphaTest: 0.48, side: T.DoubleSide })
  if (tower) {
    material.userData.spire = true
    material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', `
        #include <alphatest_fragment>
        float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.00584))));
        if (smoothstep(.015,.38,vMapUv.y) < grain) discard;
      `)
    }
  }
  const mesh = new T.Mesh(new T.PlaneGeometry(h * map.image.width / map.image.height, h).translate(0, h * 0.5, 0), material)
  if (flip) mesh.scale.x = -1
  return mesh
}

function marketPennants(scene: T.Scene) {
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute([
    -.54, 0, 0, .54, 0, 0, .18, -1.25, .14,
    -.61, .03, 0, .61, .03, 0, .61, -.03, 0,
    -.61, .03, 0, .61, -.03, 0, -.61, -.03, 0,
  ], 3))
  geometry.computeVertexNormals()
  const canopy = new T.InstancedMesh(geometry, new T.MeshLambertMaterial({
    side: T.DoubleSide, emissive: 0x241408, fog: false,
  }), 33)
  const frame = new T.Object3D()
  const shades = [0xffab20, 0xff5a47, 0xffde8e, 0xc13973, 0x25ae98]
  const tint = new T.Color()
  for (let i = 0; i < canopy.count; i++) canopy.setColorAt(i, tint.setHex(shades[i % shades.length]))
  canopy.frustumCulled = false
  scene.add(canopy)
  return (run: Run, lift: number) => {
    canopy.visible = lift > 0
    if (!canopy.visible) return
    for (let i = 0; i < canopy.count; i++) {
      const row = Math.floor(i / 11), s = 321 + row * 4, x = (i % 11 - 5) * 1.12
      const ripple = Math.sin(run.distance * .33 + x * .84 + row)
      frame.position.set(bend(s) + x, run.ground(s, 0) + 8.6 + .045 * x * x + 1.65 * lift, -s)
      frame.rotation.set(-lift * (.64 + ripple * .4), 0, .09 * x, 'ZXY')
      frame.scale.set(1, lift, lift)
      frame.updateMatrix()
      canopy.setMatrixAt(i, frame.matrix)
    }
    canopy.instanceMatrix.needsUpdate = true
  }
}

export function sacredGrove(scene: T.Scene, maps: Record<string, T.Texture>, kit: Kit, halo: T.Texture, air: Atmosphere) {
  const flag = standards(maps.silk, kit.Brass)
  const pennants = marketPennants(scene)
  const objects: { mesh: T.Object3D; s: number; x: number; y: number; arch: boolean }[] = []
  function add(mesh: T.Object3D, s: number, x: number, y = 0, rotation = 0, arch = false) {
    mesh.position.set(bend(s) + x, ground(s, T.MathUtils.clamp(x, -5, 5)) + y, -s)
    mesh.rotation.y = rotation
    scene.add(mesh)
    objects.push({ mesh, s, x: T.MathUtils.clamp(x, -5, 5), y, arch })
  }

  const gateways = [2, 3, 4].map(n => torana(kit, maps, n))
  for (const gateway of gateways) gateway.scale.y = 1.78
  for (const [i, s] of [33, 139, 225, 329].entries()) {
    add(gateways[[1, 0, 2, 1][i]].clone(), s, 0, i === 2 ? 0.53 : 0, heading(s) * 0.48, true)
  }
  const checkpoint = gateways[2].clone()
  const silk = new T.MeshStandardMaterial({
    map: maps.silk, emissive: 0x032820, bumpMap: maps.silk, bumpScale: 0.036, side: T.DoubleSide,
  })
  // Keep the woven gold borders of the saffron cloth and dye the center jade.
  silk.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float hem = min(vMapUv.y, 1. - vMapUv.y);
      if (hem > .065 && abs(hem - .092) > .006 && vMapUv.x > .036)
        diffuseColor.rgb = vec3(.008, .36, .32) * (diffuseColor.r + diffuseColor.g);
    `)
  }
  const cloth = new T.PlaneGeometry(1.47, 3.1, 16, 8)
  const { position, uv } = cloth.attributes
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i), v = uv.getY(i)
    uv.setXY(i, v, u)
    position.setY(i, position.getY(i) + 0.46 * Math.abs(2 * u - 1) * (1 - v))
    position.setZ(i, 0.072 * Math.sin(18 * u + v) * (1 - v))
  }
  cloth.computeVertexNormals()
  const medallion = new T.MeshStandardMaterial({ map: maps.rosette, bumpMap: maps.rosette, bumpScale: 0.045 })
  const glow = new T.SpriteMaterial({ map: halo, color: 0x5bffdf, blending: T.AdditiveBlending, depthWrite: false })
  for (const side of [-1, 1]) {
    const banner = new T.Mesh(cloth, silk)
    banner.position.set(6.46 * side, 4.59, 1.34)
    const seal = new T.Mesh(new T.CircleGeometry(0.55, 24), medallion)
    seal.scale.y = 1 / checkpoint.scale.y
    seal.position.set(0, 0.16, 0.07)
    const light = new T.Sprite(glow)
    light.scale.set(5, 3, 1)
    light.position.set(0, 0.16, 0.1)
    banner.add(seal, light)
    checkpoint.add(banner)
  }
  scene.add(checkpoint)
  const ribbon = new T.Sprite(new T.SpriteMaterial({
    map: halo, color: 0x90ffe3, blending: T.AdditiveBlending, depthWrite: false,
  }))
  ribbon.scale.set(4.4, 1.8, 1)
  checkpoint.add(ribbon)
  const guardians: { carving: ReturnType<typeof landmark>; s: number }[] = []
  for (const [s, side] of [[4, -1], [30, 1], [116, 1], [149, 1], [215, 1], [320, -1]]) {
    const h = s === 4 ? 5.8 : 7.4
    const pedestal = new T.Group()
    const carving = landmark(maps.elephant, h, side === 1)
    guardians.push({ carving, s })
    const platform = new T.Mesh(new T.BoxGeometry(h * 0.58, 5.3, 2.5), kit.Stone)
    platform.position.y = -2.63
    platform.receiveShadow = true
    const shade = new T.Mesh(new T.PlaneGeometry(h * 0.69, 3.66), new T.MeshBasicMaterial({
      map: halo, transparent: true, depthWrite: false, color: 0x251608,
    }))
    shade.rotation.x = -Math.PI / 2
    shade.position.y = 0.052
    pedestal.add(carving, platform, shade)
    add(pedestal, s, side * 8.54, 0.15, -side * (s === 4 ? 1.03 : 0.36))
  }
  for (const [s, x, h] of [[6, -19, 18], [44, -16, 27], [83, 23, 29], [158, 32, 28], [183, -23, 31]]) {
    add(landmark(maps.tower, h * 1.29, x < 0, true), s, x, -4 - h * 0.29, -Math.sign(x) * 0.7)
  }
  const bells = [[268, 12, 18], [285, -14, 22], [307, 14, 21]].map(([s, x, height]) => {
    const tower = new T.Group()
    const spire = landmark(maps.tower, height, x < 0, true)
    spire.position.y = -height * 0.35
    const bell = new T.Mesh(bellShape().translate(0, -0.65, 0), kit.Brass)
    bell.scale.setScalar(1.5)
    bell.position.set(0, height * 0.45, 0.83)
    const shine = new T.Sprite(new T.SpriteMaterial({
      map: halo, color: 0xffbf48, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    }))
    shine.position.set(0, bell.position.y - 1, 1.46)
    tower.add(spire, bell, shine)
    add(tower, s, x, 0, -Math.sign(x) * 0.46)
    return { bell, shine }
  })
  const scatter = flock(scene)
  for (const s of [8, 22, 36, 77, 92, 122, 137, 197, 216, 253, 298, 340]) {
    for (const side of [-1, 1]) add(flag.group.clone(), s, 6.32 * side, -0.31, side < 0 ? 1.32 : Math.PI - 1.32)
  }
  const rangoli = new T.MeshBasicMaterial({
    map: maps.rangoli, transparent: true, depthWrite: false, opacity: 0.84, polygonOffset: true, polygonOffsetFactor: -2,
  })
  for (const s of [0, 31, 95, 136, 223, 325]) {
    for (const side of [-1, 1]) {
      const decal = new T.PlaneGeometry(3.26, 3.26, 10, 10)
      const { position } = decal.attributes
      const offset = 4.04 * side
      for (let i = 0; i < position.count; i++) {
        const at = s + position.getY(i)
        const x = offset + position.getX(i)
        position.setXYZ(i, x - offset + bend(at) - bend(s), ground(at, x) - ground(s, offset) + 0.034, s - at)
      }
      add(new T.Mesh(decal, rangoli), s, offset)
    }
  }
  const rand = random(728)
  const motes = new Float32Array(3 * 230)
  const geo = new T.BufferGeometry()
  for (let i = 0; i < motes.length; i += 3) {
    motes.set([(rand() > 0.5 ? 1 : -1) * (2.3 + rand() * 9), rand() * 7, -rand() * 78], i)
  }
  geo.setAttribute('position', new T.BufferAttribute(motes, 3))
  const sparks = new T.Points(geo, new T.PointsMaterial({
    color: 0xffcd55, map: halo, size: 0.18, transparent: true, blending: T.AdditiveBlending, depthWrite: false,
  }))
  scene.add(sparks)
  const lamps = oilLamps(scene, maps, halo, kit, air)
  const fire = mashaals(scene, maps, halo, kit, air)
  const lanterns = lanternFlight(scene, maps.silk, kit.Brass, halo, air)
  const petals = fallenPetals(scene, maps.petals)
  return (run: Run, t: number, moon: number, tint: T.Color, pulse: number, reduced: boolean) => {
    const nextMarker = run.endless ? checkpointAt(run.lap + 1) : 0
    for (const { mesh, s, x, y, arch } of objects) {
      const ahead = (s - run.at + length + 18) % length - 18
      mesh.position.z = -run.at - ahead
      mesh.visible = ahead < 86 && ahead > (arch ? -7 : -9)
      if (mesh.visible && s > 128 && s < 306) {
        mesh.position.y = run.ground(s, x) + y
        if (mesh instanceof T.Mesh && mesh.material === rangoli) {
          const slope = (at: number) => run.ground(at, x) - ground(at, x)
          mesh.rotation.x = Math.atan((slope(s + 1) - slope(s - 1)) / 2)
        }
      }
      if (arch && mesh.visible) {
        const marker = run.at + ahead >= length ? nextMarker : run.marker
        if (marker && Math.abs(marker - s) < 25) mesh.visible = false
      }
    }
    const marker = run.marker && run.marker >= run.at - 7 ? run.marker : nextMarker && length + nextMarker
    const gleam = marker && !air.quiet && marker + run.lap * length > run.continuedFrom
      ? T.MathUtils.smoothstep(run.at - marker, -32, -5) : 0
    ribbon.visible = gleam > 0 && gleam < 1
    ribbon.position.set(12.8 * gleam - 6.4, 7.42, 1.8)
    for (const { carving, s } of guardians) {
      const light = Math.sin(gleam * Math.PI) * (1 - T.MathUtils.smoothstep(Math.abs(s - marker), 7, 43))
      carving.material.color.setRGB(1 + light, 1 + light * .91, 1 + light * .49)
    }
    checkpoint.visible = !!marker && marker - run.at < 86
    if (checkpoint.visible) {
      const s = marker % length
      checkpoint.position.set(bend(s), ground(s, 0), -marker)
      checkpoint.rotation.y = heading(s) * 0.48
      glow.opacity = marker <= run.at ? 0.45 : 0.19
      silk.emissiveIntensity = marker <= run.at ? 1.8 : 0.65
    }
    flag.wave(reduced ? 0 : t, air.wind)
    pennants(run, air.market)
    bells.forEach(({ bell, shine }, i) => {
      const age = run.roarAge - echoes[i]
      const strength = age >= 0 ? 1 - T.MathUtils.smoothstep(age, 0, 0.94) : 0
      bell.rotation.z = strength && !reduced ? Math.sin(age * 16) * 0.82 * strength : 0
      shine.visible = strength > 0
      shine.material.opacity = strength
      shine.scale.setScalar(6 + 6 * (1 - strength))
    })
    scatter(run, reduced)
    lamps(run, t, moon, tint, pulse, reduced)
    fire(run, t, reduced)
    lanterns(run, t, reduced)
    petals(run)
    sparks.position.set(bend(run.at), run.ground(run.at, run.x) + Math.sin(t * 0.9) * 0.34, -run.at)
    sparks.material.color.setHex(moon > 0.4 || air.fireflies > .5 ? 0x7feeff : 0xffc755).lerp(tint, pulse)
    sparks.material.size = 0.18 + moon * 0.19 + pulse * 0.11
    for (let i = 2; i < motes.length; i += 3) motes[i] = -((i * 13.119 - run.distance % 78 + 78) % 78)
    geo.attributes.position.needsUpdate = true
  }
}

function flock(scene: T.Scene) {
  const wing = new T.BufferGeometry()
  wing.setAttribute('position', new T.Float32BufferAttribute([
    0, 0, -0.31, 0.48, 0.16, 0, 0, 0, 0.22,
    0.48, 0.16, 0, 0.94, 0.08, 0.34, 0, 0, 0.22,
  ], 3))
  const birds = new T.InstancedMesh(wing, new T.MeshBasicMaterial({ color: 0x292429, side: T.DoubleSide }), 48)
  const dummy = new T.Object3D()
  birds.frustumCulled = false
  scene.add(birds)
  return (run: Run, reduced: boolean) => {
    birds.visible = !reduced && run.roarAge < 2.5
    if (!birds.visible) return
    for (let i = 0; i < birds.count / 2; i++) {
      const age = Math.max(0, run.roarAge - (i % 6) * 0.065)
      const side = i % 2 ? 1 : -1
      const s = 257 + (i * 17 % 23) + age * 9
      dummy.position.set(bend(s) + side * (6.2 - age * (5 + Math.sin(i) * 4)),
        3.2 + run.ground(s, 0) - ground(s, 0) + (i % 5) * 0.65 + age * (3.6 + Math.sin(i * 6.7) * 1.65), -s)
      const size = (0.47 + (i % 4) * 0.09) * T.MathUtils.smoothstep(age, 0, 0.14) *
        (1 - T.MathUtils.smoothstep(run.roarAge, 1.6, 2.48))
      for (const sign of [-1, 1]) {
        dummy.scale.set(sign * size, size, size)
        dummy.rotation.set(0, side * 0.64, sign * Math.sin(age * 19 + i) * 0.94, 'YXZ')
        dummy.updateMatrix()
        birds.setMatrixAt(i * 2 + Number(sign > 0), dummy.matrix)
      }
    }
    birds.instanceMatrix.needsUpdate = true
  }
}

function lanternFlight(scene: T.Scene, silk: T.Texture, brass: T.Material, halo: T.Texture, air: Atmosphere) {
  const group = new T.Group()
  const profile = [[0.25, -0.51], [0.54, -0.22], [0.54, 0.22], [0.25, 0.51]]
  const paper = new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x, y)), 8)
  const trim: T.BufferGeometry[] = []
  for (const sign of [-1, 1]) {
    trim.push(new T.CylinderGeometry(0.276, 0.276, 0.083, 8).translate(0, 0.51 * sign, 0))
  }
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4
    trim.push(new T.CylinderGeometry(0.018, 0.018, 0.48, 4).translate(0, 0, 0.54).rotateY(angle))
    trim.push(new T.ConeGeometry(0.057, 0.46, 4).translate(0, -0.76, 0.2).rotateY(angle))
  }
  const shells = new T.InstancedMesh(paper, new T.MeshStandardMaterial({
    map: silk, emissive: 0xffab30, emissiveMap: silk, emissiveIntensity: 2.6, roughness: 0.81,
  }), 40)
  const rims = new T.InstancedMesh(mergeGeometries(trim), brass, 40)
  const glows = new T.InstancedMesh(new T.PlaneGeometry(2.94, 2.94), new T.MeshBasicMaterial({
    map: halo, color: 0xffac37, transparent: true, opacity: 0.58, depthWrite: false, blending: T.AdditiveBlending,
  }), 40)
  const batches = [shells, rims, glows]
  for (const batch of batches) batch.frustumCulled = false
  group.add(...batches)
  scene.add(group)
  const dummy = new T.Object3D()
  return (run: Run, t: number, reduced: boolean) => {
    const combo = run.wheel?.hits === screens.length || run.reward > 0
    const procession = air.festival > 0 && !air.quiet
    group.visible = run.distance < run.rushEnd + 8 || combo || procession
    if (!group.visible) return
    const span = combo ? 36 : run.distance < run.rushEnd + 8 ? run.rushEnd - run.rushStart : 0
    const start = combo ? run.lap * length + screens[0] : run.rushStart
    const count = Math.min(40, 2 * Math.ceil(span / 3.6))
    const flying = procession ? 40 - count : 0
    for (const batch of batches) batch.count = count + flying
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1
      const s = start + 2 + Math.floor(i / 2) * 3.6
      const ahead = s - run.distance
      const lift = reduced ? 0 : T.MathUtils.smoothstep(19 - ahead, 0, 30) * (2.6 + Math.sin(i))
      const x = side * (4.7 + 0.85 * Math.sin(i * 2.66) + lift * 0.36)
      const size = T.MathUtils.smoothstep(ahead, -9, -2) * (1 - T.MathUtils.smoothstep(ahead, 30, 46))
      dummy.position.set(bend(s) + x + air.wind * lift, run.ground(s % length, x) + 2.86 + Math.cos(i * 6.61) + lift, -run.at - ahead)
      dummy.rotation.set(0, reduced ? 0 : 0.25 * Math.cos(t + i), 0.12 * Math.cos(i))
      dummy.scale.setScalar(size * (0.9 + 0.23 * Math.cos(i * 4.35)))
      dummy.updateMatrix()
      for (const batch of batches) batch.setMatrixAt(i, dummy.matrix)
    }
    for (let j = 0; j < flying; j++) {
      const phase = (j * .618 + t * .085 + air.seed) % 1
      const ahead = 23 + (j * 13.77 % 32)
      const x = (j % 2 ? 1 : -1) * (4 + j * 7.37 % 18) + 1.4 * Math.sin(j + t)
      const size = Math.sin(Math.PI * phase) * air.scenery.y * (.58 + .24 * Math.cos(j)) * (1 - air.focus * .74)
      dummy.position.set(bend(run.at + ahead) + x, run.ground(run.at, 0) + 8 + phase * 11, -run.at - ahead)
      dummy.rotation.set(0, t * .22 + j, .17 * Math.cos(j))
      dummy.scale.setScalar(size)
      dummy.updateMatrix()
      for (const batch of batches) batch.setMatrixAt(j + count, dummy.matrix)
    }
    for (const batch of batches) batch.instanceMatrix.needsUpdate = true
  }
}

function fallenPetals(scene: T.Scene, map: T.Texture) {
  const pieces = []
  for (const s of [0, 4, 10, 23, 28, 32, 58, 68, 94, 100, 107, 112, 117, 136, 144, 180, 199, 223, 242, 254, 304, 325, 340, 354]) {
    for (const side of [-1, 1]) {
      const piece = new T.PlaneGeometry(3.62, 4.9, 6, 8)
      const { position } = piece.attributes
      for (let i = 0; i < position.count; i++) {
        const at = s + position.getY(i)
        const x = side * (3.65 + Math.sin(s) * 0.59) + position.getX(i)
        const water = Math.abs(at - ford) < 9.6
        position.setXYZ(i, bend(at) + x, water ? surface + 0.03 : ground(at, x) + 0.044, -at)
      }
      pieces.push(piece)
    }
  }
  const mesh = new T.Mesh(mergeGeometries(pieces), new T.MeshBasicMaterial({
    map, alphaTest: 0.18, side: T.DoubleSide, transparent: true, forceSinglePass: true, depthWrite: false,
  }))
  mesh.renderOrder = 2
  const adjacent = mesh.clone()
  scene.add(mesh, adjacent)
  const fit = fitSurface(mesh.geometry)
  let previous: Run['terrain'] = 'ridge'
  return (run: Run) => {
    mesh.visible = !run.kuan
    adjacent.visible = false
    if (!mesh.visible) return
    if (previous !== run.terrain) {
      fit(run.terrain)
      previous = run.terrain
    }
    const s = run.at
    adjacent.visible = s < 13 || s > length - 49
    adjacent.position.z = s < 13 ? length : -length
  }
}

function mashaals(scene: T.Scene, maps: Record<string, T.Texture>, halo: T.Texture, kit: Kit, air: Atmosphere) {
  const shaft = new T.CylinderGeometry(0.091, 0.144, 2.64, 9).translate(0, 1.09, 0)
  const wood = new T.MeshStandardMaterial({ map: maps.bark, roughness: 0.86 })
  const socket = new T.LatheGeometry([[0.11, 1.91], [0.16, 1.98], [0.17, 2.19], [0.32, 2.29],
    [0.43, 2.83], [0.39, 2.89], [0.31, 2.73], [0, 2.65]].map(([x, y]) => new T.Vector2(x, y)), 12)
  const cage: T.BufferGeometry[] = []
  for (let i = 0; i < 9; i++) {
    cage.push(new T.CylinderGeometry(0.035, 0.029, 0.74, 6)
      .rotateZ(-0.24).translate(0.387, 2.6, 0).rotateY(i * 2 * Math.PI / 9))
  }
  for (const [y, r] of [[0.26, 0.15], [1.21, 0.13], [2.29, 0.33], [2.78, 0.437]]) {
    cage.push(new T.TorusGeometry(r, 0.048, 6, 16).rotateX(Math.PI / 2).translate(0, y, 0))
  }
  const wraps = Array.from({ length: 12 }, (_, i) => new T.TorusGeometry(0.139, 0.032, 5, 10)
    .rotateX(Math.PI / 2 + 0.13).translate(0, 1.29 + i * 0.055, 0))
  const bowls = [38, 80, 134, 181, 212, 236, 259, 284, 313, 334]
  const count = torches.length * 2
  const fixed = [new T.InstancedMesh(shaft, wood, count), new T.InstancedMesh(socket, kit.Iron, count),
    new T.InstancedMesh(mergeGeometries(cage), kit.Brass, count),
    new T.InstancedMesh(mergeGeometries(wraps), kit.Rope, count)]
  const clock = { value: 0 }
  const flame = new T.InstancedMesh(new T.PlaneGeometry(1.74, 2.65), new T.ShaderMaterial({
    uniforms: { clock, halo: { value: halo } },
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `varying vec2 p; varying vec3 state;
      void main(){
        p=uv; state=instanceColor;
        vec4 center=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        center.xy+=position.xy*length(instanceMatrix[0].xyz);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: `varying vec2 p; varying vec3 state;
      uniform float clock; uniform sampler2D halo;
      void main(){
        float t=clock*6.+state.z;
        float y=max(0.,p.y-.225);
        float x=p.x-.5 + y*(.16*sin(t-y*7.)+.12*sin(t*1.63-y*14.)+state.y*.23);
        float h=y/(.35+state.x*.29+.042*sin(1.86*t));
        float w=.18*(1.-smoothstep(.05,1.,h))+.029*sin(t*2.2-p.y*18.);
        float tongue=abs(x+.027*sin(31.*p.y+t*2.7));
        float f=(1.-smoothstep(w*.32,w+.04,tongue))*(1.-smoothstep(.72,1.,h))*smoothstep(.185,.26,p.y);
        float radiance=texture2D(halo,p).a;
        vec3 color=mix(vec3(1.,.115,.009),vec3(1.,.91,.34),f*(1.-h*.82));
        float alpha=f+.19*radiance+state.x*radiance*.38;
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`,
  }), count)
  const stone = new T.InstancedMesh(new T.LatheGeometry([
    [1.27, -6], [1, -.81], [1.16, -.67], [.9, -.46], [.9, -.26], [1.22, -.11], [1.22, 0], [0, 0],
  ].map(([x, y]) => new T.Vector2(x, y)), 12), kit.Stone, 12)
  const bronze = kit.Brass.clone()
  bronze.emissive.setHex(0x762302)
  const basin = new T.InstancedMesh(new T.LatheGeometry([
    [0, 0], [1.04, 0], [1.08, .09], [.67, .22], [.46, .26], [.49, .38], [.82, .42],
    [1.19, .68], [1.34, .74], [1.2, .83], [1.38, 1], [1.35, 1.09], [1.19, 1.09], [1.1, .97], [0, .97],
  ].map(([x, y]) => new T.Vector2(x, y)), 24), bronze, 12)
  // A single billboard per brazier keeps the orange envelope and the yellow core
  // distinct. Overlapping additive torch sprites clipped both to solid white.
  const bonfire = new T.InstancedMesh(new T.PlaneGeometry(6, 6.6).translate(0, 1.86, 0), new T.ShaderMaterial({
    uniforms: { clock, halo: { value: halo } },
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 p; varying float seed;
      void main(){
        p = uv;
        seed = dot(instanceMatrix[3].xz,vec2(1.7,.55));
        vec4 eye = modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        eye.xy += position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        gl_Position = projectionMatrix*eye;
      }`,
    fragmentShader: `uniform float clock; uniform sampler2D halo;
      varying vec2 p; varying float seed;
      void main(){
        float t = 4.9*clock+seed;
        float h = max(0.,p.y-.215);
        float x = p.x-.5;
        float wind = .11*sin(t-10.*h)+.084*sin(17.*h-t*1.62)+.032*cos(t*2.5-h*42.);
        float u = x + h*wind;
        float twist = sin(u*43.+t-h*16.) + .54*sin(76.*u+h*27.-2.7*t);
        float tongue = h*(1.65+.43*twist) + abs(u)*3.5;
        tongue += .072*sin(113.*u-h*27.+t*2.4);
        tongue += smoothstep(.61,.78,h);
        float fuel = (1.-smoothstep(.66,.98,tongue))*smoothstep(.19,.25,p.y);
        float heat = clamp(1.33-tongue*1.45,0.,1.);
        vec3 colour = mix(vec3(1.,.058,.002),vec3(1.5,.54,.016),heat);
        colour += vec3(.1,.52,.33)*smoothstep(.6,1.,heat);
        float glow = texture2D(halo,p+vec2(0.,.15)).a;
        vec2 cell = vec2(p.x*14.,p.y*5.-clock*2.4);
        float hash = fract(sin(dot(floor(cell),vec2(78.2,31.27))+seed)*9123.);
        vec2 ember = fract(cell)-vec2(.5+.29*sin(t+hash*41.),hash);
        float spark = step(.68,hash)*(1.-smoothstep(.012,.15,length(ember)))
          *smoothstep(.2,.42,p.y)*(1.-smoothstep(.52,.78,h));
        float alpha = max(.57*glow,fuel)+spark;
        gl_FragColor = vec4(colour+vec3(.24,.74,.12)*spark, min(1.,alpha));
        #include <colorspace_fragment>
      }`,
  }), 12)
  const pool = new T.InstancedMesh(new T.PlaneGeometry(8, 7).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({
    color: 0xff640d, map: halo, opacity: .41, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  }), 12)
  const braziers = [stone, basin, bonfire, pool]
  for (const mesh of braziers) mesh.frustumCulled = false
  scene.add(...braziers)
  const batches = [...fixed, flame]
  const transform = new T.Object3D()
  const state = new T.Color()
  for (const mesh of batches) {
    mesh.frustumCulled = false
    scene.add(mesh)
  }
  return (run: Run, t: number, reduced: boolean) => {
    clock.value = reduced ? 0 : t
    let n = 0
    torches.forEach((s, i) => {
      const ahead = (s - run.at + length + 10) % length - 10
      if (ahead > 60) return
      const lit = run.lit & (1 << i)
      const fire = run.lantern || (lit && s <= run.at) ? 1 : run.sprinting && ahead < 9 ? 0.68 : 0
      for (const sign of [-1, 1]) {
        const x = 5.62 * sign
        transform.position.set(bend(s) + x, run.ground(s, x), -run.at - ahead)
        transform.updateMatrix()
        for (const mesh of fixed) mesh.setMatrixAt(n, transform.matrix)
        transform.position.y += 3.47
        transform.updateMatrix()
        flame.setMatrixAt(n, transform.matrix)
        flame.setColorAt(n++, state.setRGB(fire, reduced ? 0 : fire * sign, i * 2 + sign))
      }
    })
    for (const mesh of batches) {
      mesh.count = n
      mesh.instanceMatrix.needsUpdate = true
    }
    let fires = 0
    if (air.fire > .02) for (const s of bowls) {
      const ahead = s - run.at
      if (ahead < -7 || ahead > 64) continue
      const fade = T.MathUtils.smoothstep(ahead, -7, 2) * (1 - T.MathUtils.smoothstep(ahead, 47, 64))
      const size = T.MathUtils.smoothstep(air.fire, .02, .58) * fade
      for (const side of [-1, 1]) {
        const offset = 7.18 * side
        const ground = run.ground(s, offset)
        transform.position.set(bend(s) + offset, ground + 1.28, -s)
        transform.scale.setScalar(size)
        transform.updateMatrix()
        stone.setMatrixAt(fires, transform.matrix)
        basin.setMatrixAt(fires, transform.matrix)
        transform.position.y += size
        transform.scale.y *= (1 - .34 * air.focus) * (1.1 + .13 * Math.sin(s + side + clock.value * 3.1))
        transform.updateMatrix()
        bonfire.setMatrixAt(fires, transform.matrix)
        transform.position.y = ground + .15
        transform.scale.setScalar(size)
        transform.updateMatrix()
        pool.setMatrixAt(fires++, transform.matrix)
      }
    }
    transform.scale.setScalar(1)
    for (const mesh of braziers) {
      mesh.visible = fires > 0
      mesh.count = fires
      if (fires) mesh.instanceMatrix.needsUpdate = true
    }
    if (flame.instanceColor) flame.instanceColor.needsUpdate = true
  }
}

function oilLamps(scene: T.Scene, maps: Record<string, T.Texture>, halo: T.Texture, kit: Kit, air: Atmosphere) {
  const count = diyas.length * 2
  const bowl = new T.LatheGeometry([[0, 0], [.18, 0], [.29, .132], [.31, .19], [.265, .19], [.16, .064], [0, .064]]
    .map(([x, y]) => new T.Vector2(x, y)), 14)
  const p = bowl.attributes.position
  for (let i = 0; i < p.count; i++) {
    const lip = Math.pow(Math.max(0, p.getZ(i) / 0.31), 7)
    p.setZ(i, p.getZ(i) + lip * 0.13)
    p.setY(i, p.getY(i) + lip * 0.066)
  }
  bowl.computeVertexNormals()
  const clay = new T.MeshStandardMaterial({ color: 0xbb5521, bumpMap: maps.basalt, bumpScale: 0.045, roughness: 0.74 })
  const wick = new T.CylinderGeometry(0.018, 0.034, 0.213, 6).rotateX(0.99).translate(0, 0.21, 0.246)
  const flame = new T.SphereGeometry(1, 8, 7)
  for (let i = 0; i < flame.attributes.position.count; i++) {
    const v = flame.attributes.position
    const y = v.getY(i)
    v.setXYZ(i, v.getX(i) * (1 - y * 0.63) + y * y * 0.39, y, v.getZ(i) * (1 - y * 0.63))
  }
  const batch = (geometry: T.BufferGeometry, material: T.Material) => {
    const mesh = new T.InstancedMesh(geometry, material, count)
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
    return mesh
  }
  const pools = new T.MeshBasicMaterial({
    map: halo, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false,
  })
  const plinths = batch(new T.BoxGeometry(0.92, 0.69, 0.89), kit.Frieze)
  const clayware = batch(mergeGeometries([bowl, wick]), clay)
  const fire = new T.MeshBasicMaterial({ color: 0xfff3ba })
  const flames = batch(flame, fire)
  const light = batch(new T.PlaneGeometry(), pools)
  const groundGlow = batch(new T.PlaneGeometry().rotateX(-Math.PI / 2), pools)
  light.renderOrder = 3
  const transform = new T.Object3D()
  const color = new T.Color()
  const cool = new T.Color(0x85ecff)
  return (run: Run, time: number, moon: number, tint: T.Color, pulse: number, reduced: boolean) => {
    let n = 0
    for (const s of diyas) {
      const ahead = (s - run.at + length + 18) % length - 18
      if (ahead < -9 || ahead > 54) continue
      const cross = Math.abs(s - ford) <= 11
      const wave = !reduced && run.sprinting ? Math.exp(-0.047 * (ahead - 6) ** 2) : 0
      const fade = 1 - T.MathUtils.smoothstep(ahead, 36, 54)
      const blessing = pulse * Math.exp(-0.039 * (ahead - (1 - pulse) * 19) ** 2)
      const crest = air.wave < 0 ? 0 : Math.exp(-.016 * (ahead - air.wave * 78) ** 2)
      for (const side of [-1, 1]) {
        const x = side * (cross ? lampX : 5.52 + 0.12 * Math.sin(s * 0.36))
        const z = -run.at - ahead
        const y = cross ? surface + 0.22 : run.ground(s, x) + 0.38
        const flicker = reduced ? 1 : 1 + 0.11 * Math.sin(time * 12 + s * side) + 0.096 * Math.sin(time * 7 + s)
        const power = flicker * fade * (0.79 + 0.63 * wave + 0.36 * blessing + .48 * air.night + 1.45 * crest)
        transform.position.set(bend(s) + x, y - 0.345, z)
        transform.rotation.set(0, heading(s), 0)
        transform.scale.setScalar(1)
        transform.updateMatrix()
        plinths.setMatrixAt(n, transform.matrix)
        transform.position.y = y
        transform.rotation.y = -side * 1.09
        transform.updateMatrix()
        clayware.setMatrixAt(n, transform.matrix)
        transform.position.x -= side * 0.25
        transform.position.z += 0.145
        transform.position.y += 0.252 + 0.156 * power
        transform.rotation.set(0, 0, 0.65 * (flicker - 1))
        transform.scale.set(0.074 * power, 0.192 * power, 0.072 * power)
        transform.updateMatrix()
        flames.setMatrixAt(n, transform.matrix)
        transform.rotation.set(0, 0, 0)
        transform.scale.setScalar(1.4 * Math.sqrt(power))
        transform.updateMatrix()
        light.setMatrixAt(n, transform.matrix)
        color.setRGB(1, 0.32, 0.03).lerp(tint, blessing).lerp(cool, moon * 0.44)
        light.setColorAt(n, color.multiplyScalar(power * 0.58))
        transform.position.y = y + 0.013
        transform.scale.set(1.31, 1, 1.17)
        transform.updateMatrix()
        groundGlow.setMatrixAt(n, transform.matrix)
        groundGlow.setColorAt(n, color.multiplyScalar(0.68))
        n++
      }
    }
    for (const mesh of [plinths, clayware, flames, light, groundGlow]) {
      mesh.count = n
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }
}
