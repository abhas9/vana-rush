import * as T from 'three'
import type { Atmosphere } from './atmosphere'
import { valleyShader } from './atmosphere'
import { looks } from './biome'
import { landmarkAt } from './finale'
import { levelsPerChapter } from './levels'
import { layout, makes, type Field, type Kind, type Mess } from './maidan'
import { sites, type Dabs } from './maidanPlaces'
import { builds, forms, type Form, type Put, type Skin } from './maidanProps'
import { looseFinishes, softCloth } from './routeArt'
import { bend, clamp, length, type Event, type Run } from './run'
import { chapters } from './safar'
import { mustardClump } from './scenery'
import type { Street } from './street'

const { smoothstep, damp } = T.MathUtils
// What hangs in the air when something big comes down.
const haze = [0xdcc6af, 0xdfc99e, 0xc6dcd8, 0xd0a98f, 0xb39388, 0xe6d8c6]
// Room round the field that is painted, trodden and planted.
const margin = 15
const grid = 144

interface Chunk {
  mesh: T.InstancedMesh
  slot: number
  size: T.Vector3
  p0: T.Vector3
  q0: T.Quaternion
  p: T.Vector3
  q: T.Quaternion
  v: T.Vector3
  spin: T.Vector3
  rest?: T.Quaternion
  state: 'fixed' | 'falling' | 'lying'
  lamp: boolean
  // Loose bits are kicked about as he walks through them.
  light: boolean
}
interface Prop { chunks: Chunk[]; kick: number; gone: boolean; shade: number }
interface Hulk { kind: Kind; slot: number; roll: number; over: number; spin: number; turn: number; flat: number; drop: number; lift: number; smoke: number }

// Ones that are too heavy to come apart. They go over instead, and stay there.
const hulks: Partial<Record<Kind, { scale: [number, number, number]; along?: number; wide: number; high: number; over: number; flat: number }>> = {
  tuk: { scale: [1.06, 1.06, 1.06], wide: 1.8, high: 2, over: 1.5, flat: .96 }, auto: { scale: [1.06, 1.06, 1.06], wide: 1.8, high: 2.1, over: 1.5, flat: .94 },
  ambassador: { scale: [1, 1, 1], wide: 2, high: 1.7, over: .2, flat: .68 }, paan: { scale: [.86, .86, .86], wide: 2.5, high: 2.1, over: 1.46, flat: .96 },
  truck: { scale: [.9, .9, .84], wide: 2.6, high: 3.2, over: 1.4, flat: .94 }, coach: { scale: [1, 1, .55], wide: 3.1, high: 3.8, over: 1.44, flat: .97 },
  boat: { scale: [.82, 1.05, 1.1], along: Math.PI / 2, wide: 1.9, high: 1.3, over: .5, flat: .8 },
}

export function createMaidan(scene: T.Object3D, maps: Record<string, T.Texture>, stone: T.BufferGeometry, glow: T.Texture, street: Street, air: Atmosphere, low: boolean) {
  const group = new T.Group()
  group.visible = false
  scene.add(group)
  const tint = new T.Color(), axis = new T.Vector3(), delta = new T.Quaternion(), pose = new T.Matrix4(), held = new T.Matrix4(), euler = new T.Euler(), q = new T.Quaternion(), v = new T.Vector3(), up = new T.Vector3(0, 1, 0), one = new T.Vector3(1, 1, 1)

  // --- Everything that breaks -------------------------------------------
  const finishes = { ...looseFinishes(maps), cloth: softCloth(maps) }
  const glaze = new T.MeshStandardMaterial({ map: maps.smash, bumpMap: maps.smash, bumpScale: .025, roughness: .84 })
  const shapes = forms(stone, low), skins = { ...finishes, glaze } as Record<Skin, T.Material>
  // Count the fullest field, so that nothing is allocated or compiled as he arrives.
  const most = new Map<string, number>(), bodies = new Map<string, number>()
  for (let level = 0; level < chapters.length * levelsPerChapter; level++) {
    const used = new Map<string, number>(), seen = new Map<string, number>(), { things, half, deep, scale, chapter } = layout(level)
    const count: Put = (skin, form) => used.set(`${skin}/${form}`, (used.get(`${skin}/${form}`) ?? 0) + 1)
    const place = (name: string) => seen.set(name, (seen.get(name) ?? 0) + 1)
    for (const t of things) { const build = builds[t.kind]; if (build) build(count, t.seat); else place(t.kind) }
    sites[chapter].round(place, count, half, deep, scale)
    for (const [key, n] of used) most.set(key, Math.max(most.get(key) ?? 0, n))
    for (const [key, n] of seen) bodies.set(key, Math.max(bodies.get(key) ?? 0, n))
  }
  const batches = new Map<string, { mesh: T.InstancedMesh; home?: T.InstancedBufferAttribute }>()
  for (const [key, n] of most) {
    const [skin, form] = key.split('/') as [Skin, Form]
    const home = skin === 'glaze' ? undefined : new T.InstancedBufferAttribute(new Float32Array(n * 3), 3)
    const geometry = home ? new T.BufferGeometry().copy(shapes[form]).setAttribute('home', home) : shapes[form]
    const mesh = new T.InstancedMesh(geometry, skins[skin], n)
    mesh.setColorAt(0, tint)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.castShadow = !low && skin !== 'light'
    mesh.receiveShadow = skin !== 'light'
    mesh.count = 0
    group.add(mesh)
    batches.set(key, { mesh, home })
  }
  const models = new Map<string, { meshes: T.InstancedMesh[]; offsets: T.Matrix4[]; count: number }>()
  for (const [name, n] of bodies) {
    const parts = street.model(name).children as T.Mesh[]
    const meshes = parts.map(part => {
      const mesh = new T.InstancedMesh(part.geometry, part.material as T.Material, n)
      mesh.frustumCulled = false
      mesh.castShadow = !low && name !== 'banyan'
      mesh.receiveShadow = name !== 'banyan'
      mesh.count = 0
      // Sun-bleached along the top edge, or a dark hull on dark water has no shape.
      if (name === 'boat') for (let i = 0; i < n; i++) mesh.setColorAt(i, tint.setRGB(1.9, 1.72, 1.5))
      // Out here the trees have the whole sun on them. Warm them to match the ground they stand on.
      if (name === 'banyan') for (let i = 0; i < n; i++) mesh.setColorAt(i, tint.setRGB(.98 - .1 * (i % 3), .86 - .05 * (i % 2), .62))
      group.add(mesh)
      return mesh
    })
    models.set(name, { meshes, offsets: parts.map(part => part.matrix), count: 0 })
  }
  function body(name: string, slot: number, matrix: T.Matrix4) {
    const { meshes, offsets } = models.get(name)!
    meshes.forEach((mesh, i) => { mesh.setMatrixAt(slot, held.multiplyMatrices(matrix, offsets[i])); mesh.instanceMatrix.needsUpdate = true })
  }

  // --- The ground --------------------------------------------------------
  const canvas = document.createElement('canvas'), ink = canvas.getContext('2d')!
  canvas.width = canvas.height = 512
  const paint = new T.CanvasTexture(canvas), trodden = new Uint8Array(grid * grid)
  const press = new T.DataTexture(trodden, grid, grid, T.RedFormat)
  press.magFilter = press.minFilter = T.LinearFilter
  paint.anisotropy = low ? 2 : 8
  const rect = { value: new T.Vector4(0, 0, 1, 1) }, roadA = { value: null as T.Texture | null }, tone = { value: new T.Color() }, soil = { value: new T.Color() }, wetness = { value: 0 }, chalky = { value: 1 }
  const floor = new T.Mesh(new T.PlaneGeometry(230, 230).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: maps.mud, normalMap: maps.detail, normalScale: new T.Vector2(.55, .55), roughness: .9 }))
  {
    const uv = floor.geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 230 / 5.2, uv.getY(i) * 230 / 5.2)
  }
  floor.receiveShadow = true
  floor.material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { rect, roadA, tone, soil, wetness, chalky, paint: { value: paint }, press: { value: press } })
    shader.vertexShader = 'varying vec2 lot;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      lot = vec2(position.x,-position.z);`)
    shader.fragmentShader = `varying vec2 lot; uniform vec4 rect; uniform vec3 tone, soil; uniform float wetness, chalky; uniform sampler2D roadA, paint, press;
      float hash2(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float grain(vec2 p) { vec2 i=floor(p), f=fract(p); f*=f*(3.-2.*f);
        return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x),mix(hash2(i+vec2(0.,1.)),hash2(i+1.),f.x),f.y); }
      ` + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec2 spot = (lot-rect.xy)*rect.zw;
      vec3 marks = texture2D(paint,spot).rgb;
      float tread = texture2D(press,spot).r;
      vec3 lane = texture2D(roadA,lot/6.4).rgb;
      float clump = texture2D(roadA,lot/17.3).g*2.6+diffuseColor.r*1.4;
      float patches = grain(lot*.34)*.6+grain(lot*1.3)*.4;
      vec3 cover = tone*(.35+clump*.8)*(.72+.56*patches);
      // The red earth of the road, bleached where the sun gets at it.
      vec3 bare = mix(diffuseColor.rgb,vec3(1.12,.94,.7)*dot(diffuseColor.rgb,vec3(.42,.5,.08)),.6)*soil*(.82+.36*patches);
      float worn = smoothstep(.3,.72,marks.r+.34*(patches-.5)+.3*(diffuseColor.r-.3));
      vec3 top = mix(cover,bare,worn);
      // Old paving, each slab settled at its own height, with soil in the joints.
      float laid = smoothstep(.35,.7,marks.b+.3*(patches-.5));
      vec2 slab = floor(lot/vec2(2.6,3.1));
      top = mix(top,lane*(.84+.34*hash2(slab))*mix(vec3(1.),bare*2.6,.25*patches),laid*(1.-.55*worn*marks.r));
      top = mix(top,vec3(.68,.66,.58),chalky*smoothstep(.25,.6,marks.g)*(.5+.5*smoothstep(.2,.55,patches+diffuseColor.r)));
      // Wherever he has been, it is flat, dark and full of toes.
      top = mix(top,bare*(.44+.34*patches),tread*(.82-.5*laid));
      float sodden = wetness*smoothstep(.52,.7,grain(lot*.23+7.));
      top *= 1.-.42*sodden;
      diffuseColor.rgb = top;`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor,.34,sodden);`)
  }
  group.add(floor)

  // --- What grows on it --------------------------------------------------
  const flatten = (material: T.Material) => {
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { rect, press: { value: press }, sway })
      shader.vertexShader = 'uniform vec4 rect; uniform sampler2D press; uniform float sway; varying float crushed;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 stands = (instanceMatrix*vec4(position,1.)).xyz;
        crushed = texture2D(press,(vec2(stands.x,-stands.z)-rect.xy)*rect.zw).r;
        // Down it goes, and it stays down.
        transformed.y *= 1.-.84*crushed;
        transformed.xz *= 1.+.34*crushed*position.y;
        transformed.x += .07*position.y*position.y*sin(sway*1.7+stands.x*.6+stands.z*.43)*(1.-crushed);`)
      shader.fragmentShader = 'varying float crushed;\n' + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb *= 1.-.46*crushed;`)
    }
    return material
  }
  const sway = { value: 0 }
  // Blades, not a picture of them. From up here a picture is a row of specks.
  const grass = (() => {
    const at: number[] = [], rgb: number[] = []
    let seed = 7
    const roll = () => (seed = seed * 16807 % 2147483647) / 2147483647
    for (let i = 0; i < 34; i++) {
      const a = roll() * 6.3, r = Math.sqrt(roll()) * .5, x = Math.cos(a) * r, z = Math.sin(a) * r, h = .3 + roll() * .42, lean = .16 + roll() * .3, turn = a + roll() - .5, w = .03 + roll() * .022
      const ux = -Math.sin(turn) * w, uz = Math.cos(turn) * w, tx = x + Math.cos(turn) * lean, tz = z + Math.sin(turn) * lean, mx = x + Math.cos(turn) * lean * .36, mz = z + Math.sin(turn) * lean * .36
      at.push(x - ux, 0, z - uz, x + ux, 0, z + uz, mx + ux, h * .66, mz + uz, x - ux, 0, z - uz, mx + ux, h * .66, mz + uz, mx - ux, h * .66, mz - uz, mx - ux, h * .66, mz - uz, mx + ux, h * .66, mz + uz, tx, h, tz)
      const tip = roll() < .3 ? 0xd9c66e : roll() < .5 ? 0x8fa03f : 0x74903a
      for (const c of [0x2c3a18, 0x2c3a18, 0x5d7430, 0x2c3a18, 0x5d7430, 0x5d7430, 0x5d7430, 0x5d7430, tip]) rgb.push(...tint.setHex(c).toArray())
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(at, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    return g
  })()
  const crops = {
    mustard: new T.InstancedMesh(mustardClump(true), flatten(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })), low ? 620 : 900),
    grass: new T.InstancedMesh(grass, flatten(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })), low ? 700 : 1300),
  }
  for (const mesh of Object.values(crops)) {
    mesh.setColorAt(0, tint.setHex(0xffffff))
    mesh.frustumCulled = false
    mesh.count = 0
    group.add(mesh)
  }

  // --- Water: ankle deep over the floor of the well, or the edge of a river. -----------
  const rings = { value: Array.from({ length: 6 }, () => new T.Vector4(0, 0, 9, 0)) }, clock = { value: 0 }, shore = { value: new T.Vector3() }
  let ring = 0
  const water = new T.Mesh(new T.PlaneGeometry(200, 200, 1, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: { ...air.uniforms, detail: { value: maps.detail }, clock, shore, rings, rect, paint: { value: paint } }, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 world; varying vec2 lot; varying float away;
      void main(){ vec4 p=modelMatrix*vec4(position,1.); world=p.xyz; lot=vec2(position.x,-position.z); vec4 e=viewMatrix*p; away=-e.z; gl_Position=projectionMatrix*e; }`,
    fragmentShader: `${valleyShader}
      uniform sampler2D detail, paint; uniform float clock; uniform vec3 shore; uniform vec4 rings[6], rect;
      varying vec3 world; varying vec2 lot; varying float away;
      void main(){
        float river = step(-900.,shore.x);
        vec2 drift = mix(vec2(.02,.03),vec2(.01,.11),river)*clock;
        vec2 a=texture2D(detail,lot*.09+drift).rg-.5, b=texture2D(detail,lot.yx*.17-drift*1.3).rg-.5;
        vec2 n=a*.3+b.yx*.2;
        float crest=0.;
        for(int i=0;i<6;i++){
          vec2 delta=lot-rings[i].xy; float age=rings[i].z, strength=rings[i].w*(1.-smoothstep(.1,1.5,age));
          if(strength<=0.) continue;
          float d=length(delta)-age*5.2, wave=exp(-abs(d)*2.6)*strength;
          n+=delta/(length(delta)+.01)*sin(9.*d)*wave*.3; crest+=wave*.5;
        }
        // Lapping round the foot of everything that stands in it.
        float foot=texture2D(paint,(lot-rect.xy)*rect.zw).g;
        // Broken up, and only here and there bright. A whole ring of it would look drawn on.
        float lap=foot*smoothstep(.45,.85,.5+.5*sin(foot*11.-clock*2.1+a.x*14.))*smoothstep(-.02,.2,a.y+b.x);
        n+=foot*(a.yx+b)*.5;
        vec3 normal=normalize(vec3(n.x,1.,n.y)), eye=normalize(cameraPosition-world);
        float fresnel=pow(1.-max(0.,dot(eye,normal)),3.);
        vec2 skyUV=vec2(.5,.66)+reflect(-eye,normal).xz*.2+n*.2;
        vec3 reflected=paintValley(panorama(skyUV),skyUV,skyUV);
        vec3 deep=mix(vec3(.012,.12,.125),vec3(.05,.34,.32),.45+n.x*1.3);
        deep*=1.-.72*foot;
        vec3 c=mix(deep,reflected*1.15,.3+.62*fresnel);
        float light=pow(max(0.,dot(reflect(-eye,normal),normalize(vec3(.38,.7,-.6)))),70.);
        c+=vec3(1.,.93,.7)*light*.9;
        float edge=max(lot.x*shore.z-shore.x+.9*sin(lot.y*.3),lot.y-shore.y+.8*sin(lot.x*.36+1.))+2.4*n.x;
        float foam=river*(1.-smoothstep(.1,.9,abs(edge-.3)))*smoothstep(.02,.16,length(n));
        // Small bright crescents where the surface tips towards the sky.
        float glint=smoothstep(.17,.3,a.x+b.y)*(1.-smoothstep(20.,46.,away));
        c+=reflected*glint*.5;
        c=mix(c,vec3(.86,.97,.95),clamp(crest+foam*.7+lap*.26,0.,.85));
        float alpha=mix(.62+.3*fresnel+.2*glint+.2*foot,(.72+.24*fresnel)*smoothstep(-.2,2.6,edge),river)+crest*.3;
        gl_FragColor=vec4(c,clamp(alpha,0.,.96)*(1.-smoothstep(44.,68.,away)));
        #include <colorspace_fragment>
      }`,
  }))
  water.position.y = .14
  water.renderOrder = 1
  group.add(water)

  // --- Soft shadows, dust and the mark before something lands. ----------
  const blob = new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: glow, color: 0x1a1009, transparent: true, depthWrite: false, opacity: low ? .82 : .58 }), 40)
  blob.frustumCulled = false
  blob.renderOrder = 1
  group.add(blob)
  const dust = new T.InstancedMesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, opacity: .5 }), low ? 70 : 130)
  dust.setColorAt(0, tint)
  dust.frustumCulled = false
  dust.count = 0
  dust.renderOrder = 3
  group.add(dust)
  const puffs = Array.from({ length: dust.instanceMatrix.count }, () => ({ p: new T.Vector3(), v: new T.Vector3(), size: 1, life: 0, max: 1, turn: 0, dark: 0 }))
  let next = 0
  function puff(x: number, y: number, z: number, size: number, life: number, dx = 0, dy = 1, dz = 0, dark = 0) {
    const d = puffs[next++ % puffs.length]
    d.p.set(x, y, z)
    d.v.set(dx, dy, dz)
    d.size = size
    d.life = d.max = life
    d.turn = Math.random() * 6
    d.dark = dark
  }
  const aim = new T.Mesh(new T.PlaneGeometry().rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: { near: { value: 0 }, span: { value: 1 } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 c; void main(){ c=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    // Scuffed into the ground, not drawn over it: a dark middle that closes in, and a hot rim.
    fragmentShader: `varying vec2 c; uniform float near, span;
      void main(){ vec2 p=vec2(c.x,sign(c.y)*max(0.,abs(c.y)*span-span+1.)); float r=length(p), w=.022+.05*near;
        float rim=(1.-smoothstep(w,w+.07,abs(r-.9)))*(.7+.3*sin(atan(p.y,p.x)*14.+near*9.));
        float inner=1.-smoothstep(w,w+.08,abs(r-mix(.06,.86,1.-near)));
        float shade=(1.-smoothstep(.1,.95,r))*(.2+.4*near);
        float lane=step(1.2,span);
        vec3 hot=mix(vec3(1.,.62-.3*lane,.16),vec3(1.,.2,.06),near);
        float line=max(rim,inner*.7);
        gl_FragColor=vec4(mix(mix(vec3(.05,.02,.01),vec3(.72,.1,.02),lane*.8),hot,line),max(line*(.55+.4*near),shade)*(1.-smoothstep(.97,1.,r)));
        #include <colorspace_fragment>
      }`,
  }))
  aim.renderOrder = 2
  aim.visible = false
  group.add(aim)

  // The dust off the monument fills the air, and when it thins he is somewhere else.
  const veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { ...air.uniforms, amount: { value: 0 }, colour: { value: new T.Color() }, clock }, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec2 c; void main(){ c=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec2 c; uniform vec3 colour; uniform float amount, clock, aspect;
      float cell(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float soft(vec2 p){ vec2 i=floor(p), f=fract(p); f*=f*(3.-2.*f); return mix(mix(cell(i),cell(i+vec2(1.,0.)),f.x),mix(cell(i+vec2(0.,1.)),cell(i+1.),f.x),f.y); }
      float cloud(vec2 p){ return soft(p)*.53+soft(p*2.1+7.)*.27+soft(p*4.3+3.)*.14+soft(p*8.7)*.06; }
      void main(){
        // Rolling up from the ground. Each bank is lit from above and dark underneath.
        vec2 p=vec2(c.x*aspect,c.y)*2.3+vec2(.12,-.34)*clock;
        vec2 q=p+1.5*vec2(cloud(p*.7+clock*.09),cloud(p*.7+4.-clock*.11));
        float n=cloud(q), above=cloud(q+vec2(-.05,.2)), lit=clamp((n-above)*3.4+.5,0.,1.);
        float h=clamp((n-.2)*1.25*.62+.36*c.y,0.,.94);
        vec3 dust=colour*mix(.56,1.13,lit)*(.84+.22*c.y)*(.9+.2*n);
        gl_FragColor=vec4(dust,smoothstep(h,h+.36,amount*1.34));
        #include <colorspace_fragment>
      }`,
  }))
  veil.frustumCulled = false
  veil.renderOrder = 960
  veil.visible = false
  scene.add(veil)

  // --- Setting one out ---------------------------------------------------
  let field: Field | undefined, first: Mess | undefined, settled = true, half = 12, deep = 25, stepped = 0
  const props = new Map<Mess, Prop>(), wrecks = new Map<Mess, Hulk>(), edging: Chunk[] = []

  const dabs: Dabs = {
    earth(x, d, r, much = 1) { dab('255,0,0', x, d, r, much) },
    paving(x, d, r, much = 1) { dab('0,0,255', x, d, r, much) },
    lap(x, d, r) { dab('0,255,0', x, d, r, 1) },
    strip(kind, x0, d0, x1, d1, wide, much = 1) {
      ink.strokeStyle = `rgba(${kind === 'earth' ? '255,0,0' : kind === 'chalk' ? '0,255,0' : '0,0,255'},${much})`
      ink.lineWidth = wide
      ink.beginPath()
      ink.moveTo(x0, d0)
      ink.lineTo(x1, d1)
      ink.stroke()
    },
    path(x0, d0, x1, d1, wide, much = 1) {
      const far = Math.hypot(x1 - x0, d1 - d0), n = Math.ceil(far / (wide * .5))
      for (let i = 0; i <= n; i++) {
        const u = i / n, off = Math.sin(i * 1.7 + x0) * .22 * wide + .3 * Math.sin(u * 7 + d0), nx = -(d1 - d0) / far, nd = (x1 - x0) / far
        dab('255,0,0', x0 + (x1 - x0) * u + nx * off, d0 + (d1 - d0) * u + nd * off, wide * (.95 + .3 * Math.sin(i * 2.9 + x1)), much * (.5 + .16 * Math.sin(i * 4.3)))
      }
    },
    ring(x, d, rx, rd, wide, much = 1) {
      ink.strokeStyle = `rgba(0,255,0,${much})`
      ink.lineWidth = wide
      ink.beginPath()
      ink.ellipse(x, d, rx, rd, 0, 0, 7)
      ink.stroke()
    },
  }
  function dab(rgb: string, x: number, d: number, r: number, much: number) {
    const g = ink.createRadialGradient(x, d, 0, x, d, r)
    g.addColorStop(0, `rgba(${rgb},${much})`)
    g.addColorStop(.55, `rgba(${rgb},${much * .8})`)
    g.addColorStop(1, `rgba(${rgb},0)`)
    ink.fillStyle = g
    ink.fillRect(x - r, d - r, r * 2, r * 2)
  }

  function chunk(into: Chunk[], at: T.Matrix4, seat: number, flip = 1): Put {
    const turned = new T.Quaternion().setFromRotationMatrix(at)
    return (skin, form, x, y, z, w, h, d, colour = 0xffffff, turn) => {
      const { mesh, home } = batches.get(`${skin}/${form}`)!, slot = mesh.count++
      const p = new T.Vector3(x * flip, y, z).applyMatrix4(at), spun = turned.clone()
      if (turn) spun.multiply(q.setFromEuler(euler.set(turn[0], turn[1] * flip, turn[2] * flip)))
      if (home) { home.setXYZ(slot, x + seat * 17, y, z); home.needsUpdate = true }
      mesh.setColorAt(slot, tint.setHex(colour))
      const c: Chunk = { mesh, slot, size: new T.Vector3(w, h, d), p0: p.clone(), q0: spun.clone(), p, q: spun, v: new T.Vector3(), spin: new T.Vector3(), state: 'fixed', lamp: skin === 'light', light: Math.max(w, h, d) < 1.3 }
      into.push(c)
      write(c)
    }
  }

  function build(run: Run) {
    field = run.field!
    first = field.things[0]
    half = field.half
    deep = field.deep
    settled = true
    props.clear()
    wrecks.clear()
    edging.length = 0
    for (const { mesh } of batches.values()) mesh.count = 0
    for (const model of models.values()) model.count = 0
    for (const d of puffs) d.life = 0
    for (const r of rings.value) r.z = 9
    group.position.set(bend(landmarkAt), field.y, -(field.near - field.lap * length))
    const site = sites[field.chapter], place = chapters[field.chapter].id
    rect.value.set(-half - margin, -margin, 1 / (2 * (half + margin)), 1 / (deep + 2 * margin))
    roadA.value = maps[`road-${place}`] ?? maps['road-shivalik']
    tone.value.setRGB(...site.tone, T.LinearSRGBColorSpace)
    soil.value.setRGB(...site.soil, T.LinearSRGBColorSpace)
    chalky.value = site.water ? 0 : 1
    wetness.value = site.water === 'floor' ? 1 : looks[place].layers.rain ? .8 : 0
    ink.setTransform(1, 0, 0, 1, 0, 0)
    ink.globalCompositeOperation = 'source-over'
    ink.fillStyle = '#000'
    ink.fillRect(0, 0, 512, 512)
    // The canvas has its top row at the far end.
    ink.setTransform(512 * rect.value.z * field.flip, 0, 0, -512 * rect.value.w, 512 * (half + margin) * rect.value.z, 512 * (1 - margin * rect.value.w))
    ink.globalCompositeOperation = 'lighter'
    site.paint(dabs, half, deep)
    if (site.water === 'floor') for (const t of field.things) {
      const { r, long = 0 } = makes[t.kind], x = t.x * field.flip, d = t.d - field.near
      for (let i = -1; i <= (long > 1 ? 1 : -1); i++) dab('0,255,0', x + Math.cos(t.turn * field.flip) * i * long / 2, d + Math.sin(t.turn * field.flip) * i * long / 2, r + .75, 1)
    }
    paint.needsUpdate = true
    trodden.fill(0)
    press.needsUpdate = true
    water.visible = !!site.water
    if (site.water === 'river') shore.value.set(half * .68, deep + 1.6, field.flip)
    else shore.value.setScalar(-999)

    for (const t of field.things) {
      const build = builds[t.kind]
      if (build) {
        const prop: Prop = { chunks: [], kick: 0, gone: false, shade: 1 }
        pose.makeRotationY(t.turn).setPosition(t.x, 0, field.near - t.d)
        build(chunk(prop.chunks, pose.clone(), t.seat), t.seat)
        props.set(t, prop)
      } else {
        const hulk: Hulk = { kind: t.kind, slot: models.get(t.kind)!.count++, roll: 0, over: 0, spin: 0, turn: t.turn, flat: 1, drop: 0, lift: 0, smoke: 0 }
        wrecks.set(t, hulk)
        stand(t, hulk, 0)
      }
    }
    site.round((name, x, d, turn, scale = 1, sink = 0) => {
      const coach = name === 'coach' ? .55 : 1
      pose.compose(v.set(x * field!.flip, -sink, -d), q.setFromAxisAngle(up, turn * field!.flip * Math.PI / 180), axis.set(scale, scale, scale * coach))
      body(name, models.get(name)!.count++, pose)
    }, chunk(edging, new T.Matrix4(), .3, field.flip), half, deep, field.scale)
    for (const mesh of Object.values(crops)) mesh.count = 0
    if (site.crop !== 'none') {
      // Rows, a little out of true. Further apart where a phone has to draw them.
      const mesh = crops[site.crop], gap = (site.crop === 'mustard' ? 1.78 : 1.24) * (low ? 1.25 : 1), out = margin - 3
      ;(mesh.material as T.MeshBasicMaterial).color.setHex(site.crop === 'grass' ? site.leaf : 0xffffff)
      for (let d = -3, i = 0; d < deep + out; d += gap) for (let x = -half - out; x < half + out; x += gap, i++) {
        const jx = x + Math.sin(i * 12.9) * gap * .42, jd = d + Math.sin(i * 7.7) * gap * .42, high = site.grows(jx * field.flip, jd, half, deep)
        // Nothing comes up through the floor of a boat.
        if (!high || mesh.count >= mesh.instanceMatrix.count || field.things.some(t => field!.gap(t, jx, field!.near + jd) < .1)) continue
        const s = high * (.85 + .3 * Math.sin(i * 1.9))
        mesh.setMatrixAt(mesh.count, pose.compose(v.set(jx, 0, -jd), q.setFromAxisAngle(up, i * 2.3), axis.set(s * 1.1, s, s * 1.1)))
        mesh.setColorAt(mesh.count++, tint.setScalar(.84 + .22 * Math.sin(i * 4.1)))
      }
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true
    }
    for (const mesh of Object.values(crops)) mesh.visible = mesh.count > 0
    for (const { mesh } of batches.values()) { mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true }
    for (const { meshes, count } of models.values()) for (const mesh of meshes) { mesh.count = count; mesh.visible = count > 0 }
  }

  function write(c: Chunk, dx = 0, dy = 0, dz = 0) {
    c.mesh.setMatrixAt(c.slot, pose.compose(axis.set(c.p.x + dx, c.p.y + dy, c.p.z + dz), c.q, c.size))
  }

  // Half of how tall it is, the way it is lying now.
  function reach({ q: { x, y, z, w }, size }: Chunk) {
    return .5 * (Math.abs(2 * (x * y + w * z)) * size.x + Math.abs(1 - 2 * (x * x + z * z)) * size.y + Math.abs(2 * (y * z - w * x)) * size.z)
  }

  function release(c: Chunk, dx: number, dy: number, dz: number) {
    if (c.lamp && c.state === 'fixed') {
      // Knocked loose, it goes out.
      c.mesh.getColorAt(c.slot, tint)
      c.mesh.setColorAt(c.slot, tint.multiplyScalar(.22))
      c.mesh.instanceColor!.needsUpdate = true
    }
    c.state = 'falling'
    c.rest = undefined
    c.v.set(dx, dy, dz)
    const turn = 7 / Math.max(.5, c.size.length())
    c.spin.set((Math.random() - .5) * turn, (Math.random() - .5) * turn * .7, (Math.random() - .5) * turn)
    settled = false
  }

  // All of it, away from him. Small things go far, and heavy ones mostly go down.
  function shatter(prop: Prop, x: number, z: number, dx: number, dz: number, force: number) {
    prop.gone = true
    for (const c of prop.chunks) {
      if (c.state !== 'fixed') continue
      const light = clamp(1.25 - .3 * c.size.length(), .24, 1.1), ox = c.p.x - x, oz = c.p.z - z
      release(c, (dx * (.45 + .75 * Math.random()) * force + ox * 2.2 + (Math.random() - .5) * 3) * light, (1.5 + Math.random() * force * .72) * light, (dz * (.45 + .75 * Math.random()) * force + oz * 2.2 + (Math.random() - .5) * 3) * light)
    }
  }

  function tread(x: number, z: number, r: number, much: number) {
    const { x: x0, y: d0, z: sx, w: sd } = rect.value, u = (x - x0) * sx * grid, w = (-z - d0) * sd * grid, ru = r * sx * grid, rw = r * sd * grid
    for (let j = Math.max(0, Math.floor(w - rw)); j <= Math.min(grid - 1, Math.ceil(w + rw)); j++) for (let i = Math.max(0, Math.floor(u - ru)); i <= Math.min(grid - 1, Math.ceil(u + ru)); i++) {
      const e = 1 - Math.hypot((i + .5 - u) / ru, (j + .5 - w) / rw)
      if (e > 0) { const k = j * grid + i; trodden[k] = Math.max(trodden[k], 255 * much * Math.min(1, e * 1.8)) }
    }
    press.needsUpdate = true
  }
  const wading = (x: number, z: number) => water.visible && (shore.value.x < -900 || x * shore.value.z > shore.value.x - .4 || -z > shore.value.y - .4)
  function splash(x: number, z: number, strength: number) { if (wading(x, z)) rings.value[ring++ % 6].set(x, -z, 0, strength) }

  // A cart, a car or a coach. It goes over on its own long edge.
  function stand(t: Mess, h: Hulk, shake: number) {
    const spec = hulks[h.kind]!, side = Math.sign(h.over) || 1, w = spec.wide / 2, roll = Math.abs(h.roll)
    pose.makeRotationY(h.turn).setPosition(t.x + shake * t.dx, h.lift, field!.near - t.d - shake * t.dd)
    // Turn about whichever bottom edge it is going over.
    pose.multiply(held.makeTranslation(-side * w * (1 - Math.cos(roll)) * .5 + side * w, 0, 0)).multiply(held.makeRotationZ(-side * roll)).multiply(held.makeTranslation(-side * w, 0, 0))
    if (spec.along) pose.multiply(held.makeRotationY(spec.along))
    pose.scale(v.set(spec.scale[0], spec.scale[1] * h.flat, spec.scale[2]))
    body(h.kind, h.slot, new T.Matrix4().copy(pose))
  }

  function cue(run: Run, { cue, mess: t, at = 0, heavy, boss }: Event) {
    if (!run.field || run.finale?.state === 'enter' && cue === 'reveal') return
    if (field !== run.field || first !== run.field.things[0]) build(run)
    const S = run.size, near = field!.near, here = run.x, hz = near - run.distance
    if (cue === 'wreck' && t) {
      const x = t.x, z = near - t.d, prop = props.get(t), hulk = wrecks.get(t), size = at
      if (prop) {
        prop.kick = 1
        if (heavy && !makes[t.kind].topples) {
          shatter(prop, x - t.dx * .6, z + t.dd * .6, t.dx, -t.dd, 5 + 1.5 * S + (size === 1 ? 2.5 : 0))
          for (let i = 0; i < 3 + 4 * size; i++) puff(x + (Math.random() - .5) * 1.5 * size, .4 + Math.random() * size, z + (Math.random() - .5) * 1.5 * size, .9 + .75 * size, .55 + .2 * size, t.dx * 3 + Math.random() * 3 - 1.5, .9, -t.dd * 3 + Math.random() * 3 - 1.5)
        } else if (!heavy) {
          // It gives a bit. A few pieces come off on his side.
          const standing = prop.chunks.filter(c => c.state === 'fixed').sort((a, b) => Math.hypot(a.p.x - here, a.p.z - hz) - Math.hypot(b.p.x - here, b.p.z - hz))
          for (const c of standing.slice(0, Math.min(5, Math.ceil(standing.length * .12)))) release(c, t.dx * 3 + (Math.random() - .5) * 5, 2 + Math.random() * 4, -t.dd * 3 + (Math.random() - .5) * 5)
          puff(x - t.dx, 1 + Math.random(), z + t.dd, 1.5, .5, t.dx * 2, 1, -t.dd * 2)
        }
      }
      if (hulk) {
        const spec = hulks[t.kind]!
        // Pushed from the side it rolls, and pushed from behind it swings round.
        const across = t.dx * Math.cos(t.turn) + t.dd * Math.sin(t.turn), along = t.dx * Math.sin(t.turn) - t.dd * Math.cos(t.turn)
        if (heavy) {
          hulk.over = (Math.sign(across) || 1) * spec.over
          hulk.spin = clamp(along * (Math.random() < .5 ? -2.4 : 2.4) + across * 1.1, -3, 3) * (t.kind === 'coach' ? .2 : t.kind === 'truck' ? .5 : 1)
          hulk.drop = 3.4
          hulk.smoke = 5
          for (let i = 0; i < 9; i++) puff(x + Math.random() * 2 - 1, .4 + Math.random(), z + Math.random() * 2 - 1, 2, .8, Math.random() * 5 - 2.5, 1, Math.random() * 5 - 2.5)
        } else hulk.turn += across * .03
      }
      settled = false
      splash(x, z, .9)
      if (heavy) tread(x, z, 1.3 + .6 * size, .8)
    } else if (cue === 'fell' && t) {
      // Down it came. Whatever it was made of bursts out of the far end.
      const prop = props.get(t), long = makes[t.kind].topples ?? 4
      if (prop) { prop.gone = true; for (const c of prop.chunks) if (c.state === 'fixed') { const h = c.p0.y; release(c, t.dx * (1.5 + h * .5) * Math.random() + Math.random() * 4 - 2, 1 + Math.random() * 4, -t.dd * (1.5 + h * .5) * Math.random() + Math.random() * 4 - 2) } }
      for (let i = 0; i < 16; i++) { const u = Math.random() * long; puff(t.x + t.dx * u, .5, near - t.d - t.dd * u, 2.6, .9 + Math.random() * .5, Math.random() * 6 - 3, 1.3, Math.random() * 6 - 3) }
      for (let i = 1; i < 5; i++) tread(t.x + t.dx * long * i / 4, near - t.d - t.dd * long * i / 4, 1.5, .9)
      shudder(t.x, near - t.d, 12, 1)
      splash(t.x + t.dx * long * .7, near - t.d - t.dd * long * .7, 2)
    } else if (cue === 'flood' && t) {
      for (let i = 0; i < 3; i++) splash(t.x + Math.sin(i * 2) * at * .4, near - t.d + Math.cos(i * 2) * at * .4, 2)
      tread(t.x, near - t.d, at * .8, .7)
    } else if (cue === 'boss' && run.flock?.boss && (boss === 'land' || boss === 'strike' || boss === 'miss' || boss === 'down')) {
      const b = run.flock.boss
      tread(b.x, near - b.d, .4 * b.size, 1)
      shudder(b.x, near - b.d, 14, boss === 'down' ? 1.4 : 1)
      splash(b.x, near - b.d, 2)
    } else if (cue === 'meteor') { tread(here, hz, 1.6 * S, 1); shudder(here, hz, 10, .8); splash(here, hz, 2) }
  }
  function shudder(x: number, z: number, far: number, much: number) {
    for (const [t, prop] of props) if (!prop.gone) prop.kick = Math.max(prop.kick, much * (1 - Math.hypot(t.x - x, field!.near - t.d - z) / far))
    settled = false
  }

  function update(run: Run, dt: number, now: number, idle: boolean, reduced: boolean, wide: number) {
    const finale = run.finale, waited = finale ? run.time - finale.since : 0
    clock.value = now
    const cover = idle || !finale ? 0 : finale.state === 'fall' ? smoothstep(waited, .35, 1.08) : finale.state === 'enter' ? 1 - smoothstep(waited, .08, 1.35) : finale.state === 'mob' && run.flock!.tries ? 1 - smoothstep(waited, 0, .8) : 0
    veil.visible = cover > .004
    if (veil.visible) {
      veil.material.uniforms.amount.value = cover
      veil.material.uniforms.aspect.value = wide
      veil.material.uniforms.colour.value.setHex(haze[finale!.state === 'fall' ? run.chapter : field?.chapter ?? run.chapter]).multiplyScalar(1 - .42 * air.night - .12 * air.rain)
    }
    group.visible = !!run.field && !idle
    if (!group.visible) return
    if (field !== run.field || first !== run.field!.things[0]) build(run)
    sway.value = reduced ? 0 : now
    const S = run.size, near = field!.near, rx = run.x, rz = near - run.distance, speed = Math.hypot(field!.vx, field!.vd)
    for (const r of rings.value) r.z += dt
    // His feet, and everything under them.
    if (!run.y && speed > 1) {
      tread(rx, rz, .5 + .42 * S, .82)
      const foot = Math.floor(run.stride * 2)
      if (foot !== stepped) { stepped = foot; splash(rx, rz, .5 + .25 * S); if (speed > 6 && !wading(rx, rz)) puff(rx - field!.vx * .05, .2, rz + field!.vd * .05, .7 + .4 * S, .5, -field!.vx * .1, .5, field!.vd * .1) }
    }

    let n = 0
    for (const t of field!.things) {
      const { r, long = 0, slides } = makes[t.kind], hulk = wrecks.get(t), prop = props.get(t)
      if (hulk) {
        const going = t.state === 'sliding', hit = Math.max(0, 1 - (run.time - t.hit) * 5)
        if (going || hit || Math.abs(hulk.roll) < Math.abs(hulk.over) - .01 || hulk.lift > 0) {
          const v = Math.hypot(t.vx, t.vd)
          if (going) hulk.turn += hulk.spin * dt * clamp(v / 9, 0, 1.3)
          hulk.drop -= 15 * dt
          hulk.lift = Math.max(0, hulk.lift + hulk.drop * dt)
          if (hulk.over) {
            const u = clamp((run.time - t.at) / .7, 0, 1), fall = going || t.state === 'down' ? u * u * (3 - 2 * u) : 0
            hulk.roll = Math.max(hulk.roll, Math.abs(hulk.over) * fall)
            hulk.flat = damp(hulk.flat, hulks[t.kind]!.flat, 7, dt)
            if (going && v > 3 && Math.random() < dt * 26) puff(t.x + Math.random() - .5, .25, near - t.d + Math.random() - .5, 1.3, .7, -t.vx * .1, .7, t.vd * .1)
            if (going && v > 3) {
              tread(t.x, near - t.d, r * .9, .9)
              // It goes straight through the wall, too.
              for (const c of edging) if (c.state === 'fixed' && c.p.y < 1.5 && Math.hypot(c.p.x - t.x, c.p.z - near + t.d) < r + 1) release(c, t.vx * .6, 2 + Math.random() * 3, -t.vd * .6)
            }
          }
          stand(t, hulk, reduced ? 0 : hit * .12 * Math.sin(run.time * 60))
        }
        if (hulk.smoke > 0 && t.state !== 'up') { hulk.smoke -= dt; if (Math.random() < dt * 4) puff(t.x, 1, near - t.d, 1, 1.3, .3, 1.7, 0, .7) }
      }
      if (prop) {
        if (t.state === 'falling') {
          // Over like a tree, from the foot.
          const u = clamp((run.time - t.at) / .5, 0, 1), turn = 1.5 * u ** 2.3
          delta.setFromAxisAngle(v.set(-t.dd, 0, -t.dx), turn)
          for (const c of prop.chunks) if (c.state === 'fixed') {
            c.p.copy(c.p0)
            c.p.x -= t.x; c.p.z -= near - t.d
            c.p.applyQuaternion(delta)
            c.p.x += t.x; c.p.z += near - t.d
            c.q.multiplyQuaternions(delta, c.q0)
            write(c)
          }
          settled = false
        } else if (prop.kick > .01 && !prop.gone) {
          const k = prop.kick * (reduced ? .2 : 1)
          for (const [i, c] of prop.chunks.entries()) if (c.state === 'fixed') write(c, k * .05 * Math.sin(now * 66 + i), 0, k * .05 * Math.sin(now * 71 + i * 2.3) + k * .03 * c.p.y * Math.sin(now * 40))
          prop.kick *= Math.exp(-dt * 8)
          settled = false
        }
        prop.shade = damp(prop.shade, prop.gone ? .25 : 1, 5, dt)
      }
      if (n < 40) {
        const s = prop?.shade ?? 1, wider = slides ? r * 2.5 : long + r * 2.7, deeper = slides ? long + r * 2.7 : r * 2.7
        blob.setMatrixAt(n++, pose.compose(v.set(t.x, .045, near - t.d), q.setFromAxisAngle(up, hulk?.turn ?? t.turn), axis.set(wider * (.6 + .4 * s), 1, deeper * (.6 + .4 * s))))
      }
    }
    blob.count = n
    blob.instanceMatrix.needsUpdate = true

    const moving = speed > 2.5 && !run.y, push = .46 + .42 * S
    if (!settled || moving) {
      settled = true
      for (const list of [edging, ...[...props.values()].map(p => p.chunks)]) for (const c of list) {
        if (c.state === 'lying' && moving && c.light) {
          const dx = c.p.x - rx, dz = c.p.z - rz, d = Math.hypot(dx, dz)
          if (d < push) release(c, field!.vx * (.5 + .3 * Math.random()) + dx * 2, 1 + Math.random() * 2.6, -field!.vd * (.5 + .3 * Math.random()) + dz * 2)
        }
        if (c.state !== 'falling') continue
        settled = false
        c.v.y -= 22 * dt
        c.p.addScaledVector(c.v, dt)
        const turn = c.spin.length()
        if (c.rest) c.q.slerp(c.rest, 1 - Math.exp(-dt * 11))
        else if (turn > .01) c.q.premultiply(delta.setFromAxisAngle(axis.copy(c.spin).divideScalar(turn), turn * dt))
        const ground = reach(c) * .94
        if (c.p.y <= ground) {
          c.p.y = ground
          if (c.v.y < -7 && c.size.length() > .9 && Math.random() < (low ? .18 : .32)) puff(c.p.x, .3, c.p.z, 1 + c.size.length() * .4, .7, c.v.x * .3, .9, c.v.z * .3)
          if (c.v.y < -5 && !c.light) tread(c.p.x, c.p.z, .7, .6)
          if (!c.rest && c.v.y > -5) {
            // It settles on its flattest side, as anything would.
            const { x, y, z } = c.size
            v.set(0, 0, 0).setComponent(x <= y && x <= z ? 0 : y <= z ? 1 : 2, 1).applyQuaternion(c.q)
            if (v.y < 0) v.negate()
            c.rest = new T.Quaternion().setFromUnitVectors(v, up).multiply(c.q).normalize()
          }
          const still = Math.hypot(c.v.x, c.v.z) < .35 && c.v.y > -1.6 && !!c.rest && c.q.angleTo(c.rest) < .03
          c.v.set(c.v.x * (c.rest ? .9 : .66), c.v.y < -2.2 ? c.v.y * -.28 : 0, c.v.z * (c.rest ? .9 : .66))
          c.spin.multiplyScalar(.5)
          if (still) { c.state = 'lying'; c.q.copy(c.rest!); c.p.y = reach(c) * .94 }
        }
        write(c)
      }
      for (const { mesh } of batches.values()) if (mesh.count) mesh.instanceMatrix.needsUpdate = true
    }

    const mark = run.flock!.mark, boss = run.flock!.boss
    aim.visible = !!mark && !!boss && (boss.state === 'wind' || boss.state === 'strike')
    if (mark && boss && aim.visible) {
      const train = boss.kind === 'mail', dx = mark.x - boss.x, dd = mark.d - boss.d, far = train ? Math.hypot(dx, dd) + 9 : 0
      aim.material.uniforms.near.value = clamp(boss.state === 'strike' ? 1 : boss.at / .9, 0, 1)
      aim.material.uniforms.span.value = 1 + far / 2.2 / mark.r
      aim.position.set(train ? boss.x + dx / (far - 9) * far / 2 : mark.x, .075 + (water.visible ? .06 : 0), near - (train ? boss.d + dd / (far - 9) * far / 2 : mark.d))
      aim.rotation.set(0, train ? Math.atan2(dx, -dd) : 0, 0)
      aim.scale.set(mark.r * 2.2, 1, mark.r * 2.2 + far)
    }

    n = 0
    const shade = haze[field!.chapter]
    for (const d of puffs) {
      if (d.life <= 0) continue
      d.life -= dt
      d.p.addScaledVector(d.v, dt)
      d.v.multiplyScalar(Math.exp(-dt * 1.8))
      const u = 1 - Math.max(0, d.life / d.max), grow = d.size * (.7 + 1.5 * Math.sqrt(u)) * smoothstep(1 - u, 0, .55)
      dust.setMatrixAt(n, pose.compose(d.p, q.setFromEuler(euler.set(-.35, 0, d.turn + u * .6)), axis.set(grow, grow * .82, 1)))
      dust.setColorAt(n++, tint.setHex(shade).multiplyScalar(1 - .7 * d.dark))
    }
    dust.count = n
    dust.visible = n > 0
    if (n) dust.instanceMatrix.needsUpdate = dust.instanceColor!.needsUpdate = true
  }

  return { cue, update, reset() { field = first = undefined; veil.visible = false } }
}
