import * as T from 'three'
import type { Atmosphere } from './atmosphere'
import { openSpan, random, shoulder } from './ground'
import { bend, bridge, ford, ground, heading, length, type Event, type Run } from './run'
import { timeGate, type Place } from './safar'
import { placeAt, type Street } from './street'

const { smoothstep, lerp } = T.MathUtils
const tau = Math.PI * 2

// What drops out of the sky in each place. All of it lands beside the road: nothing here can be hit.
const cargo: Record<Place, readonly string[]> = {
  delhi: ['tuk', 'auto', 'ambassador', 'rubble'], highway: ['ambassador', 'auto', 'slab', 'tuk'], baoli: ['rubble', 'boat', 'slab', 'paan'],
  chambal: ['divider', 'rubble', 'ambassador', 'slab'], indore: ['paan', 'tuk', 'rubble', 'auto'], narmada: ['boat', 'slab', 'rubble', 'ambassador'],
}
const kinds = [...new Set(Object.values(cargo).flat())]
interface Drop { model: T.Group; name: string; at: number; x: number; age: number; side: number; spin: T.Vector3; turn: T.Vector3; landed: boolean; free: boolean; fire: boolean }

export function createRifts(scene: T.Object3D, street: Street, glow: T.Texture, air: Atmosphere, low: boolean) {
  const group = new T.Group()
  scene.add(group)
  const rand = random(8123)
  const dummy = new T.Object3D(), tint = new T.Color()
  let heard: (kind: 'fall' | 'land') => void = () => {}

  // Gates: rings of split light over the road. Running through one flips the sky to another age.
  const clock = { value: 0 }
  const gateMaterial = new T.ShaderMaterial({
    uniforms: { clock }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: 'varying vec2 p; void main(){p=(uv-.5)*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p; uniform float clock;
      vec3 prism(float t){return .5+.5*cos(6.2832*(t+vec3(0.,.33,.67)));}
      void main(){
        float r=length(p),a=atan(p.y,p.x);
        float w=.018*sin(a*5.+clock*3.)+.012*sin(a*11.-clock*4.7);
        vec3 c=vec3(0.);
        for(int i=0;i<3;i++){
          float d=r-(.74+.035*float(i))-w*(1.+float(i)*.7);
          c[i]=exp(-d*d*2600.)*.8+.045*exp(-abs(d)*15.);
        }
        float teeth=pow(.5+.5*sin(a*22.-clock*5.+r*30.),9.)*exp(-abs(r-.83)*20.);
        c=c*(.55+.45*prism(a/6.2832+clock*.13))+prism(a/3.14+clock*.3)*teeth*.42;
        gl_FragColor=vec4(c*(1.-smoothstep(.9,1.,r)),1.);
        #include <colorspace_fragment>
      }`,
  })
  const gates = [0, 1, 2].map(() => {
    const gate = new T.Mesh(new T.PlaneGeometry(21, 21), gateMaterial)
    group.add(gate)
    return gate
  })

  // Shards and shock rings: the colour that comes off anything that touches broken time.
  const shardCount = low ? 110 : 260
  const shards = new T.InstancedMesh(new T.TetrahedronGeometry(1), new T.MeshBasicMaterial({ fog: false }), shardCount)
  const bits = Array.from({ length: shardCount }, () => ({ p: new T.Vector3(), v: new T.Vector3(), life: 0, max: 1, size: 0, spin: 0, hue: 0 }))
  let nextBit = 0
  const ringMaterial = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: 'varying vec2 p; varying vec3 c; void main(){p=(uv-.5)*2.;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p; varying vec3 c;
      void main(){float r=length(p);float d=r-.86;gl_FragColor=vec4(c*(exp(-d*d*(d>0.?1500.:420.))+.1*exp(-abs(d)*9.))*(1.-smoothstep(.96,1.,r)),1.);
        #include <colorspace_fragment>
      }`,
  })
  const rings = new T.InstancedMesh(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), ringMaterial, 14)
  const waves = Array.from({ length: 14 }, () => ({ p: new T.Vector3(), life: 0, max: 1, size: 1, hue: 0 }))
  let nextWave = 0
  shards.setColorAt(0, tint)
  rings.setColorAt(0, tint)
  shards.frustumCulled = rings.frustumCulled = false
  group.add(shards, rings)
  function burst(x: number, y: number, z: number, count: number, force: number, hue: number, spread = 1) {
    for (let i = 0; i < (low ? count * .5 : count); i++) {
      const b = bits[nextBit++ % shardCount], a = rand() * tau, up = rand()
      b.p.set(x, y, z)
      b.v.set(Math.cos(a) * force * (.4 + rand()), force * (.5 + up * 1.1), Math.sin(a) * force * (.4 + rand()))
      b.life = b.max = .7 + rand() * .7
      b.size = .06 + rand() ** 2 * .19
      b.spin = rand() * 14
      b.hue = (hue + (rand() - .5) * spread + 1) % 1
    }
  }
  function ring(x: number, y: number, z: number, size: number, hue: number, life = .75) {
    const w = waves[nextWave++ % waves.length]
    w.p.set(x, y, z)
    w.life = w.max = life
    w.size = size
    w.hue = hue
  }

  // Things in the air. A few whole models are shared between the falling and the floating.
  const drops: Drop[] = []
  for (const name of kinds) for (let i = 0; i < (low ? 1 : 2); i++) {
    const model = street.model(name)
    model.visible = false
    group.add(model)
    drops.push({ model, name, at: 0, x: 0, age: 0, side: 1, spin: new T.Vector3(), turn: new T.Vector3(), landed: false, free: true, fire: false })
  }
  const glare = new T.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })
  const flares = Array.from({ length: low ? 4 : 8 }, () => {
    const sprite = new T.Sprite(glare.clone())
    sprite.visible = false
    group.add(sprite)
    return sprite
  })
  const floating = Array.from({ length: low ? 3 : 7 }, (_, i) => {
    const model = street.model(['tuk', 'ambassador', 'slab', 'auto', 'rubble', 'paan', 'slab'][i])
    group.add(model)
    return model
  })
  const stones = new T.InstancedMesh(new T.DodecahedronGeometry(1), new T.MeshLambertMaterial({ map: (street.materials.Stone as T.MeshLambertMaterial).map, color: 0xb8a998 }), low ? 26 : 64)
  stones.frustumCulled = false
  group.add(stones)

  // Fire from the other side of the tear, far off and high up.
  const streaks = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: 'varying vec2 p; varying vec3 c; void main(){p=uv;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p; varying vec3 c;
      void main(){float w=abs(p.x-.5)*2.;float tail=pow(p.y<.06?p.y/.06:1.-p.y,1.7);float core=exp(-w*w*(9.+60.*p.y))*tail;
        gl_FragColor=vec4(mix(c,vec3(1.,.93,.75),smoothstep(.35,0.,p.y)*exp(-w*5.))*core*1.6,1.);
        #include <colorspace_fragment>
      }`,
  }), low ? 4 : 9)
  streaks.setColorAt(0, tint)
  streaks.frustumCulled = false
  group.add(streaks)

  let nextDrop = 0, flash = 0
  function reset() {
    for (const d of drops) { d.free = true; d.model.visible = false }
    for (const b of bits) b.life = 0
    for (const w of waves) w.life = 0
    nextDrop = 0
    flash = 0
  }

  function heightAt(run: Run, distance: number, x: number) {
    const s = ((distance % length) + length) % length, place = placeAt(run)
    return (Math.abs(x) > 5.7 ? shoulder(s, x, place) : ground(s, x)) + run.lift(s, T.MathUtils.clamp(x, -6, 6), Math.floor(distance / length) > run.lap)
  }

  function cue(run: Run, { cue, item }: Event) {
    if (!run.safar || !air.motion || (run.era === 'past' && cue !== 'slip')) return
    const x = bend(run.at) + run.x, y = run.ground(run.at, run.x), z = -run.at
    if (cue === 'slip') {
      flash = 1
      burst(x, y + 2.5, z - 5, 70, 9, rand())
      for (let i = 0; i < 3; i++) ring(x, y + .25, z - 5 - i * 5, 6 + i * 3, .5 + i * .16, .55 + i * .15)
    } else if (run.growth && (cue === 'smash' || cue === 'minute')) {
      // Breaking and growing are of this world. Only the tears get neon.
      return
    } else if (cue === 'smash' && item) {
      burst(bend(item.s) + item.x, run.ground(item.s, item.x) + 1.6, -item.s, 26, 7, .1, .5)
      ring(bend(item.s) + item.x, run.ground(item.s, item.x) + .2, -item.s, 5, .12, .5)
    } else if (cue === 'tape' && item) {
      burst(bend(item.s) + item.x, run.ground(item.s, item.x) + 1.6, -item.s, 46, 7, .48, .35)
      ring(x, y + .25, z - 3, 8, .48, .7)
    } else if (cue === 'chapter' || cue === 'pass' || cue === 'minute') {
      burst(x, y + 2, z - 6, cue === 'pass' ? 30 : 80, 10, rand())
      ring(x, y + .25, z - 5, cue === 'pass' ? 7 : 11, rand(), .75)
    } else if (cue === 'stomp' || cue === 'shatter' || cue === 'glide' || cue === 'land') {
      const big = cue !== 'land'
      ring(x, y + .2, z, (big ? 7 : 3.6) * (run.growth ? Math.min(1, .3 + .4 * run.size) : 1), .55 + rand() * .3, big ? .6 : .38)
      if (big) burst(x, y + .4, z, 28, 7, .55, .5)
    } else if (cue === 'step' && run.sprinting) ring(x, y + .16, z, 2.4 * run.size, (run.stride * .13) % 1, .42)
  }

  function launch(run: Run, distance: number) {
    const place = placeAt(run)
    if (place === 'shivalik') return
    const s = distance % length
    if (openSpan(run) && s > bridge.entry - 5 && s < bridge.exit + 5) return
    if (place === 'chambal') return
    const choices = cargo[place], wanted = choices[Math.floor(rand() * choices.length)]
    const drop = drops.find(d => d.free && d.name === wanted) ?? drops.find(d => d.free && choices.includes(d.name))
    if (!drop) return
    drop.free = drop.landed = false
    drop.age = 0
    drop.at = distance
    drop.side = rand() > .5 ? 1 : -1
    // Clear of the lane by a body length, and short of the buildings and sidings behind it.
    drop.x = drop.side * ({ delhi: 9.3, highway: 12, baoli: 8.6, chambal: 8.9, indore: 7.7, narmada: 9.8 }[place] + rand() * (place === 'indore' || place === 'baoli' ? .5 : 2.2))
    drop.fire = place !== 'baoli' && rand() > .45
    drop.spin.set(rand() * 9 - 4.5, rand() * 6 - 3, rand() * 9 - 4.5)
    drop.turn.set(rand() * tau, rand() * tau, rand() * tau)
    heard('fall')
  }

  function update(run: Run, camera: T.PerspectiveCamera, t: number, dt: number, idle: boolean) {
    group.visible = run.safar
    if (!group.visible) return
    clock.value = air.motion ? t : 0
    const power = air.uniforms.rift.value
    const z0 = run.lap * length
    let g = 0
    for (let lap = run.lap; lap <= run.lap + 1; lap++) {
      const s = timeGate(lap)
      const at = lap * length + s, ahead = at - run.distance
      if (g >= gates.length || ahead < -4 || ahead > 84 || at > run.levelEnd - 60) continue
      const gate = gates[g++]
      gate.visible = !idle
      gate.position.set(bend(s), heightAt(run, at, 0) + 3.1, -(at - z0))
      gate.rotation.set(0, heading(s), .12 * Math.sin(t * .8 + s))
      gate.scale.setScalar((1 - smoothstep(ahead, 60, 84)) * (1 + .03 * Math.sin(t * 4)))
    }
    for (; g < gates.length; g++) gates[g].visible = false

    // Falling. Released far enough ahead that every landing is seen, on a rhythm that tightens as time frays.
    let f = 0
    if (run.distance - nextDrop > 90) nextDrop = run.distance   // A chapter started part-way along the road.
    if (air.motion && !idle && power > .32 && dt > 0) while (run.distance > nextDrop) {
      const target = nextDrop + 47 + rand() * 9
      if (target < run.levelEnd - 40 && Math.abs(target % length - ford) > 16) launch(run, target)
      nextDrop += lerp(38, 17, power) * (low ? 1.5 : 1) * (.75 + rand() * .5)
    }
    for (const d of drops) {
      if (d.free) { d.model.visible = false; continue }
      d.age += dt
      const ahead = d.at - run.distance
      if (ahead < -9 || ahead > 80) { d.free = true; d.model.visible = false; continue }
      const s = d.at % length, x = bend(s) + d.x, floor = heightAt(run, d.at, d.x)
      const fall = 1.3, u = Math.min(1, d.age / fall), y = floor + 30 * (1 - u * u)
      if (u >= 1 && !d.landed) {
        d.landed = true
        burst(x, floor + .5, -(d.at - z0), 34, 8, d.fire ? .06 : .52, .22)
        ring(x, floor + .3, -(d.at - z0), 8, d.fire ? .07 : .5, .7)
        flash = Math.max(flash, .16)
        heard('land')
      }
      const settle = d.landed ? Math.min(1, (d.age - fall) * 3) : 0
      d.model.visible = true
      d.model.position.set(x, d.landed ? floor - .12 + .7 * Math.sin(Math.PI * settle) * (1 - settle) : y, -(d.at - z0))
      const turn = Math.min(d.age, fall)
      d.model.rotation.set((d.turn.x + d.spin.x * turn) * (1 - settle) + .16 * d.side * settle, d.turn.y + d.spin.y * turn, (d.turn.z + d.spin.z * turn) * (1 - settle) + .13 * settle)
      d.model.scale.setScalar(smoothstep(d.age, 0, .22))
      if (f < flares.length && (!d.landed || settle < 1)) {
        const flare = flares[f++]
        flare.visible = true
        flare.position.copy(d.model.position)
        // A tall trail while it falls, so the eye catches it early, then one flat flash.
        flare.position.y += d.landed ? .5 : 6.5
        if (d.landed) flare.scale.set(11 * (1 - settle), 4 * (1 - settle), 1)
        else flare.scale.set(d.fire ? 3.4 : 2.5, 19, 1)
        flare.material.color.setHex(d.fire ? 0xff7a22 : 0x46e8ff)
        flare.material.opacity = d.landed ? .8 * (1 - settle) : .75
      }
    }
    for (; f < flares.length; f++) flares[f].visible = false

    // Floating: whatever the tears have let go of, turning slowly over the verge.
    floating.forEach((model, i) => {
      const gap = 84 / floating.length, phase = (i * gap - run.distance % 84 + 84) % 84 - 6
      const at = run.distance + phase, slot = Math.round(at / gap), side = (slot * 7 + i) % 2 ? 1 : -1
      const x = side * (10.5 + (slot * 13 % 7) * .6), place = placeAt(run)
      const lift = 6.4 + (slot * 5 % 4) * 1.5 + Math.sin(t * .9 + i * 2) * .55
      model.visible = power > .32 && air.motion && !idle && at < run.levelEnd - 20
      model.position.set(bend(at) + x * (place === 'indore' ? .78 : 1), heightAt(run, at, 5 * side) + lift, -(at - z0))
      model.rotation.set(t * .21 + slot, t * .16 + slot * 2, .5 * Math.sin(t * .3 + slot))
      model.scale.setScalar((.62 + .18 * Math.sin(slot * 2.3)) * smoothstep(phase, -6, 0) * (1 - smoothstep(phase, 62, 78)))
    })
    for (let i = 0; i < stones.count; i++) {
      const phase = (i * 1.618 * 9 - run.distance % 92 + 920) % 92 - 6, at = run.distance + phase
      const x = Math.sin(i * 12.9) * 13, high = 8.2 + 5 * Math.abs(Math.sin(i * 4.1)) + .5 * Math.sin(t * 1.1 + i)
      dummy.position.set(bend(at) + x, heightAt(run, at, 0) + high, -(at - z0))
      dummy.rotation.set(t * .5 + i, t * .4 * (i % 2 ? 1 : -1), i)
      dummy.scale.setScalar((.09 + .42 * Math.abs(Math.sin(i * 7.7)) ** 3) * power * smoothstep(phase, -6, 2) * (1 - smoothstep(phase, 60, 84)))
      dummy.updateMatrix()
      stones.setMatrixAt(i, dummy.matrix)
    }
    stones.instanceMatrix.needsUpdate = true

    for (let i = 0; i < streaks.count; i++) {
      const cycle = 2.6 + (i % 4) * .9, time = t / cycle + i * .37, u = time % 1, seed = Math.floor(time) * 3.7 + i * 11.3
      const x = Math.sin(seed) * 74, drop = u * 46, lean = .55 * Math.sign(Math.sin(seed * 1.7))
      dummy.position.set(camera.position.x + x - lean * drop, camera.position.y + 47 - drop, camera.position.z - 92)
      dummy.rotation.set(0, 0, -lean)
      dummy.scale.set(2.1 + (i % 3), (17 + (i % 5) * 3) * Math.sin(Math.PI * u), 1).multiplyScalar(air.motion ? power : 0)
      dummy.updateMatrix()
      streaks.setMatrixAt(i, dummy.matrix)
      streaks.setColorAt(i, i % 3 ? tint.setRGB(1, .34, .05) : tint.setRGB(.1, .85, 1))
    }
    streaks.instanceMatrix.needsUpdate = streaks.instanceColor!.needsUpdate = true

    let n = 0
    for (const b of bits) {
      if (b.life <= 0) continue
      b.life -= dt
      b.v.y -= 13 * dt
      b.p.addScaledVector(b.v, dt)
      const k = Math.max(0, b.life / b.max)
      dummy.position.copy(b.p)
      dummy.rotation.set(b.spin * k, b.spin * 1.3 * k, 0)
      dummy.scale.setScalar(b.size * Math.min(1, k * 3))
      dummy.updateMatrix()
      shards.setMatrixAt(n, dummy.matrix)
      shards.setColorAt(n++, tint.setHSL((b.hue + (1 - k) * .25) % 1, 1, .6))
    }
    shards.count = n
    if (n) shards.instanceMatrix.needsUpdate = shards.instanceColor!.needsUpdate = true
    n = 0
    for (const w of waves) {
      if (w.life <= 0) continue
      w.life -= dt
      const k = Math.max(0, w.life / w.max)
      dummy.position.copy(w.p)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(w.size * (1 - k * k), 1, w.size * (1 - k * k))
      dummy.updateMatrix()
      rings.setMatrixAt(n, dummy.matrix)
      rings.setColorAt(n++, tint.setHSL((w.hue + (1 - k) * .3) % 1, .95, .58).multiplyScalar(k * .8))
    }
    rings.count = n
    if (n) rings.instanceMatrix.needsUpdate = rings.instanceColor!.needsUpdate = true
    flash = Math.max(0, flash - dt * 1.5)
  }
  return { update, cue, reset, get flash() { return flash }, onSound(fn: typeof heard) { heard = fn } }
}
