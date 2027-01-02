import * as T from 'three'
import { Prologue } from './prologue'
import { bend, type Run } from './run'
import { propTile } from './materials'

const { smoothstep } = T.MathUtils

// Trees, termite mounds and boulders from the runner's own time, and the sky coming down on them.
export function createPast(scene: T.Object3D, maps: Record<string, T.Texture>, stone: T.BufferGeometry, rock: T.Material, glow: T.Texture) {
  const group = new T.Group()
  group.visible = false
  scene.add(group)
  const tint = new T.Color(), pose = new T.Object3D()
  function batch(geometry: T.BufferGeometry, material: T.Material, count = 90, shadow = true) {
    const mesh = new T.InstancedMesh(geometry, material, count)
    mesh.setColorAt(0, tint)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.castShadow = shadow
    mesh.count = 0
    group.add(mesh)
    return mesh
  }
  const trunk = new T.CylinderGeometry(.2, .42, 7.2, 9, 5).translate(0, 3.6, 0)
  const p = trunk.attributes.position
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + .34 * Math.sin(p.getY(i) * .5))
  trunk.computeVertexNormals()
  const mound = new T.LatheGeometry([[1, 0], [.82, .42], [.74, .9], [.5, 1.36], [.46, 1.78], [.24, 2.3], [.12, 2.72], [0, 2.8]]
    .map(([r, y]) => new T.Vector2(r, y)), 13)
  const m = mound.attributes.position
  for (let i = 0; i < m.count; i++) {
    const swell = 1 + .16 * Math.sin(m.getY(i) * 5 + Math.atan2(m.getZ(i), m.getX(i)) * 3)
    m.setX(i, m.getX(i) * swell)
    m.setZ(i, m.getZ(i) * swell)
  }
  mound.computeVertexNormals()
  const trunks = batch(trunk, new T.MeshStandardMaterial({ map: maps.bark, roughness: .9 }))
  const mounds = batch(propTile(mound, 'clay'), new T.MeshStandardMaterial({ map: maps.smash, bumpMap: maps.smash, bumpScale: .04, roughness: .92 }))
  const boulders = batch(stone, rock)
  const crowns = batch(new T.PlaneGeometry(6.4, 5.4).translate(0, 7, 0), new T.MeshLambertMaterial({
    map: maps.palm, alphaTest: .42, side: T.DoubleSide,
  }), 180, false)
  const flame = new T.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })
  const fires = batch(new T.PlaneGeometry(), flame, 40, false)

  return {
    update(run: Run, clock: number, reduced: boolean) {
      group.visible = run instanceof Prologue
      if (!(run instanceof Prologue)) return
      for (const mesh of [trunks, mounds, boulders, crowns, fires]) mesh.count = 0
      const put = (mesh: T.InstancedMesh, colour: number) => {
        if (mesh.count >= mesh.instanceMatrix.count) return
        pose.updateMatrix()
        mesh.setMatrixAt(mesh.count, pose.matrix)
        mesh.setColorAt(mesh.count++, tint.setHex(colour))
      }
      for (const { kind, s, x, size, hit } of run.ruins) {
        const gap = s - run.at
        if (gap < -9) continue
        if (gap > 84) break
        const age = hit < 0 ? 0 : run.time - hit
        if (kind !== 'tree' && age > 0) continue
        const rise = smoothstep(84 - gap, 0, 9)
        pose.position.set(bend(s) + x, run.ground(s, x) - .12, -s)
        pose.rotation.set(0, s * 2.4, 0)
        pose.scale.setScalar(size * rise)
        if (kind === 'tree') {
          // Snapped at the foot and thrown outwards.
          const fall = Math.min(1, age / .62)
          if (fall >= 1 && age > 1.3) continue
          pose.rotation.set(-.5 * fall, 0, -Math.sign(x) * 1.5 * fall * fall, 'ZXY')
          pose.position.y += age ? .9 * Math.sin(Math.PI * fall) : 0
          put(trunks, 0xd8b490)
          const lean = pose.rotation.clone()
          for (const turn of [.4, 1.97]) {
            pose.rotation.copy(lean)
            pose.rotateY(turn + s)
            put(crowns, 0xc9b58c)
          }
        } else if (kind === 'mound') put(mounds, 0xe8b48c)
        else {
          pose.position.y += .7 * size
          pose.scale.multiplyScalar(1.25)
          put(boulders, 0xc9a184)
        }
      }
      if (!reduced) for (const { s, x, lands, down } of run.meteors) {
        if (lands === Infinity) continue
        const u = 1 - (lands - run.time) / 1.05, after = run.time - lands
        if (after > .7) continue
        const side = Math.sign(x), y0 = run.ground(s, Math.max(-6, Math.min(6, x)))
        pose.rotation.set(0, 0, 0)
        if (!down) for (let i = 0; i < 7; i++) {
          // Head and tail along the same slant.
          const lag = i * .045, v = Math.max(0, u - lag), h = (1 - v) * 44
          pose.position.set(bend(s) + x + side * h * .55, y0 + 1 + h, -s - h * .5)
          pose.scale.setScalar(i ? 5.2 - i * .55 : 3.6)
          put(fires, i ? [0xff8a1e, 0xf2590d, 0xb3310c][Math.min(2, i >> 1)] : 0xfff0c0)
        } else {
          pose.position.set(bend(s) + x, y0 + 1.6, -s)
          pose.scale.set(17 * Math.sqrt(after / .7) + 4, 10 * Math.sqrt(after / .7) + 4, 1)
          put(fires, tint.setHex(0xff7a1c).multiplyScalar(1 - after / .7).getHex())
        }
      }
      for (const mesh of [trunks, mounds, boulders, crowns, fires]) {
        mesh.visible = mesh.count > 0
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true
      }
      flame.opacity = .92 + .08 * Math.sin(clock * 40)
    },
  }
}
