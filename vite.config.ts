import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { defineConfig } from 'vite'

// Static hosts don't reliably compress GLBs. Generate the small first-play copies from the originals.
export default defineConfig({
  plugins: [{
    name: 'starter-meshes',
    apply: 'build',
    buildStart() {
      for (const file of ['rex-phone.glb', 'carvings.glb', 'street.glb']) {
        this.emitFile({
          type: 'asset', fileName: `start/${file}.gz`,
          source: gzipSync(readFileSync(`public/${file}`), { level: 9 }),
        })
      }
    },
  }],
})
