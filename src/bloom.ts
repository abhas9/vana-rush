import * as T from 'three'

const quad = 'varying vec2 p; void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}'

// Glow and light shafts, added over the finished frame. The scene itself is never re-encoded, so
// turning this off on a slower device changes nothing but the glow.
export function createBloom(renderer: T.WebGLRenderer) {
  const size = new T.Vector2()
  let frame: T.FramebufferTexture | undefined
  const target = () => new T.WebGLRenderTarget(4, 4, { depthBuffer: false })
  const near = [target(), target()], far = [target(), target()], shafts = target()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new T.Scene()
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2))
  mesh.frustumCulled = false
  scene.add(mesh)
  function pass(uniforms: Record<string, T.IUniform>, fragmentShader: string, add = false) {
    return new T.ShaderMaterial({ uniforms, vertexShader: quad, fragmentShader: `varying vec2 p;\n${fragmentShader}`,
      depthTest: false, depthWrite: false, transparent: add, blending: add ? T.AdditiveBlending : T.NoBlending })
  }
  const source = { value: null as T.Texture | null }, texel = { value: new T.Vector2() }
  const bright = pass({ source, texel }, `uniform sampler2D source; uniform vec2 texel;
    void main(){
      vec3 c=.25*(texture2D(source,p+texel).rgb+texture2D(source,p-texel).rgb
        +texture2D(source,p+vec2(texel.x,-texel.y)).rgb+texture2D(source,p+vec2(-texel.x,texel.y)).rgb);
      // Judge by brightness as the eye sees it, so yellow fields and pale skies stay as painted.
      float l=dot(c,vec3(.3,.59,.11));
      float vivid=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
      gl_FragColor=vec4(c*max(smoothstep(.86,1.,l),.55*smoothstep(.93,1.,c.r)*smoothstep(.5,.8,vivid)*(1.-smoothstep(.62,.7,c.g))),1.);
    }`)
  const step = { value: new T.Vector2() }
  const blur = pass({ source, step }, `uniform sampler2D source; uniform vec2 step;
    void main(){
      vec3 c=texture2D(source,p).rgb*.2270;
      c+=(texture2D(source,p+step*1.385).rgb+texture2D(source,p-step*1.385).rgb)*.3162;
      c+=(texture2D(source,p+step*3.231).rgb+texture2D(source,p-step*3.231).rgb)*.0703;
      gl_FragColor=vec4(c,1.);
    }`)
  const sun = { value: new T.Vector2() }
  const rays = pass({ source, sun }, `uniform sampler2D source; uniform vec2 sun;
    void main(){
      vec2 d=(sun-p)/20.; vec2 q=p; vec3 c=vec3(0.); float w=1.;
      for(int i=0;i<20;i++){ q+=d; c+=texture2D(source,q).rgb*w; w*=.93; }
      float fall=1.-smoothstep(.1,1.05,length((sun-p)*vec2(1.5,1.)));
      gl_FragColor=vec4(c*.085*fall,1.);
    }`)
  const a = { value: null as T.Texture | null }, b = { value: null as T.Texture | null }, c = { value: null as T.Texture | null }
  const strength = { value: new T.Vector2(1, 0) }
  const mix = pass({ a, b, c, strength }, `uniform sampler2D a,b,c; uniform vec2 strength;
    void main(){
      vec3 g=texture2D(a,p).rgb*.34+texture2D(b,p).rgb*.42;
      // Never let the glow wash out the road: it tops out well short of white.
      vec3 sum=g*strength.x+texture2D(c,p).rgb*strength.y;
      gl_FragColor=vec4(sum/(1.+sum*1.1),1.);
    }`, true)
  function draw(material: T.Material, output: T.WebGLRenderTarget | null) {
    mesh.material = material
    renderer.setRenderTarget(output)
    renderer.render(scene, camera)
  }
  function soften(pair: T.WebGLRenderTarget[], first: T.Texture) {
    source.value = first
    step.value.set(1 / pair[0].width, 0)
    draw(blur, pair[1])
    source.value = pair[1].texture
    step.value.set(0, 1 / pair[0].height)
    draw(blur, pair[0])
  }
  // `light` is the sun or moon in screen space, 0 to 1, with its strength in z.
  return (light: T.Vector3, amount: number) => {
    renderer.getDrawingBufferSize(size)
    if (!frame || frame.image.width !== size.x || frame.image.height !== size.y) {
      frame?.dispose()
      frame = new T.FramebufferTexture(size.x, size.y)
      frame.minFilter = frame.magFilter = T.LinearFilter
      for (const [list, k] of [[near, 4], [far, 10], [[shafts], 4]] as const) {
        for (const t of list) t.setSize(Math.max(2, size.x / k | 0), Math.max(2, size.y / k | 0))
      }
    }
    const shadows = renderer.shadowMap.autoUpdate, clear = renderer.autoClear
    renderer.shadowMap.autoUpdate = false
    renderer.copyFramebufferToTexture(frame)
    renderer.autoClear = false
    source.value = frame
    texel.value.set(1.5 / size.x, 1.5 / size.y)
    draw(bright, near[1])
    const shining = light.z > .01
    if (shining) {
      source.value = near[1].texture
      sun.value.set(light.x, light.y)
      draw(rays, shafts)
    }
    source.value = near[1].texture
    step.value.set(0, 1 / near[0].height)
    draw(blur, near[0])
    soften(far, near[0].texture)
    soften(near, near[0].texture)
    a.value = near[0].texture
    b.value = far[0].texture
    c.value = shafts.texture
    strength.value.set(amount, shining ? light.z : 0)
    draw(mix, null)
    renderer.autoClear = clear
    renderer.shadowMap.autoUpdate = shadows
  }
}
