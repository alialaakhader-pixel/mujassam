# Credits / licences — Lite3D Pro v110

Vendored third-party libraries (lazy-loaded, only during multi-photo builds):
- jsfeat 0.0.8 — MIT, Eugene Zatepyakin (https://github.com/inspirit/jsfeat).
  File: `lib/jsfeat-min.js`, licence: `lib/LICENSE-jsfeat.txt`.
  Used for FAST corner detection + ORB descriptors to verify photo order
  and catch duplicate/wrong-angle photos (classical CV, no AI).
- meshoptimizer 0.24 (simplifier) — MIT, Arseny Kapoulkine
  (https://github.com/zeux/meshoptimizer).
  File: `lib/meshopt_simplifier.module.js`, licence: `lib/LICENSE-meshoptimizer.md`.
  Used to simplify heavy meshes (>55k triangles) while preserving shape/UVs.

Algorithms implemented from their papers/descriptions, own code:
- Exact Euclidean distance transform: Felzenszwalb & Huttenlocher (2012).
- Surface nets: Gibson, "Constrained Elastic Surface Nets" (1998);
  cf. mikolalysenko/isosurface (MIT) for the JS lineage.
- Taubin smoothing: Taubin (1995). Visual hull: Laurentini (1994).
- Mesh repair steps follow classical trimesh (MIT) / MeshLab practice.
- Space carving: Kutulakos & Seitz, "A Theory of Shape by Space Carving"
  (2000) — algorithm implemented from the paper, no code copied.
- Photo-order silhouette/histogram check and vertex-clustering
  simplification (fallback): own implementations; no external code copied.
Full open-source landscape, licences and links: KNOWLEDGE.md.

v113: mask editor, try-it samples, hollow lathe, hole filling and the
guided filter were merged from the user's own engine-pro project and
rewritten in vanilla JS (no React/Tailwind/Vite; three.js stays 0.169).
Guided filter: He, Sun & Tang (2010), implemented from the paper.
