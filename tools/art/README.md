# Street kit

Safar combines `public/street.glb` with instanced sets in `src/routeArt.ts`, `cityArt.ts`, `highwayArt.ts`, `marketArt.ts` and `landscapeArt.ts`. These scripts rebuild the shared assets. You don't need them to run the game.

1. Put the source files in a work folder outside the repository:
   - `raw/sk/<name>/<name>.glb`: the Sketchfab models listed in `public/credits.txt` (the truck is `raw/sk/truck/full.glb`)
   - `raw/ph/<asset>/Diffuse.jpg`: the 1K Poly Haven textures named in `textures.py`
   - `art/sky`, `art/wall`: the paintings
   - `art/banyan.png`: a cut-out render of the banyan model
   - `art/signs.png`: `signs.html` rendered at 1024 px with the Hind and Rozha One fonts, then weathered
2. Create an empty `kit` folder there and run `tools/art/build.sh WORK all`. Leave out `all` to rebuild only the structures.
3. Run `python3 tools/art/textures.py WORK public`. It needs Pillow.

| File | Does |
| --- | --- |
| `vehicles.py` | Welds, reduces, rusts and bakes each scanned model into one texture tile |
| `structures.py` | Builds flats, bazaar, station, stepwell, metro, signs and pylons from scratch |
| `assemble.py` | Packs every piece into one file with shared materials |
| `textures.py` | Packs the atlases, roads and skies, with a small first-load version of each |
| `smash.py` | Rebuilds `kit-smash.webp` from the shipped surfaces and hand-drawn patterns. Run `python3 tools/art/smash.py public` with Pillow and NumPy. Tile order and padding match `propTile` in `src/materials.ts`. |
| `route_prints.py` | Rebuilds the 12-tile `kit-prints.webp` and both sizes of the mast-free `sky-valley.webp` from the shipped art. Run `python3 tools/art/route_prints.py` from the repo root with NumPy and Pillow with libraqm. Defaults to macOS Kohinoor Devanagari and Arial Bold. To substitute local fonts, pass the Devanagari and Latin font paths in that order. |
| `route_surfaces.py` | Bakes `kit-slab`, `kit-alloy`, `kit-canvas` and `kit-marble` from the shipped rock, basalt, concrete, plaster and rust maps. Run `python3 tools/art/route_surfaces.py` from the repo root with NumPy and Pillow. The render materials in `src/routeArt.ts` set the repeat distance in metres. |
| `murga.py` | Builds the three chickens in Blender: village, half dinosaur, and bones |
| `murga_paint.py` | Paints them and packs `murga.bin` and `murga.webp`, with a small phone version of each. Needs Pillow and NumPy. |

`../sound/murga.py` packs the chicken sounds into `murga.mp3` and puts the radio voice through a small speaker.

House rules: no place of worship, deity, scripture, flag or state emblem is ever ruined, breakable, an obstacle or underfoot. No real brands.
