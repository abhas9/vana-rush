#!/bin/bash
# Rebuild the street kit and its textures. usage: tools/art/build.sh WORK   (see README.md for what WORK holds)
set -e
work=$1; here=$(cd "$(dirname "$0")" && pwd); public=$here/../../public; blender=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
if [ "$2" = all ]; then "$blender" -b --factory-startup --python "$here/vehicles.py" -- "$work/raw/sk" "$work/kit" | grep ^KIT; fi
"$blender" -b --factory-startup --python "$here/structures.py" -- "$work/kit" | grep -c ^KIT
"$blender" -b --factory-startup --python "$here/assemble.py" -- "$work/kit" "$work/kit/street-raw.glb" | grep ^KIT
npx --yes @gltf-transform/cli@4.5.1 quantize "$work/kit/street-raw.glb" "$public/street.glb" | tail -1
