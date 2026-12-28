import * as T from 'three'
import { bend, ground, heading, length, type Run } from './run'
import { Tutorial } from './tutorial'
import { levelsPerChapter, levels } from './levels'

const { smoothstep } = T.MathUtils
export const arrival = 1.2

// A tear in time: a spinning rim of light around a glimpse of the other side.
export function createPortal(scene: T.Scene, glow: T.Texture, view: T.Texture) {
  const group = new T.Group()
  group.visible = false
  const uniforms = { clock: { value: 0 }, open: { value: 0 }, view: { value: view } }
  const disc = new T.Mesh(new T.PlaneGeometry(13, 13), new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    vertexShader: 'varying vec2 p; void main(){p=(uv-.5)*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p; uniform float clock, open; uniform sampler2D view;
      float wave(float a,float r){return sin(a*3.+r*9.-clock*2.6)*.5+sin(a*7.-r*14.+clock*3.7)*.3+sin(a*13.+clock*5.1)*.2;}
      void main(){
        float r=length(p)/max(.02,open), a=atan(p.y,p.x);
        float w=wave(a,r);
        float rim=.71+.026*w;
        float inside=1.-smoothstep(rim-.05,rim,r);
        float d=r-rim;
        float ring=exp(-d*d*(d>0.?170.:900.));
        float flare=exp(-max(0.,d)*7.5)*step(0.,d);
        float arms=pow(.5+.5*sin(a*5.+log(r+.05)*11.-clock*3.4),5.);
        vec2 bent=p/max(.02,open)*(.56+.1*r*r)+.006*vec2(sin(p.y*17.+clock*2.),cos(p.x*15.-clock*1.7));
        vec3 beyond=texture2D(view,bent+.5).rgb*(1.2-.35*r);
        vec3 teal=vec3(.05,.86,.92), gold=vec3(1.,.62,.16);
        vec3 light=mix(teal,gold,smoothstep(-.35,.75,w+sin(a+clock*.7)*.5));
        vec3 c=beyond*inside+light*(ring*2.4+arms*inside*smoothstep(.36,.7,r)*.85+flare*(.35+.6*arms));
        c+=vec3(.9,1.,.95)*ring*ring*1.6;
        float alpha=clamp(inside+ring+flare*.75*(.3+arms),0.,1.)*smoothstep(0.,.12,open)*(1.-smoothstep(.93,1.,length(p)));
        gl_FragColor=vec4(c,alpha);
        #include <colorspace_fragment>
      }`,
  }))
  disc.position.y = 3.7
  const pool = new T.Mesh(new T.PlaneGeometry(17, 13).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({
    map: glow, color: 0x29c9cf, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false,
  }))
  pool.position.y = .12
  const count = 150
  const positions = new T.BufferAttribute(new Float32Array(count * 3), 3)
  const dust = new T.BufferGeometry().setAttribute('position', positions)
  const sparks = new T.Points(dust, new T.PointsMaterial({
    map: glow, color: 0x9dfff2, size: .3, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false,
  }))
  sparks.frustumCulled = false
  sparks.position.y = 3.7
  group.add(pool, disc, sparks)
  scene.add(group)
  return {
    // Light that the portal throws on the runner, 0 to 1.
    update(run: Run, clock: number, reduced: boolean, idle: boolean) {
      // The camera stops inside the arrival disc while waiting for the first drag.
      const entry = run.chapter === 0 && run.distance < 60 && !(run instanceof Tutorial)
      const at = entry ? arrival : run.levelEnd + 4
      const ahead = at - run.distance
      // Within a chapter, let the next landmark show through the finish.
      // The last approach goes straight to the reunion, not back in time.
      const crossing = (run.level + 1) % levelsPerChapter === 0
      group.visible = run.safar && run.level < levels.length - 1 && (entry || ahead < 65)
      if (!group.visible) return 0
      disc.visible = entry || crossing
      const s = ((at % length) + length) % length
      const rise = run.lift(s, 0, Math.floor(at / length) !== run.lap)
      const open = entry ? idle ? 1 : 1 - smoothstep(-ahead, 16, 42) : smoothstep(-ahead, -58, -28)
      uniforms.open.value = open
      if (!entry && crossing) uniforms.open.value = smoothstep(-ahead, -29, -10)
      uniforms.clock.value = reduced ? 0 : clock
      // The tear has to be taller than whoever is about to use it.
      group.scale.setScalar(entry ? 1 : 1 + .42 * (run.size - 1))
      group.position.set(bend(s), ground(s, 0) + rise - .25, -(at - run.lap * length))
      group.rotation.y = heading(s)
      if (idle) {
        // On the title screen the camera stands beside him, so the tear hangs on his far side.
        group.position.set(bend(run.at) - 5.2, ground(run.at, 0) - .1, -run.at + 1.7)
        group.rotation.y = 1.18
      }
      pool.material.opacity = open * (.6 + .1 * Math.sin(clock * 5))
      sparks.visible = !reduced
      if (sparks.visible) for (let i = 0; i < count; i++) {
        const life = (i * .618 + clock * (.16 + (i % 5) * .035)) % 1
        const angle = i * 2.4 + life * 2.8
        const radius = (4.4 + life * (1.2 + i % 4)) * open
        positions.setXYZ(i, Math.cos(angle) * radius, Math.sin(angle) * radius, Math.sin(i * 9.1) * .5 + life * (i % 3 - 1) * 1.5)
      }
      positions.needsUpdate = true
      sparks.material.opacity = open
      return uniforms.open.value * (1 - smoothstep(Math.abs(ahead), 3, 26))
    },
  }
}
