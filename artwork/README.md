# Rebuilding the artwork

The portfolio displays the astronaut poster and sky in `public/orbit` and the illustrations in `public/work`. The source files here are for revising the illustration. Run the commands from this directory in an isolated build copy because they replace the corresponding generated files.

## Current lossless artwork

Run the following from the repository root with Blender 4.3, a C++ compiler and Sharp available. These commands use a local build directory and replace the web artwork. The renderer writes a 3840 × 2560 sky, a 3072 × 3072 astronaut and 1800 × 1090 project renders. The exporter resizes each variant from the original pixels and encodes lossless WebP. The ResumeIQ illustration remains an SVG.

```sh
mkdir -p .cache/render
g++ -O3 -std=c++17 -DRAW artwork/orbit.cpp -o .cache/render/sky
.cache/render/sky 3840 .cache/render/sky.rgb
cd artwork
POSTER=1 blender -b -noaudio -P pilot.py
for project in city air eco
do
  POSTER=1 blender -b -noaudio -P work.py -- "$project"
done
cd ..
node artwork/posters.cjs
```

The optional arguments to `posters.cjs` are `sky`, `pilot`, `city`, `air` and `eco`. The older recipes below rebuild archived assets and may overwrite current files.

## Archived articulated GLB

Run `blender -b -noaudio -P export_pilot.py` from this directory. The equivalent Python environment used for this export was Python 3.11 with `bpy==4.3.0` and `numpy==1.26.4`. In that environment run `python export_pilot.py`. This writes `public/orbit/pilot.glb`. Set the environment variable `LITE=1` before a second run to generate `public/orbit/pilot-lite.glb`. The script evaluates a lower resolution copy of the suit generator in memory, omits the studio and reflection helpers, evaluates the modifiers and bakes short-range occlusion into vertex colours. The 24 rigid parts retain their joint origins. The custom `_SURFACE` attribute stores roughness, metallic response, the visor mask and emission. The portfolio uses the static poster. A general GLB viewer will show the base geometry and vertex colours.

## Archived astronaut and project illustrations

The original renders used Blender 4.3.2, Cycles on CPU and the bundled Inter Bold typeface. These Python scripts use Blender’s built-in modules. Each starts an empty Blender scene.

```sh
blender -b -noaudio -P pilot.py
node pack.cjs
blender -b -noaudio -P work.py -- city
blender -b -noaudio -P work.py -- air
blender -b -noaudio -P work.py -- eco
```

The original poster consists of eight separately rendered groups. The script casts camera rays into each group, sampling the first visible surface every six pixels in a 1248 × 1248 frame. It writes the full-size layers in `public/orbit/suit`, their projected bounds and pivots in `src/data/rig.json` and their packed depth samples in `public/orbit/pilot.bin`. Regenerate those three outputs together. The combined `pilot.webp` poster appears behind the interactive project bubbles.

The optional packing step requires Node.js and Sharp. Install the art dependency locally using `npm install --no-save --package-lock=false sharp` in the project root before running `node pack.cjs` from this directory. The packer checks the crop dimensions, creates the smaller mobile layers and composites the resting pose into the reduced-motion poster. It also updates the social card and repository banner. Install Inter on the rendering machine for matching lettering.


## Archived planet and sky

The procedural renderer uses C++17, OpenMP and libwebp. On Linux with GCC and the WebP development library installed, run the following commands.

```sh
g++ -O3 -std=c++17 -fopenmp orbit.cpp -lwebp -o orbit
./orbit 2250 ../public/orbit/earth.webp
./orbit 1200 ../public/orbit/earth-small.webp
```

The scene is illustrative. Cloud patterns, star positions and city lights are procedural.


## Archived project models

To rebuild the original gallery for reference, export geometry from the same Blender scenes by running this loop inside the artwork directory.

```sh
for model in city air eco
do
  EXPORT=1 blender -b -noaudio -P work.py -- "$model"
done
```

From the repository root run `node --import tsx artwork/page.mjs` to generate both ResumeIQ meshes. Edit its vector poster in `public/work/resumeiq.svg`.

Each mesh stores vertex and index counts, quantized vertex positions, normals, color and emission, then 16-bit triangle indices. Keep the gzip-compressed `.mesh` payload as binary data without a Content-Encoding header. The archived viewer unpacks it through DecompressionStream. The uncompressed `.lite.mesh` version provides a fallback. The old viewer extracts the edges for X-ray mode. No Blender runtime is needed in the browser.
