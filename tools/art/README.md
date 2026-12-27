# Street kit

Everything beside the road in Safar comes from one model file, `public/street.glb`, and a few shared textures. These scripts rebuild them. You don't need them to run the game.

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

House rules: no place of worship, deity, scripture, flag or state emblem is ever ruined, breakable, an obstacle or underfoot. No real brands.
