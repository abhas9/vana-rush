import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { looks, type Row } from './biome'
import { openSpan, shoulder } from './ground'
import { bend, bridge, ford, ground, heading, length, type Run } from './run'
import { chapters, type Biome } from './safar'
import { Art } from './routeArt'
import type { Atmosphere } from './atmosphere'

// Bays that are modelled lengthwise along x. Everything else has its nose or front on +z.
const lengthwise = new Set(['metro', 'track', 'kerb'])
const capacity = 84

export function placeAt(run: Run): Biome {
  return run.safar ? chapters[run.chapter].id : 'shivalik'
}

function dice(a: number, b: number, c: number) {
  let h = Math.imul(a + 71, 374761393) ^ Math.imul(b + 13, 668265263) ^ Math.imul(c + 5, 2147483647)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export function createStreet(root: T.Group, maps: Record<string, T.Texture>, low: boolean, stone: T.BufferGeometry, glow: T.Texture, air: Atmosphere) {
  const surfaces = {
    Props: maps['kit-props'], Walls: maps['kit-walls'], Signs: maps['kit-signs'], Concrete: maps['kit-concrete'],
    Rust: maps['kit-rust'], Plaster: maps['kit-plaster'], Brick: maps['kit-brick'], Stone: maps['kit-stone'],
  }
  const materials: Record<string, T.Material> = {
    Wood: new T.MeshLambertMaterial({ map: maps.plank, color: 0x8c6f58 }),
    Dark: new T.MeshLambertMaterial({ color: 0x23211f }),
    Yellow: new T.MeshLambertMaterial({ color: 0xc79a1c }),
    Vine: new T.MeshLambertMaterial({ map: maps.creeper, alphaTest: .45, side: T.DoubleSide, color: 0xd6e2b8 }),
  }
  for (const [name, map] of Object.entries(surfaces)) {
    map.flipY = false
    if (name !== 'Props' && name !== 'Walls' && name !== 'Signs') map.wrapS = map.wrapT = T.RepeatWrapping
    materials[name] = name === 'Props' && !low ? new T.MeshStandardMaterial({ map, roughness: .72, metalness: .08 })
      : new T.MeshLambertMaterial({ map })
  }
  // Keep wear fixed to the vehicle, including moving and sideways coaches.
  materials.Props.onBeforeCompile = shader => {
    shader.uniforms.enamel = { value: maps.alloy }
    shader.vertexShader = 'varying vec3 bodyPos;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      bodyPos = position;`)
    shader.fragmentShader = 'varying vec3 bodyPos; uniform sampler2D enamel;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        if (painted > .5) {
          vec2 metalUV = vec2(bodyPos.x+bodyPos.z,bodyPos.y)*2.4;
          vec3 wear = texture2D(enamel,metalUV).rgb;
          float oxide = smoothstep(.06,.32,wear.r-wear.b);
          float grime = (1.-smoothstep(-.46,.09,bodyPos.y))*.35;
          vec3 body = diffuseColor.rgb;
          body = mix(body,vec3(dot(body,vec3(.33,.54,.13))),.18);
          body *= .61+.56*wear.g;
          diffuseColor.rgb = mix(body,vec3(.105,.066,.035),oxide*.52+grime);
        }`)
  }
  // After dark some windows still glow, a different set for each building.
  materials.Walls.onBeforeCompile = shader => {
    shader.vertexShader = 'varying float house;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      house = 0.;
      #ifdef USE_INSTANCING
        house = floor(instanceMatrix[3].z*.31+instanceMatrix[3].x);
      #endif`)
    shader.fragmentShader = 'varying float house;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      // The atlas alpha numbers each window, so a whole window is lit or dark together.
      float number = floor(sampledDiffuseColor.a*10.+.5);
      if (scenery.y > 0. && number < 9.) {
        float chosen = step(.42,fract(sin(number*17.31+house*4.7)*4375.5));
        totalEmissiveRadiance += scenery.y*chosen*(.2+1.7*dot(sampledDiffuseColor.rgb,vec3(.4)))*vec3(1.35,.6,.17);
      }`)
  }
  const overhead: Record<string, T.Material> = {}
  for (const [name, material] of Object.entries(materials)) {
    overhead[name] = material.clone()
    overhead[name].onBeforeCompile = material.onBeforeCompile
    overhead[name].userData.overhead = true
  }
  const parts = new Map<string, { geometry: T.BufferGeometry; name: string; matrix: T.Matrix4 }[]>()
  root.updateMatrixWorld(true)
  for (const node of root.children) {
    const pieces: { geometry: T.BufferGeometry; name: string; matrix: T.Matrix4 }[] = []
    node.traverse(child => {
      if (!(child instanceof T.Mesh)) return
      const name = (child.material as T.Material).name
      if (name === 'Vine') {
        const uv = child.geometry.attributes.uv
        for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i))
      }
      pieces.push({ geometry: child.geometry, name, matrix: child.matrixWorld.clone() })
    })
    parts.set(node.name, pieces)
  }
  const leaf = new T.MeshBasicMaterial({ map: maps.banyan, alphaTest: .42, side: T.DoubleSide })
  const card = new T.PlaneGeometry(14.2, 13.6).translate(0, 6.6, 0)
  materials.Banyan = overhead.Banyan = leaf
  parts.set('banyan', [0, Math.PI / 2].map(turn => ({ geometry: card, name: 'Banyan', matrix: new T.Matrix4().makeRotationY(turn) })))

  // Whole models for obstacles, sharing the same geometry and materials.
  function model(name: string) {
    const group = new T.Group()
    for (const piece of parts.get(name)!) {
      const mesh = new T.Mesh(piece.geometry, materials[piece.name])
      mesh.matrixAutoUpdate = false
      mesh.matrix.copy(piece.matrix)
      mesh.castShadow = mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }

  // Blockwork in the street's own surfaces. UVs run in metres, so a long beam
  // has the same grain as the wall beside it.
  type Block = [surface: 'Stone' | 'Brick' | 'Wood' | 'Rust', x: number, y: number, z: number, w: number, h: number, d: number, roll?: number]
  function blocks(...list: Block[]) {
    const group = new T.Group()
    for (const name of new Set(list.map(b => b[0]))) {
      const pieces = list.filter(b => b[0] === name).map(([, x, y, z, w, h, d, roll = 0], i) => {
        const g = new T.BoxGeometry(w, h, d), uv = g.attributes.uv, metres = name === 'Wood' ? 2.7 : 4.4
        for (let j = 0; j < uv.count; j++) {
          const face = Math.floor(j / 4), u = face < 2 ? d : w, v = face === 2 || face === 3 ? d : h
          uv.setXY(j, uv.getX(j) * u / metres + i * .37, uv.getY(j) * v / metres + x * .11)
        }
        return g.rotateZ(roll).translate(x, y, z)
      })
      const mesh = new T.Mesh(mergeGeometries(pieces), materials[name])
      mesh.castShadow = mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }
  function ivy(width: number, drop: number, x: number, top: number, z: number) {
    const mesh = new T.Mesh(new T.PlaneGeometry(width, drop).translate(x, top - drop / 2, z), materials.Vine)
    mesh.castShadow = true
    return mesh
  }

  // The camera goes under these too, so they dissolve as it arrives.
  function thin(group: T.Group) {
    const names = new Map(Object.entries(materials).map(([name, material]) => [material, name]))
    group.traverse(part => { if (part instanceof T.Mesh) part.material = overhead[names.get(part.material)!] ?? part.material })
    return group
  }
  // What hangs over the road in each place, five metres up. A small Rex never
  // notices. At three-quarter scale the road signs clear a ducking giant.
  function overhang(place: Biome) {
    const group = new T.Group()
    if (place === 'baoli') {
      // A stone channel that once carried water across to the far terrace.
      group.add(blocks(
        ...[-1, 1].flatMap(s => [
          ['Stone', s * 6.7, 1.1, 0, 1.7, 8.2, 1.9], ['Stone', s * 6.7, 5.36, 0, 2.2, .5, 2.4], ['Brick', s * 6.5, 3.8, 0, 1.5, .34, 2.1],
          ['Stone', s * 5.25, 4.72, 0, 1.5, .7, 1.5, s * .5],
        ] as Block[]),
        ...[-5, -2.5, 0, 2.5, 5].map((x, i) => ['Stone', x, 5.42 + (i % 2) * .05, 0, 2.52, .74, 1.7] as Block),
        ['Stone', 0, 5.98, .72, 14.6, .5, .3], ['Stone', 0, 5.98, -.72, 14.6, .5, .3], ['Brick', 0, 6.27, .72, 14.8, .12, .4]),
        ivy(3.4, 2.1, -4.6, 6.2, .93), ivy(2.3, 1.3, 3.1, 6.2, .93), ivy(2.6, 2.8, 6.6, 5.7, 1.24))
      return thin(group)
    }
    if (place === 'narmada') {
      // Logs lashed over the track, for hauling boats across.
      group.add(blocks(
        ...[-1, 1].flatMap(s => [
          ['Wood', s * 6.4, 1.6, 0, .62, 9.6, .62, s * -.05], ['Wood', s * 7.5, 2.1, 0, .4, 8.6, .4, s * .3], ['Rust', s * 6.3, 5.2, 0, .82, .34, .82],
        ] as Block[]),
        ['Wood', 0, 5.4, .34, 15.4, .6, .56, .012], ['Wood', .3, 5.46, -.34, 14.8, .56, .56, -.016], ['Wood', -.2, 5.98, 0, 13.8, .42, .5, .02],
        ...[-4.4, -1.6, 1.4, 4.5].map(x => ['Rust', x, 5.58, 0, .2, 1.12, 1.36] as Block)),
        ivy(2.8, 1.7, -3, 6, .66), ivy(2.2, 2.4, 5.4, 6, .66))
      return thin(group)
    }
    const sign = model(place === 'delhi' ? 'gantry_delhi' : place === 'highway' ? 'gantry_highway' : 'gantry_south')
    group.add(sign)
    sign.scale.setScalar(.75)
    return thin(group)
  }

  // Fit just the solid shell to a unit box, without the hanging ivy. Keep the shared GLB buffers intact.
  function shell(name: string, surface = 'Props') {
    const piece = parts.get(name)!.find(part => part.name === surface)!
    const mesh = new T.Mesh(piece.geometry, materials[surface])
    const bounds = new T.Box3().setFromBufferAttribute(piece.geometry.getAttribute('position') as T.BufferAttribute)
      .applyMatrix4(piece.matrix)
    const size = bounds.getSize(new T.Vector3()), center = bounds.getCenter(new T.Vector3())
    mesh.matrixAutoUpdate = false
    mesh.matrix.makeScale(1 / size.x, 1 / size.y, 1 / size.z)
      .multiply(new T.Matrix4().makeTranslation(-center.x, -center.y, -center.z)).multiply(piece.matrix)
    return mesh
  }

  const group = new T.Group()
  const batches = new Map<string, { meshes: T.InstancedMesh[]; offsets: T.Matrix4[]; count: number }>()
  for (const look of Object.values(looks)) for (const row of look.rows) for (const name of row.models) {
    const key = row.over ? `${name}/over` : name
    if (batches.has(key)) continue
    const pieces = parts.get(name)!
    const meshes = pieces.map(piece => {
      const mesh = new T.InstancedMesh(piece.geometry, (row.over ? overhead : materials)[piece.name], capacity)
      mesh.frustumCulled = false
      mesh.castShadow = !low && piece.name !== 'Banyan'
      mesh.receiveShadow = piece.name !== 'Banyan'
      mesh.count = 0
      group.add(mesh)
      return mesh
    })
    batches.set(key, { meshes, offsets: pieces.map(piece => piece.matrix), count: 0 })
  }
  const dummy = new T.Object3D(), matrix = new T.Matrix4()
  let previous = ''
  const art = new Art(group, maps, stone, glow, air, (name, pose) => {
    const batch = batches.get(name)!
    if (batch.count >= capacity) return
    batch.meshes.forEach((mesh, i) => mesh.setMatrixAt(batch.count, matrix.multiplyMatrices(pose, batch.offsets[i])))
    batch.count++
  })

  const coach = shell('coach')
  const trains = new T.InstancedMesh(coach.geometry, coach.material, 16)
  trains.frustumCulled = false
  trains.castShadow = !low
  trains.receiveShadow = true
  trains.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(trains)

  function sidings(run: Run, reduced: boolean) {
    trains.visible = run.level === 15 || run.level === 18 || run.level === 19
    if (!trains.visible) return
    let n = 0
    for (const side of [-1, 1]) {
      if (run.level === 19 && side < 0) continue
      const x = side < 0 ? -10.2 : 9.4
      const motion = reduced ? 0 : run.level === 19 ? run.time * 26 : run.time * (side < 0 ? -15 : 9)
      // Two opposing trains, with open stretches between them. Follow the track chord,
      // not a tangent that swings the far end of a coach out into the running lane.
      const start = Math.floor((run.distance - motion - 10) / 14)
      const height = (at: number) => {
        const s = (at % length + length) % length
        return shoulder(s, x, 'chambal') + run.lift(s, side * 6, Math.floor(at / length) !== run.lap)
      }
      for (let i = start; i < start + 8; i++) {
        const distance = i * 14 + motion
        if (distance < run.distance - 18) continue
        if (run.level === 19 ? distance - run.distance < run.storyDistance - 1660 :
          (i + 4 * side + 100) % 11 >= (side < 0 ? 6 : 4)) continue
        const a = distance - 6.9, b = distance + 6.9, y0 = height(a), y1 = height(b)
        matrix.set(3.1, 0, bend(a) - bend(b), (bend(a) + bend(b)) / 2 + x,
          0, 3.85, y0 - y1, (y0 + y1) / 2 + 2.15,
          0, 0, 13.8, run.lap * length - distance, 0, 0, 0, 1)
        trains.setMatrixAt(n++, matrix.multiply(coach.matrix))
      }
    }
    trains.count = n
    trains.instanceMatrix.needsUpdate = true
  }

  function put(run: Run, row: Row, index: number, slot: number, distance: number, side: number) {
    const lap = Math.floor(distance / length), s = distance - lap * length
    const roll = (n: number) => dice(slot * 2 + (side > 0 ? 1 : 0), index * 31 + lap * (row.at ? 1 : 0), n)
    if (row.chance !== undefined && roll(1) > row.chance) return
    const name = row.models[Math.floor(roll(2) * row.models.length)]
    // The ford is a flooded crossing: buildings stand in the water, but the banks stay clear.
    if (Math.abs(s - ford) < 13 && row.x[0] < 10.5 && row.x[0] > 8 && !row.over) return
    const place = placeAt(run)
    if (name === 'coach' && side < 0) return
    if (openSpan(run) && row.x[0] < 13 && s > bridge.entry - 4 && s < bridge.exit + 4) return
    if (run.segment?.feature === 'tunnel' && s > 198 && s < 242 && row.x[0] < 8) return
    const x = side * T.MathUtils.lerp(row.x[0], row.x[1], roll(3))
    const batch = batches.get(row.over ? `${name}/over` : name)!
    if (batch.count >= capacity) return
    const y = row.over ? ground(s, 0) : shoulder(s, x, place)
    const rise = run.lift(s, row.over ? 0 : T.MathUtils.clamp(x, -6, 6), lap !== run.lap)
    dummy.position.set(bend(s) + x, y + rise - (row.sink ?? 0), -(distance - run.lap * length))
    // Long vehicles stay roughly parallel to the road so nothing solid-looking juts into the lane.
    const long = name === 'truck' || name === 'ambassador'
    const turn = row.turn === 'road' ? -side * Math.PI / 2 : row.turn === 'any'
      ? long ? (roll(4) > .5 ? Math.PI : 0) + (roll(8) - .5) * .7 : roll(4) * Math.PI * 2
      : row.turn === 'along' && lengthwise.has(name) ? Math.PI / 2 : 0
    const tip = row.turn === 'any' && name !== 'tank' && name !== 'mast' ? .07 : 0
    dummy.rotation.set(tip * (roll(5) - .5) * 2, heading(s) + turn, tip * (roll(6) - .5) * 2, 'YXZ')
    dummy.scale.setScalar(row.scale ? T.MathUtils.lerp(row.scale[0], row.scale[1], roll(7)) : 1)
    dummy.updateMatrix()
    batch.meshes.forEach((mesh, i) => mesh.setMatrixAt(batch.count, matrix.multiplyMatrices(dummy.matrix, batch.offsets[i])))
    batch.count++
  }

  function update(run: Run, reduced: boolean) {
    sidings(run, reduced)
    const place = placeAt(run)
    const key = `${Math.floor(run.distance / (run.smash ? 2 : 5))}/${run.terrain}/${place}/${run.segment?.feature}/${!!run.smash}/${reduced}`
    if (key === previous) return
    previous = key
    for (const batch of batches.values()) batch.count = 0
    const from = run.distance - 16, to = run.distance + 90
    looks[place].rows.forEach((row, index) => {
      if (run.smash) {
        // Keep the distant neighbourhood; leave space for the level's landmarks.
        const level = run.level, model = row.models[0]
        if (row.over && !(level === 0 && model === 'gantry_delhi' && run.levelDistance < 120)) return
        if (model === 'mast' || model === 'metro' || model === 'terrace' || model === 'caution') return
        if (run.chapter === 4 && (row.x[0] < 10 || level !== 24)) return
        if (run.chapter === 3 && (row.x[0] < 9 || model === 'coach' || model === 'station' || model === 'station_sign')) return
        if (run.chapter === 1 && (row.x[0] < 13 || model === 'pylon' || model === 'tank')) return
        if (run.chapter === 0 && (level === 3 || level === 4 || (!row.over && row.x[0] < 13))) return
        // Only Twin Tracks has a continuous bank beneath the old village.
        if (run.chapter === 5 && !(level === 28 && row.x[0] >= 13)) return
      }
      for (const side of row.side ? [row.side] : [-1, 1]) {
        const visit = (slot: number, distance: number) => {
          if (distance >= from && distance <= to) put(run, row, index, slot, distance, side)
        }
        if (row.at) for (let lap = Math.max(0, Math.floor(from / length)); lap <= Math.floor(to / length); lap++) {
          for (const [i, s] of row.at.entries()) visit(lap * 100 + i, lap * length + s)
        } else {
          const every = row.every!, shift = every * (side > 0 ? .5 : 0)
          for (let i = Math.ceil((from - shift) / every); i * every + shift <= to; i++) visit(i, i * every + shift)
        }
      }
    })
    art.draw(run, reduced)
    for (const batch of batches.values()) for (const mesh of batch.meshes) {
      mesh.count = batch.count
      mesh.visible = batch.count > 0
      if (batch.count) mesh.instanceMatrix.needsUpdate = true
    }
  }
  return { group, update, model, shell, overhang, materials }
}

export type Street = ReturnType<typeof createStreet>
