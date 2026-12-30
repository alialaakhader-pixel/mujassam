# Lite3D Pro — knowledge base: building the best models without AI

Goal: the most realistic 3D model possible from photos in a static site
(JS/WASM, no server), **no AI models** (user decision, 2026-12-28).
Rule used here: only MIT / Apache-2.0 / BSD / CC0 code may be merged in;
GPL/AGPL/NC projects are learn-from only, nothing copied.
Licences below were checked 2026-12-28; re-check before merging anything.

## What is actually integrated in v109

1. **Signed-distance visual hull** (`fuse-core.js`): each silhouette gets an
   exact signed distance transform (own implementation of the separable EDT
   of Felzenszwalb & Huttenlocher, *Distance Transforms of Sampled
   Functions*, 2012 — algorithm, no code copied). The voxel field is
   `min_k SDF_k(projection)` intersected with the depth half-spaces, so
   surface nets place vertices at sub-voxel iso crossings instead of voxel
   steps. Measured on a synthetic 8-view object at res 64: silhouette
   reprojection IoU 0.9897 → **0.9943**, same speed.
2. **Mesh repair** (`m360.js repairMesh`): degenerate/duplicate triangle
   removal, floating-component removal (<2% of largest), welded smooth
   normals — the classical trimesh/MeshLab cleanup steps, own code.
3. **Space carving** (`fuse-core.js`, v109): photo-consistency carving
   (Kutulakos & Seitz 2000, own implementation) over the SDF hull —
   chromaticity disagreement across >=3 visible, facing views carves
   surface voxels pass by pass, with exposure normalisation, occlusion
   depth buffers, top/bottom exclusion, and a >12%-per-pass abort guard.
   Synthetic grooved object: 2597 voxels carved, groove surface recovered
   where the hull had none. Uniform-colour concavities stay ambiguous
   (a painted hull surface is photo-consistent) — that is the theory's
   limit, not a bug.
4. **Photo-order check** (`m360.js checkPhotoOrder`, v109): silhouette +
   colour-histogram similarity between neighbours; duplicate photos and
   strongly out-of-order neighbours warn in the UI, never block. This is
   the jsfeat/ORB idea reduced to turntable needs, own code; full ORB
   matching was not vendored (size/complexity vs. gain on ordered sets).
5. **Mesh simplification** (`m360.js simplifyMesh`, v109): vertex
   clustering inside atlas cells (meshoptimizer's goal, own code), only
   when the hull exceeds 55k triangles; synthetic test 26.9k -> 13.8k tris
   at a forced target with zero cross-cell triangles. xatlas/Manifold/
   PoissonRecon were not merged: per-face projection is sharper than a
   baked atlas, and Poisson needs a point-cloud stage + WASM port.
6. **Occlusion-aware texture choice** (`fuse-core.js`, v109): per-face
   best view now penalises views where the face is behind the solid
   (depth-buffer visibility), the OpenMVS/Meshroom texturing rule.
7. Merged from live gh-pages external work (v107 there): single-photo cup
   lathe with plan-view reading + front/mirrored-back wrap, and flat
   extrusion for box/phone/book kinds in `buildSolid`.
8. Already present from earlier rounds and kept: surface nets extraction
   (Gibson 1998; cf. Mikola Lysenko's `isosurface`, MIT), Taubin smoothing,
   despiking, per-face best-view texture projection with exposure
   calibration, flood-fill background cut with sensitivity, multi-angle
   (≤16) silhouette carving, lathe/mug/box/person special cases.

## The classical pipeline, and where each stage can still improve

Capture → masks → camera poses → shape → surface → texture → cleanup.
Our site assumes an ordered turntable (known angles, orthographic), which
is why it can skip full SfM. The realism ceiling is set by: number of
angles, mask quality, angle/registration accuracy, grid resolution, and
texture sharpness — in that order.

### 1. Feature detection / matching / SfM (camera poses from photos)
- **jsfeat** — MIT, pure JS: FAST/YAPE corners, ORB descriptors, Lucas-Kanade,
  homography/affine RANSAC. https://github.com/inspirit/jsfeat
  *Use:* verify/refine each photo's angle by matching neighbours, warn when
  photos are out of order or the object moved. Small enough to vendor.
- **OpenCV.js** — Apache-2.0, WASM, ~3.8MB gz / 9–13MB raw: ORB/SIFT,
  GrabCut, watershed, calibrateCamera, solvePnP, stereo.
  https://github.com/TechStark/opencv-js — *Use only lazy-loaded on demand;*
  too heavy as a default download for a tablet-first static page.
- **COLMAP** — BSD-3, C++/CUDA desktop: reference SfM+MVS (SIFT, incremental
  SfM, PatchMatch MVS, Poisson/Delaunay meshing).
  https://github.com/colmap/colmap — cannot run in a static page; the
  quality bar and the export format everything else speaks.
- **OpenSfM** — BSD-2, Python+C++: SfM inside OpenDroneMap.
  https://github.com/mapillary/OpenSfM — server/desktop only.
- **openMVG** — MPL-2.0, C++: SfM library (incremental + global).
  https://github.com/openMVG/openMVG — desktop; MPL allows use with
  file-level copyleft, but no browser build exists.
- **AliceVision / Meshroom** — MPL-2.0: full node pipeline, GPU depth maps.
  https://github.com/alicevision/AliceVision — desktop/GPU only.
- **TheiaSfM** — BSD: global SfM. https://github.com/sweeneychris/TheiaSfM
- **OpenGV** — BSD: relative/absolute pose solvers.
  https://github.com/laurentkneip/opengv
- **Bundler** — GPL: learn only. **OpenMVS** — AGPL-3.0: learn only
  (dense cloud → mesh → texture; the texturing stage is the part to study).
  **OpenDroneMap/WebODM** — AGPL-3.0: learn only.

### 2. Shape from silhouettes / space carving
- Visual hull (Laurentini 1994): intersection of silhouette cones; never
  recovers a concavity no silhouette shows (inside of a bowl stays filled).
- Space carving / photo hull (Kutulakos & Seitz 2000): additionally carve
  voxels whose visible colours disagree across views — recovers concavities
  where the surface is textured. *Next big win for this site:* needs view
  colours passed into `fuseViews` and a visibility pass; doable in JS at
  res ≤96. Monotone colour-range test keeps it order-independent.
- Signed-distance fusion (what v108 does) is the smooth version of the
  hull; TSDF fusion (KinectFusion-style) is the depth-camera cousin.

### 3. Surface extraction
- **isosurface** (Mikola Lysenko) — MIT JS: surface nets, marching cubes,
  marching tetrahedra. https://github.com/mikolalysenko/isosurface
  We already extract with surface nets; marching cubes gives sharper
  creases, surface nets smoother shading with fewer vertices.
- **marching-cubes-fast** — MIT: sparse, cost ∝ surface area.
  https://www.jsdelivr.com/package/npm/marching-cubes-fast
- **Screened Poisson reconstruction** — Kazhdan & Hoppe; reference code
  MIT (C++), Rust port MIT/Apache (`poisson_reconstruction`).
  https://github.com/mkazhdan/PoissonRecon — needs oriented points;
  watertight and very smooth, but a WASM port is a project of its own and
  it rounds sharp edges. Candidate if a point-cloud stage ever lands.

### 4. Mesh cleanup / simplification / UV
- **meshoptimizer** — MIT, C++ with JS/WASM builds: simplification with
  attribute preservation, vertex-cache/fetch optimisation, meshopt codec.
  https://github.com/zeux/meshoptimizer — *best next merge:* decimate the
  hull for tablet rendering/GLB size without losing silhouette.
- **glTF Transform** — MIT, TS, runs in browser: dedup/prune/weld/quantize/
  meshopt for exported GLB. https://github.com/donmccurdy/glTF-Transform
- **xatlas** — MIT (WASM via watlas): chart UV unwrapping + packing.
  https://github.com/jpcy/xatlas — only needed if texture moves from
  per-face projection to a baked atlas; per-face projection is sharper.
- **Manifold** — Apache-2.0 WASM: guaranteed-manifold booleans/hull/level
  sets. https://github.com/elalish/manifold — for print-ready solids.
- **trimesh** — MIT Python: repair/validation reference (not browser).
  https://github.com/mikedh/trimesh
- **libigl** — MPL-2.0 C++: parameterization, distances, deformation.
  https://github.com/libigl/libigl — desktop/research.
- **Draco** — Apache-2.0: geometry compression for GLB delivery.

### 5. Background cut without AI
- Current: border flood fill against a per-row backdrop colour model +
  sensitivity slider + morphology. Works on plain backdrops.
- **GrabCut** (Rother et al. 2004): GMM colour models + graph cut; in
  OpenCV (Apache-2.0) but heavy. A small JS GrabCut (k-means GMM + min-cut
  on a downscaled image) is feasible and would handle busier backdrops.
- Watershed / mean-shift / k-means segmentation: same OpenCV caveat.

### 6. Texture
- Current: per-face best-view projection (sharpest), exposure calibration
  between photos, cos-weighted blending for person/mug strips.
- Improvements known from OpenMVS/Meshroom texturing (learn only):
  view selection by facing × resolution × occlusion, seam levelling
  (Poisson blending across chart borders), colour correction per photo
  before projection, super-resolution is out (AI).

### 7. Camera calibration
- Turntable assumption removes most of it. If freehand photos are ever
  supported: EXIF focal length → intrinsics guess, then bundle adjustment
  (COLMAP/OpenSfM do this on desktop; no small permissive JS BA exists —
  jsfeat gives homographies, not BA).

## Capture guidance (what actually decides realism)
8–16 angles every 45°/22.5°, same height/distance/light, plain backdrop of
a different colour than the object, object filling the frame, in order
around it, matte surfaces beat shiny/transparent (silhouette methods
cannot see through glare or glass), textured surfaces beat blank ones
(photo-consistency and texture both need detail).

## Honest ceiling
Without AI: shape = visual/photo hull of the silhouettes you photographed.
Unphotographed sides and hidden concavities are not invented; 4 photos
stay approximate; 8–16 good photos are where it starts looking real.
Full SfM+MVS (COLMAP/Meshroom class) needs a desktop/GPU or a server —
it cannot honestly fit in this static page today.

## v110 — vendored libraries actually integrated (2026-12-29)
- **jsfeat 0.0.8 (MIT)** `lib/jsfeat-min.js`, lazy-loaded only in multi-photo
  photogrammetry builds: FAST corners (non-max suppressed) + ORB descriptors
  matched between neighbouring photos (Hamming + Lowe ratio). Augments the
  silhouette/histogram order check with real feature evidence: a neighbour
  pair matching far worse than the median warns "order", a non-neighbour pair
  matching far better warns "duplicate". Abstains when the object is too
  plain (median keypoints < 12 or median matches < 5) so a white mug is
  never accused. Never blocks a build; load failure keeps v109 behaviour.
- **meshoptimizer 0.24 simplifier (MIT)** `lib/meshopt_simplifier.module.js`,
  lazy-loaded only when the hull exceeds 55k triangles:
  `simplifyWithAttributes` (UV weight 8) on a position+UV-welded mesh with
  atlas-seam vertices locked, so texture cannot smear across photos.
  Synthetic test (v109 carved mesh, 24.8k tris → 55%): 13,648 tris in ~97ms incl. weld/lock
  vs vertex clustering 13,688 in ~128ms; volume error ~0.01% vs ~3.6%;
  at 35% meshoptimizer reaches 8,684 tris where clustering stalls at 13,688;
  zero cross-atlas-cell triangles either way. Clustering remains the fallback.
- Not integrated, deliberately: three-mesh-bvh (188KB; occlusion for texture
  choice already uses depth buffers in fuse-core, BVH would duplicate it),
  manifold-3d (558KB WASM; boolean/manifold repair not needed by the current
  pipeline), Draco (decoder only helps loading Draco GLBs, which the site
  neither produces nor accepts), maxrects-packer (atlas cells are equal-size
  grid cells already), isosurface (surface nets already extract the hull),
  simplify-js / poisson-disk-sampling (no contour/sampling stage needs them),
  BufferGeometryUtils/DRACOLoader (own weld/repair covers it; no Draco input).
  All remain in the owner's `new-open-source-3d-libs.zip` with licences.

## v111 — classical Image-to-3D engine (no AI at all)
`engine111.js`: object-type strategies (lathe for cup/vessel/fruit,
extrude for box/phone/book, figure loft for person, Poisson-like
inflation for bag/chair/shoe/generic/auto), initial analysis (mean
colour, contrast, light direction), classical depth (silhouette distance
transform dome + luminance high-pass + gradient grooves, edge-aware),
mesh cleanup (degenerate triangles, unreferenced vertices, smooth
normals), depth-strength slider with GLB re-export, instant rebuild on
type change. The old AI build mode is removed from the UI and forced
off; photogrammetry (multi-angle, space carving, jsfeat, meshoptimizer)
and STL export are unchanged. GLB is written by the existing tested
custom writer (writeGlb) rather than three's GLTFExporter — same output,
smaller and already verified.
