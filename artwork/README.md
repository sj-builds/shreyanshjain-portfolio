# Rebuilding the artwork

The browser uses the files already included in `public/orbit` and `public/work`. The source files here are for revising the illustration. Run the commands from this directory in an isolated build copy because they replace the corresponding generated files.

## Astronaut and project illustrations

The original renders used Blender 4.3.2, Cycles on CPU and the bundled Inter Bold typeface. These Python scripts use Blender’s built-in modules. Each starts an empty Blender scene.

```sh
blender -b -noaudio -P pilot.py
node pack.cjs
blender -b -noaudio -P work.py -- vault
blender -b -noaudio -P work.py -- city
blender -b -noaudio -P work.py -- air
blender -b -noaudio -P work.py -- eco
```

The suit consists of eight separately rendered groups. The script casts camera rays into each group, sampling the first visible surface every six pixels in a 1248 × 1248 frame. It writes the full-size layers in `public/orbit/suit`, their projected bounds and pivots in `src/data/rig.json` and their packed depth samples in `public/orbit/pilot.bin`. Regenerate those three outputs together. The lens and depth scale match `src/lib/scene.ts`. The small camera range avoids showing surfaces hidden in the original view.

The optional packing step requires Node.js and Sharp. Install the art dependency locally using `npm install --no-save --package-lock=false sharp` in the project root before running `node pack.cjs` from this directory. The packer checks the crop dimensions, creates the smaller mobile layers and composites the resting pose into the reduced-motion poster. It also updates the social card and repository banner. Install Inter on the rendering machine for matching lettering.

The timing curves in `src/lib/pose.ts` drive both the WebGL and browser animation paths. Change the shoulder, elbow or wrist values there to tune the wave.

## Planet and sky

The procedural renderer uses C++17, OpenMP and libwebp. On Linux with GCC and the WebP development library installed, run the following commands.

```sh
g++ -O3 -std=c++17 -fopenmp orbit.cpp -lwebp -o orbit
./orbit 2250 ../public/orbit/earth.webp
./orbit 1200 ../public/orbit/earth-small.webp
```

The scene is illustrative. Cloud patterns, star positions and city lights are procedural.


## Interactive models

The WebP files serve as posters and gallery images. Export interactive geometry from the same Blender scenes by running this loop inside the artwork directory.

```sh
for model in vault city air eco
do
  EXPORT=1 blender -b -noaudio -P work.py -- "$model"
done
```

Each mesh stores vertex and index counts, quantized vertex positions, normals, color and emission, then 16-bit triangle indices. Keep the gzip-compressed `.mesh` payload as binary data without a Content-Encoding header. The browser unpacks it through DecompressionStream. The uncompressed `.lite.mesh` version provides a fallback. The runtime extracts the edges for X-ray mode. No Blender runtime is needed in the browser.
