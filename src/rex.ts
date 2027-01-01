import * as T from 'three'
import { beats } from './fight'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { clamp, type Run } from './run'
import { hides } from './trials'

const tau = 2 * Math.PI
const bodyLength = 4.85

function sunCrown() {
  const crown = new T.Group()
  const gold = [new T.CylinderGeometry(0.047, 0.044, 0.012, 36, 1, true).scale(1, 1, 0.92)]
  const trim: T.BufferGeometry[] = [], stones: T.BufferGeometry[] = []
  for (const h of [-0.006, 0.006]) {
    trim.push(new T.TorusGeometry(h > 0 ? 0.047 : 0.044, 0.002, 6, 48)
      .rotateX(-Math.PI / 2).scale(1, 1, 0.92).translate(0, h, 0))
  }
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12, x = Math.cos(a), z = Math.sin(a)
    const short = i % 2, h = short ? 0.022 : 0.036
    const ray = new T.ConeGeometry(0.01, h, 6).rotateZ(-x * 0.21).rotateX(z * 0.21)
      .translate(0.048 * x, h / 2 + 0.005, 0.044 * z)
    const bead = new T.IcosahedronGeometry(short ? 0.0028 : 0.005, 1).translate(0.046 * x, 0, 0.042 * z)
    const points = short ? gold : trim
    const jewels = short ? trim : stones
    points.push(ray)
    jewels.push(bead)
  }
  crown.add(
    new T.Mesh(mergeGeometries(gold), new T.MeshStandardMaterial({
      color: 0xffb82c, metalness: 0.32, roughness: 0.3, emissive: 0x683000,
    })),
    new T.Mesh(mergeGeometries(trim.map(g => g.index ? g.toNonIndexed() : g)), new T.MeshStandardMaterial({
      color: 0xffdf73, metalness: 0.26, roughness: 0.27, emissive: 0x7b4400,
    })),
    new T.Mesh(mergeGeometries(stones), new T.MeshStandardMaterial({
      color: 0x28cbc3, metalness: 0.2, emissive: 0x005d55,
    })),
  )
  // Both mesh tiers have the same off-axis brow in skull-local coordinates.
  crown.position.set(0.041, 0.064, 0.021)
  crown.rotation.y = -0.18
  crown.scale.set(1, 0.98, 0.932)
  return crown
}

export function createRex(root: T.Group, color: T.Texture, normal: T.Texture, roughness: T.Texture, markings: T.Texture) {
  const material = new T.MeshStandardMaterial({
    map: color, normalMap: normal, roughnessMap: roughness, roughness: 0.9,
    normalScale: new T.Vector2(0.72, 0.72),
  })
  const soak = { value: 0 }, dust = { value: 0 }
  const pattern = { value: 0 }, base = new T.Color(), accent = new T.Color()
  // Three side profiles, painted in bind space so they follow the same muscles on both LODs.
  markings.flipY = false
  material.onBeforeCompile = shader => {
    shader.uniforms.hideKind = pattern
    shader.uniforms.soak = soak
    shader.uniforms.dust = dust
    shader.uniforms.hideBase = { value: base }
    shader.uniforms.hideAccent = { value: accent }
    shader.uniforms.markings = { value: markings }
    shader.vertexShader = 'varying vec3 hidePosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nhidePosition = position;')
    shader.fragmentShader = `varying vec3 hidePosition;
      uniform float hideKind, soak, dust;
      uniform sampler2D markings;
      uniform vec3 hideBase, hideAccent;
    ` + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      if (hideKind > .5) {
        vec3 p = hidePosition;
        float grain = dot(diffuseColor.rgb,vec3(.42,.48,.10));
        if (hideKind < 1.5) {
          float mark = cos(p.x*58.+p.y*13.)*.45+sin(abs(p.z)*139.)*.55;
          float stripe = smoothstep(.48,.96,mark) * smoothstep(.08,.24,p.y);
          diffuseColor.rgb = mix(hideBase,hideAccent,stripe) * (.16 + 2.55*grain);
          totalEmissiveRadiance += hideAccent * stripe * .12;
        } else if (hideKind > 6.5) {
          vec2 uv = vec2(p.x+.5,clamp(2.*p.y-.24*abs(p.z),.01,.99));
          float band = texture2D(markings,vec2(uv.x,uv.y/3.)).r;
          float wave = p.x*44.+sin(p.y*36.)*1.35+abs(p.z)*15.;
          float stripe = smoothstep(.15,.92,cos(wave));
          float mark;
          vec3 edge;
          if (hideKind < 7.5) {
            // Palash: ember-coloured, overlapping petals on the shoulders.
            mark = smoothstep(.34,.86,band+.31*stripe);
            edge = vec3(1.,.065,.009)*stripe;
          } else if (hideKind < 8.5) {
            // Neel: pairs of turquoise ripples breaking across navy scales.
            float ripple = abs(sin(p.y*73.+.64*sin(wave)+p.z*16.));
            mark = smoothstep(.75,.99,ripple)*(.18+.82*band);
            edge = vec3(.0,.19,.75)*band;
          } else {
            // Surya: fanned gold rays and an ivory dorsal ridge.
            mark = smoothstep(.3,.8,texture2D(markings,vec2(uv.x,(uv.y+1.)/3.)).r+stripe*.32);
            edge = vec3(1.,.64,.28)*smoothstep(.47,.74,p.y+grain*.32);
          }
          diffuseColor.rgb = mix(hideBase,hideAccent,mark)*(.27+3.4*grain)+edge*.36;
          totalEmissiveRadiance += hideAccent*mark*.21+edge*.12;
        } else if (hideKind > 4.5) {
          vec2 sky = vec2(p.x + .38 * p.z, p.y + .23 * abs(p.z));
          vec2 cell = floor(sky * 94.);
          float star = fract(sin(dot(cell, vec2(12.9898,78.233))) * 43758.5453);
          float twinkle = step(.87,star) * (1.-smoothstep(.01,.25,length(fract(sky*94.)-.5)));
          float veil = pow(.5+.5*sin(p.y*44.+sin(p.x*16.)*2.+p.z*18.),3.);
          vec2 uv = vec2(p.x+.5,clamp(2.*p.y-.24*abs(p.z),.01,.99)/3.);
          float pearls = smoothstep(.46,.86,texture2D(markings,uv).r);
          vec3 nebula = mix(hideBase,vec3(.39,.08,.81),veil);
          nebula = mix(nebula,hideAccent,pearls*.72);
          vec3 enamel = diffuseColor.rgb * vec3(.85,1.3,1.65);
          diffuseColor.rgb = mix(nebula*(.34+grain*4.6),enamel,smoothstep(.31,.415,p.x)*.75);
          totalEmissiveRadiance += nebula*.19 + hideAccent*pearls*.18 + vec3(1.,.9,.62)*twinkle*2.4;
        } else {
          float side = abs(p.z - .02*smoothstep(.26,.36,p.x));
          vec2 uv = vec2(p.x+.5, (hideKind-2.+clamp(2.*p.y-.24*side,.01,.99))/3.);
          float pigment = texture2D(markings,uv).r;
          vec3 shade;
          if (hideKind < 2.5) {
            shade = mix(hideBase,vec3(.009,.19,.23),smoothstep(.14,.56,pigment));
            shade = mix(shade,hideAccent,smoothstep(.46,.87,pigment));
          } else if (hideKind < 3.5) {
            shade = mix(hideBase,hideAccent,smoothstep(.24,.82,pigment));
          } else {
            shade = mix(hideBase,vec3(.48,.024,.003),smoothstep(.19,.56,pigment));
            shade = mix(shade,hideAccent,smoothstep(.44,.78,pigment));
            totalEmissiveRadiance += vec3(1.,.15,.012)*smoothstep(.48,.92,pigment);
          }
          float enamel = smoothstep(.36,.62,grain)*smoothstep(.34,.39,p.x);
          diffuseColor.rgb = mix(shade*(.24+3.05*grain),diffuseColor.rgb,enamel);
        }
      }
      // Rain darkens and polishes the hide; dry roads leave dust that thickens towards the feet.
      diffuseColor.rgb *= 1.-.3*soak;
      float settled = dust*(.25+.75*(1.-smoothstep(.03,.26,hidePosition.y)))*smoothstep(.2,.75,.5+.5*sin(hidePosition.x*61.+sin(hidePosition.y*47.+hidePosition.z*33.)*2.));
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.4,.27,.14),settled*.62);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor,.27,soak*.85);`)
  }
  function equip(i: number) {
    pattern.value = i
    base.setHex(hides[i].base)
    accent.setHex(hides[i].accent)
    material.metalness = i === 3 || i === 9 ? 0.32 : i === 1 ? 0.24 : 0
    material.roughness = i === 2 || i === 5 || i === 8 ? 0.45 : i === 3 || i === 1 || i === 9 ? 0.56 : 0.9
  }
  for (const map of [color, normal, roughness]) map.flipY = false
  root.traverse(obj => {
    if (obj instanceof T.SkinnedMesh) {
      obj.name = 'Rex'
      obj.material = material
      obj.castShadow = obj.receiveShadow = true
      obj.frustumCulled = false
    }
  })
  // Echoes: the same skeleton drawn again a moment out of place, for when time is stretched thin.
  const echoes = [0x19e3ff, 0xff3fae].map((color, i) => {
    const offset = { value: new T.Vector3() }
    const ghost = new T.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false })
    ghost.onBeforeCompile = shader => {
      shader.uniforms.offset = offset
      shader.vertexShader = 'uniform vec3 offset;\nvarying float rim;\n' + shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        mvPosition.xyz += (viewMatrix*vec4(offset,0.)).xyz;
        gl_Position = projectionMatrix*mvPosition;
        vec3 facing = objectNormal;
        rim = 1.-abs(dot(normalize(normalMatrix*facing),normalize(mvPosition.xyz)));`)
        .replace('#include <beginnormal_vertex>', '').replace('#include <skinnormal_vertex>', '')
        .replace('#include <skinbase_vertex>', '#include <skinbase_vertex>\n#include <beginnormal_vertex>\n#include <skinnormal_vertex>')
      shader.fragmentShader = 'varying float rim;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= .25+1.5*rim*rim;\n#include <opaque_fragment>')
    }
    const meshes: T.SkinnedMesh[] = []
    root.traverse(obj => {
      if (!(obj instanceof T.SkinnedMesh)) return
      const mesh = new T.SkinnedMesh(obj.geometry, ghost)
      mesh.name = 'Echo'
      mesh.bind(obj.skeleton, obj.bindMatrix)
      mesh.frustumCulled = false
      mesh.visible = false
      mesh.renderOrder = 3 + i
      meshes.push(mesh)
    })
    return { ghost, offset, meshes }
  })
  const solid = root.getObjectByName('Rex')!
  for (const { meshes } of echoes) for (const mesh of meshes) solid.parent!.add(mesh)
  function echo(strength: number, clock: number, yaw: number) {
    echoes.forEach(({ ghost, offset, meshes }, i) => {
      const side = i ? 1 : -1, lag = (.75 + .35 * i) * strength * bodyLength * .32
      ghost.opacity = strength * .42
      offset.value.set(Math.sin(yaw) * lag + side * strength * (.24 + .1 * Math.sin(clock * 21 + i)), .05 * Math.sin(clock * 27 + i * 2) * strength, Math.cos(yaw) * lag)
      for (const mesh of meshes) mesh.visible = strength > .03
    })
  }
  function reshape(geometry: T.BufferGeometry) {
    for (const { meshes } of echoes) for (const mesh of meshes) mesh.geometry = geometry
  }
  const bone = (name: string) => root.getObjectByName(name) as T.Bone
  const hips = bone('hips'), chest = bone('chest'), neck = bone('neck'), skull = bone('skull')
  const tail = ['tailA', 'tailB', 'tailC'].map(bone)
  const jaw = bone('jaw')
  const crown = sunCrown()
  skull.add(crown)
  const legs = ['right', 'left'].map((side, i) => {
    const [thigh, shin, hock, toes] = ['Thigh', 'Shin', 'Hock', 'Toes'].map(part => bone(side + part))
    // Each leg starts at a different point in the sculpt's stride.
    const angle = (b: T.Bone) => Math.atan2(b.position.x, -b.position.y)
    const upper = shin.position.length(), lower = hock.position.length(), ankle = toes.position.length()
    const bind = [angle(shin), angle(hock), angle(toes), i ? -2.06 : 0]
    return { thigh, shin, hock, toes, upper, lower, ankle, bind }
  })

  const limbs = {}
  // What the last blow is doing to his body, eased in and out of the run.
  function swing(run: Run, idle: boolean, reduced: boolean) {
    const out = Object.assign(limbs, { bite: 0, gape: 0, whip: 0, up: 0, coil: 0, slam: 0, ram: 0, side: 1, turn: 0 })
    const act = !idle && !run.hit ? run.fight?.act : undefined
    if (!act) return out
    const k = (run.time - act.at) / beats[act.move ?? act.blow], much = (reduced ? .3 : 1) * (act.move ? 1.2 : 1)
    if (k < 0 || k >= 1) return out
    out.side = act.side
    const arch = (from: number, to: number) => Math.sin(Math.PI * clamp((k - from) / (to - from), 0, 1))
    if (act.blow === 'bite') {
      out.bite = much * arch(0, 1)
      out.gape = much * arch(0, .5)
    } else if (act.blow === 'left' || act.blow === 'right') {
      // A little the other way first, then all of it at once.
      out.whip = act.side * much * (k < .16 ? -.3 * Math.sin(Math.PI * k / .16) : arch(.16, 1) ** .7)
      out.gape = .4 * much * arch(.1, .6)
      // To hit anything in front of him with his tail, he has to turn with it.
      const ease = k * k * (3 - 2 * k)
      out.turn = act.move === 'Chakri' && !reduced ? act.side * 2 * Math.PI * ease : .95 * out.whip
    } else if (act.blow === 'up') {
      out.coil = much * arch(0, .34)
      out.up = much * (k < .16 ? 0 : arch(.1, 1) ** .8)
      out.gape = much * arch(.1, .7)
    } else if (act.blow === 'down') out.slam = much * (1 - k) ** 1.4
    else out.ram = Math.min(1, k * 8, (1 - k) * 5) * (reduced ? .4 : 1)
    return out
  }

  function pose(run: Run, clock: number, idle: boolean, bite: number, landing: number, crash: number, growth: number, bow = 0, reduced = false) {
    const stride = idle ? 0.14 : run.stride
    const phase = stride * tau
    const jump = clamp(run.y * 1.1, 0, 1)
    const slam = run.diving ? jump : 0
    const roar = Math.sin(Math.PI * clamp(run.roarAge / 0.85, 0, 1))
    const lean = run.vx / 9.7
    const line = !idle && !run.hit && !run.diving && !run.swing ? run.lines : undefined
    const move = line?.move
    const age = line ? run.time - line.started : 0
    const coil = move === 'whip' || move === 'chakri'
    const t = clamp(age / (move === 'chakri' ? .57 : .48), 0, 1)
    const arc = coil ? Math.sin(t * Math.PI) * jump * (reduced ? .32 : 1) : 0
    const sweep = line && run.cargo ? clamp((run.time - run.cargo.swung) / .32, 0, 1) : 1
    const f = swing(run, idle, reduced)
    const lash = f.whip * 1.35 + (run.cargo?.side ?? 0) * Math.sin(sweep * Math.PI) * (reduced ? .22 : 1) * (1 - jump)
    const twist = line && coil ? line.side * arc * (move === 'chakri' ? 1.35 : 1) : lash * .48
    const drag = (move === 'drag' ? clamp(age * 8, 0, 1) : line?.live ? 1 - jump : 0) * (reduced ? .65 : 1)
    // A blow at the landmark: head down and through, then straight back up.
    const since = !idle && run.finale && run.finale.struck >= 0 ? (run.time - run.finale.struck) / .24 : 1
    const punch = since < 1 ? (since < .32 ? since / .32 : 1 - (since - .32) / .68) * (reduced ? .4 : 1) : 0
    crown.visible = run.crowned
    material.emissive.setHex(run.guarded ? run.growth ? 0xff3a22 : 0x65ffab : run.monsoon ? 0x167d98 : 0xb13c06)
    material.emissiveIntensity = run.guarded ? run.growth ? .75 * Math.max(0, Math.sin(run.guarded * 26)) : 0.8 : run.sprinting ? 0.24 : 0
    const crouch = run.crouch
    const breath = idle ? Math.sin(clock * 2.4) : 0
    const bounce = idle ? breath * 0.003 : -Math.cos(phase * 2 - 1.6) * 0.012 * (1 - jump)
    const spring = !idle && run.udaan?.charged ? 1 - jump : 0
    const flying = !idle && run.udaan?.soaring ? jump : 0
    const height = 0.239 + bounce - .062 * f.slam - .05 * f.coil - .022 * f.ram - 0.072 * crouch - 0.031 * landing - 0.078 * crash - .024 * drag * (1 - crouch) - .021 * spring
    root.scale.setScalar(bodyLength * run.size)
    // A growth spurt overshoots, tall first and then wide.
    const spurt = run.growth && !reduced ? run.time - run.growth.grewAt : 9
    if (spurt < .9) {
      const wobble = .2 * Math.exp(-4.5 * spurt) * Math.sin(17 * spurt)
      root.scale.y *= 1 + 1.35 * wobble
      root.scale.x *= 1 + .55 * wobble
      root.scale.z *= 1 - .4 * wobble
    }
    hips.position.y = height
    hips.rotation.x = lean * 0.14 + twist * .48
    hips.rotation.y = Math.sin(phase) * 0.048 + twist * .79 + punch * .2 * (run.finale?.side ?? 0)
    chest.rotation.y = -.41 * twist
    chest.rotation.z = 0.026 * Math.sin(phase * 2) - crouch * 0.32 + jump * 0.08 - 0.2 * slam - crash * 0.26 -
      (run.sprinting ? 0.088 : 0) - drag * .12 - spring * .085 - (run.udaan?.streak ?? 0) * .078 + flying * .09 - punch * .34
      - .3 * f.bite + .62 * f.up - .34 * f.slam - .3 * f.coil - .46 * f.ram
    neck.rotation.z = 0.06 + breath * 0.042 - bite * 0.152 + growth * 0.23 - crouch * 0.19 + roar * 0.37 - bow * 0.35 - punch * .3
      - .34 * f.bite + .5 * f.up - .3 * f.slam - .4 * f.ram
    skull.rotation.z = -0.045 - chest.rotation.z * 0.27 + 0.05 * bite + .3 * f.up - .1 * f.bite
    skull.rotation.y = idle ? 0.08 * breath - 0.24 : lean * -0.19 - .38 * twist - .42 * f.bite * f.side
    jaw.rotation.z = -0.19 * bite - growth * 0.22 - slam * 0.21 - roar * 0.54 - punch * .3 - .58 * f.gape + 0.019 * Math.sin(clock * 4)
    tail.forEach((b, i) => {
      const flick = Math.sin(t * 2 * Math.PI - i * .54) * twist + lash * (1.25 - .27 * i)
      b.rotation.y = Math.sin((idle ? clock * 1.6 : phase) - i * .92) * .179 + lean * .21 + flick * .62
      b.rotation.z = Math.cos(phase * 2 - i * .75) * .042 + jump * .067 - crouch * .045 +
        drag * (i === 0 ? .32 : .2) - (.09 + .2 * f.ram) * Math.abs(lash) - .19 * arc + .22 * f.up - .2 * f.slam
    })

    legs.forEach(({ thigh, shin, hock, toes, upper, lower, ankle, bind }, i) => {
      const p = (stride + i * 0.5) % 1
      const swing = clamp((p - 0.255) / 0.745, 0, 1)
      const lift = idle ? 0 : Math.sin(swing * Math.PI)
      const advance = swing * swing * (3 - 2 * swing)
      const planted = idle ? (i ? -0.082 : 0.069) : (0.136 - p + advance) * 5.46 / bodyLength
      const target = T.MathUtils.lerp(planted, run.diving ? 0.042 : i ? -0.095 : 0.057, jump)
      const rise = 0.018 + lift * (0.094 - crouch * 0.043) * (1 - jump) + (jump - slam) * (i ? 0.12 : 0.09) +
        arc * (i ? .062 : -.031) + flying * (i ? .044 : .073)
      const heel = 0.36 + lift * 0.11 + crouch * 0.42 + jump * 0.28
      const dx = target - Math.sin(heel) * ankle
      const dy = height - rise - Math.cos(heel) * ankle
      const d = clamp(Math.hypot(dx, dy), Math.abs(upper - lower) + 0.002, upper + lower - 0.001)
      const a = Math.atan2(dx, dy) + Math.acos((upper ** 2 + d ** 2 - lower ** 2) / (2 * upper * d))
      const b = a - Math.acos((d ** 2 - upper ** 2 - lower ** 2) / (2 * upper * lower))
      thigh.rotation.z = a - bind[0]
      shin.rotation.z = b - bind[1] - thigh.rotation.z
      hock.rotation.z = heel - bind[2] - (b - bind[1])
      toes.rotation.z = -bind[3] - (heel - bind[2]) - 0.52 * lift - 0.37 * jump
    })
  }
  function weather(rain: number, dirt: number) {
    soak.value = rain
    dust.value = dirt
  }
  function tailTip(out: T.Vector3) {
    return tail[2].localToWorld(out.set(-.15, 0, 0))
  }
  function snout(out: T.Vector3) { return skull.localToWorld(out.set(.12, .02, 0)) }
  return { root, pose, swing, snout, equip, weather, echo, reshape, crown, tailTip }
}
