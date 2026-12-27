# NEXT — Lite3D Pro (/mujassam/pro/)

Build log and handover notes. Recreated Dec 27, 2026 after the previous agent's local
files (this file, `ref/`, `out/`) were lost. Everything here is either in the repo or
reproducible from it.

## What is where

- Live: https://alialaakhader-pixel.github.io/mujassam/ — Pages serves branch `gh-pages`.
- `gh-pages`: the built static site (`index.html`, `_next/`, and the hand-written
  `pro/` page: `index.html`, `app.js`, `mesh-core.js`, `sw.js`).
- `main`: Next.js source for the library (search, mint, sculpt, animated, build).
  It does **not** contain the `/image/` page source — that page exists only as the
  compiled Next chunk on `gh-pages`. Recreating it means writing a new page.
- `/pro/` is plain static files. It needs no Next build: edit `pro/*` and publish those
  three files.

## Publishing

There is no write tool for GitHub in the agent tool surface (the integration reads,
plus create-issue). Publishing is done in the cloud browser on github.com, which must be
signed in as the repo owner. As of Dec 27, 2026 the browser session is signed out, the
vault's GitHub token cannot be placed in a page, and `git push` from either box fails on
auth — so nothing could be published. Get a signed-in session first, then use the normal
web UI: repo → branch `gh-pages` → "Add file → Upload files", set the path field to
`pro/mesh-core.js` etc., commit directly to `gh-pages`.

Pages takes ~1 minute to redeploy. Confirm the live file actually changed before claiming
anything shipped (fetch the raw file from
`https://raw.githubusercontent.com/alialaakhader-pixel/mujassam/gh-pages/pro/mesh-core.js`
and compare, or reload the page with a cache-busting query).

## The mesh bug (fixed in the working tree, not yet published)

`buildMesh` in `pro/mesh-core.js` (and the same algorithm inlined in the compiled
`/image/` chunk) used to force every vertex in a 2-cell rim band to the back plane while
its neighbours kept real depth. With a cell ~0.006 wide and up to 0.6 of z between them,
each boundary triangle stretched into the "wings" seen from any angle but straight on.

The fix, in order of what matters:

1. Rim vertices keep their own depth. No snap.
2. A distance-transform bevel replaces the rim: `bevel` (fraction of the grid, 0.04-0.06)
   at the mask edge, `frameBevel` (0.3-0.35) at the photo frame. Where the photo cuts the
   subject off, the surface curls back into a thin base instead of a tall wall.
3. Back plate sits `lip` (2% of strength) behind the deepest surface point — a thin closed
   slab. It used to sit in the middle of the depth range, so the near half of the surface
   poked out through the back.
4. Explicit side-wall quads close the shell; front/back/wall windings are outward.
   The old build had front normals facing away from the camera and the back plate's
   facing into the object, which is why the GLB looks dark in external viewers.
5. Vertices are compacted to the ones actually referenced: 51,842 → 34,806 at balanced.

Measured (same depth map and mask, before → after, longest edge): dog 0.598 → 0.191,
ToyCar 0.420 → 0.074, WaterBottle 0.328 → 0.195.

Depth strength is now 0.55 / 0.62 / 0.72 for fast / balanced / ultra (was 0.75 / 0.9 / 1.05).
The old values made the model deeper than it was wide, which is the other half of why the
side view read as a slab.

Still imperfect: the frame cut leaves a soft streaked band (the base bevel). It reads as a
rounded base now, not a wing.

## Verifying a change without publishing

The pipeline is Depth Anything small (quantised, transformers.js 2.17.2, 768px input) →
`depthMask(depth, w, h, pct)` → `buildMesh(...)`. To iterate offline:

```bash
npm i @xenova/transformers@2.17.2            # once, ~30s
# decode + resize the photo to max side 768 with PIL, feed raw RGB to RawImage,
# run pipeline('depth-estimation', 'Xenova/depth-anything-small-hf', {quantized:true}),
# save depth as bytes + {w,h} json.
node build.mjs                                # depthMask + buildMesh, prints edge stats
python3 render.py mesh.json prefix_           # z-buffered textured render, 5 views
```

A quick way to judge a build is the longest edge against the average edge: a ratio over
~15 means something is stretched. Render 3/4 and side views — the front view hides the bug.

## Traps

- **Do not register the service worker while publishing.** `pro/app.js` unregisters every
  registration on load; `pro/sw.js` is network-first for HTML/JS but still a stale-build
  risk. Only re-enable it with a version bump and a check that it cannot serve an old
  `app.js` (the browser HTTP cache on Pages alone can serve a build up to 10 minutes old).
- **The browser `execute-js` runner breaks on object literals and ternaries.** Use plain
  statements, `new Object()`, `if/else`, and build files with
  `atob → Uint8Array → File → DataTransfer` if you ever need to feed a file input.
- **GitHub Pages serves the committed files only.** Editing the working tree does nothing
  until it is pushed to `gh-pages`.
- **The library page and `/pro/` are separate deliverables.** A fix in `pro/mesh-core.js`
  does not touch `/image/`, which carries its own compiled copy.

## Open

- Publish the mesh fix and verify on the live page with a real uploaded photo (frames from
  the live viewer, not the offline renderer).
- Spec items are written but **not verified on a real page yet**: AR (WebXR via
  three/addons ARButton, model placed in front of the camera, no hit-test placement yet),
  textured/solid/wireframe toggle, background swatches, fullscreen with an iOS fallback,
  HEIC via a lazily loaded heic2any, "optimise for my device", and a network-first service
  worker (`pro/sw.js`, VERSION `lite3d-v2`; bump it on every publish). They parse and the
  module runs to the end (headless Chrome dump of the page shows the JS-built swatches),
  but nothing has been clicked through. A headless screenshot hangs in this sandbox, so the
  first real check has to be on the live page.
- `ref/ImageToModel.curved-back.tsx` is gone with the old workspace. The bevel above is the
  same idea; verify it against a real upload before calling it done.
- `/image/` still runs the old builder. Its source page is missing from `main`.

## Multi-view (360) work in progress

`pro/fuse-core.js` (not wired into the page, not published): visual-hull carving on a
voxel grid with a depth test per view, surface nets for the mesh, and per-vertex UVs into
a single atlas of the photos. 4 views at 64³ take ~95 ms and give ~28k triangles.

Two things the offline test already caught:

- A view whose depth has almost no variation (a flat face) must carve on its silhouette
  only. Normalising it stretched the flat face across the whole depth range and sliced the
  object to a sliver. Views with a depth span under ~6 levels are now silhouette-only.
- Depth Anything's output is relative per photo, so the views need a common scale. Each
  view is currently scaled to its own silhouette width (an object is roughly as deep as
  it is wide). That is a heuristic and it is the first thing to check against real photos.

Still to do: multi-file input with add/remove/reorder and an angle guide, running one
depth pass per photo, the atlas texture in the viewer, and a resolution that stays light
on a weak Android. Test data so far is synthetic (4 renders of the single-photo relief),
so nothing here is evidence about real photos.

## 2026-12-27 evening — object cut + multi-view state

**Cut model (branch `cut-wip`, commit 2791e28; not live).**
- `pro/models/u2netp.onnx` (U2Netp, Apache-2.0, 4.5 MB, from danielgatis/rembg releases).
- Loaded lazily in `pro/app.js`: `cutMask()` injects `onnxruntime-web@1.19.2` from jsDelivr,
  creates the session on first upload, runs 320x320 ImageNet-normalised, min-max normalises
  output[0], thresholds 0.5, keeps the largest blob, and **resamples the mask to the depth
  map's dims** (`d.width`/`d.height`) because `buildMesh` samples the mask in depth space.
- Measured in the browser: 1.5 s inference, 18.5% coverage on the front mug photo.
- Coverage on his four photos: top-down 21.9%, three-quarter 14.4%, side 8.8%, front 18.7%.
  Front and side are clean; the three-quarter view keeps floating blobs; top-down is partial.

**Why the cut build is not live.** The cut itself is correct: rebuilding the same mesh offline
(`/workspace/repro/mug_cut.mjs 3 0.62` then `python3 render2.py mug_cut_3.json`) gives the mug,
cleanly cut, no table. It reads as a flat card because the mug is clear glass and the depth model
cannot see through it. Reverted the live site to `bead70b` (the verified build) for that reason.

**Trap: the service worker serves a stale build.** After a push, the live page kept running the
old `app.js` (identical triangle counts gave it away). Before any live test: unregister all
service workers and delete all caches via execute-js, then reload. Fix the SW before publishing
anything real.

**Multi-view.** Silhouette-only visual hull is the right shape source for glass (depth is useless
inside the object). `/workspace/repro/mug_hull2.mjs 3:0 2:-1.5708 1:-0.7` crops each u2 mask to
its bbox, stretches it to 256x256, and carves at 96^3 with `tolerance: 5` (depth test disabled).
Result: 135k triangles, but the intersection blows up into a blob — the three photos are shot from
different distances, so the silhouettes are not in a common scale. Next step is per-view scale and
offset alignment (mask bbox + a shared object height), or an angle guide that also records distance.
`/workspace/repro/mug/atlas.png` is stale for this path; the atlas must be rebuilt per view set.
