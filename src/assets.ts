import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// In upgrade order. Even with no upgrades, every encounter has a complete texture set.
const files = {
  hide: 'rex-color', mud: 'mud', peaks: 'vana', scales: 'rex-detail', elephant: 'elephant',
  sal: 'sal', plank: 'plank', carving: 'carving', feather: 'feather', dhal: 'dhal', lotusbeam: 'lotusbeam',
  detail: 'mud-normal', leaves: 'groundcover', pebbles: 'pebbles', marigold: 'marigold', silk: 'silk',
  basalt: 'basalt', rock: 'rock', creeper: 'creeper', tower: 'tower', bark: 'bark', palm: 'palm',
  rangoli: 'rangoli', tuft: 'tuft', bloom: 'bloom', leaf: 'leaf', relief: 'relief', beamNormal: 'lotusbeam-n',
  stoneNormal: 'basalt-n', grain: 'plank-n', dhalNormal: 'dhal-n',
  roughness: 'rex-rough', freckles: 'freckles', rosette: 'rosette', petals: 'petals',
  vermilion: 'vermilion', arrows: 'arrows', goldleaf: 'goldleaf', markings: 'rex-markings', powder: 'gulal',
}
const full = new Set(['roughness', 'freckles', 'rosette', 'petals', 'vermilion', 'arrows', 'goldleaf', 'markings', 'powder'])

function url(file: string) {
  return new URL(file, document.baseURI).href
}

export function loadValleyLights() {
  return new T.TextureLoader().load(url('valley-lights.webp'))
}

async function mesh(file: string) {
  const loader = new GLTFLoader()
  if (import.meta.env.PROD && typeof DecompressionStream !== 'undefined') {
    try {
      const response = await fetch(url(`start/${file}.gz`))
      if (response.ok) {
        let data = await response.arrayBuffer()
        if (new Uint8Array(data)[0] === 0x1f) {
          const unpack = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
          data = await new Response(unpack).arrayBuffer()
        }
        return (await loader.parseAsync(data, '')).scene
      }
    } catch { /* Fall back to the original GLB on hosts that mishandle gzip files. */ }
  }
  return (await loader.loadAsync(url(file))).scene
}

export async function starter(low: boolean, progress: (ratio: number) => void) {
  const entries = Object.entries(files)
  let ready = 0
  const done = () => progress(++ready / (entries.length + 2))
  const maps: Record<string, T.Texture> = {}
  const loader = new T.TextureLoader()
  const [model, carvings] = await Promise.all([
    mesh('rex-phone.glb').finally(done), mesh('carvings.glb').finally(done),
    ...entries.map(async ([name, file]) => {
      const tex = await loader.loadAsync(url(`${full.has(name) ? '' : 'start/'}${file}.webp`))
      if (!['detail', 'scales', 'roughness', 'relief', 'grain', 'markings', 'powder'].includes(name) && !name.endsWith('Normal')) {
        tex.colorSpace = T.SRGBColorSpace
      }
      tex.anisotropy = low ? 2 : 4
      maps[name] = tex
      done()
    }),
  ])
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  const economy = connection?.saveData || connection?.effectiveType?.includes('2g')
  const pending = entries.filter(([key]) => !full.has(key)).slice(0, economy ? 0 : low ? 5 : entries.length)
  let busy = false
  let swap: (() => void) | undefined
  let desktop = !low && !economy
  async function imageFor(key: string, file: string) {
    const path = url(`${file}.webp`)
    if (!window.createImageBitmap) {
      const image = await new T.ImageLoader().loadAsync(path)
      await image.decode()
      return image
    }
    const response = await fetch(path)
    if (!response.ok) throw new Error('Optional detail unavailable')
    return createImageBitmap(await response.blob(), {
      imageOrientation: maps[key].flipY ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none',
    })
  }

  function upgrade(renderer: T.WebGLRenderer, replace: (root: T.Group) => void, safe: boolean) {
    if (document.hidden) return
    if (swap) {
      if (safe) { swap(); swap = undefined }
      return
    }
    if (busy) return
    const next = pending.shift()
    if (next) {
      const [key, file] = next
      busy = true
      imageFor(key, file).then(image => {
        swap = () => {
          const tex = maps[key]
          tex.dispose()
          tex.source = new T.Source(image)
          tex.needsUpdate = true
          renderer.initTexture(tex)
        }
      }).catch(() => { /* The starter texture remains valid. */ }).finally(() => { busy = false })
    } else if (desktop) {
      desktop = false
      busy = true
      new GLTFLoader().loadAsync(url('rex-desktop.glb')).then(asset => {
        swap = () => replace(asset.scene)
      }).catch(() => { /* Keep the lighter rig. */ }).finally(() => { busy = false })
    }
  }
  return { model, carvings, maps, upgrade }
}
