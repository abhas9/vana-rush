import * as T from 'three'
import { bend, bridge, bridgeEdge, type Run } from './run'
import type { Street } from './street'
import type { buildTrail } from './ground'

const { entry, exit, gap } = bridge
const outer = 5.46

// The exposed sides of the split, and the world below it. The collision surface
// and its coloured edges are separate: neither a coach nor a pier can fill a hole.
export function createCrossings(parent: T.Group, street: Street, trail: ReturnType<typeof buildTrail>, noise: T.Texture) {
  const group = new T.Group()
  parent.add(group)
  const matrix = new T.Matrix4(), tint = new T.Color(), dummy = new T.Object3D()
  const box = new T.BoxGeometry()
  const batches: T.InstancedMesh[] = []
  function batch(geometry: T.BufferGeometry, material: T.Material, count: number) {
    const mesh = new T.InstancedMesh(geometry, material, count)
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    mesh.count = 0
    batches.push(mesh)
    group.add(mesh)
    return mesh
  }
  function row(name: string, surface = 'Props') {
    const body = street.shell(name, surface)
    const mesh = batch(body.geometry, body.material, name === 'flats' ? 18 : 10)
    return (at: number, end: number, x: number, width: number, top: number, height: number, slope: number) => {
      matrix.set(width, 0, bend(at) - bend(end), (bend(at) + bend(end)) * .5 + x,
        0, height, slope, top - height * .5,
        0, 0, end - at, -(at + end) * .5, 0, 0, 0, 1)
      mesh.setMatrixAt(mesh.count++, matrix.multiply(body.matrix))
    }
  }
  const truck = row('truck'), coach = row('coach'), flats = row('flats', 'Walls')
  const concrete = batch(box, street.materials.Concrete, 70)
  const crags = batch(trail.stone, trail.rockMat, 44)
  const iron = batch(box, new T.MeshLambertMaterial({ color: 0x414353 }), 112)
  const tank = batch(new T.CylinderGeometry(.48, .5, 1, 12), street.materials.Dark, 16)
  const light = batch(box, new T.MeshBasicMaterial(), 80)
  light.setColorAt(0, tint)
  const tunnel = street.materials.Brick.clone()
  tunnel.userData.overhead = true
  const lining = batch(box, tunnel, 72)
  function put(mesh: T.InstancedMesh, s: number, x: number, y: number, w: number, h: number, d: number,
    turn = 0, colour?: number) {
    dummy.position.set(bend(s) + x, y, -s)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(0, 0, turn)
    dummy.updateMatrix()
    // Shear along the road rather than yawing long pieces into the running lanes.
    dummy.matrix.elements[8] = bend(s - d * .5) - bend(s + d * .5)
    mesh.setMatrixAt(mesh.count, dummy.matrix)
    if (colour !== undefined) mesh.setColorAt(mesh.count, tint.setHex(colour))
    mesh.count++
  }

  function roofs(run: Run, side: number, from: number, to: number) {
    const feature = run.segment!.feature
    const count = Math.round((to - from) / (feature === 'rail' ? 12 : 9))
    const span = (to - from) / count
    for (let i = 0; i < count; i++) {
      const a = from + span * i + .09, b = a + span - .18, s = (a + b) * .5
      const inner = bridgeEdge(s) - .18, x = (outer + inner) * side * .5
      const y0 = run.ground(a, x), y1 = run.ground(b, x)
      // Allow for the camber at a summit or dip, so the cab never pokes through the roof.
      const y = Math.min(run.ground(s, x), (y0 + y1) * .5) - .14
      const width = outer - inner
      if (feature === 'truck') truck(a, b, x, width, y, 3.85, y0 - y1)
      else if (feature === 'rail') coach(a, b, x, width, y, 3.85, y0 - y1)
      else if (feature === 'roof') {
        flats(a, b, x, width, y, 17, y0 - y1)
        for (let j = 1; j < 5; j++) put(concrete, s, x, y - j * 3, width + .18, .18, span - .13)
      } else if (feature === 'flyover') {
        put(concrete, s, x, y - 9, 1.25, 17.3, 1.8)
        put(concrete, s, x, y - 1.2, width, 1.4, 2.4)
        for (const dx of [-.95, .95]) put(iron, s, x + dx, y - .49, .24, .67, span - .1)
      }
    }
  }
  function span(run: Run) {
    const feature = run.segment!.feature
    for (const side of [-1, 1]) {
      if (feature === 'canyon' || feature === 'river') {
        for (let j = 0; j < 19; j++) {
          const s = entry + 1 + j * 2.3
          const h = 3.9 + 1.7 * Math.sin(j * 7.89 + side)
          put(crags, s, side * (12 + Math.sin(j * 1.75)), run.ground(gap, 0) - (feature === 'river' ? 8 : 15),
            3.2, h, 2.7, side * .08)
        }
        continue
      }
      if (side * run.fork!.x > 0) {
        roofs(run, side, entry, gap - 3)
        roofs(run, side, gap + 3, exit)
      } else roofs(run, side, entry, exit)
      if (feature === 'rail' || feature === 'truck') {
        // Fixed rails / tarmac under the convoy; ties scroll past in the open space between roofs.
        for (let s = entry + 1; s < exit; s += 2) {
          const y = run.ground(s, side * 3.6) - 4.21
          put(concrete, s, side * 3.3, y - .3, 4.55, .56, 2.17)
          if (feature === 'rail') for (const dx of [-.88, .88]) put(iron, s, side * 3.65 + dx, y, .14, .21, 2.09)
        }
      }
      if (feature === 'roof' || feature === 'flyover') for (let j = 0; j < 4; j++) {
        const s = 153 + j * 10.5, y = run.ground(s, side * 5) - 5 + 3 * Math.sin(j * 2.3 + side)
        const x = side * 10
        if (feature === 'roof') {
          flats(s - 4.8, s + 4.8, x, 6.5, y, 17, 0)
          put(concrete, s, x, y, 6.67, .5, 9.8)
          put(tank, s, x, y + 1.16, 2.1, 2, 1.85)
          put(tank, s, x, y + 2.19, 1.46, .17, 1.4)
          put(iron, s + 2, x + side, y + 2.21, .065, 4.2, .065)
          for (const h of [3.72, 4.12]) put(iron, s + 2, x + side, y + h, 1.65, .065, .065)
        } else {
          put(concrete, s, x, y - 8, 1.45, 16, 2.1)
          put(concrete, s, x, y, 5.1, 1.24, 5.4, .11 * side)
          for (const dz of [-3, 3]) for (let i = -1; i < 2; i++) put(iron, s + dz, x + i, y, .11, .13, 1.92)
        }
      }
    }
  }

  function tunnelMouth(run: Run) {
    const beam = run.things.find(o => o.kind === 'arch' && o.s > 190 && o.s < 240)
    if (!beam) return
    for (let i = 0; i < 9; i++) {
      const s = beam.s + 4 * i, y = run.ground(s, 0)
      put(lining, s, 0, y + 11, 10, 1.6, 4.4)
      for (const side of [-1, 1]) {
        put(lining, s, side * 7.4, y + 2.6, 2.2, 11, 4.3)
        put(lining, s, side * 5.95, y + 9.32, 2, 5.4, 4.34, side * .67)
        put(concrete, s - 1.76, side * 6.43, y + 2.98, .87, 9.2, .48)
        put(light, s - 1.76, side * 5.94, y + 5.4, .19, .31, 1.56, 0, i % 3 ? 0xffcd74 : 0x8effec)
        if (i === 0) {
          put(concrete, s - 2.14, side * 7.7, y + 4.52, 2.89, 12, .94)
          for (let j = 0; j < 6; j++) put(light, s - 2.68, side * 6.8, y + 1 + j, 1.05, .48, .14, -.45 * side, 0xffa62e)
        }
      }
    }
  }

  const ties = new T.InstancedMesh(box, street.materials.Dark, 74)
  ties.frustumCulled = false
  group.add(ties)
  const current = new T.Mesh(new T.PlaneGeometry(42, 50).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, noise: { value: noise } },
    vertexShader: `varying vec2 p; void main(){
      p=position.xz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader: `uniform float clock; uniform sampler2D noise; varying vec2 p;
      void main(){
        vec2 q=p*vec2(.045,.1)+vec2(clock*.24,0.);
        float n=texture2D(noise,q).r+texture2D(noise,q*1.83+clock*.11).g;
        float froth=smoothstep(1.08,1.38,n);
        gl_FragColor=vec4(mix(vec3(.014,.046,.052)+vec3(.013,.055,.061)*n,vec3(.44,.72,.71),froth*.74),1.);
        #include <colorspace_fragment>
      }`,
  }))
  group.add(current)
  let previous: Run['things'] | undefined
  return (run: Run, clock: number) => {
    const feature = run.segment?.feature
    const bridgeVisible = !!run.fork && run.at > entry - 84 && run.at < exit + 16
    const tunnelVisible = feature === 'tunnel' && run.at > 128 && run.at < 263
    group.visible = !!feature && (bridgeVisible || tunnelVisible)
    if (!group.visible) return
    if (run.things !== previous) {
      previous = run.things
      for (const mesh of batches) mesh.count = 0
      if (run.fork) span(run)
      if (feature === 'tunnel') tunnelMouth(run)
      for (const mesh of batches) {
        mesh.visible = mesh.count > 0
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
    }
    const riverBanks = run.level === 25 || run.level === 26 || run.level === 29
    current.visible = bridgeVisible && !riverBanks && (feature === 'canyon' || feature === 'river')
    if (current.visible) {
      current.position.set(bend(gap), run.ground(gap, 0) - (feature === 'river' ? 7 : 14), -gap)
      current.material.uniforms.clock.value = clock
    }
    ties.visible = bridgeVisible && feature === 'rail'
    if (ties.visible) {
      ties.count = 0
      for (let s = entry + clock * 14 % 1.2; s < exit; s += 1.2) {
        for (const side of [-1, 1]) put(ties, s, side * 3.65, run.ground(s, side * 3.65) - 4.25, 2.8, .15, .32)
      }
      ties.instanceMatrix.needsUpdate = true
    }
  }
}
