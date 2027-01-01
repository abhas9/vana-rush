import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { loadMurge } from './murgeArt'
import type { Biome } from './safar'

// In upgrade order. Even with no upgrades, every encounter has a complete texture set.
const files = {
  hide: 'rex-color', mud: 'mud', scales: 'rex-detail', 'sky-delhi': 'sky-delhi', 'road-delhi': 'road-delhi',
  'sky-shivalik': 'sky-shivalik', 'road-shivalik': 'road-shivalik', 'kit-walls': 'kit-walls', 'kit-props': 'kit-props', 'kit-signs': 'kit-signs',
  sal: 'sal', plank: 'plank', carving: 'carving', feather: 'feather', dhal: 'dhal', lotusbeam: 'lotusbeam',
  detail: 'mud-normal', leaves: 'groundcover', pebbles: 'pebbles', marigold: 'marigold', silk: 'silk',
  basalt: 'basalt', rock: 'rock', creeper: 'creeper', banyan: 'banyan', bark: 'bark', palm: 'palm',
  'kit-concrete': 'kit-concrete', 'kit-rust': 'kit-rust', 'kit-plaster': 'kit-plaster', 'kit-brick': 'kit-brick', 'kit-stone': 'kit-stone', tuft: 'tuft', bloom: 'bloom', leaf: 'leaf', relief: 'relief', beamNormal: 'lotusbeam-n',
  stoneNormal: 'basalt-n', grain: 'plank-n', dhalNormal: 'dhal-n',
  roughness: 'rex-rough', freckles: 'freckles', rosette: 'rosette', petals: 'petals',
  vermilion: 'vermilion', arrows: 'arrows', goldleaf: 'goldleaf', markings: 'rex-markings', powder: 'gulal', past: 'past',
  smash: 'kit-smash',
  slab: 'kit-slab', alloy: 'kit-alloy', canvas: 'kit-canvas', marble: 'kit-marble',
}
const full = new Set(['roughness', 'freckles', 'rosette', 'petals', 'vermilion', 'arrows', 'goldleaf', 'markings', 'powder', 'past',
  'smash', 'slab', 'alloy', 'canvas', 'marble'])

export function skyKey(place: Biome, level: number) {
  return place === 'narmada' && level < 29 ? 'sky-valley' : `sky-${place}`
}

function url(file: string) {
  return new URL(file, document.baseURI).href
}

// One dropped connection must not cost the whole game. Try three times, waiting a little longer each time.
async function persist<T>(load: () => Promise<T>): Promise<T> {
  for (let wait = 350; ; wait *= 3) {
    try { return await load() } catch (error) {
      if (wait > 3000) throw error
      await new Promise(resolve => setTimeout(resolve, wait))
    }
  }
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
  return (await persist(() => loader.loadAsync(url(file)))).scene
}

// Colour maps are sRGB. Everything named here is data.
function prepare(name: string, tex: T.Texture, low: boolean) {
  if (!['detail', 'scales', 'roughness', 'relief', 'grain', 'markings', 'powder'].includes(name) && !name.endsWith('Normal')) {
    tex.colorSpace = T.SRGBColorSpace
  }
  if (name.startsWith('road-')) tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.anisotropy = low ? 2 : name.startsWith('road-') ? 8 : 4
  return tex
}

export async function starter(low: boolean, progress: (ratio: number) => void) {
  const entries = Object.entries(files)
  let ready = 0
  const done = () => progress(++ready / (entries.length + 4))
  const maps: Record<string, T.Texture> = {}
  const loader = new T.TextureLoader()
  const [model, carvings, street, murge] = await Promise.all([
    mesh('rex-phone.glb').finally(done), mesh('carvings.glb').finally(done), mesh('street.glb').finally(done), persist(() => loadMurge(low, url)).finally(done),
    ...entries.map(async ([name, file]) => {
      const tex = await persist(() => loader.loadAsync(url(`${full.has(name) ? '' : 'start/'}${file}.webp`)))
      maps[name] = prepare(name, tex, low)
      done()
    }),
  ])
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  const economy = connection?.saveData || connection?.effectiveType?.includes('2g')
  const pending = entries.filter(([key]) => !full.has(key)).slice(0, economy ? 0 : low ? 8 : entries.length)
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
  const requests = new Map<string, Promise<void>>()
  // The pooled panels keep this texture reference across level changes.
  maps.prints = maps['kit-plaster'].clone()
  // A chapter's sky and road. The small version arrives first; the sharp one joins the upgrade queue.
  function want(place: Biome, level: number) {
    const keys = [skyKey(place, level), `road-${place}`]
    if (place === 'highway' || place === 'indore' || level === 17) keys.push('kit-prints')
    return Promise.all(keys.map(key => {
      if (maps[key]) return
      let request = requests.get(key)
      if (!request) {
        const prints = key === 'kit-prints'
        request = persist(() => loader.loadAsync(url(`${prints ? '' : 'start/'}${key}.webp`))).then(tex => {
          if (prints) {
            // The picker may already have drawn the smaller fallback.
            maps.prints.dispose()
            maps.prints.copy(prepare(key, tex, low))
          } else {
            maps[key] = prepare(key, tex, low)
            if (!economy) pending.unshift([key, key])
          }
        }).catch(() => { requests.delete(key) /* Neighbouring art stays up; the next request retries. */ })
        requests.set(key, request)
      }
      return request
    }))
  }
  return { model, carvings, street, murge, maps, upgrade, want }
}
