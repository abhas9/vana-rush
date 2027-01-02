import * as T from 'three'
import { skyKey, starter } from './assets'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { createRex } from './rex'
import { buildTrail, openSpan, poolHeight } from './ground'
import { createEncounters, halo } from './encounters'
import { createEffects } from './impact'
import { axle, bend, ford, ground, heading, lampX, lip, powers, riverLamps, straighten, surface, wet, type Event, Run } from './run'
import { createForest } from './forest'
import { horizon, prepareKit } from './materials'
import { landmarkAt } from './finale'
import { createLandmark } from './landmark'
import { createMaidan } from './maidanArt'
import { createMurge } from './murgeArt'
import { createPast } from './prologueArt'
import { createWells } from './wells'
import { Atmosphere, valleyShader } from './atmosphere'
import { scenery } from './scenery'
import { createStreet } from './street'
import { createPortal } from './portal'
import { createBloom } from './bloom'
import { createRifts } from './rift'
import { looks } from './biome'
import { chapters, levelsPerChapter } from './safar'

const { lerp, damp, smoothstep, clamp } = T.MathUtils
// Where the sky is painted to meet the ground.
const skylineAt = .58

function mountain(air: Atmosphere, low: boolean) {
  const sky = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { ...air.uniforms, view: { value: new T.Vector3() }, moon: { value: 0 }, dusk: { value: 0 } },
    depthWrite: false,
    defines: low ? { LITE: '' } : {},
    vertexShader: `varying vec2 coord;
      void main() { coord = uv; gl_Position = vec4(position.xy, 1., 1.); }`,
    fragmentShader: `${valleyShader}
      uniform vec3 view;
      uniform float moon, dusk;
      varying vec2 coord;
      vec3 valleyWindow = vec3(0.);
      void main() {
        vec2 uv=vec2(.5+view.x,.53+view.y)+(coord-.5)*vec2(view.z,.91);
        vec3 light = vec3(0.);
        if (rift > 0.) {
          // The sky is cracked glass. Each pane sits slightly out of true, and a few look onto another age.
          float height = smoothstep(.63,.93,uv.y+.035*sin(uv.x*11.+time*.23));
          vec2 q = vec2((uv.x-.5)*2.33,uv.y)*4.6;
          vec2 cell = floor(q), part = fract(q), pane = vec2(0.), found = vec2(0.);
          float near = 9., second = 9., edge = 9.;
          for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++) {
            vec2 o = vec2(float(i),float(j)), h = fract(sin(vec2(dot(cell+o,vec2(127.1,311.7)),dot(cell+o,vec2(269.5,183.3))))*43758.5);
            vec2 d = o+h-part; float l = dot(d,d);
            #ifdef LITE
              if (l < near) { second = near; near = l; found = cell+o; } else second = min(second,l);
            #else
              if (l < near) { near = l; pane = d; found = cell+o; }
            #endif
          }
          #ifdef LITE
            // Phones take the cheaper of the two ways to find a crack.
            edge = (sqrt(second)-sqrt(near))*.6;
          #else
          for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++) {
            vec2 o = vec2(float(i),float(j)), h = fract(sin(vec2(dot(cell+o,vec2(127.1,311.7)),dot(cell+o,vec2(269.5,183.3))))*43758.5);
            vec2 d = o+h-part;
            if (dot(pane-d,pane-d) > .0001) edge = min(edge,dot(.5*(pane+d),normalize(d-pane)));
          }
          #endif
          float id = fract(sin(dot(found,vec2(41.3,89.1)))*9731.);
          float amount = rift*height;
          uv += (vec2(id,fract(id*7.3))-.5)*.05*amount;
          float window = step(.8-.16*rift,id)*smoothstep(.25,.6,amount);
          float pulse = .65+.35*sin(time*1.7+id*19.);
          vec3 tint = prism(id+time*.045+edge*.6);
          light = amount*(vec3(.92,1.,1.)*exp(-edge*62.)*pulse+tint*exp(-edge*9.)*.42*pulse);
          // Curtains of light hang below the cracks.
          float hang = sin(uv.x*17.+sin(uv.x*6.-time*.4)*2.4+time*.5);
          float curtain = pow(max(0.,hang),3.)*smoothstep(.5,.66,uv.y)*(1.-smoothstep(.7,.97,uv.y));
          light += rift*curtain*prism(uv.x*1.6-time*.06+.45)*.34;
          valleyWindow = vec3(window,uv);
        }
        vec3 valley = panorama(uv);
        if (valleyWindow.x > 0.) valley = mix(valley,texture2D(bygone,fract(valleyWindow.yz*vec2(1.9,1.3))).rgb*1.2,.86);
        valley += light;
        valley = mix(valley,vec3(.15,.38,.67),smoothstep(.92,1.15,uv.y)*(1.-painted));
        valley = paintValley(valley,uv,coord);
        valley *= mix(vec3(1.), vec3(.77,1.03,1.17), moon);
        valley *= mix(vec3(1.),vec3(.18,.2,.55),dusk);
        if (dusk > 0.) {
          vec2 tile = uv * 230.;
          float seed = fract(sin(dot(floor(tile),vec2(52.1,70.7)))*8591.);
          valley += dusk * smoothstep(.54,.72,uv.y) * step(.975,seed) *
            (1.-smoothstep(.0,.23,length(fract(tile)-.5))) * vec3(.95,.8,.58);
        }
        gl_FragColor=vec4(valley,1.);
        #include <colorspace_fragment>
      }`,
  }))
  sky.frustumCulled = false
  // Shade only uncovered pixels after the opaque forest has filled the depth buffer.
  sky.renderOrder = 500
  return sky
}

function stream(detail: T.Texture, reflect: boolean, air: Atmosphere) {
  const geometry = new T.PlaneGeometry(24, 22, reflect ? 128 : 88, reflect ? 80 : 54)
  const shader = {
    uniforms: {
      clock: { value: 0 }, moon: { value: 0 }, tDiffuse: { value: null },
      runner: { value: new T.Vector2() }, surge: { value: new T.Vector3() },
      textureMatrix: { value: new T.Matrix4() }, color: { value: new T.Color() },
      detail: { value: null },
      rings: { value: Array.from({ length: 6 }, () => new T.Vector4(0, 0, 2, 0)) },
    },
    vertexShader: `uniform mat4 textureMatrix;
      uniform float clock;
      uniform vec2 runner;
      uniform vec3 surge;
      varying vec4 mirrored;
      varying vec3 world;
      varying vec3 wake;
      void main(){
        vec3 p=position;
        p.z+=.013*sin(p.x*4.-clock*3.+p.y)+.009*sin(p.y*6.+clock*3.6-p.x);
        float s=${ford}.0+p.y;
        float bend=8.6*sin(s*.0349066)-2.2*sin(s*.0698132);
        float lateral=p.x+${bend(ford).toFixed(5)}-bend-surge.y;
        float open=smoothstep(0.,9.,surge.x-s)*(1.-smoothstep(2.,10.,runner.x-s));
        float edge=abs(lateral)-mix(1.35,3.85,open)+.26*sin(s*.98+clock*4.+lateral*.17);
        float wall=exp(-edge*edge*1.16)*open*smoothstep(0.,3.8,11.-abs(p.y));
        float chop=.32*sin(s*1.36-clock*5.+lateral*.4)+.12*cos(s*2.7+clock*4.);
        p.z+=wall*(surge.z+chop);
        p.x-=sign(lateral)*wall*wall*(.59+.13*sin(s*1.5+clock*6.));
        wake=vec3(wall,open,edge);
        mirrored=textureMatrix*vec4(p,1.);
        world=(modelMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `${valleyShader}
      uniform sampler2D detail, tDiffuse;
      uniform float clock, moon;
      uniform vec2 runner;
      uniform vec4 rings[6];
      varying vec4 mirrored;
      varying vec3 world;
      varying vec3 wake;
      void main() {
        vec2 p=world.xz;
        vec2 a=texture2D(detail,p*vec2(.052,.12)-vec2(clock*.089,.0)).rg-.5;
        vec2 b=texture2D(detail,p.yx*vec2(.071,.045)+vec2(.013,-.049)*clock).rg-.5;
        vec2 n=a*.27+b.yx*.18;
        n+=.062*sin(p.yx*4.+n*8.-clock*2.);
        float crest=0.;
        for(int i=0;i<6;i++){
          vec2 delta=p-rings[i].xy;
          float age=rings[i].z;
          float strength=rings[i].w*(1.-smoothstep(.05,1.,age));
          if (strength <= 0.) continue;
          float d=length(delta)-age*3.4;
          float wave=exp(-abs(d)*5.)*strength;
          n+=delta/(length(delta)+.01)*sin(14.*d)*wave*.24;
          crest+=wave*.6;
        }
        vec3 normal=normalize(vec3(n.x,1.,n.y));
        vec3 face=normalize(cross(dFdx(world),dFdy(world)));
        normal=normalize(mix(normal,face+n.xyy,min(1.,wake.x*2.)));
        vec3 eye=normalize(cameraPosition-world);
        float fresnel=pow(1.-max(0.,dot(eye,normal)),3.);
        vec2 skyUV=vec2(.5,.61)+reflect(-eye,normal).xy*.32+n*.12;
        vec3 reflected=${reflect ? 'texture2D(tDiffuse,clamp(mirrored.xy/mirrored.w+n*.18,.002,.998)).rgb'
          : 'paintValley(panorama(skyUV),skyUV,skyUV)'};
        float highlight=pow(max(0.,dot(reflect(-eye,normal),normalize(vec3(.41,.68,-.61)))),95.);
        float shore=abs(p.y+108.)+.7*sin(p.x*1.27+n.y*4.)+n.x*3.;
        float foam=smoothstep(7.2,9.8,shore)*smoothstep(.09,.18,length(n));
        vec3 deep=mix(vec3(.012,.16,.16),vec3(.055,.31,.29),.45+n.x);
        vec3 color=mix(deep,reflected,.28+.62*fresnel);
        vec2 swirl=texture2D(detail,vec2(p.y*.18,world.y*.19-clock*.35)+a*.26).rg-.5;
        float froth=clamp((swirl.x+swirl.y)*2.5+.46,0.,1.);
        vec3 curl=mix(vec3(.008,.135,.176),vec3(.08,.53,.58),wake.x*.73+froth*.31);
        color=mix(color,curl+reflected*(.11+froth*.19),min(1.,wake.x*2.8));
        foam+=smoothstep(.76,1.07,wake.x+froth*.18)*(.28+.67*froth);
        color+=vec3(1.,.94,.65)*highlight*2.7;
        // The nearest pair of lamps glints in the current, including on phones without a reflection pass.
        const float spacing = ${(riverLamps[1] - riverLamps[0]).toFixed(1)};
        const float first = ${riverLamps[0].toFixed(1)};
        float lampS = first + round((-p.y - first)/spacing)*spacing;
        float bankX = 8.6*sin(lampS*.0349066)-2.2*sin(lampS*.0698132);
        vec2 streak=vec2((abs(p.x-bankX)-${(lampX - 0.25).toFixed(2)}+n.x*2.)*4.8,(p.y+lampS+n.y*2.)*1.58);
        float glow=exp(-dot(streak,streak))*(.72+runner.y*exp(-.047*pow(abs(lampS-runner.x-6.),2.)));
        glow*=1.-smoothstep(.04,.33,wake.x);
        color+=vec3(1.8,.69,.13)*glow;
        float petal=length(p-vec2(-10.87,-108.));
        color+=vec3(.025,.37,.59)*exp(-petal*1.6)*(.7+sin(petal*17.-clock*3.)*.26);
        color=mix(color,vec3(.85,1.,1.),clamp(foam+crest,0.,1.));
        color+=moon*vec3(.045,.32,.44)*(.48+crest+.32*sin(p.y*3.+clock*2.+a.y*6.));
        color *= mix(vec3(1.),vec3(.44,.59,.86),weather.z);
        color += scenery.z*vec3(.016,.55,.72)*(.22+crest+wake.x*froth);
        color += weather.y*vec3(.56,.12,.035)*(.18+fresnel) + weather.w*vec3(.42,.19,.1)*(.25+crest);
        color += scenery.y*glow*vec3(1.,.34,.045);
        float bank = 1.-smoothstep(5.55,7.15,abs(p.x-bankX)+n.x*.32);
        float dry=wake.y*(1.-smoothstep(-1.4,-.43,wake.z));
        float alpha=clamp(.44+.49*fresnel+crest*.5+glow+wake.x,.0,.98);
        gl_FragColor=vec4(color,bank*(1.-dry)*mix(alpha,.68+.27*froth,wake.x)*(1.-smoothstep(8.7,10.9,shore)));
        #include <colorspace_fragment>
      }`,
  }
  const water = reflect ? new Reflector(geometry, { shader, textureWidth: 512, textureHeight: 288, multisample: 0 })
    : new T.Mesh(geometry, new T.ShaderMaterial(shader))
  const mat = water.material as T.ShaderMaterial
  Object.assign(mat.uniforms, air.uniforms)
  mat.transparent = true
  mat.depthWrite = false
  mat.uniforms.detail.value = detail
  water.rotation.x = -Math.PI / 2
  water.position.set(bend(ford), surface, -ford)
  const rings: T.Vector4[] = mat.uniforms.rings.value
  let next = 0
  function splash(run: Run, land: boolean) {
    if (wet(run.at) < 0.18) {
      const ahead = ford - run.at
      if (run.smash && air.motion && ahead > 10 && ahead < 26) {
        const s = ford - 7 + (ahead - 10) * .32
        rings[next++ % rings.length].set(bend(s) + run.x * .61, -s, 0, .58 * run.size)
      }
      return
    }
    const offset = land ? 0 : Math.floor(run.stride * 2) % 2 ? -0.34 : 0.34
    rings[next++ % rings.length].set(bend(run.at) + run.x + offset, -run.at, 0, land ? 2 : 1)
  }
  function update(run: Run, clock: number, dt: number, moon: number, reduced: boolean) {
    water.visible = run.flooded && run.at > ford - 63 && run.at < ford + 22
    mat.uniforms.clock.value = clock
    mat.uniforms.moon.value = moon
    mat.uniforms.runner.value.set(run.at, run.sprinting ? 1 : 0)
    const front = Math.max(run.at + 11, run.wheel?.onLine ? run.wheel.s + 5 : 0)
    // Keep the wheel and its far-bank target above the near wall of water.
    const crest = run.smash && run.reverseFalls ? 1.35 : run.reverseFalls ? 3.85 : 2.65
    mat.uniforms.surge.value.set(front, run.x * 0.25, reduced ? 1.15 : crest)
    for (const ring of rings) ring.z += dt
  }
  return { water, splash, update, reset() { for (const ring of rings) ring.z = 2 } }
}

function waterfall(stone: T.BufferGeometry, rock: T.MeshStandardMaterial, glow: T.Texture, creeper: T.Texture, air: Atmosphere) {
  const group = new T.Group()
  const face = new T.Mesh(new T.PlaneGeometry(9.5, 17), new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, reverse: { value: 0 }, noiseMap: { value: rock.map },
      weather: air.uniforms.weather, scenery: air.uniforms.scenery, rainbow: { value: 0 } },
    transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    vertexShader: `varying vec2 coord;
      void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D noiseMap;
      uniform float clock, reverse, rainbow;
      uniform vec4 weather, scenery;
      varying vec2 coord;
      void main(){
        float y=coord.y;
        vec2 p=vec2(coord.x*2.,y*.25+clock*.42);
        float ripple=texture2D(noiseMap,p*vec2(1.9,1.)).r;
        float spray=texture2D(noiseMap,p*vec2(6.,2.4)+vec2(y*y*.21,clock*.38)).g;
        float width=.33+.11*pow(1.-y,4.)+.09*ripple+.12*spray;
        float column=1.-smoothstep(width-.1,width,abs(coord.x-.5));
        vec3 base=mix(vec3(.23,.5,.59),vec3(.95,1.,1.),clamp(ripple+spray+.47*(1.-y),0.,1.));
        float flash=pow(max(0.,sin(y*24.+clock*5.+spray*10.+cos(coord.x*17.)*3.)),6.);
        base+=reverse*(vec3(.03,.28,.38)+flash*vec3(.51,.49,.32));
        base *= mix(vec3(1.),vec3(.06,.36,.76),weather.z);
        base += vec3(.018,.74,.53)*scenery.z*(.13+ripple+spray);
        float band = length(vec2(coord.x*.68-.07,y-.05))-.48;
        vec3 spectrum = .5+.5*cos(52.*band+vec3(0.,2.09,4.18));
        base = mix(base, mix(spectrum,vec3(.06,1.,1.5),weather.z),rainbow * exp(-band*band*345.));
        float gaps=smoothstep(.04,.42,texture2D(noiseMap,vec2(p.x*.78,y*.03)).g+.23*ripple+.08);
        gl_FragColor=vec4(base,column*(.63+.44*ripple+.47*spray)*smoothstep(0.,.15,y)*(.48+.52*gaps));
        #include <colorspace_fragment>
      }`,
  }))
  face.position.y = 7
  group.add(face)
  const wall = rock.clone()
  wall.map = rock.map!.clone()
  wall.map.repeat.set(2.3, 5.6)
  wall.map.needsUpdate = true
  wall.color.setHex(0x8a8989)
  const cliff = new T.InstancedMesh(stone, wall, 39)
  const block = new T.Object3D()
  for (let i = 0; i < 39; i++) {
    const high = i < 9
    const r = 0.39 + Math.sin(i * 2.85) ** 2 * 1.21
    block.position.set(high ? (i - 4) * 2.5 : Math.cos(i * 2.07) * 9.3,
      high ? -2 : -1.51 + Math.sin(i * 3.1) * 0.65, high ? -4.92 - Math.sin(i * 3.3) : Math.sin(i * 0.86) * 1.6)
    block.rotation.y = i * 0.69
    block.scale.set(high ? 4.2 : r, high ? 22 + Math.cos(i * 3.1) * 2.8 : r * 1.74, high ? 3.95 : r)
    block.updateMatrix()
    cliff.setMatrixAt(i, block.matrix)
  }
  group.add(cliff)
  const ivy = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({
    map: creeper, alphaTest: 0.47, side: T.DoubleSide,
  }), 12)
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1
    block.position.set(side * (5.35 + 1.09 * Math.cos(i * 2.6)), 2.29 + i * 0.9, 0.61 + 0.16 * Math.cos(i))
    block.rotation.set(0, side * 0.36, Math.sin(i * 1.6) * 0.39)
    block.scale.set(4.46 + Math.sin(i), 4.76 + Math.cos(i * 2.58), 1)
    block.updateMatrix()
    ivy.setMatrixAt(i, block.matrix)
  }
  group.add(ivy)
  const clouds = Array.from({ length: 9 }, () => {
    const sprite = new T.Sprite(new T.SpriteMaterial({
      map: glow, color: 0xe1faff, depthWrite: false, transparent: true, opacity: 0.34,
    }))
    sprite.scale.set(6.1, 6.5, 1)
    group.add(sprite)
    return sprite
  })
  group.position.set(bend(ford) - 9.3, ground(ford, -5), -ford)
  group.rotation.y = 1.17
  let flow = 0
  function update(t: number, run: Run, dt: number, reduced: boolean) {
    const s = run.at
    group.visible = s > 17 && s < 123
    const reverse = run.reverseFalls ? smoothstep(s, axle - 2, axle + 7) * (1 - smoothstep(s, ford + 4, ford + 15)) : 0
    flow += dt * (1 - (reduced ? 2 : 3.4) * reverse)
    face.material.uniforms.clock.value = flow
    face.material.uniforms.reverse.value = reverse
    face.material.uniforms.rainbow.value = air.active ? reverse * .82 : 0
    clouds.forEach((c, i) => c.position.set(Math.cos(i * 7) * 3, 0.9 + Math.sin(t * 2 + i) * 0.56, 0.84 + i * 0.41))
  }
  return { group, update }
}

export async function createWorld(canvas: HTMLCanvasElement, initial: Run, progress: (ratio: number) => void) {
  const touch = matchMedia('(pointer: coarse)')
  const low = touch.matches || innerWidth < 760
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const renderer = new T.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene()
  const fog = new T.FogExp2(0xb5aa92, 0.0084)
  scene.fog = fog
  const camera = new T.PerspectiveCamera(55, 1, 0.16, 145)
  // Measure the browser's own cadence during loading, without GPU work. A
  // power-saving 30 Hz cap isn't a reason to continually downscale the game.
  const yieldFrame = () => new Promise<number>(resolve => requestAnimationFrame(resolve))
  async function cappedClock() {
    let last = await yieldFrame()
    for (let i = 0; i < 3; i++) {
      const now = await yieldFrame()
      if (Math.abs(now - last - 1000 / 30) > 1) return false
      last = now
    }
    return true
  }
  const [{ model, carvings, street: streetModels, murge: murgaKit, maps, upgrade, want }, capped] = await Promise.all([starter(low, progress), cappedClock()])
  await yieldFrame()
  const buildStart = performance.now()
  const air = new Atmosphere()
  air.uniforms.bygone.value = maps.past
  air.sky = (place, level) => maps[skyKey(place, level)] ?? maps['sky-shivalik']
  const sky = mountain(air, low)
  const glow = halo()
  const ambient = new T.HemisphereLight(0xe6f7ff, 0xffd19a, 1.53)
  const sun = new T.DirectionalLight(0xffeed1, 3.55)
  const night = new T.Color(0xd8c3ff)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 24, bottom: -24, near: 1, far: 110 })
  sun.shadow.mapSize.setScalar(low ? 1024 : 1536)
  sun.shadow.normalBias = 0.033
  sun.shadow.bias = -0.00023
  const rim = new T.DirectionalLight(0xffe1a5, 1.15)
  rim.position.set(-5, 4, -5)
  scene.add(sky, ambient, sun, sun.target, rim)
  const hatchling = createRex(clone(model) as T.Group, maps.hide, maps.scales, maps.roughness, maps.markings)
  hatchling.root.visible = false
  hatchling.root.getObjectByName('skull')!.scale.multiplyScalar(1.22)
  const clearing = new Run(0), little = new Run(0)
  clearing.things = clearing.next = []
  clearing.kuan = undefined
  clearing.crowned = true
  clearing.newYear = true
  clearing.rushStart = 0
  clearing.rushEnd = 54
  little.size = 0.48
  const rex = createRex(model, maps.hide, maps.scales, maps.roughness, maps.markings)
  const trail = buildTrail(maps, low, air)
  const constrained = low || performance.now() - buildStart > 85
  await yieldFrame()
  const river = stream(maps.detail, !constrained && renderer.extensions.has('EXT_color_buffer_float'), air)
  const falls = waterfall(trail.stone, trail.rockMat, glow, maps.creeper, air)
  const kit = prepareKit(carvings, maps)
  await yieldFrame()
  const street = createStreet(streetModels, maps, low, trail.stone, glow, air)
  // All of the road and everything beside it. None of it is there once he is out in the open.
  const roadside = new T.Group()
  scene.add(roadside)
  roadside.add(street.group)
  await yieldFrame()
  const forest = createForest(roadside, maps, kit, glow, air, street)
  const props = createEncounters(trail, glow, kit, maps, street, low)
  const portal = createPortal(roadside, glow, maps.past)
  const rifts = createRifts(roadside, street, glow, air, low)
  const wells = createWells(roadside, kit, maps, rex, hatchling)
  const landscape = scenery(scene, air, maps.powder, glow, maps.detail)
  const past = createPast(roadside, maps, trail.stone, trail.rockMat, glow)
  const landmark = createLandmark(scene, maps, trail.stone, glow, low)
  const maidan = createMaidan(scene, maps, trail.stone, glow, street, air, low)
  const murge = createMurge(scene, murgaKit, maps, glow, street, low)
  const effects = createEffects(scene, glow, kit.Wood, air, maps, rex.tailTip, rex.snout)
  const shadow = new T.Mesh(new T.PlaneGeometry(2.6, 4.5), new T.MeshBasicMaterial({
    map: glow, color: 0x351501, depthWrite: false, transparent: true,
  }))
  const littleShadow = shadow.clone()
  scene.add(rex.root, hatchling.root, shadow, littleShadow)
  roadside.add(...trail.sections, props.models, props.library, falls.group, river.water)
  if (river.water instanceof Reflector) {
    // The rippled ford only needs the sky, falls and Rex. Reflecting the entire
    // forest compiled new render-target shader variants mid-run.
    river.water.camera.layers.set(1)
    for (const obj of [sky, rex.root, falls.group, sun, ambient, rim]) {
      obj.traverse(child => child.layers.enable(1))
    }
  }
  props.library.visible = false
  horizon(scene, sky.material, air)
  const bloom = low ? undefined : createBloom(renderer)
  const light = new T.Vector3()
  let quality = constrained ? 0.84 : 0.94
  let steadyWindows = 0
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    camera.aspect = w / h
    const ratio = Math.min(devicePixelRatio, Math.sqrt((low ? 970000 : 2350000) / (w * h))) * quality
    renderer.setDrawingBufferSize(w, h, ratio)
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  const target = new T.Vector3()
  let clock = 0, landing = 0, bite = 0, boost = 0, tremor = 0, crash = 0, flinch = 0, stage = 0, foe = 0, tender = 0, aloft = 0
  let follow = 0, chase = 0, frameCount = 0, elapsed = 0, lift = 0, framing = 1
  let centered = false
  let broad = 0
  const eye = new T.Vector2(), spot = new T.Vector3()
  let intensity = 0, moon = 0, pulse = 0, warp = 0
  const blessing = new T.Color(), teal = new T.Color(0x5ff5ee)
  let replacement: T.Group | undefined
  let stable = 0
  function useReplacement() {
    if (!replacement) return
    const old = rex.root.getObjectByName('Rex') as T.SkinnedMesh
    rex.reshape((replacement.getObjectByName('Rex') as T.SkinnedMesh).geometry)
    const fresh = replacement.getObjectByName('Rex') as T.SkinnedMesh
    // Both exports share the same bind skeleton, bone order and UV layout.
    old.geometry.dispose()
    old.geometry = fresh.geometry
    const small = hatchling.root.getObjectByName('Rex') as T.SkinnedMesh
    small.geometry = fresh.geometry
    if (!Array.isArray(fresh.material)) fresh.material.dispose()
    fresh.skeleton.dispose()
    replacement = undefined
  }
  function cue(run: Run, event: Event) {
    if (event.piece) {
      effects.emit(run, event)
      return
    }
    air.cue(run, event)
    rifts.cue(run, event)
    landmark.cue(run, event)
    maidan.cue(run, event)
    murge.cue(run, event)
    if (event.power) {
      blessing.set(powers[event.power].color)
      pulse = 1
    }
    effects.emit(run, event)
    if (!run.field && ['step', 'land', 'stomp', 'glide', 'shatter'].includes(event.cue)) {
      river.splash(run, event.cue !== 'step')
      if (run.smash || run.growth) trail.press(run, event.cue === 'stomp' || event.cue === 'shatter')
    }
    switch (event.cue) {
      case 'wish':
        blessing.set(0xe092ff)
        pulse = boost = bite = 1
        break
      case 'slip': warp = 1; boost = 1; tremor = .12; break
      case 'sprint': case 'torch': tremor = 0.055; break
      case 'graze': tremor = .13; landing = 1; break
      case 'perfect': landing = 1; boost = .75; break
      case 'udaan': landing = 1.48; boost = .88; break
      case 'surfrun': boost = .85; break
      case 'power':
        blessing.set(0xff77ce)
        pulse = boost = 1
        tremor = .12
        break
      case 'route': blessing.set(0xffd54a); pulse = boost = 1; break
      case 'chain': tremor = .085; boost = .36; break
      case 'sweep':
        if (event.sweep?.heavy) {
          tremor = Math.max(tremor, .095)
          landing = Math.max(landing, .72)
        }
        break
      case 'span': case 'pass': case 'milestone': case 'market': case 'jugaad': case 'pail':
      case 'lantern': case 'finish': case 'minute': case 'cascade': case 'shortcut':
        blessing.set(0xffb23c)
        pulse = 1
        boost = 1
        break
      case 'shield': blessing.set(0x80ffbe); pulse = 1; break
      case 'blocked': tremor = .2; flinch = 1; break
      case 'pound':
        tremor = (event.combo ? .2 : .1) + .12 * (event.at ?? 0)
        landing = Math.max(landing, .5)
        if (event.combo) boost = Math.max(boost, .8)
        break
      case 'combo': tremor = Math.max(tremor, .17); boost = Math.max(boost, .7); break
      case 'toss': tremor = Math.max(tremor, .11); break
      case 'juggle': tremor = Math.max(tremor, .05); break
      case 'slam': tremor = Math.max(tremor, event.heavy ? .24 : .1); landing = Math.max(landing, event.heavy ? 1.2 : 0); break
      case 'meteor': tremor = Math.max(tremor, .2); break
      case 'topple': tremor = .4; boost = 1; break
      case 'fowl': tremor = Math.max(tremor, .03 + .012 * Math.min(10, event.at ?? 1)); break
      case 'bump': flinch = Math.max(flinch, .5); break
      case 'splat': if (event.at) tremor = Math.max(tremor, event.heavy ? .16 : .05); break
      case 'zap': boost = Math.max(boost, .6); break
      case 'boss': tremor = Math.max(tremor, { enter: .05, land: .3, wind: .06, strike: .28, miss: .24, down: .4 }[event.boss!]); if (event.boss === 'strike') flinch = 1; break
      case 'carried': flinch = 1; break
      case 'wreck':
        tremor = Math.max(tremor, (event.heavy ? .07 : .03) * (event.at ?? 1))
        if (event.heavy) landing = Math.max(landing, .24 * (event.at ?? 1))
        break
      case 'fell': tremor = Math.max(tremor, .24); break
      case 'flood': tremor = Math.max(tremor, .12); break
      case 'charge': boost = Math.max(boost, event.combo ? .8 : .3); break
      case 'ram': tremor = .34; boost = 1; landing = 1.4; break
      case 'through': tremor = .22; boost = .6; break
      case 'bound': boost = 0.35; break
      case 'shatter':
        landing = 1.8
        blessing.set(run.terrain === 'steps' ? 0x85edff : 0xffc365)
        pulse = 1
        break
      case 'moon': case 'crown': boost = 1; break
      case 'bite': bite = 1; break
      case 'grow': boost = 1; tremor = 0.106; break
      case 'roar': tremor = 0.14; break
      case 'land': case 'glide': landing = 1; tremor = 0.093; break
      case 'stomp': landing = 1.85; tremor = 0.22; break
      case 'axle': boost = 1; break
      case 'break': tremor = Math.max(tremor, 0.066); break
      case 'crash': tremor = 0.22; break
      case 'smash': tremor = 0.18; break
      case 'step':
        if (!run.smash && !run.growth) tremor = Math.max(tremor, .018 * run.size)
        break
    }
  }
  function reset(skipIntro: boolean, size = 1) {
    air.reset()
    rifts.reset()
    landmark.reset()
    maidan.reset()
    straighten()
    murge.reset()
    warp = 0
    effects.clear()
    river.reset()
    useReplacement()
    pulse = 0
    framing = size
    steadyWindows = frameCount = elapsed = 0
    chase = skipIntro || reduced.matches ? 1 : 0
    landing = bite = boost = tremor = crash = flinch = stage = foe = tender = follow = intensity = moon = lift = 0
  }
  function draw(run: Run, idle: boolean, dt: number, warm = false, ending = 0) {
    const reunion = run.won
    if (reunion) {
      run = clearing
      run.roarAge = ending
    }
    // There is no road out here, so there is nothing for it to follow.
    straighten()
    if (run.field) straighten(bend(landmarkAt))
    roadside.visible = !run.field
    const dusk = run.newYear ? 1 - smoothstep(ending, 1.45, 3.9) : 0
    air.update(run, camera.aspect, reduced.matches, warm)
    sky.material.uniforms.dusk.value = dusk
    const sceneDt = dt * run.timeScale
    clock += sceneDt
    if (!warm && !run.hit && dt > 0) {
      stable = idle || dt < (capped ? .036 : .028) ? stable + 1 : 0
      if (stable >= (idle ? 5 : 18) && (idle || stable % 5 === 0)) {
        upgrade(renderer, asset => { replacement = asset }, idle || run.distance > 51)
        if (idle || (run.at > 105 && run.at < 113)) useReplacement()
      }
    }
    if (!warm && !idle && !run.hit && dt > 0) {
      elapsed += dt
      if (++frameCount >= 45) {
        // A dropped frame or a brief quiet stretch shouldn't keep reallocating the canvas.
        steadyWindows = elapsed < .81 ? steadyWindows + 1 : 0
        const slow = elapsed > (capped ? 1.62 : 1.21)
        const q = clamp(quality + (slow ? -.15 : steadyWindows >= 3 ? .08 : 0), .64, 1)
        if (quality !== q) {
          steadyWindows = 0
          quality = q
          resize()
        }
        effects.setBudget(quality < 0.8 || low)
        renderer.shadowMap.autoUpdate = quality >= 0.78
        frameCount = elapsed = 0
      }
    }
    const s = run.at, x = run.x + bend(s), y = run.ground(s, run.x)
    const tilt = Math.atan((run.ground(s + 4, run.x) - run.ground(s - 4, run.x)) / 8)
    const valley = run.segment?.ramp === false ? 0 : smoothstep(s, lip - 23, lip + 5) * (1 - smoothstep(s, axle, axle + 25))
    const descent = run.terrain === 'chute' || run.terrain === 'steps'
    const split = run.safar && run.fork ? smoothstep(s, 112, 140) * (1 - smoothstep(s, 178, 205)) : 0
    const overlook = Math.max(split * (openSpan(run) ? .95 : .72),
      descent ? smoothstep(s, 150, 188) * (1 - smoothstep(s, 259, 302)) : 0)
    const pitch = descent ? Math.atan((run.ground(s + 17, 0) - run.ground(s - 14, 0)) / 31)
      : Math.atan((run.ground(s + 10, run.x) - run.ground(s - 7, run.x)) / 17)
    lift = damp(lift, run.y, reduced.matches ? 8 : 12, sceneDt)
    const yaw = heading(s), facing = run.field ? -run.field.yaw : yaw
    const narrow = 1 - smoothstep(camera.aspect, 0.48, 1.34)
    const shake = reduced.matches ? 0 : Math.sin(clock * 94) * tremor
    intensity = damp(intensity, run.sprinting ? 1 : 0, 6.6, dt)
    const surge = reduced.matches || run.arrived ? 0 : run.udaan?.streak ?? 0
    const altitude = run.udaan?.soaring || run.udaan?.loaded || run.udaan?.diving ? smoothstep(lift, 1, 9) : 0
    const rush = reduced.matches ? 0 : Math.max(intensity * 1.46, surge * 1.68, smoothstep(run.rush, 0, 1),
      .68 * smoothstep(run.perfect, 0, 1), .88 * smoothstep(run.powerTime, 0, .65))
    if (run.hit) crash = Math.min(1, crash + dt * 3.5)
    if (!idle) chase = run.vx || run.y || run.sprinting || run.crouch ? 1 : Math.min(1, chase + dt * 2.7)
    const mix = idle ? 0 : smoothstep(chase, 0, 1)
    const portrait = touch.matches ? mix * (1 - smoothstep(camera.aspect, 0.48, 1)) : 0
    const strike = run.smash && run.reverseFalls && !reduced.matches ?
      smoothstep(s, axle + 1, ford - 5) * (1 - smoothstep(s, ford + 6, ford + 24)) : 0
    follow = damp(follow, run.x, 8, sceneDt)
    // In Safar the camera is slow to step back, so a spurt fills the screen before the road opens up again.
    framing = reduced.matches || idle ? run.size : damp(framing, run.size, run.growth ? 1.55 : 4, sceneDt)
    // Let growth fill the frame. Gain more height than distance to keep the trail visible.
    // Every step back makes the road crawl, so a growing Rex mostly fills the frame instead.
    const growth = run.growth && framing > 1 ? (framing - 1) * .42 : framing - 1
    // Past Titan size he would hide the road, so look over his shoulder and further on.
    // Knee-high, get right down behind him and let the street tower over both of you.
    // He keeps some of that closeness for good.
    const small = run.growth ? .56 * Math.max(0, 1 - framing) + .3 : 0
    const giant = run.growth ? Math.max(0, framing - 1.8) * .35 : 0
    const gear = run.growth && !idle ? clamp((run.speed / 24 - 1) / .8, 0, 1) * (reduced.matches ? 0 : 1) : 0
    stage = damp(stage, run.arrived && !idle ? 1 : 0, reduced.matches ? 30 : 3.4, dt)
    // Step back far enough to see all of whatever has just turned up.
    const boss = run.flock?.boss
    foe = damp(foe, boss && boss.state !== 'down' && !idle ? boss.kind === 'puppet' || boss.kind === 'mail' ? boss.size * 1.9 : boss.size : 0, reduced.matches ? 30 : 2.6, dt)
    // And come in close, and low, for her.
    const together = !!run.flock?.final && (run.finale?.state === 'hush' || run.finale?.state === 'done')
    tender = damp(tender, together && !idle ? 1 : 0, reduced.matches ? 30 : 1.7, dt)
    // A wide screen has no headroom: step back while he has something in the air.
    const juggling = !idle && !run.arrived && !!run.fight && (!!run.fight.prop || (run.fight.act?.blow === 'up' && run.time - run.fight.act.at < .8))
    aloft = damp(aloft, juggling ? 1 : 0, juggling ? 7 : 2.6, sceneDt)
    const room = aloft * smoothstep(camera.aspect, .8, 1.6) * framing
    const distance = 6.99 + room * 1.25 + growth * 1.94 - small * (1.7 + 2.6 * narrow) + giant * .5 + stage * (4.4 + .8 * growth) + foe * (.55 + .12 * narrow) + narrow * 3.38 + valley * 1.85 + portrait * 0.8 + overlook * 1.45
    const height = 3.15 + room * .5 + growth * 2.21 - small * (.35 + 2 * narrow) + giant * 1.75 + stage * (1.5 + .5 * growth) + narrow * 1.56 + valley * (3.15 + growth) + portrait * 1.8 + overlook * 3.35 + strike * 2 - surge * .52
      + (run.kuan ? 2.05 * (1 - smoothstep(Math.abs(run.kuan.well.s - s), 24, 46)) : 0)
    const shoulder = centered && !stage ? 0 : 2.56 - narrow * 1.57 + growth * (1.1 - narrow * 0.61) + stage * (1.2 + growth * .9)
    const angle = lerp(1.29 - narrow * 0.79 + 0.034 * Math.sin(clock * 0.72), Math.atan2(shoulder, distance), mix)
    const arm = lerp(6.52 + 1.95 * narrow, Math.hypot(shoulder, distance), mix)
    const camZ = -s + Math.cos(angle + yaw) * arm
    const center = bend(-camZ)
    const camX = bend(s) + follow * 0.84 + Math.sin(angle + yaw) * arm
    // In the air a big Rex needs the camera to come up with him, or he leaves the frame.
    const carry = run.growth && !idle ? lift * .34 * clamp((framing - 1) / 2, 0, 1) : 0
    // Ride the broad slope instead of pitching the phone camera over each stair.
    const anchor = overlook ? lerp(y, (run.ground(s - 9, 0) + 2 * run.ground(s, 0) + run.ground(s + 9, 0)) / 4, overlook) : y
    camera.position.set(lerp(camX, clamp(camX, center - 4.5, center + 4.42), mix),
      anchor + lerp(1.19 + narrow * 0.97, height + carry + lift * (0.28 + 0.55 * valley) - Math.sin(pitch) * distance * 0.52, mix) + shake, camZ)
    target.set(bend(s + 6) * mix + bend(s) * (1 - mix) + run.x * 0.68 + shoulder * mix * 0.2,
      anchor + lerp(1.11 + narrow * 0.58, 0.75 + carry + room * .62 + 0.44 * lift + 1.02 * growth + pitch * 3.8, mix) + stage * (.55 - .5 * growth) + foe * (.2 + .06 * narrow),
      -s + lerp(1.14 * (1 - narrow), -5.5, mix) - portrait * 2.6 - giant * 2.3)
    camera.fov = lerp(42 + narrow * 19, 55 + narrow * 10 + rush * 6 + gear * 9 + (reduced.matches ? 0 : valley * 6), mix) + portrait * 4
    // Frame both Rex and the run-out over the ford as the ramp camera settles.
    camera.position.y += altitude * (1.15 + .25 * lift)
    target.y += altitude * .17 * lift
    camera.fov += altitude * (reduced.matches ? 4 : 9)
    if (run.fight && !reduced.matches && !run.udaan?.carrying) camera.fov -= 3.4 * run.fight.focus(run.time)
    if (run.swing && !reduced.matches) {
      const swing = Math.sin(run.swingProgress * Math.PI)
      target.y += swing * (1.5 + growth * .5)
      camera.fov += swing * narrow * growth * 3.5
    }
    if (reunion) {
      camera.position.set(-0.6, y + 2.15, Math.max(7, 5.9 / camera.aspect))
      target.set(-0.6, y + 1.17, 0)
      camera.fov = 43
    }
    if (run.field && !reunion) {
      // From above and behind, always facing the same way. It is his field: up is away.
      const { field, finale } = run, S = framing, waited = run.time - finale!.since, free = narrow
      const arrive = finale!.state === 'enter' ? 1 - smoothstep(waited, .5, 1.9) : 0, leave = finale!.state === 'bill' || finale!.state === 'done' && !together ? smoothstep(waited, 0, 1.4) : 0
      const b = boss && boss.state !== 'down' ? .24 + .14 * free : 0, den = run.flock!.den
      let wantX = run.x + field.vx * .11 + (b ? clamp(boss!.x - run.x, -9, 9) * b : 0), wantD = run.distance + field.vd * .13 + (b ? clamp(boss!.d - run.distance, -7, 11) * b : 0)
      // The bill matters too.
      const desk = leave ? finale!.desk : undefined
      if (desk) { wantX = lerp(run.x, desk.x, .5); wantD = lerp(run.distance, desk.d, .95 - .35 * free) }
      if (eye.y < field.near - 5 || eye.y > field.near + field.deep + 9) eye.set(wantX, wantD)
      eye.set(damp(eye.x, wantX, 6.4 + 4 * free, sceneDt), damp(eye.y, wantD, 7.4, sceneDt))
      const near = 1 - .24 * leave * (1 - free)
      const back = ((7.4 + 2.3 * S * (1 + .3 * free)) * (1 + .3 * free) + (.42 + .4 * free) * foe) * near + 6.5 * arrive, high = ((5.3 + 1.9 * S) * (1 + .46 * free) + (.36 + .34 * free) * foe) * near + 3 * arrive
      eye.x = clamp(eye.x, -field.half + 5 * (1 - free), field.half - 5 * (1 - free))
      // However much else there is to see, never lose either end of him.
      broad = damp(broad, Math.abs(Math.sin(field.yaw)), 8, sceneDt)
      const sight = Math.hypot(back, high) * Math.tan((48 + 13 * free) * Math.PI / 360) * camera.aspect, keep = Math.max(.1, sight - (.7 + 1.5 * broad * (1 - .7 * leave)) * S)
      eye.x = clamp(eye.x, run.x - keep, run.x + keep)
      const cx = bend(s) + eye.x, cz = run.distance - s - eye.y
      camera.position.set(cx, field.y + high + .45 * lift + shake, cz + back + .8 * lift)
      target.set(cx, field.y + .55 * S + .5 * lift, cz - 3.1 - .62 * S - 1.4 * free - 8 * arrive)
      camera.fov = 48 + 13 * free - (reduced.matches ? 0 : 3 * run.fight!.focus(run.time))
      if (den && tender > .001) {
        // Down to her height, side on to the two of them, with the river behind.
        const dx = bend(s) + den.x - 1.3 - .6 * S, dz = run.distance - s - den.d, near = smoothstep(tender, 0, 1)
        camera.position.lerp(spot.set(dx, field.y + 2 + .55 * S, dz + 7 + 2.1 * S + free * (1.5 + .5 * S)), near)
        target.lerp(spot.set(dx, field.y + .9 + .55 * S, dz), near)
        camera.fov = lerp(camera.fov, 44 + 15 * free, near)
      }
    }
    if (warp > 0 && !reduced.matches) camera.fov += 13 * Math.sin(Math.PI * Math.min(1, warp * 1.3))
    camera.updateProjectionMatrix()
    camera.lookAt(target)
    if (warp > 0 && !reduced.matches) camera.rotateZ(.075 * Math.sin(warp * 9) * warp)
    warp = Math.max(0, warp - dt * .95)
    if (!reduced.matches) camera.rotateZ(run.vx * (run.branch ? -0.008 : -0.003) + shake * 0.033)
    sky.material.uniforms.view.value.set(-Math.sin(yaw + angle) * 0.106, mix * -0.102 + pitch * 0.31,
      clamp(camera.aspect * 0.39, 0.31, 0.75))
    if (run.field && !reunion) {
      // Looking down this far, the painted horizon has to stay where the ground really ends.
      const across = camera.position.x - target.x, along = camera.position.z - target.z, down = (camera.position.y - target.y) / Math.hypot(across, along)
      sky.material.uniforms.view.value.set(-.106 * Math.sin(Math.atan2(across, along)), skylineAt - .53 - .455 * down / Math.tan(camera.fov * Math.PI / 360), clamp(camera.aspect * .39, .31, .75))
    }
    moon = run.newYear ? dusk : damp(moon, run.moonlight > 0 ? 1 : 0, 3.4, dt)
    sky.material.uniforms.moon.value = moon
    if (!run.field) forest(run, clock, moon, blessing, pulse, reduced.matches)
    pulse = Math.max(0, pulse - dt * 0.64)
    if (!run.field) {
      river.update(run, clock, sceneDt, moon, reduced.matches)
      falls.update(clock, run, sceneDt, reduced.matches)
    }
    if (run.safar && (!run.flooded || (air.here !== 'baoli' && air.here !== 'narmada'))) falls.group.visible = false
    if (!run.field) street.update(run, reduced.matches)
    const tear = run.field ? 0 : Math.max(portal.update(run, clock, reduced.matches, idle), warp * .8, rifts.flash * .5)
    if (!run.field) rifts.update(run, camera, clock, sceneDt, idle)
    if (!run.field && rifts.flash > .1) tremor = Math.max(tremor, .05 * rifts.flash)
    const shade = smoothstep(s, 46, 80) * (1 - smoothstep(s, 90, 113))
    sun.target.position.set(x, y, -s - 10)
    sun.position.set(x + 22, y + 38, -s - 26)
    sun.intensity = 3.86 - shade - moon * 0.24 - dusk * 1.65
    rim.position.z = run.safar || run.kuan ? 6 : -5
    rim.intensity = run.safar || run.kuan ? 2.15 : 1.15
    sun.color.setHex(0xffeed1).lerp(night, dusk)
    ambient.color.setRGB(0.81 - moon * 0.14 - dusk * 0.42, 0.95 - dusk * 0.62, 1 - dusk * 0.24)
    fog.color.setRGB(0.42 - moon * 0.09 - dusk * 0.26, 0.38 + moon * 0.08 - dusk * 0.38, 0.31 + moon * 0.16 - dusk * 0.22)
    air.light(sun, rim, ambient, fog)
    if (run.powerTime || run.powerName === 'Monsoon') {
      const charge = run.powerTime ? smoothstep(run.powerTime, 0, .6) : .68
      rim.color.lerp(run.powerTime ? night : teal, charge)
      rim.intensity += 1.3 * charge
    }
    if (tear > 0) {
      rim.color.lerp(teal, tear)
      rim.intensity += 2.4 * tear
    }
    const falling = run.hit?.kind === 'fork' || run.hit?.kind === 'gap' || run.hit?.kind === 'collapse'
    const retreat = falling ? 0 : crash * run.size * (reduced.matches ? 0.09 : 0.5)
    const drop = falling && !reduced.matches ? crash * crash * 7 : 0
    rex.root.visible = true
    const swing = rex.swing(run, idle, reduced.matches)
    const blow = run.finale && run.finale.struck >= 0 ? (run.time - run.finale.struck) / .24 : 1
    const lunge = blow < 1 ? (blow < .32 ? blow / .32 : 1 - (blow - .32) / .68) * (reduced.matches ? .2 : .62) * run.size : 0
    const reach = (.34 * swing.bite + .5 * swing.ram + .3 * swing.up) * run.size
    const back = retreat - (run.arrived ? 0 : reach) + flinch * flinch * .3 * run.size * (reduced.matches ? .2 : 1) - lunge
    rex.root.position.set(x + Math.sin(facing) * back, y + run.y - drop, -s + Math.cos(facing) * back)
    rex.root.rotation.set(0, Math.PI / 2 + facing - run.vx * 0.024 + swing.turn,
      (run.launched ? (run.diving ? -0.16 : 0.04) : tilt) + .3 * swing.up - .15 * swing.slam - .1 * swing.ram, 'YXZ')
    const echo = !(run.safar || run.growth) || run.arrived || reduced.matches || idle || run.hit ? 0 : run.era === 'past' ? warp : Math.max(warp, surge * .51, intensity * .75, smoothstep(run.rush, 0, 1) * .55)
    // Up close and enormous, the same ghosting would wash out his skin.
    rex.echo(echo * (run.growth ? 1 - .16 * clamp(framing - 1, 0, 2.3) : 1), clock, yaw)
    rex.weather(run.safar ? air.rain : 0, run.safar ? looks[air.here].dust : 0)
    rex.pose(run, clock, idle || reunion, bite, landing, Math.max(crash, .4 * flinch), boost, smoothstep(ending, 2.76, 3.9), reduced.matches)
    shadow.position.set(x, run.safar && run.inPool ? poolHeight(run) + .04 : y + .045, -s)
    shadow.rotation.set(-Math.PI / 2 + (run.field ? 0 : tilt), facing, 0, 'YXZ')
    shadow.scale.setScalar(run.size)
    shadow.material.opacity = Math.max(0.16, 0.86 - run.y * 0.21)
    const last = together && !idle ? run.finale!.state === 'done' ? 9 : run.time - run.finale!.since : 0
    hatchling.root.visible = littleShadow.visible = (reunion && ending >= 1.56) || last > 0
    if (last) {
      // Behind all of them. She comes out a little way once he has stopped.
      const den = run.flock!.den!, near = smoothstep(run.flock!.still, 1.2, 2.9), hx = bend(run.at) + den.x - 1.3 * near, hz = s + den.d - run.distance
      little.size = .95
      little.roarAge = Math.max(0, last - 1.5) % 9
      little.stride = near * 1.6
      hatchling.root.position.set(hx, run.ground(hz, run.x), -hz)
      hatchling.root.rotation.set(0, Math.PI + .12, 0)
      hatchling.pose(little, clock, near === 0 || near === 1, 0, 0, 0, 0)
      littleShadow.position.copy(hatchling.root.position).y += .05
      littleShadow.rotation.set(-Math.PI / 2, 0, 0)
      littleShadow.scale.setScalar(little.size)
    }
    if (reunion) {
      little.size = .48
      rex.root.rotation.set(0, 0.04, 0)
      rex.root.position.set(-2.14, ground(0, -2.14), 0)
      shadow.position.copy(rex.root.position).y += 0.05
      shadow.rotation.set(-Math.PI / 2, 0, Math.PI / 2)
      const approach = reduced.matches ? 1 : smoothstep(ending, 1.56, 2.68)
      const childX = 5 - approach * 3.54
      little.roarAge = Math.max(0, ending - 2.65)
      little.stride = approach * 1.7
      hatchling.root.position.set(childX, ground(0, childX), 0.15)
      hatchling.root.rotation.y = Math.PI - 0.06
      hatchling.pose(little, clock, approach === 1, 0, 0, 0, 0)
      littleShadow.position.copy(hatchling.root.position).y += 0.05
      littleShadow.rotation.copy(shadow.rotation)
      littleShadow.scale.setScalar(little.size)
    }
    const tumble = !reduced.matches && run.kuan?.falling(ending)
    if (!run.field) {
      trail.move(run, tumble)
      props.update(run, clock, idle, reduced.matches)
    }
    const tableau = !!run.kuan && ((idle && !run.safar) || (run.kuan.fate && !tumble))
    shadow.visible = !tableau
    props.models.visible = !tableau
    wells(run, camera, clock, ending, reduced.matches, idle, shadow)
    landscape(run, camera, canvas.height, low || quality < .8)
    if (!run.field) past.update(run, clock, reduced.matches)
    landmark.update(run, sceneDt, clock, idle, reduced.matches)
    maidan.update(run, sceneDt, clock, idle, reduced.matches, camera.aspect)
    murge.update(run, sceneDt, clock, idle, reduced.matches)
    effects.update(sceneDt, run, reduced.matches)
    tremor *= Math.exp(-dt * 13)
    bite = Math.max(0, bite - dt * 5.4)
    flinch = Math.max(0, flinch - dt * 2.6)
    boost = Math.max(0, boost - dt * 1.56)
    landing = Math.max(0, landing - dt * 6.5)
    if (!renderer.shadowMap.autoUpdate && (idle || !(frameCount % 2))) renderer.shadowMap.needsUpdate = true
    renderer.render(scene, camera)
    if (bloom && quality >= .8) {
      const glare = run.safar ? looks[air.here].glare : undefined
      if (glare) {
        const view = sky.material.uniforms.view.value
        light.set((glare[0] - air.uniforms.skyline.value - .5 - view.x) / view.z + .5,
          (glare[1] - .53 - view.y) / .91 + .5, glare[2] * (1 - .6 * air.focus) * (1 - .75 * air.rain))
        if (Math.abs(light.x - .5) > 1.1 || Math.abs(light.y - .5) > 1.1) light.z = 0
      } else light.z = 0
      bloom(light, run.safar ? .61 + .09 * air.night : .5)
    }
  }
  // Frame the real mesh against the current forest without creating a second WebGL context.
  function portrait(target: HTMLCanvasElement, hide: number, restore: number) {
    const aspect = target.width / target.height
    const width = Math.min(canvas.width, canvas.height * aspect), height = width / aspect
    const origin = sun.target.position
    const lens = new T.PerspectiveCamera(2 * Math.atan(.23 * canvas.height / height) * 180 / Math.PI, camera.aspect, .16, 145)
    lens.position.set(origin.x, origin.y + 5.65, origin.z + 15.9)
    lens.lookAt(origin.x, origin.y + 5.25, origin.z + 10)
    rex.root.visible = true
    rex.root.position.set(origin.x, origin.y + 4.25, origin.z + 10)
    rex.root.rotation.set(0, -.33, 0)
    rex.equip(hide)
    rex.pose(initial, 0, true, 0, 0, 0, 0)
    renderer.render(scene, lens)
    target.getContext('2d')!.drawImage(canvas, (canvas.width - width) / 2, (canvas.height - height) / 2,
      width, height, 0, 0, target.width, target.height)
    rex.equip(restore)
  }
  // Compile once, then actually draw the chase, dust and reflection variants behind the loader.
  // compileAsync alone does not allocate a reflector's render target.
  await yieldFrame()
  forest(initial, 0, 0, blessing, 0, true)
  effects.emit(initial, { cue: 'step' })
  effects.emit(initial, { cue: 'smash', item: initial.things.find(o => o.kind === 'gate') })
  effects.update(0.05, initial, true)
  await renderer.compileAsync(scene, camera)
  const warm = new Run(0)
  warm.distance = ford - 13
  warm.crowned = true
  warm.roarAge = 0.55
  warm.guarded = 0.6
  warm.rushStart = 76
  warm.rushEnd = 130
  chase = 1
  await yieldFrame()
  draw(warm, false, 0, true)
  await yieldFrame()
  warm.distance = 12
  draw(warm, false, 0, true)
  await yieldFrame()
  const ray = new T.Raycaster(), level = new T.Plane(new T.Vector3(0, 1, 0))
  // What part of the field is under a point on the screen.
  function locate(run: Run, cx: number, cy: number) {
    if (!run.field) return
    ray.setFromCamera(eye.clone().set(2 * cx / canvas.clientWidth - 1, 1 - 2 * cy / canvas.clientHeight), camera)
    level.constant = -run.field.y - .4
    // Above the horizon there is no ground, only a long way off.
    if (ray.ray.direction.y > -.06) ray.ray.direction.setY(-.06).normalize()
    return ray.ray.intersectPlane(level, spot) ? { x: spot.x - bend(landmarkAt), d: run.distance - spot.z - run.at } : undefined
  }
  return {
    draw, reset, cue, locate, equip: rex.equip, portrait,
    onSound: rifts.onSound,
    prepare(level: number) { return want(chapters[Math.floor(level / levelsPerChapter)].id, level) },
    changeCamera() { centered = !centered; return centered },
  }
}
