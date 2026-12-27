# The Sway film

The moving hammock on the home page is a set of path-traced pictures, not live 3D. `js/film.js` plays them on a 2D canvas.

1. `export.cjs` opens `export.html` (the model in `src/`, bundled with esbuild) and saves the hammock's shape and moves as `sway.json`.
2. `go.py shot=F what=plate|spr spp=20 out=o` renders in Blender's Cycles (Python package `bpy`): one empty picture per place, then the hammock in each pose.
   Shots: F field, P packing, B bag on the beach, S beach, D deck, G sunset beach, L lying in it, N evening.
3. `pack.py assets/story S B P F N D G L` grades the renders, cuts the hammock out in both fabrics and writes `assets/story`. Run one at a time: it rewrites `index.json`.
4. `check.py` opens every packed frame.

The light, sand, grass, plants and wood are Poly Haven assets (CC0), fetched with `ph.py`. The scripts expect a work folder at `/tmp/w/ph`.
