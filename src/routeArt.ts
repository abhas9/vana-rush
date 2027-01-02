import * as T from 'three'
import { lapsPerLevel, levels } from './levels'
import { bend, bridge, length, type Run } from './run'
import type { Atmosphere } from './atmosphere'
import { cityArt } from './cityArt'
import { landscapeArt } from './landscapeArt'
import { marketArt } from './marketArt'
import { highwayArt } from './highwayArt'
import { matka } from './valley'
import { propTile } from './materials'

type Finish = 'concrete' | 'stone' | 'brick' | 'plaster' | 'rust' | 'wood' | 'cloth' | 'iron' |
  'brass' | 'earth' | 'light' | 'dark' | 'water' | 'marble'
type Model = (name: string, pose: T.Matrix4) => void
const prints = ['silver', 'lane', 'chai', 'dhaba', 'clay', 'jalebi', 'toll', 'yard', 'shutter', 'awning', 'lorry', 'weave'] as const

// Match the masonry courses on narrow posts and broad walls. The second,
// coarser layer crosses instance boundaries so runoff doesn't repeat per block.
// `loose` pins the wear to where a chunk was built, so it doesn't swim as it falls.
export const fissures = { value: 0 }
function surface(map: T.Texture, stain: T.Texture, scale: number, metres: number, roughness = .84, metalness = 0, loose = false) {
  const m = new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: .034, roughness, metalness })
  m.color.setScalar(scale)
  m.userData.overhead = !loose
  if (loose) m.customProgramCacheKey = () => 'loose'
  m.onBeforeCompile = shader => {
    if (loose) shader.uniforms.fissures = fissures
    shader.uniforms.metreScale = { value: 1 / metres }
    shader.uniforms.stainMap = { value: stain }
    shader.vertexShader = `${loose ? 'attribute vec3 home; varying vec2 crackPos; ' : ''}uniform float metreScale; varying vec3 stainPos; varying vec4 rimUV;\n` +
      shader.vertexShader.replace('#include <uv_vertex>', `
        #include <uv_vertex>
        vec3 size = vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec3 n = abs(normal);
        vec2 face = n.y > .9 ? size.xz : vec2(n.x > n.z ? size.z : size.x, size.y);
        vec3 p = ${loose ? 'home + position*size' : '(instanceMatrix * vec4(position,1.)).xyz'};
        vec2 origin = ${loose ? 'home.xy' : 'vec2(instanceMatrix[3].x,instanceMatrix[3].y)'}*.17;
        vMapUv = (uv-.5)*face*metreScale+origin;
        vBumpMapUv = vMapUv;
        // Whole repeats over the 360 m origin shift.
        stainPos = vec3(p.x*.148+p.z/9., p.y/15.+p.z/120., (position.y+.5)*size.y);
        rimUV = vec4(uv*face,(1.-uv)*face);
        ${loose ? 'crackPos = vec2(p.x+p.z*.76,p.y-p.z*.62+p.x*.18)*.31;' : ''}
      `)
    shader.fragmentShader = `${loose ? 'uniform float fissures; varying vec2 crackPos; ' : ''}uniform sampler2D stainMap; varying vec3 stainPos; varying vec4 rimUV;\n` +
      shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec3 stain = texture2D(stainMap,stainPos.xy).rgb;
        float runoff = 1.-smoothstep(.043,.27,stain.g);
        float foot = 1.-smoothstep(-.18,1.18+runoff,stainPos.z);
        vec2 edge = min(rimUV.xy,rimUV.zw);
        float rim = 1.-smoothstep(.0,.064,abs(min(edge.x,edge.y)));
        float rain = weather.x;
        float damp = clamp((.15+.35*rain)*runoff+foot*.29,0.,.8);
        diffuseColor.rgb *= (1.1-.47*runoff-.28*foot)*(1.-.22*rain);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.041,.059,.029),damp*(.27+.27*rain));
        diffuseColor.rgb += rim*smoothstep(.1,.26,stain.r)*vec3(.049,.038,.023);
        ${loose ? `
        float web = texture2D(stainMap,crackPos+.37).g;
        float vein = 1.-smoothstep(0.,.006+.022*fissures,abs(web-.17));
        diffuseColor.rgb *= 1.-.86*vein*fissures;` : ''}
      `).replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor - rain*(.21+.25*runoff)+.1*foot,.28,.98);
      `)
  }
  return m
}

// The art is authored in level metres. Only the moving window around the
// camera is built; the renderer's Z origin moves forward every 360 m.
// The same weathered finishes, for pieces that come apart.
export function looseFinishes(maps: Record<string, T.Texture>) {
  const wear = maps['kit-plaster'], { slab, alloy, canvas, marble } = maps
  const make = (map: T.Texture, stain: T.Texture, scale: number, metres: number, rough?: number, metal?: number) =>
    surface(map, stain, scale, metres, rough, metal, true)
  return {
    concrete: make(slab, wear, 1.04, 5.2), brick: make(maps['kit-brick'], wear, 1.86, 4.3), plaster: make(wear, slab, 1.54, 4.8),
    rust: make(maps['kit-rust'], wear, 2.38, 2.7, .67, .18), wood: make(maps.plank, slab, 2.25, 2.7),
    cloth: make(canvas, wear, 1.13, 2.8), iron: make(alloy, wear, 1.12, 2.6, .58, .25), earth: make(maps.rock, wear, 1.65, 5.3),
    marble: make(marble, wear, 1.16, 9.3, .68), light: new T.MeshBasicMaterial(),
  }
}
// Cloth fades and frays. It doesn't chip, so its wear comes from its own weave.
export function softCloth(maps: Record<string, T.Texture>) { return surface(maps.canvas, maps.canvas, 1.34, 2.3, .95, 0, true) }
export type LooseFinish = keyof ReturnType<typeof looseFinishes>

export class Art {
  reduced = false
  // A sprint reuses another stretch's roadside with left and right swapped.
  private flip = 1
  private run!: Run
  private origin = 0
  private readonly parent: T.Group
  private readonly place: Model
  private readonly pose = new T.Object3D()
  private readonly tint = new T.Color()
  private readonly axis = new T.Vector3(0, 1, 0)
  private readonly direction = new T.Vector3()
  private readonly finishes: Record<Finish, T.Material>
  private readonly cube = new T.BoxGeometry()
  private readonly column = new T.CylinderGeometry(1, 1, 1, 12)
  private readonly crag: T.BufferGeometry
  private readonly panels: T.InstancedMesh
  private readonly haze: T.InstancedMesh
  private readonly vines: T.InstancedMesh
  private readonly pottery: T.InstancedMesh
  private readonly tanks: T.InstancedMesh
  private readonly curtains: T.InstancedMesh
  private readonly river: T.InstancedMesh
  private readonly heights = new Map<number, number>()
  private readonly tile = new T.InstancedBufferAttribute(new Float32Array(384 * 2), 2)
  private readonly boxes = new Map<Finish, T.InstancedMesh>()
  private readonly columns = new Map<Finish, T.InstancedMesh>()
  private readonly rocks = new Map<Finish, T.InstancedMesh>()
  private readonly batches: T.InstancedMesh[] = []

  constructor(group: T.Group, maps: Record<string, T.Texture>, stone: T.BufferGeometry, glow: T.Texture, air: Atmosphere, model: Model) {
    this.parent = group
    this.place = model
    // Project each triangular rock face on one plane. The smoothed normals
    // can point three different ways even within the same triangle.
    this.crag = stone.clone()
    const p = this.crag.getAttribute('position'), tex = this.crag.getAttribute('uv')
    const v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3()
    for (let i = 0; i < p.count; i += 3) {
      v.fromBufferAttribute(p, i)
      a.fromBufferAttribute(p, i + 1).sub(v)
      b.fromBufferAttribute(p, i + 2).sub(v)
      a.cross(b)
      const u = Math.abs(a.x) > Math.abs(a.z) ? 2 : 0
      const top = Math.abs(a.y) > Math.max(Math.abs(a.x), Math.abs(a.z))
      for (let j = i; j < i + 3; j++) {
        tex.setXY(j, .5 + p.getComponent(j, top ? 0 : u), .5 + p.getComponent(j, top ? 2 : 1))
      }
    }
    const { slab, alloy, canvas, marble } = maps
    for (const map of [slab, alloy, canvas, marble]) map.wrapS = map.wrapT = T.RepeatWrapping
    const wear = maps['kit-plaster']
    this.finishes = {
      concrete: surface(slab, wear, 1.04, 5.2), stone: surface(maps['kit-stone'], wear, 1.33, 4.6),
      brick: surface(maps['kit-brick'], wear, 1.86, 4.3), plaster: surface(wear, slab, 1.54, 4.8),
      rust: surface(maps['kit-rust'], wear, 2.38, 2.7, .67, .18), wood: surface(maps.plank, slab, 2.25, 2.7),
      cloth: surface(canvas, wear, 1.13, 2.8), iron: surface(alloy, wear, 1.12, 2.6, .58, .25),
      brass: surface(alloy, wear, 1.54, 2, .49, .36), dark: surface(alloy, slab, 1.18, 2.7, .66, .14),
      earth: surface(maps.rock, wear, 1.65, 5.3), light: new T.MeshBasicMaterial(),
      water: new T.MeshStandardMaterial({ roughness: .31, metalness: .08, normalMap: maps.detail }),
      marble: surface(marble, wear, 1.16, 9.3, .68),
    }
    const glazed = new T.MeshStandardMaterial({ map: maps.smash, bumpMap: maps.smash, bumpScale: .024, roughness: .8 })
    this.pottery = this.instances(matka(), glazed)
    this.tanks = this.instances(propTile(this.column.clone(), 'tank'), glazed)
    this.pottery.castShadow = this.tanks.castShadow = true
    this.vines = this.instances(new T.PlaneGeometry(), new T.MeshLambertMaterial({
      map: maps.creeper, alphaTest: .42, side: T.DoubleSide, color: 0xc9d5ad,
    }))
    const spray = new T.MeshBasicMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true })
    spray.onBeforeCompile = shader => {
      shader.uniforms.churn = { value: maps.rock }
      const { time, weather, localLight } = air.uniforms
      Object.assign(shader.uniforms, { time, weather, localLight })
      shader.vertexShader = 'varying vec2 curtainUV;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        curtainUV = uv;
        transformed.z += .26*pow(1.-uv.y,3.);
      `)
      shader.fragmentShader = 'uniform sampler2D churn; varying vec2 curtainUV; uniform float time; uniform vec4 weather; uniform vec3 localLight;\n' +
        shader.fragmentShader.replace('#include <opaque_fragment>', `
          vec2 p = curtainUV;
          float n = texture2D(churn,vec2(p.x*1.8,p.y*.3+time*.52)).g;
          float streak = texture2D(churn,vec2(p.x*3.1+n*.12,p.y*.15+time*.33)).r;
          float spray = 1.-smoothstep(.04,.33,p.y+n*.19);
          float width = .31+.18*streak+.11*spray;
          diffuseColor.a = (1.-smoothstep(width-.14,width,abs(p.x-.5)))*
            smoothstep(0.,.12,p.y)*(.45+.47*smoothstep(.045,.22,n));
          vec3 froth = vec3(.82,.94,.91)*localLight;
          outgoingLight = mix(vec3(.054,.22,.24),froth,clamp(n*1.8+streak+spray,0.,1.));
          outgoingLight *= 1.-weather.x*.38-weather.z*.48;
          #include <opaque_fragment>`)
    }
    this.curtains = this.instances(new T.PlaneGeometry(1, 1, 1, 5), spray)
    // Cylinder wall UVs cover a circumference, not one radius.
    const { uv, normal } = this.column.attributes
    for (let i = 0; i < uv.count; i++) {
      const cap = Math.abs(normal.getY(i)) > .9
      uv.setXY(i, .5 + (uv.getX(i) - .5) * (cap ? 2 : 2 * Math.PI), cap ? uv.getY(i)*2-.5 : uv.getY(i))
    }
    const water = this.finishes.water
    const river = water.clone()
    this.river = this.instances(new T.PlaneGeometry(1, 1, 10, 1).rotateX(-Math.PI / 2), river)
    // Pin both ends of each strip to the same profile as its neighbours.
    // Only the inside edge follows the hills. The far side meets the valley.
    for (const material of [water, river]) material.onBeforeCompile = shader => {
      shader.uniforms.riverBank = { value: material === river }
      const flow = 'uniform bool riverBank; varying vec3 flowPos;\n'
      shader.vertexShader = flow + shader.vertexShader.replace('#include <project_vertex>', `
        flowPos=(instanceMatrix*vec4(transformed,1.)).xyz;
        if (riverBank) {
          transformed.y = -max(0.,flowPos.y+6.)*smoothstep(.0,.69,uv.x);
          flowPos.y += transformed.y;
        }
        #include <project_vertex>`).replace('#include <fog_vertex>', `
        #include <fog_vertex>
        if (riverBank) vFogDepth = max(vFogDepth,86.*smoothstep(22.,49.,abs(flowPos.x)));
      `)
      shader.fragmentShader = flow + shader.fragmentShader.replace('#include <normal_fragment_maps>', `
        float wall = 1.-smoothstep(.2,.74,abs(dot(normal,viewMatrix[1].xyz)));
        vec2 plane = mix(flowPos.xz,vec2(flowPos.z+flowPos.x,flowPos.y),wall);
        vec2 current = vec2(.02,.052+.59*wall)*time;
        vec2 chop = texture2D(normalMap,plane*vec2(.11+.32*wall,.075)+current,-.6).rg-.5;
        vec2 wave = texture2D(normalMap,plane*(1./30.)+chop*.18+vec2(-current.x,current.y*.46)).gr-.5;
        normal = normalize(normal + mat3(viewMatrix)*vec3(chop.x+wave.y,.0,chop.y+wave.x)*.29);
      `).replace('#include <opaque_fragment>', `
        vec3 eye = normalize(vViewPosition);
        vec3 ray = inverseTransformDirection(reflect(-eye,normal),viewMatrix);
        vec3 sky = panorama(vec2(.5,.57)+ray.xy*vec2(.32,.42)+chop*.08);
        float fresnel = pow(1.-clamp(dot(normal,eye),0.,1.),3.);
        float crest = smoothstep(.11,.39,wave.x+.61*chop.x);
        outgoingLight = mix(outgoingLight*.47,sky,.11+.36*fresnel);
        outgoingLight += vec3(.22,.31,.31)*crest*(.25+.71*wall);
        #include <opaque_fragment>`)
    }
    // Register the materials before the horizon pass and shader warm-up.
    for (const name of Object.keys(this.finishes) as Finish[]) this.batch(this.boxes, this.cube, name)
    const print = new T.MeshStandardMaterial({ map: maps.prints, bumpMap: maps.prints, bumpScale: .026,
      side: T.DoubleSide, emissive: 0x342315, emissiveMap: maps.prints, roughness: .74 })
    print.userData.overhead = true
    print.onBeforeCompile = shader => {
      shader.vertexShader = 'attribute vec2 tile;\n' + shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
        vMapUv = (tile + mix(vec2(.013,.034),vec2(.987,.966),uv)) / vec2(2.,6.);
        vEmissiveMapUv = vBumpMapUv = vMapUv;`)
    }
    const quad = new T.PlaneGeometry().setAttribute('tile', this.tile)
    this.panels = this.instances(quad, print)
    this.haze = this.instances(new T.PlaneGeometry(), new T.MeshBasicMaterial({
      map: glow, transparent: true, opacity: .32, depthWrite: false, blending: T.AdditiveBlending, fog: false,
    }))
    this.haze.receiveShadow = false
  }

  private instances(shape: T.BufferGeometry, material: T.Material) {
    const mesh = new T.InstancedMesh(shape, material, 384)
    mesh.count = 0
    mesh.setColorAt(0, this.tint)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    mesh.visible = false
    this.batches.push(mesh)
    this.parent.add(mesh)
    return mesh
  }

  private batch(list: Map<Finish, T.InstancedMesh>, shape: T.BufferGeometry, name: Finish) {
    let mesh = list.get(name)
    if (!mesh) {
      mesh = this.instances(shape, this.finishes[name])
      mesh.castShadow = ['concrete', 'brick', 'stone', 'marble', 'cloth', 'plaster', 'wood'].includes(name)
      list.set(name, mesh)
    }
    return mesh
  }

  private height(d: number) {
    let y = this.heights.get(d)
    if (y === undefined) {
      y = this.run.ground((d + length) % length, 0)
      this.heights.set(d, y)
    }
    return y
  }

  private fit(depth: number, d: number) {
    const pose = this.pose
    pose.updateMatrix()
    if (depth > 1) {
      const a = d - depth / 2, b = d + depth / 2
      const m = pose.matrix.elements
      m[8] = (bend(a) - bend(b)) * m[10] / depth
      m[9] = (this.height(a) - this.height(b)) * m[10] / depth
      m[12] += (bend(a) + bend(b)) / 2 - bend(d)
      m[13] += (this.height(a) + this.height(b)) / 2 - this.height(d)
    }
  }

  private stamp(mesh: T.InstancedMesh, colour: number, depth = 0, d = 0) {
    if (mesh.count >= mesh.instanceMatrix.count) return
    this.fit(depth, d)
    mesh.setMatrixAt(mesh.count, this.pose.matrix)
    mesh.setColorAt(mesh.count++, this.tint.setHex(colour))
  }

  private position(x: number, y: number, d: number, w: number, h: number, z: number, roll: number, yaw: number, pitch: number) {
    this.pose.position.set(bend(d) + x * this.flip, this.height(d) + y, this.origin - d)
    this.pose.rotation.set(pitch, yaw * this.flip, roll * this.flip, 'YXZ')
    this.pose.scale.set(w, h, z)
  }

  box(m: Finish, x: number, y: number, d: number, w: number, h: number, z: number, colour = 0xffffff, roll = 0, yaw = 0, pitch = 0) {
    this.position(x, y, d, w, h, z, roll, yaw, pitch)
    this.stamp(this.boxes.get(m)!, colour, roll || yaw || pitch ? 0 : z, d)
  }

  cylinder(m: Finish, x: number, y: number, d: number, r: number, h: number, colour = 0xffffff, roll = 0, yaw = 0, pitch = 0) {
    this.position(x, y, d, r, h, r, roll, yaw, pitch)
    this.stamp(this.batch(this.columns, this.column, m), colour)
  }

  rock(m: Finish, x: number, y: number, d: number, w: number, h: number, z: number, colour = 0xffffff, roll = 0, yaw = 0, pitch = 0) {
    this.position(x, y, d, w / 2, h / 2, z / 2, roll, yaw, pitch)
    this.stamp(this.batch(this.rocks, this.crag, m), colour)
  }

  beam(m: Finish, x1: number, y1: number, d1: number, x2: number, y2: number, d2: number, width: number, colour = 0xffffff) {
    x1 = x1 * this.flip + bend(d1); x2 = x2 * this.flip + bend(d2)
    y1 += this.height(d1); y2 += this.height(d2)
    const delta = this.direction.set(x2 - x1, y2 - y1, d1 - d2)
    this.pose.position.set((x1 + x2) / 2, (y1 + y2) / 2, this.origin - (d1 + d2) / 2)
    this.pose.scale.set(width, delta.length(), width)
    this.pose.quaternion.setFromUnitVectors(this.axis, delta.normalize())
    this.stamp(this.boxes.get(m)!, colour)
  }

  model(name: string, x: number, y: number, d: number, scale = 1, yaw = 0, roll = 0, deck = 0) {
    this.position(x, y, d, scale, scale, scale, roll, yaw, 0)
    this.fit(deck, d)
    this.place(name, this.pose.matrix)
  }

  ivy(x: number, top: number, d: number, width: number, drop: number, yaw = 0) {
    this.position(x, top - drop / 2, d, width, drop, 1, 0, yaw, 0)
    this.stamp(this.vines, 0xffffff)
  }

  falls(x: number, top: number, d: number, width: number) {
    this.position(x, top / 2 - .26, d, width, top + .84, 2.7, 0, -Math.sign(x) * Math.PI / 2, 0)
    this.stamp(this.curtains, 0xffffff)
  }

  riverBank(side: number, d: number, y: number, colour: number) {
    // The river drops under the actual bridge, not up the sides of its deck.
    const s = (d + length) % length
    const under = this.run.fork && Math.abs(s - bridge.gap) < 28
    const width = under ? 56 : 50
    this.position(side * (56 - width / 2), 0, d, width, 1, 6, 0, side * this.flip > 0 ? 0 : Math.PI, 0)
    this.fit(6, d)
    const m = this.pose.matrix.elements
    m[13] += y - .53
    if (this.run.fork && Math.abs(s - bridge.gap) < 50) {
      const bottom = this.height(bridge.gap) - (this.run.segment?.feature === 'river' ? 7 : 14)
      const water = (at: number) => T.MathUtils.lerp(bottom, this.height(at) + y - .53,
        T.MathUtils.smoothstep(Math.abs(s + at - d - bridge.gap), 32, 49))
      const front = water(d - 3), back = water(d + 3)
      m[9] = (front - back) * side * this.flip
      m[13] = (front + back) / 2
    }
    this.river.setMatrixAt(this.river.count, this.pose.matrix)
    this.river.setColorAt(this.river.count++, this.tint.setHex(colour))
  }

  lantern(x: number, y: number, d: number, colour: number, height = .84) {
    const r = height * .32
    this.cylinder('light', x, y, d, r, height, colour)
    this.cylinder('brass', x, y - .49 * height, d, 1.14 * r, .13, 0xeab469)
    this.cylinder('iron', x, y + .49 * height, d, 1.27 * r, .17, 0x74534a)
    this.glow(x, y, d, 4 * height, 5 * height, colour)
  }

  pot(x: number, base: number, d: number, size: number) {
    this.position(x, base, d, size, size, size, 0, d, 0)
    this.stamp(this.pottery, 0xffe4c8)
  }

  tank(x: number, y: number, d: number) {
    this.position(x, y, d, 1.53, 2.9, 1.53, 0, .28, 0)
    this.stamp(this.tanks, 0x9eafa8)
  }

  glow(x: number, y: number, d: number, width: number, height: number, colour: number) {
    if (d - this.run.levelDistance > 55) return
    this.position(x, y, d, width, height, 1, 0, -Math.sign(x) * .32, 0)
    this.stamp(this.haze, colour)
  }

  panel(name: typeof prints[number], x: number, y: number, d: number, width: number, height: number,
    yaw = 0, colour = 0xffffff, pitch = 0) {
    const tile = prints.indexOf(name)
    this.position(x, y, d, width, height, 1, 0, yaw, pitch)
    this.tile.setXY(this.panels.count, tile % 2, 5 - Math.floor(tile / 2))
    if (Math.abs(yaw) === Math.PI / 2) {
      // Match the shear of the shop wall instead of floating across a bend.
      const sign = Math.sign(yaw) * this.flip, a = d - width / 2, b = d + width / 2
      this.pose.updateMatrix()
      const m = this.pose.matrix.elements
      m[0] = (bend(b) - bend(a)) * sign
      m[1] = (this.height(b) - this.height(a)) * sign
      m[12] = x * this.flip + (bend(a) + bend(b)) / 2
      m[13] = y + (this.height(a) + this.height(b)) / 2
      this.panels.setMatrixAt(this.panels.count, this.pose.matrix)
      this.panels.setColorAt(this.panels.count++, this.tint.setHex(colour))
    } else this.stamp(this.panels, colour)
  }

  draw(run: Run, reduced: boolean) {
    this.run = run
    this.reduced = reduced
    this.origin = run.levelDistance - run.at
    this.heights.clear()
    for (const mesh of this.batches) mesh.count = 0
    if (run.smash) {
      const draw = [cityArt, highwayArt, landscapeArt, cityArt, marketArt, landscapeArt][run.chapter]
      const first = Math.max(0, Math.floor((run.levelDistance - 18) / 18))
      const last = Math.min(lapsPerLevel * 20 - 1, Math.ceil((run.levelDistance + 100) / 18))
      for (let i = first; i <= last; i++) {
        const lap = Math.floor(i / 20), from = levels[run.level].sections[lap].art
        this.flip = from === undefined ? 1 : -1
        // The scenes are written as five stretches, with the ending in the fifth.
        draw(this, run, i * 18, (from ?? (lap === lapsPerLevel - 1 ? lap - 1 : lap)) * 20 + i % 20)
      }
      this.flip = 1
      this.tile.needsUpdate = true
    }
    for (const mesh of this.batches) {
      mesh.visible = mesh.count > 0
      if (!mesh.visible) continue
      for (const attribute of [mesh.instanceMatrix, mesh.instanceColor!]) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, mesh.count * attribute.itemSize)
        attribute.needsUpdate = true
      }
    }
  }
}
