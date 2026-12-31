import * as T from 'three'
import { type Atmosphere, valleyShader } from './atmosphere'

export function prepareKit(root: T.Group, maps: Record<string, T.Texture>) {
  const materials = {
    Stone: new T.MeshStandardMaterial({ map: maps.carving, normalMap: maps.relief, roughness: 0.88 }),
    Frieze: new T.MeshStandardMaterial({ map: maps.lotusbeam, normalMap: maps.beamNormal, roughness: 0.76 }),
    Basalt: new T.MeshStandardMaterial({ map: maps.basalt, normalMap: maps.stoneNormal, roughness: 0.86 }),
    Iron: new T.MeshStandardMaterial({
      map: maps.basalt, normalMap: maps.stoneNormal, metalness: 0.42, roughness: 0.37, color: 0xbecadd,
    }),
    Brass: new T.MeshStandardMaterial({
      color: 0xeaa34a, metalness: 0.48, roughness: 0.36, bumpMap: maps.basalt, bumpScale: 0.022,
    }),
    Wood: new T.MeshStandardMaterial({ map: maps.plank, normalMap: maps.grain, roughness: 0.86 }),
    Rope: new T.MeshStandardMaterial({ map: maps.silk, color: 0xffebcb, bumpMap: maps.plank, bumpScale: 0.094 }),
  }
  for (const mat of Object.values(materials)) {
    for (const tex of [mat.map, mat.normalMap]) {
      if (!tex) continue
      tex.wrapS = tex.wrapT = T.RepeatWrapping
      tex.flipY = false
    }
  }
  root.traverse(obj => {
    if (!(obj instanceof T.Mesh)) return
    const name = obj.material.name as keyof typeof materials
    obj.material.dispose()
    obj.material = materials[name]
    obj.castShadow = obj.receiveShadow = true
  })
  function piece(name: string) {
    return root.getObjectByName(name)!
  }
  return { piece, ...materials }
}

export type Kit = ReturnType<typeof prepareKit>

// The six-pixel gutters in tools/art/smash.py keep adjacent finishes apart
// when the whole row is visible and the renderer samples a smaller mip.
const tiles = ['clay', 'melon', 'tank', 'wicker', 'bamboo', 'jute', 'brass', 'powder', 'plank', 'trim', 'metal', 'flower'] as const
export type PropTile = typeof tiles[number]
export function propTile(g: T.BufferGeometry, tile: PropTile) {
  const index = tiles.indexOf(tile)
  const u = index % 4, v = 2 - Math.floor(index / 4)
  const uv = g.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (u + (6 + uv.getX(i) * 244) / 256) / 4, (v + (6 + uv.getY(i) * 244) / 256) / 3)
  }
  return g
}

// Fade distant geometry into the exact same part of the panorama that it covers.
export function horizon(scene: T.Scene, sky: T.ShaderMaterial, air: Atmosphere) {
  const seen = new Set<T.Material>()
  scene.traverse(mesh => {
    if (!(mesh instanceof T.Mesh) || mesh instanceof T.SkinnedMesh) return
    const mat = mesh.material
    if (mat.transparent || mat.isShaderMaterial || !mat.fog || seen.has(mat)) return
    seen.add(mat)
    const prepare = mat.onBeforeCompile.bind(mat)
    const previousKey = mat.customProgramCacheKey()
    mat.onBeforeCompile = (shader: T.WebGLProgramParametersWithUniforms, renderer: T.WebGLRenderer) => {
      prepare(shader, renderer)
      Object.assign(shader.uniforms, air.uniforms)
      shader.uniforms.horizonView = sky.uniforms.view
      shader.uniforms.daylight = sky.uniforms.moon
      shader.uniforms.dusk = sky.uniforms.dusk
      shader.vertexShader = 'varying vec3 projected;\n' + shader.vertexShader.replace(
        '#include <fog_vertex>', '#include <fog_vertex>\nprojected = gl_Position.xyw;')
      shader.fragmentShader = `
        ${valleyShader}
        uniform vec3 horizonView;
        uniform float daylight, dusk;
        varying vec3 projected;
      ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
        ${mat.userData.overhead ? `
          float pixel = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.00584))));
          if (smoothstep(2.8,5.1,vFogDepth) <= pixel) discard;
        ` : ''}
        float horizonFade = smoothstep(51., 82., vFogDepth);
        ${mat.isMeshBasicMaterial && mat.map && !mat.userData.lamp ? `
          float glow = dot(outgoingLight, vec3(.28,.6,.12));
          outgoingLight = mix(outgoingLight, outgoingLight*vec3(.37,.79,.81)+vec3(.002,.027,.035),weather.x);
          outgoingLight = mix(outgoingLight, outgoingLight*vec3(1.24,.51,.28)+vec3(.03,.006,.013), weather.y);
          outgoingLight = mix(outgoingLight, outgoingLight*vec3(1.25,.83,.74)+vec3(.065,.029,.037),weather.w);
          outgoingLight = mix(outgoingLight, vec3(.004,.011,.038)+outgoingLight*vec3(.092,.15,.33)
            +glow*mix(vec3(.03,.056,.13),vec3(0.,.39,.34),scenery.z),weather.z);
        ` : ''}
        if (horizonFade > 0.) {
          vec2 screenUV = .5 * projected.xy / projected.z;
          vec2 uv = vec2(.5, .53) + horizonView.xy + screenUV * vec2(horizonView.z, .91);
          vec3 distant = panorama(uv) * mix(vec3(1.),vec3(.18,.2,.55),dusk);
          distant = paintValley(distant,uv,screenUV+.5);
          outgoingLight = mix(outgoingLight, distant, horizonFade);
        }
        if (ripple.y > 0.) {
          // A shell of colour runs outwards through everything it passes.
          float shell = vFogDepth-ripple.x;
          float band = exp(-shell*shell*(shell>0.?.35:.011))*ripple.y;
          outgoingLight = mix(outgoingLight,dot(outgoingLight,vec3(.3,.55,.15))*prism(ripple.z+shell*.035)*2.3+prism(ripple.z+.2)*.07,band*.8);
        }
        outgoingLight *= mix(vec3(1.), vec3(.77,1.03,1.17), daylight);
        #include <opaque_fragment>
      `).replace('#include <fog_fragment>', `
        float mist = 1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, mist * (1.-horizonFade));
      `)
    }
    mat.customProgramCacheKey = () => previousKey + (mat.userData.overhead ? 'overhead' : mat.userData.lamp ? 'lamp' : 'landscape')
  })
}
