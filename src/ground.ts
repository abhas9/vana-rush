import * as T from 'three'
import { approachLead, bend, bridge, clamp, ford, ground, length, pool, recoveryTime, relief, terraces, wet, type Run, type Terrain } from './run'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { safeWidth } from './kuan'
import type { Atmosphere } from './atmosphere'

export function random(seed: number) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
}

function boulder(low: boolean) {
  const geo = low ? new T.IcosahedronGeometry(1, 1) : new T.DodecahedronGeometry(1, 1)
  const { position } = geo.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    const a = 1 + 0.18 * Math.sin(x * 8 + z) * Math.cos(y * 7 + z * 2)
    position.setXYZ(i, a * x, (a * y * 0.91 + x * 0.17), z * a)
  }
  geo.computeVertexNormals()
  const { normal, uv } = geo.attributes
  for (let i = 0; i < position.count; i++) {
    const a = Math.abs(normal.getX(i)), b = Math.abs(normal.getY(i)), c = Math.abs(normal.getZ(i))
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    uv.setXY(i, (a > b && a > c ? z : x) * 0.48, (b > a && b > c ? z : y) * 0.48)
    normal.setXYZ(i, normal.getX(i) * 0.47 + x * 0.53, normal.getY(i) * 0.47 + y * 0.53, normal.getZ(i) * 0.47 + z * 0.53)
  }
  geo.normalizeNormals()
  return geo
}

function clearing(s: number) {
  return 1 - T.MathUtils.smoothstep(Math.min(Math.abs(s), Math.abs(length - s)), 13, 29)
}

function landscape(s: number, x: number) {
  const beyond = Math.max(0, Math.abs(x) - 5.7)
  const wall = x < 0 ? 0.48 + 0.41 * Math.sin(s * Math.PI / 30) : -0.35 + 0.48 * Math.cos(s * Math.PI / 45)
  const cliff = T.MathUtils.smoothstep(x, 7, 18) * (
    T.MathUtils.smoothstep(s, 288, 330) * (1 - T.MathUtils.smoothstep(s, 348, length)) +
    T.MathUtils.smoothstep(s, 32, 55) * (1 - T.MathUtils.smoothstep(s, 87, 109)))
  return ground(s, clamp(x, -6, 6)) + beyond * (wall - clearing(s) * 0.61 + 0.16 * Math.sin(s * Math.PI * 7 / 60 + x * 0.7))
    - 7.3 * cliff - 0.065 * beyond ** 2
}

function terrain(start: number, dirt: T.MeshStandardMaterial) {
  const vertices = [], colors = [], tex = [], indices = [], offsets = [], widths = []
  const columns = [-32, -21, -14, -10, -8, -7, -6.25, -5.8, -5.4, -5, -4.3, -3, -1.5, 0,
    1.5, 3, 4.3, 5, 5.4, 5.8, 6.25, 7, 8, 10, 14, 21, 32]
  for (let i = 0; i <= 48; i++) {
    const s = start + i * 0.75
    const left = safeWidth(s, -1), right = safeWidth(s, 1)
    for (let j = 0; j < columns.length; j++) {
      const x = columns[j], off = Math.abs(x)
      const w = Math.sin(s * Math.PI * 77 / 180 + x * 1.17) * 0.14 + Math.sin(s * Math.PI * 28 / 180 + x) * 0.23
      const bank = T.MathUtils.smoothstep(off + w, 4.4, 6.54)
      const shadow = 0.84 + 0.095 * Math.cos(s * 0.76 + x * 1.23) + 0.055 * Math.sin(s * 1.52 - x)
      const damp = wet(s)
      vertices.push(bend(s) + x, landscape(s, x) + bank * 0.15 * w + damp * w * 0.085, -s)
      offsets.push(x)
      widths.push(x < 0 ? left : right)
      colors.push(shadow * (1.07 - bank * 0.87) * (1 - damp * 0.52), shadow * (0.87 - bank * 0.52 - damp * 0.15),
        shadow * (0.71 - bank * 0.62 + damp * 0.12))
      tex.push(x / 7 + w * 0.022, s / 9)
      if (i && j) {
        const n = i * columns.length + j, k = n - columns.length
        indices.push(k - 1, k, n, n, n - 1, k - 1)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(tex, 2))
  geometry.setAttribute('trailOffset', new T.Float32BufferAttribute(offsets, 1))
  geometry.setAttribute('shelf', new T.Float32BufferAttribute(widths, 1))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const surface = new T.Mesh(geometry, dirt)
  surface.receiveShadow = true
  return surface
}

// Only the middle of the lap changes. Refit each section as it comes into view,
// from its original heights (never from the preceding lap's rounded coordinates).
export function fitSurface(geometry: T.BufferGeometry) {
  const p = geometry.getAttribute('position')
  const base = Float32Array.from({ length: p.count }, (_, i) => p.getY(i))
  return (profile: Terrain) => {
    for (let i = 0; i < p.count; i++) {
      const s = -p.getZ(i)
      p.setY(i, base[i] + relief(s, p.getX(i) - bend(s), profile))
    }
    p.needsUpdate = true
    geometry.computeBoundingSphere()
  }
}

function leafFan() {
  const blades: T.BufferGeometry[] = []
  const rand = random(372)
  for (let j = 0; j < 13; j++) {
    const leaf = new T.PlaneGeometry(1, 1, 2, 5)
    const a = j * 2.4, l = 0.56 + rand() * 0.57, spread = 0.46 + rand() * 0.72
    const { position, uv } = leaf.attributes
    for (let k = 0; k < position.count; k++) {
      const u = uv.getX(k) - 0.5, v = uv.getY(k)
      const r = v ** 1.5 * spread
      const width = u * (0.02 + Math.sin(v * Math.PI) * 0.35)
      position.setXYZ(k, Math.cos(a) * r + Math.sin(a) * width,
        l * (v * 1.7 - v ** 2 * spread) - Math.abs(width) * 0.54, Math.sin(a) * r - Math.cos(a) * width)
    }
    leaf.computeVertexNormals()
    blades.push(leaf)
  }
  return mergeGeometries(blades)
}

function sheet(map: T.Texture, air: Atmosphere) {
  const material = new T.MeshBasicMaterial({ map, alphaTest: 0.52, side: T.DoubleSide })
  material.onBeforeCompile = shader => {
    shader.uniforms.wind = { get value() { return air.wind } }
    shader.vertexShader = 'uniform float wind;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      transformed.x += wind * uv.y * uv.y * (.13+.05*sin(uv.y*10.));`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float bloom = smoothstep(.014,.18,diffuseColor.g-diffuseColor.b) * smoothstep(.3,.74,vMapUv.y);
      vec3 flowers = vec3(1.64,.26,.024) * (diffuseColor.g+.5*diffuseColor.r);
      diffuseColor.rgb = mix(diffuseColor.rgb, flowers, bloom*scenery.x);`)
  }
  return material
}

// A 12 x 24 m tile in trail coordinates. Its ends meet even at the lap seam.
function fissureMap() {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 768
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(32, 0, 0, 32, 192, 0)
  ctx.lineJoin = 'round'
  const rand = random(423)
  const main = new Path2D(), branches = new Path2D(), splinters = new Path2D()
  function crack(path: Path2D, x: number, y: number, u: number, v: number, depth: number) {
    if (!depth) { path.lineTo(u, v); return }
    const jag = (rand() - 0.5) * 0.48
    const a = (x + u) / 2 + (v - y) * jag
    const b = (y + v) / 2 - (u - x) * jag
    crack(path, x, y, a, b, depth - 1)
    crack(path, a, b, u, v, depth - 1)
  }
  for (const side of [-1, 1]) {
    let x = side * 4
    main.moveTo(x, 0)
    for (let y = 0; y < 24; y += 2) {
      const next = side * (y === 22 ? 4 : 3.45 + rand() * 1.1)
      crack(main, x, y, next, y + 2, 4)
      const u = side * (1.35 + rand() * 1.1), v = y + 1 + rand() * 2
      branches.moveTo(x, y)
      crack(branches, x, y, u, v, 4)
      crack(branches, u, v, side * 1.1, v + 1.5, 3)
      splinters.moveTo(u, v)
      crack(splinters, u, v, side * 0.3, v - 1.4, 3)
      splinters.moveTo(x, y)
      crack(splinters, x, y, side * 5.7, y + rand() * 3, 3)
      x = next
    }
  }
  for (const [i, shade] of ['#222', '#666', '#999', '#bbb', '#fff'].entries()) {
    ctx.strokeStyle = shade
    for (const [j, path] of [main, branches, splinters].entries()) {
      ctx.lineWidth = [1.03, 0.55, 0.36, 0.24, 0.13][i] * [1, 0.68, 0.38][j]
      ctx.stroke(path)
      ctx.translate(0, -24)
      ctx.stroke(path)
      ctx.translate(0, 24)
    }
  }
  const map = new T.CanvasTexture(canvas)
  map.flipY = false
  map.wrapT = T.RepeatWrapping
  return map
}

export function buildTrail(textures: Record<string, T.Texture>, low: boolean, air: Atmosphere) {
  const { mud, detail, rock, sal, palm, bloom, leaves, bark, leaf, tuft, pebbles } = textures
  for (const map of [mud, detail, rock, bark]) map.wrapS = map.wrapT = T.RepeatWrapping
  const groundMat = new T.MeshStandardMaterial({
    map: mud, normalMap: detail, normalScale: new T.Vector2(0.58, 0.58), vertexColors: true, roughness: 0.84,
  })
  pebbles.wrapS = pebbles.wrapT = T.RepeatWrapping
  const collapse = { value: -100 }
  const crossing = { value: 0 }
  const stream = { value: -1 }
  const kuan = { value: 0 }
  const mouth = { value: new T.Vector3() }
  const cracks = { value: fissureMap() }
  const pressure = { value: new T.Vector4() }
  function warnOnTrail(shader: T.WebGLProgramParametersWithUniforms, coordinates: string) {
    shader.uniforms.fissures = cracks
    shader.uniforms.pressure = pressure
    shader.vertexShader = 'varying vec3 road;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      road = ${coordinates};
      #include <project_vertex>`)
    shader.fragmentShader = 'varying vec3 road;\nuniform sampler2D fissures;\nuniform vec4 pressure;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
        float ahead = road.y - pressure.x;
        float danger = pressure.y;
        float lateral = abs(road.x);
        if (danger > 0. && ahead < 28. && lateral < 5.6 && road.z > .9) {
          vec2 grain = clamp(diffuseColor.rg, 0., .45);
          float layer = texture2D(fissures, vec2(.5 + road.x / 12., road.y / 24.) + grain * .009).r;
          float reach = 8. + 12. * danger;
          float edge = 3.1 - 2.8 * danger + max(ahead, 0.) * .055;
          float spread = smoothstep(edge - .65, edge + .35, lateral) * (1. - smoothstep(5., 5.6, lateral));
          float fade = smoothstep(0.,.06,danger) * spread * (1. - smoothstep(reach, reach + 8., ahead));
          float surge = pressure.w * (1. - smoothstep(2., 13., ahead));
          vec3 fire = mix(vec3(1.7,.39,.008), vec3(1.9,.046,.003), pressure.z);
          vec3 ember = fire * (.25 * layer + smoothstep(.66 - grain.r * .4 - surge * .19,.87,layer));
          ember += vec3(.72,.45,.09) * smoothstep(.84,1.,layer);
          ember += vec3(1.,.93,.58) * surge * smoothstep(.55,.85,layer);
          outgoingLight = mix(outgoingLight, outgoingLight * (1. - smoothstep(.08,.39,layer)) + ember, fade);
        }
        #include <opaque_fragment>`)
  }
  groundMat.onBeforeCompile = shader => {
    shader.uniforms.riverBed = { value: pebbles }
    shader.uniforms.canopy = { value: sal }
    shader.uniforms.collapse = collapse
    shader.uniforms.crossing = crossing
    shader.uniforms.stream = stream
    shader.uniforms.splashAge = { get value() { return air.splash } }
    shader.uniforms.kuan = kuan
    shader.uniforms.mouth = mouth
    shader.vertexShader = 'varying vec3 track;\nvarying float margin;\nattribute float trailOffset, shelf;\nuniform float collapse, crossing;\nuniform vec3 mouth;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
      track = position;
      float s = -position.z;
      float chasm = crossing * smoothstep(${bridge.entry - 1}.,${bridge.entry + 1}.,s)
        * (1. - smoothstep(${bridge.exit - 1}.,${bridge.exit + 1}.,s));
      float behind = collapse + (modelMatrix * vec4(position,1.)).z;
      float crumble = smoothstep(0., 4., behind + sin(position.x*3.1 + s*4.5)*.64);
      float width = abs(trailOffset);
      float cliff = 0.;
      bool nearMouth = mouth.z > 0. && abs(position.z-mouth.y) < 22.;
      if (nearMouth && width >= 4.29 && width < 5.7) {
        // Pin the last supported column to the collision boundary, then turn down the cliff face.
        float verge = min(shelf, 5.35);
        float offset = verge + (width < 4.9 ? 0. : width < 5.2 ? .12 : .32);
        cliff = step(4.9,width) * (1.-smoothstep(5.05,5.6,shelf));
        transformed.x += sign(trailOffset) * (offset-width);
        track.x = transformed.x;
        width = offset;
      }
      margin = nearMouth ? shelf - width : 5.6 - width;
      float drop = max(max(crumble, chasm),cliff)*(1.-smoothstep(5.35,6.25,abs(trailOffset)));
      transformed.y -= drop*12.;
      track.y = drop;`)
    shader.fragmentShader = `varying vec3 track;
      varying float margin;
      uniform vec3 mouth;
      uniform sampler2D riverBed, canopy;
      uniform float stream, kuan, splashAge;\n` + shader.fragmentShader.replace(
      '#include <map_fragment>', `#include <map_fragment>
      if (kuan > 0.) {
        if (distance(track.xz, mouth.xy) < mouth.z + .09) discard;
        float seam = 1.-smoothstep(.04,.22,abs(margin-.16+.07*sin(track.z*4.)));
        totalEmissiveRadiance += vec3(1.6,.2,.01) * seam * (1.-smoothstep(5.1,5.55,abs(road.x)));
        diffuseColor.rgb *= 1. - .88 * smoothstep(.0,.12,track.y);
      }
      float bed = 1.0 - smoothstep(8.7, 12.4, abs(track.z + ${ford}.0) + sin(track.x*2.5)*.63);
      if (bed > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(riverBed, track.xz * .19).rgb * vec3(1.3,1.49,1.75), bed);
      vec2 leafUV = fract(vec2(track.x + track.z*.32, track.z) / vec2(23.04, 18.));
      float dapples = texture2D(canopy, leafUV, 2.6).a;
      float shade = smoothstep(-.37,.82,cos(track.z*.15708+track.x*.29)) * (1.-bed);
      diffuseColor.rgb *= mix(vec3(1.),vec3(.46,.55,.66),dapples*shade);
      if (weather.x > 0.) {
        float puddle = smoothstep(.13,.52,dapples+.64*diffuseColor.r);
        float sheen = (1.-smoothstep(.14,.65,abs(normalize(vViewPosition).y))) * puddle;
        diffuseColor.rgb *= 1.-weather.x*(.2+.26*puddle);
        totalEmissiveRadiance += vec3(.093,.204,.26)*weather.x*sheen*(1.-track.y);
      }
      diffuseColor.rgb *= mix(vec3(1.),vec3(.41,.48,.85),weather.z);
      diffuseColor.rgb *= mix(vec3(1.),vec3(.75,.83,.98),weather.y);
      diffuseColor.rgb *= mix(vec3(1.),vec3(.82,.82,1.05),weather.w);
      diffuseColor.rgb *= 1. - .94 * track.y;
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.005,.039,.039),smoothstep(.14,.94,track.y));
      `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      if (stream >= 0. && -track.z > ${terraces[0] - 2}. && -track.z < ${pool + 12}. && track.y < .1) {
        vec2 flow = track.xz * vec2(.33, .58);
        float eddy = texture2D(riverBed,flow*.19+vec2(stream*.22, .0)).g;
        float wave = sin(6.*flow.x + 3.*sin(flow.y + stream*2.) + eddy*7. - stream*3.);
        float shore = abs(track.z + ${pool}.) + .37*wave;
        float bank = abs(road.x) + .21*wave;
        float channel = smoothstep(3.3,4.45,bank) * smoothstep(${terraces[0] - 2}.,${terraces[0]}.,-track.z);
        float water = max(1. - smoothstep(8.,11.,shore),channel) * (1. - smoothstep(5.1,6.25,bank))
          * (1. - smoothstep(${pool + 8}.,${pool + 12}.,-track.z));
        float waterfall = mod(-track.z - ${terraces[0]}.,${terraces[1] - terraces[0]}.);
        float foam = smoothstep(.7,1.,wave)*.34 + smoothstep(6.,10.,shore)*.38;
        foam += channel * (1. - smoothstep(0.,2.,abs(waterfall-7.+wave)));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.014,.24,.28) + eddy*.13,water*.91);
        totalEmissiveRadiance += vec3(.4,.88,.96) * water * (.08+foam);
        float lip = 1. - smoothstep(.08,.31,abs(waterfall-.45));
        if (-track.z < ${pool - 10}.) totalEmissiveRadiance += vec3(1.,.54,.09)*lip*(1.-smoothstep(3.5,4.1,bank));
        roughnessFactor = mix(roughnessFactor,.23,water);
        if (splashAge < 1. && weather.x > 0.) {
          float delta = length(vec2(road.x,track.z+${pool}.))-splashAge*14.;
          totalEmissiveRadiance += vec3(.37,.83,.95)*exp(-delta*delta*5.)*(1.-splashAge)*weather.x*water;
        }
        totalEmissiveRadiance += vec3(.19,.067,.022)*weather.w*water;
      }`)
    warnOnTrail(shader, 'vec3(sign(trailOffset)*width, -(modelMatrix * vec4(position, 1.)).z, 1. - drop)')
  }
  const rockMat = new T.MeshStandardMaterial({ map: rock, roughness: 0.91 })
  const wood = new T.MeshStandardMaterial({ map: bark, roughness: 0.9 })
  const fern = new T.MeshLambertMaterial({ map: leaf, color: 0xeaffb4, side: T.DoubleSide })
  const plane = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0)
  const stone = boulder(low)
  const gravel = new T.IcosahedronGeometry(1)
  const fronds = leafFan()
  const trunk = new T.CylinderGeometry(0.19, 1, 1, 8).translate(0, 0.5, 0)
  const assets = [
    [plane, sheet(sal, air)], [plane, sheet(palm, air)], [plane, sheet(leaves, air)], [plane, sheet(bloom, air)],
    [stone, rockMat], [fronds, fern], [trunk, wood], [plane, sheet(tuft, air)], [gravel, rockMat],
  ] as const
  const sections: T.Group[] = []
  const pebblesOnRoad: T.InstancedMesh[] = []
  const refit: ((profile: Terrain) => void)[] = []
  const rand = random(192753)
  const dummy = new T.Object3D()
  for (let start = 0; start < length; start += 36) {
    const group = new T.Group()
    const batches = assets.map(() => [] as T.Matrix4[])
    function prop(id: number, x: number, s: number, y: number, w: number, h: number, d: number, angle: number) {
      // Leave a view across the bend toward the three bell towers.
      if (s > 232 && s < 308 && Math.abs(x) > 6 && id !== 8) {
        const opening = T.MathUtils.smoothstep(s, 232, 248) * (1 - T.MathUtils.smoothstep(s, 291, 308))
        y -= Math.max(0, h - 1.8) * opening
      }
      dummy.position.set(bend(s) + x, y + landscape(s, x), -s)
      dummy.scale.set(w, h, d)
      dummy.rotation.set(0, angle, 0)
      dummy.updateMatrix()
      batches[id].push(dummy.matrix.clone())
    }
    const road = terrain(start, groundMat)
    group.add(road)
    if (start === 0 || start === length - 36) {
      const base = start === 0 ? 0 : length
      const sign = start === 0 ? 1 : -1
      for (let j = 0; j < 19; j++) {
        const s = base + sign * (j + 0.38) * 0.69
        const w = 1.35 + Math.sin(j * 17.3) * 0.66
        prop(j % 5 ? 2 : 3, -5.9, s, -0.1, w * 1.4, w, 1, 1.04 + Math.sin(j * 35) * 0.35)
      }
      prop(1, -7.8, base + sign * 9, -0.5, 8, 14, 1, 1.1)
      prop(0, -11, base + sign * 13, -0.5, 14, 16, 1, 1.36)
    }
    for (const sign of [-1, 1]) {
      for (let n = 0; n < 13; n++) {
        const s = start + rand() * 36
        const distance = 7.3 + rand() * 14
        const height = 7 + rand() * 12
        if (clearing(s) > 0.5 || (sign > 0 && (s < 158 || s > 300) && n > 2)) continue
        const isPalm = rand() > 0.64
        // Leave space for the full width of the canopy, not just its trunk.
        const x = sign * Math.max(distance, 5.8 + height * (isPalm ? 0.23 : 0.37))
        prop(isPalm ? 1 : 0, x, s, -0.62, height * (isPalm ? 0.56 : 0.84), height, 1, -sign * (0.13 + rand() * 0.67))
        if (!isPalm) prop(6, x, s, -0.8, 0.41, height * 0.73, 0.42, rand() * 6)
      }
      for (let n = 0; n < 24; n++) {
        const s = start + rand() * 36
        const x = sign * (6.6 + rand() * 7.3)
        const r = Math.min(Math.abs(x) - 5.6, 0.37 + rand() ** 2 * 3.6) * (1 - clearing(s) * 0.8)
        const nearFord = Math.abs(s - ford) < 13
        prop(4, x, s, -0.09, r, r * (nearFord ? 0.52 : sign < 0 ? 1.83 : 0.91), r * 1.25, rand() * 5)
      }
      for (let n = 0; n < (low ? 50 : 87); n++) {
        const s = start + rand() * 36
        const x = sign * (6.05 + rand() ** 1.6 * 4)
        const h = (Math.abs(x) - 5) * (0.58 + rand() * 0.88)
        const kind = n % 8 === 0 ? 3 : n % 4 === 0 ? 5 : n % 3 === 0 ? 7 : 2
        const scale = (kind === 3 ? Math.min(1.35, h) : Math.min(2.75, h)) * (1 - clearing(s) * 0.48)
        prop(kind, x, s, -0.18, scale * 1.2, scale, scale, -sign * rand() * 1.43)
      }
      for (let n = 0; n < 90; n++) {
        const s = start + rand() * 36
        const x = sign * (rand() < 0.28 ? rand() * 4.6 : 4.3 + rand() * 1.68)
        const r = 0.038 + rand() ** 3 * (Math.abs(x) < 4.4 ? 0.13 : 0.36)
        if (s < bridge.entry || s > bridge.exit || Math.abs(x) > 5.6) {
          prop(8, x, s, 0, r, r * 0.49, r * 1.31, rand() * 6)
        }
      }
      for (let n = 0; n < (low ? 21 : 39); n++) {
        const s = start + rand() * 36
        const x = sign * (5.99 + rand() * 1.26)
        const h = 0.31 + rand() * 0.74
        prop(7, x, s, -0.12, h * 1.29, h, 1, rand() * 1.6 - 0.8)
      }
      if (start >= 288) {
        for (let i = 0; i < 30; i++) {
          const s = start + i * 1.2
          const r = rand() * 1.42 + 0.81
          prop(4, 7.33 + rand(), s, -0.21, r, r * 1.23, r * 1.54, rand() * 5)
          prop(2, 7.87, s, -0.56, 2.73, 1.93, 1, -0.76)
        }
      }
    }
    assets.forEach(([geometry, material], id) => {
      const matrices = batches[id]
      const instances = new T.InstancedMesh(geometry, material, matrices.length)
      if (geometry === gravel) pebblesOnRoad.push(instances)
      matrices.forEach((matrix, i) => {
        instances.setMatrixAt(i, matrix)
        const shade = 0.57 + rand() * 0.6
        instances.setColorAt(i, new T.Color(shade, shade, shade * 0.95))
      })
      instances.castShadow = id === 0 || id === 4 || (!low && (id === 1 || id === 2))
      instances.receiveShadow = id >= 4
      group.add(instances)
    })
    const fit = fitSurface(road.geometry)
    let previous: Terrain = 'ridge'
    refit.push(profile => {
      if (start < 108 || start > 288 || profile === previous) return
      previous = profile
      fit(profile)
      road.geometry.computeVertexNormals()
      batches.forEach((matrices, id) => {
        const mesh = group.children[id + 1] as T.InstancedMesh
        matrices.forEach(({ elements }, i) => {
          const s = -elements[14]
          mesh.instanceMatrix.array[i * 16 + 13] = elements[13] + relief(s, elements[12] - bend(s), profile)
        })
        mesh.instanceMatrix.needsUpdate = true
        mesh.computeBoundingSphere()
      })
    })
    sections.push(group)
  }
  function move(run: Run, falling = false) {
    const at = run.at
    const chase = run.nearWell && (!run.finished || falling)
    const w = run.kuan?.well
    if (w) mouth.value.set(bend(w.s) + w.x, -w.s, w.radius)
    else mouth.value.set(0, 0, 0)
    kuan.value = w ? 1 : 0
    collapse.value = !falling && run.kuan?.fate === 'khai' ? run.kuan.well.s - run.kuan.well.radius - .65
      : ((!run.finished && run.chasing) || chase) ? at - run.trailLead : -100
    pressure.value.set(at, chase || run.nearCollapse ? Math.max(0, 1 - run.trailLead / approachLead) : 0,
      run.inDanger || (chase && run.trailLead < 2) ? 1 : 0,
      run.lead === 0 ? 1 - 0.5 * run.recoveryLeft / recoveryTime : 0)
    crossing.value = run.fork ? 1 : 0
    stream.value = run.terrain === 'steps' ? run.time : -1
    groundMat.roughness = 0.83 - Math.max(wet(at) * .53, air.rain * .48)
    rockMat.roughness = .91 - air.rain * .46
    sections.forEach((group, i) => {
      const dz = i * 36 - at
      const shift = dz < -70 ? length : dz > length - 70 ? -length : 0
      group.position.z = -shift
      group.visible = dz + shift < (low ? 87 : 113) && dz + shift > -54
      if (group.visible) pebblesOnRoad[i].visible = dz + shift < 48 && (!w || Math.abs(i * 36 + 18 - w.s) > 40)
      if (group.visible) refit[i](run.terrain)
    })
  }
  return { sections, move, rockMat, stone, fronds, fern, warnOnTrail }
}
